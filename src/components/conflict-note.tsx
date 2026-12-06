/** Upozornenie na kolíziu termínu (návrh, detail podujatia, potvrdzovanie). */
export function ConflictNote({ title, lines, label = "Kolízie termínu" }: { title: string; lines: string[]; label?: string }) {
  if (lines.length === 0) return null;
  return (
    <div role="status" aria-label={label} className="card flex flex-col gap-1 border-ziarovka bg-ziarovka-tint text-sm text-ziarovka-ink">
      <p className="font-semibold">{title}</p>
      <ul className="flex flex-col gap-0.5">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </div>
  );
}
