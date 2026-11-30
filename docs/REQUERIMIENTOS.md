# MichiCare — Requerimientos

> Última actualización: 27/11/2026

## Visión

App que conecta **refugios** de gatos con **adoptantes y tránsitos**.
No es una vidriera: los gatitos se muestran **priorizados según la urgencia**
de adopción o tránsito, para que los casos más urgentes se vean primero.

## Roles

| Rol | Qué hace |
|---|---|
| **Refugio** | Carga y administra sus gatitos, gestiona solicitudes, sigue el estado de cada uno. |
| **Adoptante / Tránsito** | Explora gatitos (ordenados por urgencia), ve sus fichas y envía solicitudes. |

## Decisiones de diseño

- **Urgencia**: la marca el refugio a mano → Urgente / Media / Baja.
- **Orden del listado**: urgencia primero; a igual urgencia, el que lleva más tiempo publicado.
- **Sin filtro por edad**: a propósito. Filtrar por edad fomenta que se lleven solo cachorros
  y deja relegados a los adultos.
- **Refugios publican directo** al registrarse (sin aprobación) — se revisa post-MVP.
- **Sin confirmación de email** por ahora — se activa post-MVP.
- **Datos de contacto privados**: el teléfono/Instagram del refugio solo lo ve un adoptante
  cuando el refugio **acepta** su solicitud. El refugio ve los datos de quien le escribe.
- **Al aceptar una solicitud**, el gatito pasa automáticamente a **En proceso**; las demás
  solicitudes siguen pendientes.

## Funcionalidades

### Cuentas
- [x] Login (el rol sale de la cuenta, no hace falta elegirlo al entrar).
- [x] Registro de **Refugio**: email, contraseña, nombre del refugio, ciudad/zona, teléfono/WhatsApp, Instagram.
- [x] Registro de **Adoptante**: email, contraseña, nombre, ciudad/zona, teléfono/WhatsApp.
- [x] Autenticación real (Supabase).

### Refugio — Panel
- [x] Alta, edición y baja de gatitos, con **fotos**.
- [x] Cada gatito tiene una **tarjeta** (foto + datos clave) y una **ficha** con sus características.
- [x] Marcar la **urgencia** de cada gatito.
- [x] **Vista de estados**: contadores por estado, filtrables.
- [x] Persistencia en Supabase (DB + Storage para fotos).
- [x] **Solicitudes**: ver las recibidas (con datos del adoptante) y aceptarlas o rechazarlas.

### Adoptante / Tránsito
- [x] Listado de gatitos **ordenado por urgencia** (sin adoptados).
- [x] Filtros: **adopción / tránsito**, **zona / ciudad**, **convivencia** (gatos, perros, niños).
- [x] Ficha completa del gatito, con nombre y zona del refugio.
- [x] **Solicitud (formulario corto)**: tipo (adopción/tránsito), vivienda (casa/depto),
      si tiene otros animales, mensaje.
- [x] "Mis solicitudes": estado de cada una y contacto del refugio cuando es aceptada.

### Para todos
- [x] **Editar perfil**: nombre, zona, WhatsApp (+ Instagram y descripción para refugios).
- [x] **Notificaciones en la app** (🔔 con contador): nueva solicitud → refugio; aceptada/rechazada → adoptante.

### Diseño y difusión
- [x] Paleta **Hogar cálido** (terracota, crema, salvia, miel, cacao): cálida y cercana para refugios y adoptantes.
- [x] Tarjetas de michi con foto grande, urgencia destacada y rasgos con íconos.
- [x] **Historia de Instagram** (1080×1920) por michi: polaroid con foto, nombre, rasgos y llamado a la acción.
      Se comparte desde el celu (menú nativo) o se descarga.

- [x] **Página pública del refugio** (`/refugio/<id>`): descripción, michis que buscan hogar y adoptados. Link para la bio de Instagram.
- [x] Historia **"¡Fui adoptado!"** (fondo salvia) cuando el michi pasa a Adoptado.
- [x] **"Esperando hogar hace X días"** en las tarjetas (desde 7 días), para que no queden olvidados.

