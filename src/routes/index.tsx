import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Clock3, Minus, Plus, Search, ShoppingBag, Store, Truck } from "lucide-react";
import { actions, useAppState } from "@/lib/store";
import { publicMenu } from "@/lib/supabase";
import { cartCount, cartTotal, formatILS, lineTotal } from "@/lib/order-logic";
import type { MenuItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "شورما وبيتزا بلس ++ | اطلب أونلاين" },
    { name: "description", content: "تصفح المنيو واطلب شاورما وبيتزا ووجبات طازجة من شورما وبيتزا بلس ++" },
    { name: "theme-color", content: "#17120f" },
  ] }),
  component: CustomerHome,
});

const pics: Record<string,string> = {
  "لفة شاورما":"shawarma_wrap.jpg", "لفة شاورما دبل":"shawarma_wrap_double.jpg", "حمامة شاورما":"hammam_shawarma.jpg",
  "شاورما عربي":"arabic_shawarma.jpg", "شاورما عربي دبل":"arabic_shawarma_double.jpg", "صحن شاورما":"shawarma_plate.jpg",
  "بيتزا شاورما مع خضار":"pizza_shawarma_veg.jpg", "بيتزا شاورما":"pizza_shawarma.jpg", "بيتزا نقانق":"pizza_sausage.jpg", "بيتزا سلامي":"pizza_salama.jpg", "بيتزا خضار":"pizza_veg.jpg", "نصف سلامي":"half_salama.jpg", "نصف دجاج":"half_broast.jpg",
  "وجبة بروست":"broast_meal.jpg", "نصف وجبة بروست":"half_broast.jpg", "وجبة كرسبي":"crispy_meal.jpg", "نصف وجبة كرسبي":"crispy_meal.jpg", "حمامة بطاطا":"hammam_fries.jpg", "صحن بطاطا":"fries_plate.jpg", "علبة بطاطا":"fries_box.jpg", "قطعة دجاج":"chicken_piece.jpg",
  "باشكا شاورما":"bashka_shawarma.jpg", "علبة سلطة":"salad_box.webp", "صحن سلطات":"salad_plate.webp", "علبة ثومة":"garlic_sauce_box.jpg",
  "كولا 330 مل":"coca_cola_can.webp", "كولا لتر وربع":"coca_cola_125l.jpg", "كولا قزاز":"coca_cola_glass.jpg", "شويبس قزاز":"schweppes_strawberry_glass.webp", "بلو":"blue_energy.jpg", "اكس ال":"xl_energy.jpg",
};
const fallbackByCategory: Record<string,string> = { shawarma:"shawarma_wrap.jpg", pizza:"pizza_shawarma.jpg", broast:"crispy_meal.jpg", pashka:"salad_plate.webp", burger:"shawarma_wrap.jpg", drinks:"coca_cola_can.webp", delivery:"logo.png" };

