import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/reset-password")({ component: ResetPasswordPage });

function ResetPasswordPage() {
  const [accessToken, setAccessToken] = useState("");
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadRecovery = async () => {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const params = new URLSearchParams(window.location.search);
      const queryError = params.get("error_description") || params.get("error");
      if (queryError) {
        if (!cancelled) setError(params.get("error_code") === "otp_expired" || queryError.toLowerCase().includes("expired")
          ? "انتهت صلاحية رابط الاستعادة. ارجع إلى لوحة الإدارة واطلب رابطاً جديداً."
          : queryError);
        return;
      }

      // Supabase may return recovery credentials in the URL hash or query string.
      const token = hash.get("access_token") || params.get("access_token");
      const type = hash.get("type") || params.get("type");
      if (token && type === "recovery") {
        if (!cancelled) {
          setAccessToken(token);
          setReady(true);
          window.history.replaceState({}, document.title, window.location.pathname);
        }
        return;
      }

      // Also support email templates that redirect with token_hash instead of a session hash.
      const tokenHash = params.get("token_hash");
      if (tokenHash && (params.get("type") === "recovery" || !params.get("type"))) {
        try {
          const response = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
            method: "POST",
            headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ token_hash: tokenHash, type: "recovery" }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok || !data.access_token) throw new Error(data.msg || data.message || "رابط الاستعادة غير صالح أو انتهت صلاحيته");
          if (!cancelled) {
            setAccessToken(data.access_token);
            setReady(true);
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          return;
        } catch (err) {
          if (!cancelled) setError(err instanceof Error ? err.message : "تعذر التحقق من رابط الاستعادة");
          return;
        }
      }

      if (!cancelled) setError("لم يصل رمز الاستعادة إلى صفحة تغيير كلمة المرور. اطلب رابطاً جديداً، وتأكد من إضافة رابط /reset-password إلى Redirect URLs في Supabase.");
    };
    void loadRecovery();
    return () => { cancelled = true; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 8) { setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل."); return; }
    if (password !== confirmPassword) { setError("كلمتا المرور غير متطابقتين."); return; }
    setBusy(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: "PUT",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.msg || data.message || data.error_description || "تعذر تحديث كلمة المرور");
      setMessage("تم تحديث كلمة المرور بنجاح. يمكنك الآن الدخول إلى لوحة الإدارة.");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث كلمة المرور. اطلب رابط استعادة جديداً.");
    } finally { setBusy(false); }
  };

  return <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#f7f4ef] px-4 py-12 text-stone-900">
    <section className="w-full max-w-md space-y-5 rounded-3xl bg-white p-7 shadow-xl">
      <div className="text-center"><p className="text-sm font-bold text-amber-800">شورما وبيتزا بلس ++</p><h1 className="mt-2 text-2xl font-black">تعيين كلمة مرور جديدة</h1><p className="mt-2 text-sm text-stone-500">اكتب كلمة المرور الجديدة لحساب إدارة المطعم.</p></div>
      {ready && !message && <form onSubmit={submit} className="space-y-4">
        <label className="block space-y-2 text-sm font-bold">كلمة المرور الجديدة<Input type="password" minLength={8} autoComplete="new-password" required value={password} onChange={e=>setPassword(e.target.value)} dir="ltr"/></label>
        <label className="block space-y-2 text-sm font-bold">تأكيد كلمة المرور<Input type="password" minLength={8} autoComplete="new-password" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} dir="ltr"/></label>
        <Button disabled={busy} className="h-12 w-full bg-[#2b1b12] font-black text-amber-300">{busy?"جارٍ تحديث كلمة المرور...":"حفظ كلمة المرور الجديدة"}</Button>
      </form>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      <Link to="/admin" className="block text-center text-sm font-bold text-amber-800 underline">العودة إلى تسجيل دخول الإدارة</Link>
    </section>
  </main>;
}
