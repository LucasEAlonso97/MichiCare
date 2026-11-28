# MichiCare
La App definitiva para el cuidado y salud de tu gato. Construida por desarrolladores apasionados por los michis, diseñada para ser la herramienta clave entre dueños y cuidadores.

## Cómo correrlo

```bash
cd michicare
cp .env.example .env   # URL y publishable key del proyecto Supabase
npm install
npx expo start         # escaneá el QR con Expo Go, o tocá "w" para web
```

- Web app: https://lucasealonso97.github.io/MichiCare/ (se publica sola al pushear a `main`; build local: `npm run build:web`)
- Requerimientos y decisiones: [`docs/REQUERIMIENTOS.md`](docs/REQUERIMIENTOS.md)
- Esquema de la base: [`supabase/migrations/`](supabase/migrations/)
