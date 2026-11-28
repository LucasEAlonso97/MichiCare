import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "Faltan EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY. Copiá .env.example a .env y completalo."
  );
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: Platform.OS === "web" ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // En la web, al volver desde un mail de Supabase (confirmación, etc.) toma la sesión del link.
    detectSessionInUrl: Platform.OS === "web",
  },
});

/** URL a la que vuelven los links de los mails de Supabase (solo web). */
export function authRedirectUrl(): string | undefined {
  if (Platform.OS !== "web" || typeof document === "undefined") return undefined;
  // document.baseURI respeta el <base href="/MichiCare/"> que pone el build de GitHub Pages.
  return document.baseURI;
}
