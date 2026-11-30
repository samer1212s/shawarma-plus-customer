import type { TicketRow } from "@/lib/printer/ticket";

// On-screen paper preview of exactly what the kitchen ticket contains.
export function TicketPreview({ rows }: { rows: TicketRow[] }) {
  return (
    <div className="mx-auto w-full max-w-[320px] rounded-sm bg-foreground p-4 font-mono text-background shadow-glow" dir="rtl">
      {rows.map((r, i) => {
        switch (r.kind) {
          case "title": return <p key={i} className="text-center text-lg font-extrabold">{r.text}</p>;
          case "big": return <p key={i} className="my-1 text-center text-2xl font-black">{r.text}</p>;
          case "text": return <p key={i} className="text-center text-xs">{r.text}</p>;
          case "item": return <div key={i} className="mt-2 grid grid-cols-[minmax(0,1fr)_2rem_auto] gap-2 text-sm font-bold"><span>{r.name}</span><span className="text-center">{r.qty}</span><span dir="ltr">{r.total.toFixed(2)} ₪</span></div>;
          case "note": return <p key={i} className="pe-2 ps-5 text-sm">{r.text}</p>;
          case "rule": return <hr key={i} className="my-2 border-dashed border-background/60" />;
        }
      })}
    </div>
  );
}
