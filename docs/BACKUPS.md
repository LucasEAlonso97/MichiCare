# Copias de seguridad de MichiCare

Todos los lunes a la madrugada, GitHub guarda una copia **cifrada** de los datos
(`.github/workflows/backup.yml`). Cada copia queda 90 días en
**Actions → Copia de seguridad → (una ejecución) → Artifacts**.

Qué incluye: michis, solicitudes, perfiles, contactos, libreta de salud, seguimientos, avisos, tránsitos,
equipo, notificaciones, configuración privada y las cuentas (`auth.users`, `auth.identities`).
Qué **no** incluye: las fotos en sí (quedan en Supabase Storage; la copia guarda la lista de nombres).

## Activarla (una sola vez)

1. **Conexión a la base:** en Supabase → tu proyecto → botón **Connect** → pestaña **Connection string** →
   **Session pooler**. Copiá la dirección y reemplazá `[YOUR-PASSWORD]` por la contraseña de la base
   (si no la tenés: Project Settings → Database → *Reset database password*).
2. **Frase secreta:** inventá una frase larga (ej: cuatro palabras al azar) y **guardala en un lugar seguro**
   (gestor de contraseñas). Sin ella las copias no se pueden abrir: ni vos, ni nadie.
3. En GitHub → el repo → **Settings → Secrets and variables → Actions → New repository secret**, creá:
   - `SUPABASE_DB_URL` = la dirección del paso 1
   - `BACKUP_PASSPHRASE` = la frase del paso 2
4. Probala: **Actions → Copia de seguridad → Run workflow**. Tiene que terminar en verde y dejar un archivo.

## Restaurar

1. Bajá el archivo `michicare-AAAA-MM-DD.tar.gz.gpg` del artifact (viene dentro de un .zip).
2. Abrilo:
   ```
   gpg --decrypt michicare-AAAA-MM-DD.tar.gz.gpg | tar xz
   ```
   (pide la frase secreta) → queda la carpeta `copia/` con `datos.sql`, `cuentas.sql` y `fotos.txt`.
3. En un proyecto de Supabase **nuevo y vacío**: aplicá las migraciones (`supabase db push`) y después:
   ```
   psql "$NUEVA_DB_URL" -c "set session_replication_role = replica" -f copia/cuentas.sql
   psql "$NUEVA_DB_URL" -c "set session_replication_role = replica" -f copia/datos.sql
   ```
   (`replica` evita que se disparen avisos y triggers mientras se cargan los datos).
4. Volvé a desplegar las funciones (`supabase functions deploy send-push clean-photos`) y cargá
   `private.push_config` con la dirección nueva de `send-push` (la clave y las VAPID vienen en la copia).
