# Antes de lanzar: lo que se configura a mano

Lo del código ya está hecho. Esto son cuentas y claves que tiene que cargar el dueño del proyecto.

## 1. Mails (imprescindible)

Sin un servidor de mail propio, Supabase **solo manda mails a los miembros del equipo del proyecto** (y como
mucho 2 por hora). Una persona de afuera no recibe el mail para confirmar la cuenta ni el de "olvidé mi contraseña".

### Mientras tanto (5 minutos, gratis)
Supabase → **Authentication → Sign In / Providers → Email** → desactivar **Confirm email** → Save.
Así la gente se registra y entra sin esperar un mail. "Olvidé mi contraseña" sigue necesitando mail
(hasta hacer lo de abajo, escribinos y la cambiamos a mano).

### La solución de verdad: dominio propio + Resend
Los servicios de mail (Resend, Brevo, etc.) **no dejan mandar mails a cualquiera sin un dominio propio**, y mandar
"desde un Gmail" termina en spam. Con un dominio, además, la página puede quedar en esa dirección
(ej: `michicare.com.ar` en vez de `lucasealonso97.github.io/MichiCare`).

1. **Comprar el dominio**: `michicare.com.ar` en [NIC Argentina](https://nic.ar) (con clave fiscal) o un `.com`
   en Cloudflare. Es un pago por año.
2. **Resend** ([resend.com](https://resend.com), plan gratis): *Domains → Add domain* → copiar los registros DNS
   que muestra en el panel del dominio → *Verify*.
3. Resend → *API Keys → Create* (permiso **Sending access**). Copiala.
4. Supabase → **Authentication → Emails → SMTP Settings** → *Enable custom SMTP*:
   - Sender email: `hola@michicare.com.ar` (o el que quieras de tu dominio) · Sender name: `MichiCare`
   - Host: `smtp.resend.com` · Port: `465` · Username: `resend` · Password: la API key del paso 3
5. Supabase → **Authentication → Rate Limits** → subir "emails por hora" (ej: 100).
6. Volver a activar **Confirm email** (paso de "mientras tanto").

### Mails en español (se puede hacer ya)
Supabase → **Authentication → Emails → Templates**. En cada uno, pegar el asunto y el HTML de `supabase/templates/`:

| Plantilla | Asunto | Archivo |
|---|---|---|
| Confirm signup | Confirmá tu cuenta de MichiCare 🐾 | `confirmar.html` |
| Reset password | Elegí una contraseña nueva para MichiCare | `recuperar.html` |
| Change email address | Confirmá tu nuevo correo en MichiCare | `cambio-mail.html` |
| Magic link | Tu link para entrar a MichiCare | `magic-link.html` |

> Supabase solo respeta las plantillas propias cuando hay SMTP propio (paso 4).

## 2. Anti-robots (Cloudflare Turnstile, gratis)

Frena cuentas falsas y que usen el registro para mandar mails basura. Casi siempre es invisible.
**El orden importa** (si se activa primero en Supabase, nadie puede entrar hasta publicar la app con la clave):

1. [Cloudflare](https://dash.cloudflare.com) → **Turnstile → Add widget**: nombre `MichiCare`, dominio
   `lucasealonso97.github.io` (y el propio si lo comprás), modo **Managed**. Te da una *Site key* y una *Secret key*.
2. GitHub → el repo → **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**:
   `TURNSTILE_SITE_KEY` = la *Site key*.
3. Publicar: **Actions → Publicar web app → Run workflow** (o mergear cualquier PR). Esperar que termine.
4. Supabase → **Authentication → Attack Protection** → *Enable Captcha protection* → **Turnstile** →
   pegar la *Secret key* → Save.

## 3. Copias de seguridad
Ver [BACKUPS.md](BACKUPS.md): dos secretos en GitHub (`SUPABASE_DB_URL` y `BACKUP_PASSPHRASE`).

## 4. Mail de contacto legal
En `michicare/src/legal/info.ts` (campo `contacto`) va el mail donde la gente pide ver, corregir o borrar sus datos
(lo exige la Ley 25.326). Hoy dice `COMPLETAR-...` y se ve en la página.

## 5. Aviso de errores (opcional)
Cuenta gratis en [sentry.io](https://sentry.io) → proyecto React → copiar el DSN → GitHub → Secrets →
`SENTRY_DSN`.
