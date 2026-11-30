// Envía un aviso de MichiCare como notificación push a los celus de la persona.
// La llama la base (trigger notifications_push) con { notification_id } y la clave x-push-secret.
// Las claves (VAPID y la del trigger) se leen de la parte privada de la base con push_settings();
// las VAPID las genera esta función la primera vez, así la clave privada nunca sale de Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "https://lucasealonso97.github.io/MichiCare/";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

type Settings = { hook_secret: string; vapid_public: string | null; vapid_private: string | null };
let settings: Settings | null = null;
async function getSettings(): Promise<Settings | null> {
  if (settings) return settings;
  const read = async () => ((await db.rpc("push_settings")).data as Settings[] | null)?.[0] ?? null;
  let s = await read();
  if (s && !s.vapid_public) {
    // Primera vez: la función crea sus claves y las guarda (si otra ejecución ganó, se usan esas)
    const k = webpush.generateVAPIDKeys();
    await db.rpc("push_init_vapid", { p_public: k.publicKey, p_private: k.privateKey });
    s = await read();
  }
  if (s?.vapid_public && s.vapid_private) {
    webpush.setVapidDetails(SUBJECT, s.vapid_public, s.vapid_private);
    settings = s;
  }
  return settings;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const cfg = await getSettings();
  if (!cfg) return json({ error: "push sin configurar" }, 503);
  if (req.headers.get("x-push-secret") !== cfg.hook_secret) return json({ error: "unauthorized" }, 401);

  const { notification_id } = await req.json().catch(() => ({}));
  if (typeof notification_id !== "string") return json({ error: "notification_id" }, 400);

  const { data: n } = await db
    .from("notifications")
    .select("id, user_id, title, body, read_at")
    .eq("id", notification_id)
    .maybeSingle();
  if (!n || n.read_at) return json({ sent: 0 });

  const { data: subs } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", n.user_id);
  const payload = JSON.stringify({ title: n.title, body: n.body, url: "notifications", tag: n.id });

  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 60 * 24,
          urgency: "normal",
        });
        sent++;
        await db.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("endpoint", s.endpoint);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // El celu ya no acepta avisos (desinstaló o sacó el permiso): lo borramos
        if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        else console.error("push falló", code, (e as Error).message);
      }
    })
  );
  return json({ sent });
});
