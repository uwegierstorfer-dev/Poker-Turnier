"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription } from "@/app/(app)/profil/push-actions";

type State = "loading" | "unsupported" | "install" | "denied" | "off" | "on" | "error";
export type PushLabels = Record<"unsupported" | "install" | "denied" | "off" | "on" | "error" | "enable" | "disable", string>;

function keyToBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Push-Benachrichtigungen auf diesem Gerät ein- oder ausschalten. */
export function PushSwitch({ publicKey, labels }: { publicKey: string; labels: PushLabels }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const run = async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const standalone = window.matchMedia("(display-mode: standalone)").matches;
        return setState(ios && !standalone ? "install" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    };
    run().catch(() => setState("error"));
  }, []);

  const toggle = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const current = await reg.pushManager.getSubscription();
      if (state === "on") {
        if (current) {
          await removePushSubscription(current.endpoint);
          await current.unsubscribe();
        }
        setState("off");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
      const sub = current ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) }));
      const ok = await savePushSubscription(sub.toJSON(), navigator.userAgent);
      setState(ok ? "on" : "error");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  };

  if (state === "loading") return null;
  const canToggle = state === "on" || state === "off" || state === "error";
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span className={state === "on" ? "text-success" : "text-muted-foreground"}>{labels[state]}</span>
      {canToggle ? (
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 font-medium hover:bg-muted disabled:opacity-60"
        >
          {busy ? "…" : state === "on" ? labels.disable : labels.enable}
        </button>
      ) : null}
    </div>
  );
}
