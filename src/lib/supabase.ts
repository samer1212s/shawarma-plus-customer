export const SUPABASE_URL = "https://sifaexgbtwkffkticlcx.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpZmFleGdidHdrZmZrdGljbGN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4Mjg5MjAsImV4cCI6MjEwMjQwNDkyMH0.WUcyF4HAf7_cUtElFl1U3n4RvKhfn6HM2XuSGh5BsWk";
const SESSION_KEY = "shawarma-admin-session-v1";
export type AdminSession = { access_token: string; refresh_token: string; expires_at?: number | undefined; user: { id: string; email: string } };
export function readAdminSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try { const value = localStorage.getItem(SESSION_KEY); return value ? JSON.parse(value) as AdminSession : null; } catch { return null; }
}
export function saveAdminSession(session: AdminSession | null) {
  if (typeof window === "undefined") return;
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY);
}
export async function authRequest(path: string, body?: unknown, token?: string) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: "POST", headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body ?? {}) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || "تعذر تسجيل الدخول");
  return data;
}
export async function dbRequest(path: string, options: RequestInit = {}, token?: string) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`, "Content-Type": "application/json", ...(options.headers || {}) } });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || data?.details || data?.hint || "تعذر حفظ البيانات");
  return data;
}
export async function refreshAdminSession(session: AdminSession) {
  if (!session.refresh_token) throw new Error("انتهت الجلسة، سجّل الدخول من جديد");
  const data = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
  const next = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: data.expires_at, user: data.user };
  saveAdminSession(next);
  return next as AdminSession;
}
export async function managerSession() {
  let session = readAdminSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at * 1000 < Date.now() + 30000) session = await refreshAdminSession(session);
  const staff = await dbRequest("restaurant_staff?select=role,active&user_id=eq." + encodeURIComponent(session.user.id) + "&limit=1", {}, session.access_token);
  if (!staff?.[0]?.active || !["owner", "manager"].includes(staff[0].role)) {
    saveAdminSession(null);
    throw new Error("هذا الحساب لا يملك صلاحية إدارة المطعم");
  }
  return session;
}
export async function publicMenu() {
  const [categories, products] = await Promise.all([
    dbRequest("restaurant_categories?select=id,name,sort_order,is_active&is_active=eq.true&order=sort_order.asc"),
    dbRequest("restaurant_products?select=id,category_id,name,description,price,image_url,is_available,sort_order,price_options&is_available=eq.true&order=sort_order.asc"),
  ]);
  return { categories, products };
}
