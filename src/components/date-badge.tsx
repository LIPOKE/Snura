import { TZDate } from "@date-fns/tz";
import { TZ } from "@/lib/time";

const MON = ["JAN", "FEB", "MAR", "APR", "MÁJ", "JÚN", "JÚL", "AUG", "SEP", "OKT", "NOV", "DEC"];

export function DateBadge({ iso }: { iso: string }) {
  const d = new TZDate(new Date(iso).getTime(), TZ);
  return (
    <div className="flex h-[70px] w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-noc text-papier" aria-hidden="true">
      <span className="text-xs font-semibold text-ziarovka">{MON[d.getMonth()]}</span>
      <span className="font-display text-[28px] leading-none font-bold">{d.getDate()}</span>
    </div>
  );
}
