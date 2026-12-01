// Borra del Storage las fotos que ya no usa ningún michi ni seguimiento.
// La llama la base una vez por semana (run_photo_cleanup) con la clave x-push-secret.
// Freno de seguridad: si "sobra" más de la mitad de las fotos, no borra nada (sería un error, no limpieza).
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const { data: cfg } = await db.rpc("push_settings");
  const secret = (cfg as { hook_secret: string }[] | null)?.[0]?.hook_secret;
  if (!secret || req.headers.get("x-push-secret") !== secret) return json({ error: "unauthorized" }, 401);

  const { data, error } = await db.rpc("orphan_photos");
  if (error) return json({ error: error.message }, 500);
  const rows = (data ?? []) as { name: string; total: number }[];
  if (!rows.length) return json({ deleted: 0 });

  const total = Number(rows[0].total);
  if (total > 20 && rows.length > total / 2) {
    console.error(`limpieza frenada: ${rows.length} de ${total} fotos parecen sin uso`);
    return json({ deleted: 0, skipped: rows.length, reason: "demasiadas" });
  }

  let deleted = 0;
  const names = rows.map((r) => r.name);
  for (let i = 0; i < names.length; i += 100) {
    const chunk = names.slice(i, i + 100);
    const { data: removed, error: rmError } = await db.storage.from("cat-photos").remove(chunk);
    if (rmError) console.error("no se pudieron borrar", rmError.message);
    deleted += removed?.length ?? 0;
  }
  return json({ deleted });
});
