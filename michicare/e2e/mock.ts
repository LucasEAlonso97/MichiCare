// Supabase simulado para las pruebas de pantallas: responde las llamadas de la app con datos fijos.
import { Page, Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Role = "anon" | "shelter" | "user" | "admin" | "catsitter";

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
    fiv_felv: "negativo",
    personality: ["mimoso", "jugueton"],
    color: "Atigrada gris",
    special_needs: "",
    created_at: now,
    shelter,
    ...extra,
  };
}

export const CATS = [
  cat(1, "Pimienta", { urgency: "alta", looking_for: "transito", age_months: 2 }),
  cat(2, "Tom", { sex: "macho", age_months: 38, good_with_dogs: true, photos: [] }),
];

// Formulario propio del refugio
export const QUESTIONS = [
  { id: "q1", text: "¿Alquilás? ¿Te permiten mascotas?", kind: "texto", required: true, for: "ambos" },
  { id: "q2", text: "¿Aceptás una visita al hogar?", kind: "si_no", required: true, for: "adopcion" },
];

// Una solicitud recibida por el refugio
const REQUEST = {
  id: "r1",
  cat_id: "c1",
  user_id: "22222222-2222-2222-2222-222222222222",
  type: "transito",
  status: "pendiente",
  housing: "casa",
  has_other_pets: false,
  message: "Tengo un cuarto libre y trabajo desde casa",
  commitments: ["Poner redes"],
  answers: [{ question: "¿Alquilás? ¿Te permiten mascotas?", answer: "No, la casa es propia" }],
  created_at: now,
  cat: { id: "c1", name: "Pimienta", photos: [PHOTO], shelter_id: UID, status: "disponible", sex: "hembra" },
  applicant: { display_name: "Ana", city: "Palermo, CABA" },
};