- [x] **Favoritos ❤️** para adoptantes (corazón en tarjeta y ficha, filtro "Favoritos").
- [x] **Cómo ayudar**: el refugio carga sus necesidades y su alias para donar; se ven en su página pública.
- [x] **Bienvenida** la primera vez: 3 pasos que explican cómo funciona.

### Cuidado y salud
- [x] **Libreta sanitaria**: vacunas, desparasitaciones, castración, controles (fecha + próxima dosis + notas).
      La cargan el refugio y, una vez adoptado, la familia. Actualiza sola los datos de salud de la ficha.
- [x] **Recordatorios**: tarea diaria (pg_cron, 9:00 AR) que avisa en la 🔔 14 días y 1 día antes de cada vencimiento.
- [x] **Seguimiento post-adopción**: a los 7, 30 y 90 días se le pide una foto al adoptante; el refugio la recibe
      y puede compartirla como historia **"Así está hoy"**.
- [x] Al pasar a Adoptado se registra automáticamente quién adoptó (la solicitud de adopción aceptada).
- [x] "Mis michis" en el inicio del adoptante.

### Confianza y ferias
- [x] **Recuperar contraseña** (link por mail → pantalla para elegir una nueva).
- [x] **Compromiso de adopción/tránsito**: checklist obligatorio antes de postularse (castración, redes, veterinario,
      no regalarlo, fotos de seguimiento). El refugio puede sumar puntos propios y ve lo que la persona aceptó.
- [x] **Ficha pública del michi** (`/michi/<id>`): se ve sin cuenta.
- [x] **Tarjeta imprimible con QR** (A6) para ferias de adopción: foto, nombre, rasgos y QR a la ficha pública.

### Diseño v2
- [x] **Panel del refugio rediseñado**: encabezado con resumen, accesos rápidos, "Necesita tu atención"
      (solicitudes, vacunas por vencer, fotos de seguimiento, michis que esperan hace mucho) y filtros por estado.
- [x] **Íconos dibujados** (Ionicons) en botones y menús en lugar de emojis.
- [x] **Fredoka** en los títulos (la misma letra de las historias).
- [x] **Fotos livianas**: se achican a 1280 px y se comprimen antes de subir.
- [x] **"Marcar como adoptado"** desde la solicitud aceptada (se registra a esa persona como adoptante).

### Listo para lanzar
- [x] **Inicio del adoptante renovado** (mismo estilo que el panel del refugio): encabezado, accesos rápidos,
      "Novedades" (solicitudes aceptadas, vacunas de sus michis, solicitudes pendientes) y filtros.
- [x] **Términos y Política de privacidad** (`/terminos`, `/privacidad`), aceptación obligatoria al registrarse
      (se guarda `profiles.terms_accepted_at`). ⚠️ Completar responsable y mail en `src/legal/info.ts` y revisar con abogado/a.
- [x] **Eliminar mi cuenta** desde Mi perfil: borra fotos del Storage y la cuenta con todos sus datos.

### Moderación
- [x] **Verificación de refugios**: los refugios nuevos quedan "en revisión"; sus michis no se ven hasta que un admin
      los aprueba. Insignia "Refugio verificado". Los que ya existían quedaron verificados.
- [x] **Denuncias**: "Denunciar" en la ficha del michi y en la página del refugio (venta, info falsa, maltrato, spam, otro).
- [x] **Panel de administración** (`/admin`, solo admins): aprobar/quitar verificación, ver contacto, revisar denuncias.
      Los admins reciben aviso por la 🔔 de refugios nuevos y denuncias. Admin actual: lucasealonso97@gmail.com.

### Para refugios reales
- [x] **Equipo del refugio**: la cuenta del refugio invita voluntarixs con un link (7 días, varias personas).
      Cada voluntarix usa su propia cuenta y puede cargar michis, responder solicitudes y completar la libreta.
      Solo la cuenta del refugio edita el perfil y maneja el equipo. Los avisos le llegan a todo el equipo.
