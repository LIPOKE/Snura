"use client";

import { useState, useTransition } from "react";
import { respondToEvent } from "@/lib/actions/events";
import type { ParticipantStatus } from "@/lib/roles";

/** Potvrdiť / Nemôžem. Pre manažéra potvrdzujúceho za člena je `forName` meno člena. */
export function RespondButtons({
  eventId,
  userId,
  current,
  forName,
  compact = false,
}: {
  eventId: string;
  userId: string;
  current: ParticipantStatus;
  forName?: string;
  compact?: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const send = (status: ParticipantStatus) =>
    start(async () => {
      const res = await respondToEvent(eventId, userId, status);
      setError(res?.error);
    });

  const size = compact ? "min-h-11 px-3 text-sm" : "";
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={pending || current === "odmietol"}
          onClick={() => send("odmietol")}
          className={`btn-outline ${size}`}
          aria-label={forName ? `Nemôže: ${forName}` : undefined}
        >
          {forName ? "Nemôže" : "Nemôžem"}
        </button>
        <button
          type="button"
          disabled={pending || current === "potvrdil"}
          onClick={() => send("potvrdil")}
          className={`btn-primary ${size}`}
          aria-label={forName ? `Potvrdiť za: ${forName}` : undefined}
        >
          {forName ? "Potvrdiť za člena" : "Potvrdiť termín"}
        </button>
      </div>
      {current !== "caka" && (
        <button type="button" disabled={pending} onClick={() => send("caka")} className="btn-ghost self-center text-sm">
          Vrátiť odpoveď
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-chyba">
          {error}
        </p>
      )}
    </div>
  );
}
