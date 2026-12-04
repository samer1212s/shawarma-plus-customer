import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { LockKeyhole, LogOut, Plus, Save, Trash2, Upload, RefreshCw, ArrowUp, ArrowDown, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { SUPABASE_URL, authRequest, dbRequest, readAdminSession, saveAdminSession, managerSession, type AdminSession } from "@/lib/supabase";

export const Route = createFileRoute("/admin")({ component: AdminPage });
type Category = { id: string; name: string; sort_order: number; is_active: boolean };
type Product = { id: string; category_id: string | null; name: string; description: string; price: number; image_url: string | null; is_available: boolean; sort_order: number; price_options: number[] };
const blank = { name: "", description: "", price: "0", category_id: "", image_url: "", price_options: "", is_available: true };
function AdminPage() {
  const [session,setSession] = useState<AdminSession|null>(null);
  const [email,setEmail] = useState("serverbatsh@gmail.com");
  const [password,setPassword] = useState("");
  const [recoveryBusy,setRecoveryBusy] = useState(false);
  const [busy,setBusy] = useState(false);
  const [categories,setCategories] = useState<Category[]>([]);
  const [products,setProducts] = useState<Product[]>([]);
  const [categoryName,setCategoryName] = useState("");
  const [editing,setEditing] = useState<string|null>(null);
  const [form,setForm] = useState(blank);
  const [filter,setFilter] = useState("");
  const [uploading,setUploading] = useState(false);

  const load = async (s: AdminSession) => {
    const [c,p] = await Promise.all([
      dbRequest("restaurant_categories?select=*&order=sort_order.asc",{},s.access_token),
      dbRequest("restaurant_products?select=*&order=sort_order.asc",{},s.access_token),
    ]);
    setCategories(c || []); setProducts(p || []);
    if (!form.category_id && c?.[0]) setForm(v=>({...v,category_id:c[0].id}));
  };
  useEffect(()=>{ let live=true; (async()=>{ try { const s=await managerSession(); if(s&&live){setSession(s);await load(s);} } catch { saveAdminSession(null); } })(); return ()=>{live=false}; },[]);
  const login = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const data=await authRequest("token?grant_type=password",{email:email.trim(),password});
      const s:AdminSession={access_token:data.access_token,refresh_token:data.refresh_token,expires_at:data.expires_at,user:data.user};
      saveAdminSession(s);
      const rows=await dbRequest("restaurant_staff?select=role,active&user_id=eq."+encodeURIComponent(data.user.id)+"&limit=1",{},s.access_token);
      if(!rows?.[0]?.active || !["owner","manager"].includes(rows[0].role)) throw new Error("الحساب غير مضاف كمدير للمطعم");
      setSession(s);setPassword("");await load(s);toast.success("أهلاً بك في لوحة الإدارة");
    } catch(err) { saveAdminSession(null);toast.error(err instanceof Error?err.message:"تعذر تسجيل الدخول"); }
    finally {setBusy(false);}
  };
  const sendRecovery=async()=>{if(!email.trim()){toast.error("أدخل البريد الإلكتروني أولاً");return}setRecoveryBusy(true);try{const redirectTo=`${window.location.origin}/reset-password`;await authRequest(`recover?redirect_to=${encodeURIComponent(redirectTo)}`,{email:email.trim()});toast.success("إذا كان البريد مسجلاً، ستصلك رسالة لاستعادة كلمة المرور. افحص البريد الوارد والرسائل غير المرغوبة.");}catch(err){toast.error(err instanceof Error?err.message:"تعذر إرسال رسالة الاستعادة")}finally{setRecoveryBusy(false)}};
  const logout=()=>{saveAdminSession(null);setSession(null);setProducts([]);setCategories([])};
  const saveProduct=async(e:React.FormEvent)=>{
    e.preventDefault(); if(!session)return;
    if(!form.name.trim()||!form.category_id||Number(form.price)<0){toast.error("أدخل اسم الصنف والتصنيف والسعر");return}
    setBusy(true);
    try{
      const payload={name:form.name.trim(),description:form.description.trim(),price:Number(form.price),category_id:form.category_id,image_url:form.image_url.trim()||null,is_available:form.is_available,price_options:form.price_options.split(",").map(x=>Number(x.trim())).filter(x=>Number.isFinite(x)&&x>0),sort_order:editing?products.find(x=>x.id===editing)?.sort_order??products.length:products.length};
      await dbRequest("restaurant_products"+(editing?"?id=eq."+editing:""),{method:editing?"PATCH":"POST",headers:{Prefer:"return=representation"},body:JSON.stringify(payload)},session.access_token);
      await load(session);setEditing(null);setForm({...blank,category_id:categories[0]?.id||""});toast.success("تم حفظ الصنف");
    }catch(err){toast.error(err instanceof Error?err.message:"تعذر الحفظ")}finally{setBusy(false)}
  };
  const edit=(p:Product)=>{setEditing(p.id);setForm({name:p.name,description:p.description||"",price:String(p.price),category_id:p.category_id||"",image_url:p.image_url||"",price_options:(p.price_options||[]).join(", "),is_available:p.is_available})};
  const deleteProduct=async(id:string)=>{if(!session||!confirm("متأكد من حذف هذا الصنف؟"))return;try{await dbRequest("restaurant_products?id=eq."+id,{method:"DELETE"},session.access_token);await load(session);toast.success("تم حذف الصنف")}catch(e){toast.error(e instanceof Error?e.message:"تعذر الحذف")}};
  const addCategory=async()=>{if(!session||!categoryName.trim())return;try{await dbRequest("restaurant_categories",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({name:categoryName.trim(),sort_order:categories.length,is_active:true})},session.access_token);setCategoryName("");await load(session);toast.success("تمت إضافة القسم")}catch(e){toast.error(e instanceof Error?e.message:"تعذر إضافة القسم")}};
  const toggleCategory=async(c:Category)=>{if(!session)return;try{await dbRequest("restaurant_categories?id=eq."+c.id,{method:"PATCH",body:JSON.stringify({is_active:!c.is_active})},session.access_token);await load(session)}catch(e){toast.error(e instanceof Error?e.message:"تعذر التعديل")}};
  const renameCategory=async(c:Category)=>{if(!session)return;const name=prompt("اسم القسم الجديد",c.name)?.trim();if(!name||name===c.name)return;try{await dbRequest("restaurant_categories?id=eq."+c.id,{method:"PATCH",body:JSON.stringify({name})},session.access_token);await load(session);toast.success("تم تعديل اسم القسم")}catch(e){toast.error(e instanceof Error?e.message:"تعذر تعديل القسم")}};
  const deleteCategory=async(c:Category)=>{if(!session)return;if(products.some(p=>p.category_id===c.id)){toast.error("انقل أصناف هذا القسم إلى قسم آخر أو احذفها أولاً");return}if(!confirm("حذف القسم «"+c.name+"»؟"))return;try{await dbRequest("restaurant_categories?id=eq."+c.id,{method:"DELETE"},session.access_token);await load(session);toast.success("تم حذف القسم")}catch(e){toast.error(e instanceof Error?e.message:"تعذر حذف القسم")}};
  const moveProduct=async(p:Product,dir:-1|1)=>{if(!session)return;const list=[...products].sort((x,y)=>x.sort_order-y.sort_order);const i=list.findIndex(x=>x.id===p.id);const j=i+dir;if(j<0||j>=list.length)return;const other=list[j];try{await Promise.all([dbRequest("restaurant_products?id=eq."+p.id,{method:"PATCH",body:JSON.stringify({sort_order:other.sort_order})},session.access_token),dbRequest("restaurant_products?id=eq."+other.id,{method:"PATCH",body:JSON.stringify({sort_order:p.sort_order})},session.access_token)]);await load(session)}catch(e){toast.error(e instanceof Error?e.message:"تعذر تغيير الترتيب")}};
  const moveCategory=async(c:Category,dir:-1|1)=>{if(!session)return;const list=[...categories].sort((x,y)=>x.sort_order-y.sort_order);const i=list.findIndex(x=>x.id===c.id);const j=i+dir;if(j<0||j>=list.length)return;const other=list[j];try{await Promise.all([dbRequest("restaurant_categories?id=eq."+c.id,{method:"PATCH",body:JSON.stringify({sort_order:other.sort_order})},session.access_token),dbRequest("restaurant_categories?id=eq."+other.id,{method:"PATCH",body:JSON.stringify({sort_order:c.sort_order})},session.access_token)]);await load(session)}catch(e){toast.error(e instanceof Error?e.message:"تعذر تغيير ترتيب الأقسام")}};
    const uploadImage=async(file?:File)=>{if(!session||!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){toast.error("اختر JPG أو PNG أو WebP بحجم أقل من 5 ميغابايت");return}setUploading(true);try{const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";const path=`menu/${crypto.randomUUID()}.${ext}`;const res=await fetch(`${SUPABASE_URL}/storage/v1/object/shawarma-menu/${path}`,{method:"POST",headers:{apikey:(await import("@/lib/supabase")).SUPABASE_ANON_KEY,Authorization:`Bearer ${session.access_token}`,"Content-Type":file.type,"x-upsert":"false"},body:file});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.message||"فشل رفع الصورة");setForm(v=>({...v,image_url:`${SUPABASE_URL}/storage/v1/object/public/shawarma-menu/${path}`}));toast.success("تم رفع الصورة")}catch(e){toast.error(e instanceof Error?e.message:"تعذر رفع الصورة")}finally{setUploading(false)}};

  return <div dir="rtl" className="min-h-screen bg-[#f7f4ef] text-stone-900">
    <header className="bg-[#24170f] text-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5"><div><p className="text-xs font-bold text-amber-300">شورما وبيتزا بلس ++</p><h1 className="text-2xl font-black">لوحة إدارة المنيو</h1></div>{session&&<Button variant="outline" onClick={logout} className="border-white/30 bg-white/10 text-white"><LogOut className="ml-2 h-4 w-4"/>خروج</Button>}</div></header>
    {!session?<main className="mx-auto max-w-md px-4 py-14"><form onSubmit={login} className="space-y-4 rounded-3xl bg-white p-6 shadow-xl"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-900"><LockKeyhole/></div><h2 className="text-center text-xl font-black">تسجيل دخول المدير</h2><p className="text-center text-sm text-stone-500">ادخل بيانات حساب Supabase المرتبط بصلاحية المالك.</p><label className="block text-sm font-bold">البريد الإلكتروني</label><Input type="email" value={email} onChange={e=>setEmail(e.target.value)} required dir="ltr"/><label className="block text-sm font-bold">كلمة المرور</label><Input type="password" value={password} onChange={e=>setPassword(e.target.value)} required dir="ltr"/><Button disabled={busy} className="h-12 w-full bg-[#2b1b12] font-black text-amber-300">{busy?"جارٍ التحقق...":"دخول لوحة الإدارة"}</Button><button type="button" disabled={recoveryBusy||busy} onClick={sendRecovery} className="w-full text-sm font-bold text-amber-800 underline disabled:opacity-50">{recoveryBusy?"جارٍ إرسال رابط الاستعادة...":"نسيت كلمة المرور؟ إرسال رابط استعادة"}</button><a href="/" className="block text-center text-sm text-amber-800">العودة للموقع</a></form></main>:
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-7 lg:grid-cols-[360px_1fr]">
      <section className="h-fit rounded-2xl bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-black">{editing?"تعديل صنف":"إضافة صنف جديد"}</h2><Button variant="ghost" size="icon" onClick={()=>load(session)}><RefreshCw className="h-4 w-4"/></Button></div>
        <form onSubmit={saveProduct} className="space-y-3"><Input placeholder="اسم الصنف" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} required/><select className="h-10 w-full rounded-md border bg-white px-3" value={form.category_id} onChange={e=>setForm(v=>({...v,category_id:e.target.value}))}><option value="">اختر القسم</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><Input type="number" min="0" step="0.01" placeholder="السعر بالشيكل" value={form.price} onChange={e=>setForm(v=>({...v,price:e.target.value}))}/><Input placeholder="أسعار متعددة مفصولة بفاصلة (اختياري)" value={form.price_options} onChange={e=>setForm(v=>({...v,price_options:e.target.value}))}/><Textarea placeholder="وصف الصنف (اختياري)" value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))}/><Input placeholder="رابط الصورة (اختياري)" value={form.image_url} onChange={e=>setForm(v=>({...v,image_url:e.target.value}))}/><label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-3 text-sm font-bold text-stone-600"><Upload className="h-4 w-4"/>{uploading?"جارٍ رفع الصورة":"رفع صورة من الكمبيوتر"}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e=>uploadImage(e.target.files?.[0])}/></label>{form.image_url&&<img src={form.image_url} className="h-32 w-full rounded-xl object-cover"/>}<label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.is_available} onChange={e=>setForm(v=>({...v,is_available:e.target.checked}))}/>الصنف متاح للطلب</label><div className="flex gap-2"><Button disabled={busy||uploading} className="flex-1 bg-[#2b1b12] text-amber-300"><Save className="ml-2 h-4 w-4"/>حفظ</Button>{editing&&<Button type="button" variant="outline" onClick={()=>{setEditing(null);setForm({...blank,category_id:categories[0]?.id||""})}}>إلغاء</Button>}</div></form>
        <div className="mt-7 border-t pt-5"><h3 className="mb-3 font-black">الأقسام</h3><div className="flex gap-2"><Input placeholder="اسم قسم جديد" value={categoryName} onChange={e=>setCategoryName(e.target.value)}/><Button onClick={addCategory} size="icon"><Plus/></Button></div><div className="mt-3 space-y-2">{categories.map(c=><div key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 p-2 text-sm"><span className="min-w-0 flex-1 truncate">{c.name}</span><div className="flex shrink-0 gap-2"><button aria-label="رفع القسم" onClick={()=>moveCategory(c,-1)}><ArrowUp className="h-3 w-3"/></button><button aria-label="خفض القسم" onClick={()=>moveCategory(c,1)}><ArrowDown className="h-3 w-3"/></button><button onClick={()=>renameCategory(c)} className="font-bold text-blue-700">تعديل</button><button onClick={()=>toggleCategory(c)} className={c.is_active?"text-emerald-700":"text-stone-400"}>{c.is_active?"ظاهر":"مخفي"}</button><button onClick={()=>deleteCategory(c)} className="font-bold text-red-700">حذف</button></div></div>)}</div></div>
      </section>
      <section><div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-xl font-black">أصناف المنيو</h2><p className="text-sm text-stone-500">{products.length} صنف محفوظ في قاعدة البيانات</p></div><Input className="max-w-xs" placeholder="ابحث عن صنف..." value={filter} onChange={e=>setFilter(e.target.value)}/></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{products.filter(p=>p.name.includes(filter)).map(p=><article key={p.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm"><div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-stone-100">{p.image_url?<img src={p.image_url} className="h-full w-full object-cover"/>:<ImageIcon className="text-stone-300"/>}</div><div className="min-w-0 flex-1"><h3 className="font-black">{p.name}</h3><p className="text-sm text-amber-800">{p.price} ₪ {p.price_options?.length?"+ خيارات":""}</p><p className="text-xs text-stone-500">{categories.find(c=>c.id===p.category_id)?.name||"بدون قسم"} · {p.is_available?"متاح":"غير متاح"}</p><div className="mt-2 flex items-center gap-2"><button aria-label="رفع الصنف" onClick={()=>moveProduct(p,-1)}><ArrowUp className="h-3 w-3"/></button><button aria-label="خفض الصنف" onClick={()=>moveProduct(p,1)}><ArrowDown className="h-3 w-3"/></button><button onClick={()=>edit(p)} className="text-xs font-bold text-blue-700">تعديل</button><button onClick={()=>deleteProduct(p.id)} className="text-xs font-bold text-red-700"><Trash2 className="inline h-3 w-3"/> حذف</button></div></div></article>)}</div></section>
    </main>}
    <footer className="py-8 text-center text-xs text-stone-400">لوحة الإدارة محمية بتسجيل الدخول وصلاحيات Supabase</footer>
  </div>;
}
