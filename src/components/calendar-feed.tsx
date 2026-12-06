"use client";

import { useState, useTransition } from "react";
import { FormMessage, type FormState } from "@/components/ui";
import { deleteCalendarFeed, rotateCalendarFeed } from "@/lib/actions/profile";

/** Odber potvrdených podujatí do Google/Apple kalendára cez tajný iCal odkaz. */
export function CalendarFeed({ active }: { active: boolean }) {
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();
  const url = state?.data?.url;
  return (
    <section className="card flex flex-col gap-3" aria-label="Odber kalendára">
      <h2 className="h2">Odber do kalendára</h2>
      <p className="text-sm text-muted">
        Potvrdené podujatia, na ktorých hráš, sa ti zobrazia v Google či Apple kalendári. Odkaz je tajný – nikomu ho neposielaj.
      </p>
      {active && !url && <p className="text-sm">Odber je zapnutý.</p>}
      {url && (
        <div className="flex flex-col gap-2">
          <input readOnly value={url} aria-label="Odkaz na odber" className="input text-xs" onFocus={(e) => e.currentTarget.select()} data-testid="feed-url" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-outline text-sm" onClick={() => navigator.clipboard?.writeText(url)}>Kopírovať</button>
            <a href={state?.data?.webcal} className="btn-outline text-sm">Otvoriť v kalendári</a>
          </div>
        </div>
      )}
      <FormMessage state={state} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={pending} className="btn-accent text-sm" onClick={() => start(async () => setState(await rotateCalendarFeed()))}>
          {active ? "Nový odkaz" : "Zapnúť odber"}
        </button>
        {active && (
          <button
            type="button"
            disabled={pending}
            className="btn-ghost text-sm"
            onClick={() => {
              if (confirm("Zrušiť odber? Kalendáre s týmto odkazom sa prestanú aktualizovať.")) start(async () => setState(await deleteCalendarFeed()));
            }}
          >
            Zrušiť odber
          </button>
        )}
      </div>
    </section>
  );
}
