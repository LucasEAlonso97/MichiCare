// Servidor estático para las pruebas: sirve el build web en /MichiCare/ y, como GitHub Pages,
// devuelve 404.html (la app) para cualquier ruta que no sea un archivo.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const DIST = process.env.DIST_DIR ?? "dist";
const BASE = "/MichiCare";
const PORT = Number(process.env.PORT ?? 4173);
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".ttf": "font/ttf",
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  let path = decodeURIComponent(url.pathname);
  if (!path.startsWith(BASE)) {
    res.writeHead(302, { Location: `${BASE}/` });
    return res.end();
  }
  path = normalize(path.slice(BASE.length) || "/").replace(/^(\.\.[/\\])+/, "");
  let file = join(DIST, path);
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(await readFile(join(DIST, "404.html")));
  }
}).listen(PORT, () => console.log(`MichiCare de prueba en http://localhost:${PORT}${BASE}/`));
