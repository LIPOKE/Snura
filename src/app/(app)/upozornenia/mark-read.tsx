"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "@/lib/actions/profile";

/** Po zobrazení stránky označí upozornenia ako prečítané (zvonček sa vynuluje). */
export function MarkRead() {
  useEffect(() => {
    const t = setTimeout(() => void markNotificationsRead(), 1500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
