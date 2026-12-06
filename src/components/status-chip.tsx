import { EVENT_STATUS_LABEL, type EventStatus } from "@/lib/roles";

const STYLE: Record<EventStatus, string> = {
  navrh: "border-2 border-dashed border-[#B87414] bg-ziarovka-tint text-ziarovka-ink",
  potvrdene: "bg-kobalt text-white",
  zazmluvnene: "bg-noc text-papier",
  odohrane: "bg-papier-2 text-ink-2",
  vyuctovane: "bg-papier-2 text-ink-2",
  zrusene: "bg-red-50 text-chyba line-through",
};

export function StatusChip({ status }: { status: EventStatus }) {
  return <span className={`chip ${STYLE[status]}`}>{EVENT_STATUS_LABEL[status]}</span>;
}

/** Farby položiek v kalendári podľa stavu (legenda z návrhu). */
export const EVENT_BAR: Record<EventStatus, string> = {
  navrh: "border border-dashed border-[#B87414] bg-ziarovka-tint text-ziarovka-ink",
  potvrdene: "bg-kobalt text-white",
  zazmluvnene: "bg-noc text-papier",
  odohrane: "bg-noc-2 text-papier",
  vyuctovane: "bg-papier-2 text-ink-2",
  zrusene: "bg-papier-2 text-muted line-through",
};
