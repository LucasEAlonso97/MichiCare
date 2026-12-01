// Protección anti-robots (Cloudflare Turnstile). Casi siempre es invisible: solo pide un clic si duda.
// Se activa sola si existe EXPO_PUBLIC_TURNSTILE_SITE_KEY; sin la clave no muestra nada.
// Ojo: en Supabase (Authentication → Attack Protection) se activa DESPUÉS de publicar la app con la clave.
import { useEffect, useId, useRef } from "react";
import { Platform, View } from "react-native";

export const CAPTCHA_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const captchaEnabled = Platform.OS === "web" && !!CAPTCHA_SITE_KEY;

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
      s.onerror = () => {
        loading = null;
        reject(new Error("turnstile"));
      };
      document.head.appendChild(s);
    });
  return loading;
}

/**
 * Pone el control anti-robots y avisa el token con onToken ("" si venció).
 * Cada token sirve una sola vez: después de usarlo, cambiá `resetKey` para pedir otro.
 */
export function Captcha({ onToken, resetKey = 0 }: { onToken: (token: string) => void; resetKey?: number }) {
  const id = `captcha-${useId().replace(/:/g, "")}`;
  const widget = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  useEffect(() => {
    if (!captchaEnabled) return;
    let cancelled = false;
    loadTurnstile()
      .then((t) => {
        const el = document.getElementById(id);
        if (cancelled || !el) return;
        widget.current = t.render(el, {
          sitekey: CAPTCHA_SITE_KEY,
          language: "es",
          theme: "light",
          appearance: "interaction-only",
          callback: (token: string) => cb.current(token),
          "expired-callback": () => cb.current(""),
          "error-callback": () => cb.current(""),
        });
      })
      .catch(() => cb.current(""));
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [id]);

  useEffect(() => {
    if (resetKey && widget.current) {
      cb.current("");
      window.turnstile?.reset(widget.current);
    }
  }, [resetKey]);

  if (!captchaEnabled) return null;
  return <View nativeID={id} style={{ alignItems: "center" }} />;
}
