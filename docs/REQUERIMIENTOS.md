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

## Funcionalidades

### Refugio — Panel
- [x] Alta, edición y baja de gatitos, con **fotos**. *(local, sin backend)*
- [x] Cada gatito tiene una **tarjeta** (foto + datos clave) y una **ficha** con sus características.
- [x] Marcar la **urgencia** de cada gatito (adopción y/o tránsito).
- [x] **Vista de estados**: ver de un vistazo en qué estado está cada gatito.
- [ ] **Solicitudes de adopción/tránsito**: ver las recibidas y aceptarlas o rechazarlas.

### Adoptante / Tránsito
- [ ] Listado de gatitos **ordenado por prioridad de urgencia** (no cronológico).
- [ ] Ver la ficha completa de un gatito.
- [ ] Enviar una solicitud de adopción o de tránsito.

### Cuentas
- [x] Login con selección de rol (Usuario / Refugio) — *UI sin backend*.
- [ ] Registro (pantalla pendiente).
- [ ] Autenticación real.

## Ficha del gatito (propuesta inicial)
- Nombre, fotos
- Edad aproximada, sexo, tamaño
- Salud: castrado/a, vacunas, desparasitado/a, condiciones especiales
- Carácter / convivencia (con gatos, perros, niños)
- Historia / descripción
- Busca: adopción, tránsito o ambos
- Urgencia
- Estado

## Por definir
- ~~Niveles de urgencia~~ → los marca el refugio: Urgente / Media / Baja.
- **Estados del gatito** (propuesta: Disponible → En proceso → En tránsito → Adoptado).
- ~~Backend~~ → Supabase (pendiente crear proyecto).
- Datos extra que se piden al registrar un refugio.
