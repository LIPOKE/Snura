"use client";

import { useEffect, useState, useTransition } from "react";
import { FormMessage, type FormState } from "@/components/ui";
import { deletePushSubscription, savePushSubscription } from "@/lib/actions/profile";

function keyToBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type Support = "checking" | "ok" | "ios-home" | "unsupported" | "denied";

/** Zapnutie push notifikácií (pripomienky) na tomto zariadení. */
export function PushToggle() {
  const [support, setSupport] = useState<Support>("checking");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();
  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || !vapid) {
      setSupport(ios && !standalone ? "ios-home" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") setSupport("denied");
    else setSupport("ok");
    navigator.serviceWorker.getRegistration().then((reg) => reg?.pushManager.getSubscription()).then((sub) => setEndpoint(sub?.endpoint ?? null)).catch(() => {});
  }, [vapid]);

  const enable = () =>
    start(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setSupport(permission === "denied" ? "denied" : "ok");
          setState({ error: "Notifikácie neboli povolené." });
          return;
        }
        const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(vapid!) });
        const res = await savePushSubscription(sub.toJSON(), navigator.userAgent);
        setState(res);
        if (res?.ok) setEndpoint(sub.endpoint);
      } catch {
        setState({ error: "Notifikácie sa nepodarilo zapnúť. Skús to znova alebo v inom prehliadači." });
      }
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
      if (endpoint) setState(await deletePushSubscription(endpoint));
      setEndpoint(null);
    });

  return (
    <section className="card flex flex-col gap-3" aria-label="Notifikácie na mobile">
      <h2 className="h2">Notifikácie na mobile</h2>
      <p className="text-sm text-muted">Pripomienky (nepotvrdený termín, deň pred podujatím, cestovné, vyúčtovanie) ti prídu aj ako notifikácia.</p>
      {support === "ios-home" && (
        <p className="rounded-xl bg-papier px-3.5 py-3 text-sm">
          Na iPhone najprv pridaj Šnúru na plochu: v Safari ťukni na <strong>Zdieľať</strong> → <strong>Pridať na plochu</strong>, otvor ju z plochy a vráť sa sem.
        </p>
      )}
      {support === "unsupported" && <p className="text-sm text-muted">Tento prehliadač push notifikácie nepodporuje. Pripomienky uvidíš v zvončeku.</p>}
      {support === "denied" && <p className="text-sm text-muted">Notifikácie sú v prehliadači zakázané. Povoľ ich v nastaveniach stránky a skús znova.</p>}
      <FormMessage state={state} />
      {support === "ok" &&
        (endpoint ? (
          <button type="button" className="btn-outline" disabled={pending} onClick={disable}>Vypnúť na tomto zariadení</button>
        ) : (
          <button type="button" className="btn-accent" disabled={pending} onClick={enable}>Zapnúť notifikácie</button>
        ))}
    </section>
  );
}