- [x] **Visitas por michi**: visitas de la semana y cuántos la guardaron en favoritos (las del propio equipo no cuentan).
- [x] **Primeros pasos**: checklist en el panel (perfil, primer michi, fotos, cómo ayudar, compartir página, equipo).

### Llegar a más gente
- [x] **Avisos por zona**: cada persona elige zonas (las de los refugios; ninguna = todas), si busca adoptar/transitar,
      con quién convive (gatos, perros, chicos) y si quiere solo urgentes. Le llega un aviso a la campanita cuando un
      refugio **verificado** publica un michi que coincide, y cuando un michi pasa a urgente. Nunca al propio equipo.
- [x] **Hogares de tránsito**: la persona se ofrece (cuántos michis, por cuánto tiempo, qué hay en su casa, si puede con
      bebés o cuidados especiales). Solo los **refugios verificados** (y su equipo) ven la lista: nombre, zona y
      respuestas, **nunca el teléfono**. El refugio le manda un "pedido de tránsito" para un michi que busca tránsito;
      a la persona le llega un aviso y decide si se postula. Un pedido por michi y persona, máximo 30 por día por refugio.
      Se puede pausar o dar de baja. Acceso desde el inicio, la página pública del refugio y el panel ("Tránsitos").
- [x] **Edad en años y meses**: se carga como años + meses y se muestra "2 años y 4 meses".

## Ficha del gatito
- Nombre, fotos (hasta 6)
- Edad aproximada, sexo
- Salud: castrado/a, vacunas, desparasitado/a, notas
- Convivencia: con gatos, perros, niños
- Historia / descripción
- Busca: adopción, tránsito o ambos
- Urgencia y estado (Disponible → En proceso → En tránsito → Adoptado)

## Infraestructura
- App: Expo (React Native + TypeScript), Expo Router.
- **Web app (PWA)** publicada en GitHub Pages: https://lucasealonso97.github.io/MichiCare/ (si el repo se renombra a
  `michicare.github.io` dentro de una organización `michicare`, se publica sola en https://michicare.github.io/) — se instala desde el
  celu con "Agregar a pantalla de inicio". Se publica sola con cada push a `main` (`.github/workflows/deploy-web.yml`).
- Backend: Supabase — proyecto `michicare` (sa-east-1). Esquema en `supabase/migrations/`.

### Pruebas automáticas (`.github/workflows/tests.yml`)
Corren en cada PR y antes de cada publicación: si algo falla, el PR queda en rojo y la web **no se publica**.
- **Seguridad de la base** (`supabase/tests/database/`, pgTAP): levanta un Supabase vacío, aplica todas las migraciones
  y comprueba 59 reglas (ej: un adoptante no ve contactos ajenos, un voluntario no maneja el equipo, nadie se hace admin
  solo, las denuncias solo las ve el admin). Local: `supabase start` + `supabase test db`.
- **Pantallas** (`michicare/e2e/`, Playwright): 16 recorridos con Supabase simulado (bienvenida, registro con términos,
  ficha pública, panel con visitas, historia y tarjeta QR, compromisos obligatorios, accesos prohibidos,
  avisos por zona, tránsitos, edad, campanita).
  Local: build con `EXPO_BASE_URL=/MichiCare` y `npm run test:e2e`.

### Aviso de errores (Sentry)
- Si en GitHub existe el secreto `SENTRY_DSN`, la web avisa cada error a Sentry (plan gratis). Sin el secreto, no hace nada.
- No se manda nada personal: ni mail, ni id, ni IP; solo el tipo de cuenta (refugio/adoptante/sin cuenta).
- Si una pantalla se rompe, se ve "Uy, algo se rompió 🙀" con botón Reintentar, en vez de una pantalla en blanco.

## Post-MVP
- Borrar del Storage las fotos que se quitan de un gatito.
- Aprobación/verificación de refugios.
- Confirmación de email.
- Notificaciones **push** (con la app cerrada): requiere development build (no anda en Expo Go/Android).
  La tabla `notifications` ya existe; faltaría guardar el push token y enviar desde la base.
