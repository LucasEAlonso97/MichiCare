import { Platform } from "react-native";

const PUBLIC_APP_URL = "https://lucasealonso97.github.io/MichiCare/";

/** URL base de la web app (la real en producción; la local cuando se prueba). */
export function appBaseUrl(): string {
  if (Platform.OS === "web" && typeof document !== "undefined") return document.baseURI;
  return PUBLIC_APP_URL;
}

/** Link público de un michi (se ve sin cuenta). */
export function michiUrl(catId: string): string {
  return new URL(`michi/${catId}`, appBaseUrl()).href;
}

/** Link público al perfil de un catsitter (para compartir). */
export function sitterUrl(sitterId: string): string {
  return new URL(`catsitters/${sitterId}`, appBaseUrl()).href;
}