// Catsitters verificados (búsqueda pública)
const SITTER_PHOTO = PHOTO;
export const SITTERS = [
  {
    user_id: "s1",
    display_name: "Sol Martínez",
    city: "Palermo, CABA",
    bio: "Amo los gatos y tengo dos. Mando fotos y videos en cada visita.",
    experience: "Voluntaria en un refugio desde 2019",
    photo_url: SITTER_PHOTO,
    zones: ["CABA"],
    services: ["visitas", "medicacion"],
    price_visit: 8000,
    price_night: null,
    price_notes: "Dos visitas por día con descuento",
    max_cats: 3,
    rating: 4.8,
    reviews: 2,
    since: now,
  },
  {
    user_id: "s2",
    display_name: "Martín López",
    city: "Lanús, GBA Sur",
    bio: "Tengo un cuarto preparado para alojar michis, con redes en todas las ventanas.",
    experience: "",
    photo_url: null,
    zones: ["Lanús, GBA Sur", "Avellaneda, GBA Sur"],
    services: ["alojamiento"],
    price_visit: null,
    price_night: 12000,
    price_notes: "",
    max_cats: 2,
    rating: null,
    reviews: 0,
    since: now,
  },
];
const SITTER_REVIEWS = [
  { id: "v1", rating: 5, comment: "Un amor, me mandaba fotos todos los días", created_at: now, request_id: "q0", client: { display_name: "Ana" } },
  { id: "v2", rating: 4.6, comment: "", created_at: now, request_id: "q9", client: { display_name: "Beto" } },
];
const in3 = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const past = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
const SITTER_REQUESTS = [
  {
    id: "q1",
    sitter_id: "s1",
    client_id: UID,
    service: "visitas",
    start_date: in3,
    end_date: in3,
    cats_count: 2,
    zone: "Palermo, CABA",
    message: "Me voy el finde largo, son dos michis tranquilos",
    status: "pendiente",
    created_at: now,
    sitter: { display_name: "Sol Martínez" },
    client: { display_name: "Lucía", city: "Palermo, CABA" },
  },
  {
    id: "q2",
    sitter_id: "s1",
    client_id: UID,
    service: "medicacion",
    start_date: past,
    end_date: past,
    cats_count: 1,
    zone: "Palermo, CABA",
    message: "Necesita insulina dos veces por día",
    status: "aceptada",
    created_at: now,
    sitter: { display_name: "Sol Martínez" },
    client: { display_name: "Lucía", city: "Palermo, CABA" },
  },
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
export type Calls = { url: string; method: string; body: string }[];

export async function mockSupabase(page: Page, role: Role): Promise<Calls> {
  const calls: Calls = [];
  const profileRole = role === "shelter" ? "shelter" : role === "catsitter" ? "catsitter" : "user";
  const json = (route: Route, body: unknown, status = 200, extra: Record<string, string> = {}) =>
    route.fulfill({ status, headers: { ...headers, ...extra }, body: JSON.stringify(body) });

  // Fuentes de Google: respuesta vacía (las pruebas no dependen de internet)
  // Anti-robots de Cloudflare simulado: siempre aprueba (las pruebas se compilan con la clave de prueba)
  await page.route("**/challenges.cloudflare.com/**", (r) =>
    r.fulfill({
      status: 200,
      headers: { "content-type": "text/javascript" },
      body: `window.turnstile = {
        render: function (el, o) { window.__ts = o; setTimeout(function () { o.callback("token-de-prueba"); }, 50); return "w1"; },
        reset: function () { var o = window.__ts; if (o) setTimeout(function () { o.callback("token-de-prueba"); }, 50); },
        remove: function () {}
      };`,
    })
  );
  await page.route("**/fonts.googleapis.com/**", (r) => r.fulfill({ status: 200, body: "", headers: { "content-type": "text/css" } }));

  await page.route("**/*.supabase.co/**", async (route) => {
    const url = route.request().url();
    const method = route.request().method();
    if (method === "OPTIONS") return route.fulfill({ status: 200, headers, body: "" });
    if (method !== "GET" && method !== "HEAD") calls.push({ url, method, body: route.request().postData() ?? "" });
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
    if (url.includes("/rpc/foster_homes_list"))
      return json(route, [
        {
          user_id: "f1",
          display_name: "Dani",
          city: "CABA",
          capacity: 2,
          duration: "meses",
          has_cats: true,
          has_dogs: false,
          has_kids: false,
          kittens: true,
          special_care: false,
          notes: "Tengo un cuarto libre",
          updated_at: now,
        },
      ]);
    if (url.includes("/rpc/invite_foster")) return json(route, null);
    if (url.includes("/rpc/search_catsitters")) {
      const body = route.request().postData() ?? "";
      const id = /"p_id":"([^"]+)"/.exec(body)?.[1];
      return json(route, id ? SITTERS.filter((x) => x.user_id === id) : SITTERS);
    }
    if (url.includes("/rpc/admin_catsitters"))
      return json(route, [
        {
          id: "s3",
          display_name: "Caro Gómez",
          city: "Caballito, CABA",
          bio: "Estudiante de veterinaria",
          verified: false,
          phone: "1155551234",
          instagram: "@caro.gatos",
          email: "caro@test.local",
          created_at: now,
          zones: ["Caballito, CABA"],
          services: ["visitas"],
          requests: 0,
          rating: null,
          open_reports: 0,
        },
      ]);
    if (url.includes("/rpc/admin_set_verified")) return json(route, null);
    if (url.includes("/rpc/push_public_key")) return json(route, "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U");
    if (url.includes("/rpc/")) return json(route, []);

    // Perfil público del refugio (getShelter pide las preguntas): siempre es un refugio
    if (url.includes("/rest/v1/profiles") && method === "GET" && url.includes("adoption_questions"))
      return json(route, {
        id: UID,
        role: "shelter",
        display_name: "Patitas Felices",
        city: "CABA",
        shelter_description: "Rescatamos michis en CABA.",
        shelter_needs: null,
        donation_alias: null,
        adoption_commitments: "Firmar el contrato en persona",
        adoption_questions: QUESTIONS,
        verified: true,
      });
    if (url.includes("/rest/v1/adoption_requests")) {
      if (method !== "GET") return json(route, null, 201);
      return json(route, /[?&]id=eq\./.test(url) ? REQUEST : [REQUEST]);
    }
    if (url.includes("/rest/v1/request_progress")) {
      if (method !== "GET") return json(route, null, 201);
      return json(route, [{ request_id: "r1", stage: "contactada" }]);
    }
    if (url.includes("/rest/v1/request_notes")) {
      if (method !== "GET") return json(route, null, 201);
      if (url.includes("author"))
        return json(route, [{ id: "n1", author_id: UID, body: "Hablamos por teléfono, muy buena onda", created_at: now, author: { display_name: "Patitas Felices" } }]);
      return json(route, [{ request_id: "r1" }]);
    }
    if (url.includes("/rest/v1/catsitter_profiles")) {
      if (method !== "GET") return json(route, null, 201);
      return json(route, {
        active: true,
        bio: "Amo los gatos y tengo dos. Mando fotos y videos en cada visita.",
        experience: "",
        photo_url: null,
        zones: ["CABA"],
        services: ["visitas"],
        price_visit: 8000,
        price_night: null,
        price_notes: "",
        max_cats: 3,
      });
    }
    if (url.includes("/rest/v1/sitter_requests")) {
      if (method !== "GET") return json(route, null, method === "POST" ? 201 : 200);
      return json(route, SITTER_REQUESTS);
    }
    if (url.includes("/rest/v1/sitter_reviews")) {
      if (method !== "GET") return json(route, null, 201);
      if (url.includes("select=request_id")) return json(route, []);
      return json(route, SITTER_REVIEWS);
    }
    if (url.includes("/rest/v1/profiles"))
      return json(route, {
        id: UID,
        role: profileRole,
        display_name: role === "shelter" ? "Patitas Felices" : role === "catsitter" ? "Sol Martínez" : "Lucía",
        city: "CABA",
        shelter_description: role === "shelter" ? "Rescatamos michis en CABA." : null,
        shelter_needs: null,
        donation_alias: null,
        adoption_commitments: "Firmar el contrato en persona",
        verified: true,
      });
    if (url.includes("/rest/v1/notifications")) {
      if (method === "HEAD") return route.fulfill({ status: 200, headers: { ...headers, "content-range": "0-0/0" }, body: "" });
      if (method !== "GET") return json(route, []);
      const n = (id: string, kind: string, title: string) => ({ id, kind, title, body: "", request_id: null, cat_id: "c1", read_at: null, created_at: now });
      return json(route, [
        n("n1", "cat_alert", "Nuevo michi urgente: Pimienta"),
        n("n2", "team_joined", "Vale se sumó al equipo"),
        n("n3", "un_tipo_nuevo", "Algo que la app todavía no conoce"),
      ]);
    }
    if (url.includes("/rest/v1/cat_alerts") || url.includes("/rest/v1/foster_homes")) {
      if (method === "GET") return json(route, null);
      return json(route, null, 201);
    }
    if (url.includes("/rest/v1/cats")) {
      const m = url.match(/id=eq\.(c\d)/);
      if (m) return json(route, CATS.find((c) => c.id === m[1]) ?? null);
      return json(route, CATS);
    }
    return json(route, []);
  });
  return calls;
}

/** Saltea la bienvenida e inicia sesión con la cuenta simulada. */
export async function login(page: Page) {
  await page.goto("auth/login");
  await page.getByPlaceholder("tu@email.com").fill("prueba@test.local");
  await page.getByPlaceholder("********").fill("123456");
  await page.getByText("Ingresar", { exact: true }).click();
  // Esperar a que la sesión quede guardada (la app sale del login) antes de que la prueba navegue a otra página
  await page.waitForURL((u) => !u.pathname.includes("/auth/login"), { timeout: 15_000 });
}
