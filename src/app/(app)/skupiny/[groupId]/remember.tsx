"use client";

import { useEffect } from "react";

/** Zapamätá si poslednú skupinu, aby „Kalendár“ v menu otvoril práve ju. */
export function RememberGroup({ groupId }: { groupId: string }) {
  useEffect(() => {
    document.cookie = `snura_group=${groupId}; path=/; max-age=31536000; samesite=lax`;
  }, [groupId]);
  return null;
}
