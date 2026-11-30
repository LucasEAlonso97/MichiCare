// Aviso de errores con Sentry. Solo se activa si existe EXPO_PUBLIC_SENTRY_DSN (secreto de GitHub).
// No mandamos datos personales: ni mails, ni IPs, ni lo que la persona escribe.
import { Platform } from "react-native";
import * as Sentry from "@sentry/react";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
let started = false;

export function initErrorReporting() {
  if (started || !dsn || Platform.OS !== "web") return;
  started = true;
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    environment: typeof location !== "undefined" && location.hostname === "localhost" ? "local" : "web",
    tracesSampleRate: 0,
    beforeSend(event) {
      // Por las dudas, sacamos datos de la persona y textos de formularios
      delete event.user;
      if (event.request) delete event.request.cookies;
      return event;
    },
  });
}

/** Avisa un error a Sentry (si está activado). */
export function reportError(error: unknown, where?: string) {
  if (!started) return;
  Sentry.captureException(error, where ? { tags: { donde: where } } : undefined);
}

/** Avisa qué rol tiene la persona (sin id ni mail), para entender a quién le pasa. */
export function setErrorContext(role: string | null) {
  if (!started) return;
  Sentry.setTag("rol", role ?? "sin-cuenta");
}
