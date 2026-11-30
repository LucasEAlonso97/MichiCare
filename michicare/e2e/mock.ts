// Supabase simulado para las pruebas de pantallas: responde las llamadas de la app con datos fijos.
import { Page, Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Role = "anon" | "shelter" | "user" | "admin";

const UID = "11111111-1111-1111-1111-111111111111";
const now = new Date(Date.now() - 10 * 86_400_000).toISOString();
export const PHOTO = "https://test.supabase.co/storage/v1/object/public/cat-photos/s1/michi.jpg";
const photoBytes = readFileSync(join(__dirname, "fixtures", "michi.jpg"));

const shelter = { id: UID, display_name: "Patitas Felices", city: "CABA", verified: true };

function cat(i: number, name: string, extra: Record<string, unknown> = {}) {
  return {
    id: `c${i}`,
    shelter_id: UID,
    adopter_id: null,
    adopted_at: null,
    name,
    photos: [PHOTO],
    age_months: 14,
    sex: "hembra",
    urgency: "media",
    status: "disponible",
    looking_for: "adopcion",
    neutered: true,
    vaccinated: true,
    dewormed: true,
    health_notes: "",
    good_with_cats: true,
    good_with_dogs: false,
    good_with_kids: true,
    description: "Muy mimosa y tranquila.",
    created_at: now,
    shelter,
    ...extra,
  };
}

export const CATS = [
  cat(1, "Pimienta", { urgency: "alta", looking_for: "transito", age_months: 2 }),
  cat(2, "Tom", { sex: "macho", age_months: 36, good_with_dogs: true, photos: [] }),
];

function jwt() {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: UID, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;
}

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "*",
  "Access-Control-Expose-Headers": "*",
  "content-type": "application/json",
};

/** Intercepta todas las llamadas a Supabase. `role` define con qué cuenta "entra" el login. */
export async function mockSupabase(page: Page, role: Role) {
  const profileRole = role === "shelter" ? "shelter" : "user";
  const json = (route: Route, body: unknown, status = 200, extra: Record<string, string> = {}) =>
    route.fulfill({ status, headers: { ...headers, ...extra }, body: JSON.stringify(body) });

  // Fuentes de Google: respuesta vacía (las pruebas no dependen de internet)
  await page.route("**/fonts.googleapis.com/**", (r) => r.fulfill({ status: 200, body: "", headers: { "content-type": "text/css" } }));

  await page.route("**/*.supabase.co/**", async (route) => {
    const url = route.request().url();
    const method = route.request().method();
    if (method === "OPTIONS") return route.fulfill({ status: 200, headers, body: "" });
    if (url.includes("michi.jpg")) return route.fulfill({ status: 200, headers: { ...headers, "content-type": "image/jpeg" }, body: photoBytes });

    if (url.includes("/auth/v1/token"))
      return json(route, {
        access_token: jwt(),
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "r",
        user: { id: UID, email: "prueba@test.local", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: now },
      });
    if (url.includes("/auth/v1/")) return json(route, {});

    if (url.includes("/rpc/is_admin")) return json(route, role === "admin");
    if (url.includes("/rpc/register_cat_view")) return json(route, null);
    if (url.includes("/rpc/shelter_cat_stats")) return json(route, [{ cat_id: "c1", views_7d: 45, views_total: 90, favorites: 6 }]);
    if (url.includes("/rpc/shelter_team")) return json(route, []);
    if (url.includes("/rpc/")) return json(route, []);

    if (url.includes("/rest/v1/profiles"))
      return json(route, {
        id: UID,
        role: profileRole,
        display_name: role === "shelter" ? "Patitas Felices" : "Lucía",
        city: "CABA",
        shelter_description: role === "shelter" ? "Rescatamos michis en CABA." : null,
        shelter_needs: null,
        donation_alias: null,
        adoption_commitments: "Firmar el contrato en persona",
        verified: true,
      });
    if (url.includes("/rest/v1/notifications")) {
      if (method === "HEAD") return route.fulfill({ status: 200, headers: { ...headers, "content-range": "0-0/0" }, body: "" });
      return json(route, []);
    }
    if (url.includes("/rest/v1/cats")) {
      const m = url.match(/id=eq\.(c\d)/);
      if (m) return json(route, CATS.find((c) => c.id === m[1]) ?? null);
      return json(route, CATS);
    }
    return json(route, []);
  });
}

/** Saltea la bienvenida e inicia sesión con la cuenta simulada. */
export async function login(page: Page) {
  await page.goto("auth/login");
  await page.getByPlaceholder("tu@email.com").fill("prueba@test.local");
  await page.getByPlaceholder("********").fill("123456");
  await page.getByText("Ingresar", { exact: true }).click();
}
