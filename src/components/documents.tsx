import { formatCents, formatShortDate } from "@/lib/format";

export type DocRow = {
  id: string;
  name: string;
  type: "zmluva" | "podklad_faktura";
  role: string;
  fileName: string;
  totalCents: number;
  createdAt: string;
  url: string | null;
  groupName?: string;
};

export const DOC_TYPE_LABEL = { zmluva: "Zmluva", podklad_faktura: "Podklad k faktúre" } as const;
const ROLE = { mesacne: "mesačná", hudobnik: "hudobník", host: "hosť" } as Record<string, string>;

export function DocumentLinks({ rows, showName }: { rows: DocRow[]; showName: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((d) => (
        <li key={d.id} className="card flex items-center justify-between gap-3 py-3" aria-label={`Dokument ${d.fileName}`}>
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold">
              {DOC_TYPE_LABEL[d.type]}
              {showName ? ` · ${d.name}` : ""}
            </span>
            <span className="truncate text-xs text-muted">
              {[d.groupName, ROLE[d.role], formatCents(d.totalCents), formatShortDate(d.createdAt)].filter(Boolean).join(" · ")}
            </span>
          </span>
          {d.url ? (
            <a href={d.url} className="btn-outline min-h-10 shrink-0 px-3 text-sm" download={d.fileName}>
              Stiahnuť
            </a>
          ) : (
            <span className="text-xs text-muted">súbor chýba</span>
          )}
        </li>
      ))}
    </ul>
  );
}
