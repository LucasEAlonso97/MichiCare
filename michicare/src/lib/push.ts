// Notificaciones push en la web app: activar/desactivar en este celu o compu.
// En iPhone solo funcionan si MichiCare está agregada a la pantalla de inicio (iOS 16.4 o más nuevo).
import { Platform } from "react-native";
import { supabase } from "./supabase";

export type PushState = "unsupported" | "ios-install" | "denied" | "on" | "off";

const isBrowser = () => Platform.OS === "web" && typeof window !== "undefined" && typeof navigator !== "undefined";

function isIOS() {
  return isBrowser() && /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone() {
  return (
    isBrowser() &&
    (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
  );
}

function supported() {
  return isBrowser() && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 4000));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

export async function getPushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return "ios-install";
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function keyToBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function save(sub: PushSubscription) {
  const j = sub.toJSON();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: j.keys?.p256dh ?? "",
    p_auth: j.keys?.auth ?? "",
  });
  if (error) throw new Error(error.message);
}

/** Pide permiso, suscribe este navegador y lo guarda para la cuenta actual. */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return getPushState();
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  const reg = await registration();
  if (!reg) throw new Error("No se pudo preparar la app para avisos. Recargá la página y probá de nuevo.");
  const { data: key, error } = await supabase.rpc("push_public_key");
  if (error || !key) throw new Error("Las notificaciones todavía no están disponibles. Probá más tarde.");
  let sub = await reg.pushManager.getSubscription();
  if (!sub)
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key as string) });
  await save(sub);
  return "on";
}

/** Deja de recibir avisos en este navegador. */
export async function disablePush(): Promise<void> {
  if (!supported()) return;
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe().catch(() => {});
}

/** Al abrir la app con sesión: si este navegador ya tenía avisos activados, se vuelve a guardar (por si cambió). */
export async function refreshPush(): Promise<void> {
  try {
    if (!supported() || Notification.permission !== "granted") return;
    const reg = await registration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await save(sub);
  } catch {
    // sin drama: se reintenta la próxima vez
  }
}
