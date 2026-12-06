"use client";

import { useState, useTransition } from "react";
import { markOutboxSent } from "@/lib/actions/money";
import { mailtoHref } from "@/lib/mail";

type Mail = {
  id: string; name: string; to: string; subject: string; body: string; created: string; sent: string | null;
  attachments: { name: string; url: string | null }[];
};

export function OutboxItem({ groupId, mail }: { groupId: string; mail: Mail }) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <article className="card flex flex-col gap-3" aria-label={`E-mail pre ${mail.name}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="font-semibold">{mail.name}</span>
          <span className="truncate text-sm text-muted">{mail.to}</span>
        </div>
        <span className="shrink-0 text-xs text-muted">{mail.sent ? `odoslané ${mail.sent}` : mail.created}</span>
      </div>
      <p className="text-sm font-semibold">{mail.subject}</p>
      <pre className="rounded-xl bg-papier p-3 font-sans text-sm whitespace-pre-wrap">{mail.body}</pre>
      {mail.attachments.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Prílohy">
          {mail.attachments.map((a) => (
            <li key={a.name}>
              {a.url ? (
                <a href={a.url} download={a.name} className="text-sm font-medium text-kobalt underline">📎 {a.name}</a>
              ) : (
                <span className="text-sm text-muted">📎 {a.name} (súbor chýba)</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        <a href={mailtoHref(mail.to, mail.subject, mail.body)} className="btn-outline text-sm">Otvoriť v e-maile</a>
        <button
          type="button"
          className="btn-outline text-sm"
          onClick={async () => {
            await navigator.clipboard?.writeText(`${mail.subject}\n\n${mail.body}`);
            setCopied(true);
          }}
        >
          {copied ? "Skopírované" : "Kopírovať text"}
        </button>
      </div>
      <button
        type="button"
        disabled={pending}
        className={mail.sent ? "btn-ghost text-sm" : "btn-accent text-sm"}
        onClick={() => start(async () => setError((await markOutboxSent(groupId, mail.id, !mail.sent))?.error))}
      >
        {mail.sent ? "Vrátiť medzi neodoslané" : "Označiť ako odoslané"}
      </button>
      {error && <p role="alert" className="text-sm text-chyba">{error}</p>}
    </article>
  );
}
