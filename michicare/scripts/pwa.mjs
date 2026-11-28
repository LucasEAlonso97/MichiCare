// Post-build de la versión web: agrega manifest, íconos y service worker al index.html,
// y crea 404.html para que GitHub Pages sirva la app en cualquier ruta (ej: /user/cat/123).
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";

const dist = process.argv[2] ?? "dist";
const indexPath = join(dist, "index.html");
let html = readFileSync(indexPath, "utf8");

const head = `
    <meta name="description" content="Conectamos refugios de gatos con adoptantes y tránsitos." />
    <meta name="theme-color" content="#D9764A" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="MichiCare" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <link rel="manifest" href="./manifest.webmanifest" />
    <link rel="apple-touch-icon" href="./icons/apple-touch-icon.png" />
    <link rel="icon" type="image/png" href="./icons/favicon-48.png" />`;

const swScript = `
    <script>
      if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
          var base = document.querySelector('link[rel="manifest"]').href.replace(/manifest\\.webmanifest$/, "");
          navigator.serviceWorker.register(base + "sw.js", { scope: base }).catch(function () {});
        });
      }
    </script>`;

if (!html.includes('rel="manifest"')) {
  html = html
    .replace(/<link rel="icon"[^>]*>/g, "")
    .replace(/<title>[^<]*<\/title>/, "<title>MichiCare</title>")
    .replace("</head>", `${head}\n  </head>`)
    .replace("</body>", `${swScript}\n  </body>`)
    .replace('<html lang="en">', '<html lang="es">');
}

// Las rutas relativas de manifest/íconos tienen que apuntar a la raíz de la app aunque
// se abra una ruta profunda (/MichiCare/user/cat/123), así que usamos <base> con el baseUrl.
const baseUrl = (process.env.EXPO_BASE_URL ?? "").replace(/\/$/, "");
if (!html.includes("<base ")) {
  html = html.replace("<head>", `<head>\n    <base href="${baseUrl}/" />`);
}

writeFileSync(indexPath, html);
copyFileSync(indexPath, join(dist, "404.html"));
console.log(`PWA listo en ${dist} (base: "${baseUrl}/")`);