function CustomerHome() {
  const categories = useAppState(s=>s.categories);
  const items = useAppState(s=>s.items);
  const cart = useAppState(s=>s.cart);
  const cartNote = useAppState(s=>s.cartNote);
  useEffect(() => {
    let alive = true;
    publicMenu().then(({ categories: remoteCategories, products: remoteProducts }) => {
      if (!alive || !remoteCategories?.length) return;
      actions.replaceMenu(
        remoteCategories.map((c: any) => ({ id: c.id, name: c.name, sort: c.sort_order, active: c.is_active })),
        (remoteProducts || []).map((p: any) => ({ id: p.id, categoryId: p.category_id, name: p.name, price: Number(p.price), priceOptions: Array.isArray(p.price_options) ? p.price_options.map(Number) : [], active: p.is_available, description: p.description || "", imageUrl: p.image_url || null }))
      );
    }).catch((error) => console.warn("Menu database sync unavailable; showing cached menu.", error));
    return () => { alive = false; };
  }, []);
  const sorted = useMemo(()=>[...categories].sort((a,b)=>a.sort-b.sort),[categories]);
  const [active,setActive] = useState<string>("");
  const current = sorted.some(c=>c.id===active) ? active : sorted[0]?.id ?? "";
  const [search,setSearch] = useState("");
  const [cartOpen,setCartOpen] = useState(false);
  const [checkoutOpen,setCheckoutOpen] = useState(false);
  const [sizeItem,setSizeItem] = useState<MenuItem|null>(null);
  const [orderType,setOrderType] = useState<"delivery"|"pickup">("delivery");
  const [customer,setCustomer] = useState({name:"",phone:"",address:"",note:""});
  const [isSubmitting,setIsSubmitting] = useState(false);
  const shown = items.filter(i=>i.active && (search.trim() ? i.name.includes(search.trim()) : i.categoryId===current) && i.categoryId!=="delivery");
  const qty = (id:string)=>cart.filter(l=>l.itemId===id).reduce((n,l)=>n+l.qty,0);
  const add = (item:MenuItem)=> item.priceOptions?.length ? setSizeItem(item) : actions.addItem(item);
  const imageFor = (item:MenuItem)=>item.imageUrl || `/menu/${pics[item.name] ?? fallbackByCategory[item.categoryId] ?? "logo.png"}`;

  const submitOnlineOrder = async () => {
    if (isSubmitting) return;
    if (!customer.name.trim() || !customer.phone.trim() || (orderType === "delivery" && !customer.address.trim())) {
      toast.error("يرجى إدخال الاسم ورقم الهاتف والعنوان للتوصيل");
      return;
    }
    if (!cart.length) {
      toast.error("السلة فارغة");
      return;
    }
    setIsSubmitting(true);
    try {
      const lineNotes = cart.filter(line => line.note.trim()).map(line => `${line.name}: ${line.note.trim()}`);
      const notes = [customer.note.trim(), cartNote.trim(), ...lineNotes].filter(Boolean).join("\\n").slice(0, 1000);
      const response = await fetch("https://sifaexgbtwkffkticlcx.supabase.co/functions/v1/restaurant-orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpZmFleGdidHdrZmZrdGljbGN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4Mjg5MjAsImV4cCI6MjEwMjQwNDkyMH0.WUcyF4HAf7_cUtElFl1U3n4RvKhfn6HM2XuSGh5BsWk"
        },
        body: JSON.stringify({
          action: "submit",
          request_id: crypto.randomUUID(),
          customer_name: customer.name.trim(),
          customer_phone: customer.phone.trim(),
          fulfillment: orderType,
          delivery_address: orderType === "delivery" ? customer.address.trim() : "",
          notes,
          items: cart.map(line => ({ name: line.name, quantity: line.qty, unit_price: line.price }))
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.error || "تعذر إرسال الطلب");
      actions.clearCart();
      setCheckoutOpen(false);
      setCartOpen(false);
      setCustomer({name:"",phone:"",address:"",note:""});
      toast.success(`تم إرسال طلبك بنجاح! رقم الطلب #${result.order?.order_number ?? ""}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر إرسال الطلب حالياً، حاول مرة أخرى");
    } finally {
      setIsSubmitting(false);
    }
  };

  return <div className="min-h-screen bg-[#f7f4ef] text-[#241b16]" dir="rtl">
    <header className="customer-hero">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-5 md:px-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3"><img src="/menu/logo.png" className="h-14 w-14 rounded-2xl bg-white object-contain p-1 shadow-lg"/><div><p className="text-xs font-bold tracking-wide text-amber-200">الطعم اللي بتحبه</p><h1 className="text-xl font-black text-white md:text-2xl">شورما وبيتزا بلس ++</h1></div></div>
          <button onClick={()=>setCartOpen(true)} className="relative rounded-2xl bg-white/15 p-3 text-white backdrop-blur"><ShoppingBag/><span className="absolute -left-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-amber-400 px-1 text-xs font-black text-[#2a1b12]">{cartCount(cart)}</span></button>
        </div>
        <div className="mt-8 grid items-center gap-5 md:grid-cols-[1fr_0.8fr]">
          <div><span className="inline-flex rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-bold text-amber-200">أهلاً وسهلاً فيكم</span><h2 className="mt-3 text-3xl font-black leading-tight text-white md:text-5xl">وجبتك المفضلة،<br/><span className="text-amber-300">على مزاجك!</span></h2><p className="mt-3 max-w-lg text-sm leading-7 text-white/75">اختار من منيو بلس، جهّز طلبك واستمتع بأطيب الشاورما والبيتزا والوجبات.</p><div className="mt-5 flex flex-wrap gap-2 text-xs font-bold text-white/90"><span className="rounded-full bg-white/10 px-3 py-2"><Clock3 className="ml-1 inline h-4 w-4"/> طازج ولذيذ</span><span className="rounded-full bg-white/10 px-3 py-2"><Truck className="ml-1 inline h-4 w-4"/> توصيل أو استلام</span></div></div>
          <div className="hidden md:block"><img src="/menu/pizza_shawarma.jpg" className="h-56 w-full rounded-[2rem] border-4 border-white/15 object-cover shadow-2xl"/></div>
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 md:px-8">
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="text-xs font-extrabold text-[#a16b22]">قائمة الطعام</p><h3 className="text-2xl font-black">شو عبالك اليوم؟</h3></div><div className="relative w-full sm:max-w-xs"><Search className="absolute right-3 top-3 h-4 w-4 text-stone-400"/><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث عن صنف..." className="h-11 rounded-xl border-stone-200 bg-white pr-10"/></div></div>
      {!search && <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-2">{sorted.filter(c=>c.id!=="delivery").map(c=><button key={c.id} onClick={()=>setActive(c.id)} className={`shrink-0 rounded-full px-5 py-3 text-sm font-extrabold transition ${current===c.id?"bg-[#281a13] text-amber-300 shadow-lg":"bg-white text-stone-600 ring-1 ring-stone-200"}`}>{c.name}</button>)}</div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {shown.map(item=><article key={item.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-lg">
          <div className="relative aspect-[4/3] overflow-hidden bg-stone-100"><img src={imageFor(item)} alt={item.name} className="h-full w-full object-cover" loading="lazy"/><span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-[#8b5b1d]">بلس ++</span></div>
          <div className="p-3"><h4 className="min-h-11 text-sm font-black leading-6">{item.name}</h4>{item.description&&<p className="mt-1 line-clamp-2 text-xs leading-5 text-stone-500">{item.description}</p>}<div className="mt-2 flex items-center justify-between gap-2"><span className="text-sm font-black text-[#a66a1e]">{item.priceOptions?.length?`${item.priceOptions[0]} ₪ +`:formatILS(item.price)}</span><button onClick={()=>add(item)} className="grid h-9 w-9 place-items-center rounded-xl bg-[#281a13] text-amber-300 shadow"><Plus className="h-5 w-5"/></button></div></div>
        </article>)}
      </div>
      {shown.length===0&&<div className="rounded-2xl bg-white p-10 text-center text-stone-500">ما لقينا أصناف مطابقة لبحثك.</div>}
      <section className="mt-8 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:flex md:items-center md:justify-between"><div><h3 className="font-black">اطلب بالطريقة اللي بتناسبك</h3><p className="mt-1 text-sm text-stone-500">الدفع نقداً عند الاستلام أو عند وصول طلب التوصيل.</p></div><div className="mt-3 flex gap-2 md:mt-0"><span className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900"><Store className="ml-1 inline h-4 w-4"/> استلام</span><span className="rounded-xl bg-orange-50 px-4 py-3 text-sm font-bold text-orange-900"><Truck className="ml-1 inline h-4 w-4"/> توصيل</span></div></section>
    </main>

    {cart.length>0&&<div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] backdrop-blur"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3"><div><p className="text-xs font-bold text-stone-500">{cartCount(cart)} أصناف في السلة</p><p className="text-lg font-black text-[#8c581b]">{formatILS(cartTotal(cart))}</p></div><Button onClick={()=>setCartOpen(true)} className="h-12 flex-1 rounded-xl bg-[#281a13] text-base font-black text-amber-300 hover:bg-[#3a281e] sm:max-w-xs">عرض السلة <ArrowLeft className="mr-2 h-4 w-4"/></Button></div></div>}

    <Sheet open={cartOpen} onOpenChange={setCartOpen}><SheetContent side="bottom" dir="rtl" className="flex max-h-[92vh] flex-col rounded-t-3xl p-0"><SheetHeader className="border-b p-4"><SheetTitle className="text-right text-xl font-black">سلة طلباتك</SheetTitle></SheetHeader><div className="flex-1 space-y-3 overflow-y-auto p-4">{cart.map(l=><div key={l.key} className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 p-3"><div className="min-w-0"><p className="font-bold">{l.name}</p><p className="text-sm font-bold text-amber-800">{formatILS(lineTotal(l))}</p><Input className="mt-2 h-9 bg-white" placeholder="ملاحظة للصنف" value={l.note} onChange={e=>actions.setLineNote(l.key,e.target.value)}/></div><div className="flex items-center gap-2"><button onClick={()=>actions.setQty(l.key,l.qty-1)} className="grid h-9 w-9 place-items-center rounded-lg bg-white ring-1 ring-stone-200"><Minus className="h-4 w-4"/></button><b>{l.qty}</b><button onClick={()=>actions.setQty(l.key,l.qty+1)} className="grid h-9 w-9 place-items-center rounded-lg bg-white ring-1 ring-stone-200"><Plus className="h-4 w-4"/></button></div></div>)}<label className="block text-sm font-bold">ملاحظة عامة</label><Textarea placeholder="أي تفاصيل إضافية للطلب..." value={cartNote} onChange={e=>actions.setCartNote(e.target.value)}/></div><div className="space-y-3 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"><div className="flex justify-between text-lg font-black"><span>المجموع</span><span className="text-amber-800">{formatILS(cartTotal(cart))}</span></div><Button onClick={()=>{setCartOpen(false);setCheckoutOpen(true)}} className="h-12 w-full rounded-xl bg-[#281a13] text-base font-black text-amber-300">متابعة لإتمام الطلب</Button></div></SheetContent></Sheet>

    <Dialog open={!!sizeItem} onOpenChange={v=>!v&&setSizeItem(null)}><DialogContent dir="rtl" className="max-w-sm"><DialogHeader><DialogTitle className="text-right">{sizeItem?.name}</DialogTitle><DialogDescription className="text-right">اختر الحجم والسعر</DialogDescription></DialogHeader><div className="grid grid-cols-3 gap-2">{sizeItem?.priceOptions?.map(p=><Button key={p} onClick={()=>{actions.addItem(sizeItem,p);setSizeItem(null)}} className="h-14 bg-[#281a13] font-black text-amber-300">{p} ₪</Button>)}</div></DialogContent></Dialog>

    <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}><DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-md"><DialogHeader><DialogTitle className="text-right text-xl font-black">بيانات الطلب</DialogTitle><DialogDescription className="text-right">اختر التوصيل أو الاستلام، والدفع نقداً فقط.</DialogDescription></DialogHeader><div className="space-y-3"><div className="grid grid-cols-2 gap-2"><button onClick={()=>setOrderType("delivery")} className={`rounded-xl border p-3 font-bold ${orderType==="delivery"?"border-amber-600 bg-amber-50":"border-stone-200"}`}><Truck className="mx-auto mb-1"/>توصيل</button><button onClick={()=>setOrderType("pickup")} className={`rounded-xl border p-3 font-bold ${orderType==="pickup"?"border-amber-600 bg-amber-50":"border-stone-200"}`}><Store className="mx-auto mb-1"/>استلام من المطعم</button></div><Input placeholder="الاسم" value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})}/><Input placeholder="رقم الهاتف" inputMode="tel" value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/>{orderType==="delivery"&&<Input placeholder="العنوان بالتفصيل" value={customer.address} onChange={e=>setCustomer({...customer,address:e.target.value})}/>}<Textarea placeholder="ملاحظات إضافية" value={customer.note} onChange={e=>setCustomer({...customer,note:e.target.value})}/><div className="rounded-xl bg-stone-100 p-3 text-sm"><p className="font-black">طريقة الدفع: نقداً</p><p className="mt-1 text-stone-600">{orderType==="delivery"?"الدفع عند وصول طلب التوصيل":"الدفع عند استلام الطلب من المطعم"}</p></div><Button className="h-12 w-full bg-[#281a13] font-black text-amber-300" disabled={isSubmitting} onClick={submitOnlineOrder}>{isSubmitting ? "جارٍ إرسال الطلب..." : "تأكيد وإرسال الطلب"}</Button><p className="text-center text-xs leading-5 text-stone-500">سيتم إرسال طلبك مباشرة إلى المطعم بعد التأكيد.</p></div></DialogContent></Dialog>
    <footer className="bg-[#211711] px-4 py-7 text-center text-sm text-white/70"><p className="font-black text-amber-300">شورما وبيتزا بلس ++</p><p className="mt-2">المنطقة الجنوبية - دوار المختار</p><p className="mt-1">0597161413</p></footer>
  </div>;
}
