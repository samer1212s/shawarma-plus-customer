import { Link } from "@tanstack/react-router";
import { ClipboardList, Printer, SquarePen, UtensilsCrossed } from "lucide-react";
import { useAppState } from "@/lib/store";
import { cartCount } from "@/lib/order-logic";

const tabs = [
  { to: "/", label: "طلب جديد", icon: UtensilsCrossed },
  { to: "/orders", label: "الطلبات", icon: ClipboardList },
  { to: "/menu", label: "القائمة", icon: SquarePen },
  { to: "/printer", label: "الطابعة", icon: Printer },
] as const;

export function BottomNav() {
  const count = useAppState((s) => cartCount(s.cart));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md print:hidden">
      <div className="mx-auto grid max-w-3xl grid-cols-4">
        {tabs.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold text-muted-foreground transition-colors data-[status=active]:text-gold"
          >
            <Icon className="size-6" />
            {label}
            {to === "/" && count > 0 && (
              <span className="absolute top-2 left-1/2 -translate-x-5 rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">{count}</span>
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}
