import Link from "next/link";
import { formatDate, formatRange } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import { dayKey } from "@/lib/time";

export const metadata = { title: "Moje aktivity" };

export default async function ActivitiesPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("activities")
    .select("id, title, starts_at, ends_at")
    .gte("ends_at", new Date().toISOString())
    .order("starts_at")
    .limit(100);

  let lastDay = "";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <h1 className="h1">Moje aktivity</h1>
        <Link href="/aktivity/nova" className="btn-accent min-h-11 text-sm">+ Pridať</Link>
      </div>
      <p className="px-1 text-sm text-muted">Osobné položky (skúška, rádio…). Ostatní ich nevidia, manažér vidí len čas obsadenosti.</p>
      {(data ?? []).length === 0 && <p className="px-1 text-sm text-muted">Žiadne nadchádzajúce aktivity.</p>}
      {(data ?? []).map((a) => {
        const day = dayKey(a.starts_at);
        const header = day !== lastDay;
        lastDay = day;
        return (
          <div key={a.id} className="flex flex-col gap-2">
            {header && <h2 className="mt-2 px-1 text-sm font-semibold text-ink-2 first-letter:uppercase">{formatDate(a.starts_at)}</h2>}
            <Link href={`/aktivity/${a.id}`} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3">
              <span className="w-24 shrink-0 text-[13px] text-muted">{formatRange(a.starts_at, a.ends_at)}</span>
              <span className="h-7 w-1 shrink-0 rounded bg-[#D9480F]" />
              <span>{a.title}</span>
            </Link>
          </div>
        );
      })}
    </div>
  );
}
