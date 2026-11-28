// Genera la imagen de historia de Instagram (1080×1920) de un michi, dibujada en un <canvas>.
// Solo web (la app se usa como PWA). Paleta "Hogar cálido".
import { Platform } from "react-native";
import { Cat, formatAge } from "../types/cat";
import { palette } from "../themes/colors";
import { catTraits } from "../components/CatCard";

export const STORY_W = 1080;
export const STORY_H = 1920;

export const storySupported = Platform.OS === "web" && typeof document !== "undefined";

const FONT = "Fredoka";
const FALLBACK = "'Trebuchet MS', system-ui, sans-serif";
export const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}, ${FALLBACK}`;

let fontReady: Promise<void> | null = null;
export function loadFont(): Promise<void> {
  if (fontReady) return fontReady;
  fontReady = new Promise<void>((resolve) => {
    if (!document.getElementById("fredoka-font")) {
      const link = document.createElement("link");
      link.id = "fredoka-font";
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap";
      document.head.appendChild(link);
    }
    const done = () => resolve();
    Promise.all([
      document.fonts.load(font(700, 100)),
      document.fonts.load(font(600, 40)),
      document.fonts.load(font(500, 40)),
    ]).then(done, done);
    setTimeout(done, 2500); // si no carga, seguimos con la fuente de respaldo
  });
  return fontReady;
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Número pseudoaleatorio estable por michi, para que su historia siempre salga igual. */
function seeded(seedText: string) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, s * 0.35, s * 0.42, s * 0.34, 0, 0, Math.PI * 2);
  for (const [dx, dy] of [
    [-0.42, -0.18],
    [-0.15, -0.42],
    [0.15, -0.42],
    [0.42, -0.18],
  ]) {
    ctx.moveTo(dx * s + s * 0.14, dy * s);
    ctx.ellipse(dx * s, dy * s, s * 0.14, s * 0.18, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else line = test;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

export function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  opts: { bg: string; fg: string; size: number; padX: number; h: number; weight?: number }
) {
  ctx.font = font(opts.weight ?? 600, opts.size);
  const w = ctx.measureText(text).width + opts.padX * 2;
  ctx.fillStyle = opts.bg;
  roundRect(ctx, cx - w / 2, y, w, opts.h, opts.h / 2);
  ctx.fill();
  ctx.fillStyle = opts.fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, y + opts.h / 2 + 2);
  return w;
}

/** Centro de la etiqueta del encabezado, alineada al margen derecho (no se sale de la imagen). */
function headPillX(ctx: CanvasRenderingContext2D, text: string): number {
  ctx.font = font(700, 40);
  const w = ctx.measureText(text).width + 60;
  return STORY_W - 56 - w / 2;
}

export function storyCta(cat: Cat): string {
  const la = cat.sex === "hembra" ? "la" : "lo";
  if (cat.lookingFor === "transito") return "¿Le abrís tu casa?";
  if (cat.lookingFor === "ambos") return `¿${la === "la" ? "La" : "Lo"} adoptás o transitás?`;
  return `¿${la === "la" ? "La" : "Lo"} adoptás?`;
}

export type StoryFollowup = { photoUrl: string; message: string; daysHome: number };

export async function renderStory(cat: Cat, appUrl: string, followup?: StoryFollowup): Promise<Blob> {
  await loadFont();
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d")!;
  const rand = seeded(cat.id);

  const [photo, logo] = await Promise.all([
    followup ? loadImage(followup.photoUrl) : cat.photos[0] ? loadImage(cat.photos[0]) : Promise.resolve(null),
    loadImage(new URL("logo.png", document.baseURI).href),
  ]);

  const adopted = cat.status === "adoptado" || !!followup;
  const o = cat.sex === "hembra" ? "A" : "O";

  // Fondo + huellitas (verde salvia para los adoptados)
  ctx.fillStyle = adopted ? palette.salvia : palette.terracota;
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  ctx.fillStyle = "rgba(255, 233, 214, 0.13)";
  for (let i = 0; i < 16; i++) {
    drawPaw(ctx, rand() * STORY_W, rand() * STORY_H, 50 + rand() * 50, (rand() - 0.5) * 1.2);
  }

  // Encabezado (debajo de la zona que tapa Instagram arriba)
  const headY = 210;
  if (logo) {
    ctx.fillStyle = palette.crema;
    ctx.beginPath();
    ctx.arc(130, headY, 56, 0, Math.PI * 2);
    ctx.fill();
    const lw = 82;
    const lh = (logo.height / logo.width) * lw;
    ctx.drawImage(logo, 130 - lw / 2, headY - lh / 2, lw, lh);
  }
  ctx.fillStyle = palette.crema;
  ctx.font = font(700, 54);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("MichiCare", 205, headY + 3);

  if (adopted) {
    ctx.save();
    ctx.translate(headPillX(ctx, followup ? "🏡 ASÍ ESTÁ HOY" : `🎉 ADOPTAD${o}`), headY);

    pill(ctx, followup ? "🏡 ASÍ ESTÁ HOY" : `🎉 ADOPTAD${o}`, 0, -38, { bg: palette.miel, fg: palette.cacao, size: 40, padX: 30, h: 76, weight: 700 });
    ctx.restore();
  } else if (cat.urgency === "alta") {
    ctx.save();
    ctx.translate(headPillX(ctx, "🔥 URGENTE"), headY);

    pill(ctx, "🔥 URGENTE", 0, -38, { bg: palette.miel, fg: palette.cacao, size: 40, padX: 30, h: 76, weight: 700 });
    ctx.restore();
  }

  // Polaroid
  const pw = 860;
  const ph = 1010;
  const px = (STORY_W - pw) / 2;
  const py = 320;
  ctx.save();
  ctx.translate(STORY_W / 2, py + ph / 2);

  ctx.translate(-STORY_W / 2, -(py + ph / 2));
  ctx.shadowColor = "rgba(61, 44, 41, 0.35)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#FFFDF9";
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.shadowColor = "transparent";

  const inset = 44;
  const imgSize = pw - inset * 2;
  ctx.save();
  roundRect(ctx, px + inset, py + inset, imgSize, imgSize, 10);
  ctx.clip();
  if (photo) drawCover(ctx, photo, px + inset, py + inset, imgSize, imgSize);
  else {
    ctx.fillStyle = palette.terracotaLight;
    ctx.fillRect(px + inset, py + inset, imgSize, imgSize);
    if (logo) {
      const lw = 420;
      const lh = (logo.height / logo.width) * lw;
      ctx.drawImage(logo, STORY_W / 2 - lw / 2, py + inset + imgSize / 2 - lh / 2, lw, lh);
    }
  }
  ctx.restore();

  // Nombre y datos en el borde de la polaroid
  const textY = py + inset + imgSize + 122;
  ctx.fillStyle = palette.cacao;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let nameSize = 108;
  ctx.font = font(700, nameSize);
  while (ctx.measureText(cat.name).width > pw - 120 && nameSize > 60) {
    nameSize -= 6;
    ctx.font = font(700, nameSize);
  }
  ctx.fillText(cat.name, STORY_W / 2, textY);
  ctx.restore();

  // Cinta "washi" pegando la polaroid
  ctx.save();
  ctx.translate(STORY_W / 2, py + 6);
  ctx.rotate(0.05);
  ctx.fillStyle = "rgba(242, 184, 75, 0.85)";
  ctx.fillRect(-120, -28, 240, 56);
  ctx.restore();

  // Línea de datos
  const sexIcon = cat.sex === "hembra" ? "♀" : "♂";
  const seeking = followup
    ? `hace ${followup.daysHome} ${followup.daysHome === 1 ? "día" : "días"} en casa`
    : adopted
    ? "¡encontró su familia!"
    : cat.lookingFor === "transito" ? "busca tránsito" : cat.lookingFor === "ambos" ? "busca hogar o tránsito" : "busca familia";
  const infoY = py + ph + 90;
  ctx.fillStyle = palette.crema;
  ctx.font = font(600, 46);
  ctx.textAlign = "center";
  ctx.fillText(followup ? `🏡 ${seeking}` : `${sexIcon} ${formatAge(cat.ageMonths)} · ${seeking}`, STORY_W / 2, infoY);

  // Rasgos
  // En "Así está hoy", en lugar de rasgos va el mensaje de la familia
  if (followup?.message) {
    ctx.font = font(500, 42);
    ctx.fillStyle = palette.crema;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const lines = wrapLines(ctx, `“${followup.message}”`, STORY_W - 200, 3);
    lines.forEach((l, i) => ctx.fillText(l, STORY_W / 2, infoY + 80 + i * 56));
  }
  const traits = followup ? [] : catTraits(cat, 4);
  ctx.font = font(600, 34);
  const chipH = 64;
  const gap = 16;
  const rows: string[][] = [[]];
  let rowW = 0;
  for (const t of traits) {
    const w = ctx.measureText(t).width + 52;
    if (rowW + w > STORY_W - 140 && rows[rows.length - 1].length) {
      rows.push([]);
      rowW = 0;
    }
    rows[rows.length - 1].push(t);
    rowW += w + gap;
  }
  let chipY = followup?.message ? infoY + 80 + 3 * 56 : infoY + 44;
  for (const row of rows.slice(0, 2)) {
    const widths = row.map((t) => ctx.measureText(t).width + 52);
    let x = (STORY_W - (widths.reduce((a, b) => a + b, 0) + gap * (row.length - 1))) / 2;
    row.forEach((t, i) => {
      ctx.fillStyle = "rgba(255, 247, 238, 0.95)";
      roundRect(ctx, x, chipY, widths[i], chipH, chipH / 2);
      ctx.fill();
      ctx.fillStyle = palette.salviaDark;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t, x + widths[i] / 2, chipY + chipH / 2 + 2);
      x += widths[i] + gap;
    });
    chipY += chipH + 14;
  }

  // CTA
  const ctaY = Math.max(chipY + 30, 1560);
  ctx.save();
  ctx.translate(STORY_W / 2, ctaY + 50);

  pill(ctx, followup ? "¡Gracias, familia! 🧡" : adopted ? "¡Gracias por difundir! 🧡" : storyCta(cat), 0, -50, { bg: palette.cacao, fg: palette.crema, size: 54, padX: 54, h: 108, weight: 700 });
  ctx.restore();

  // Pie
  ctx.fillStyle = palette.crema;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = font(500, 34);
  const shelter = cat.shelter?.displayName ? `${cat.shelter.displayName} · ` : "";
  ctx.fillText(
    adopted ? `${shelter}Hay más michis esperando en MichiCare` : `${shelter}Postulate en MichiCare`,
    STORY_W / 2,
    ctaY + 175
  );
  ctx.font = font(600, 30);
  ctx.fillStyle = "rgba(255, 247, 238, 0.85)";
  ctx.fillText(appUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""), STORY_W / 2, ctaY + 220);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo generar la imagen"))), "image/png")
  );
}

/** Abre el menú de compartir del celu (Instagram, WhatsApp…) o descarga la imagen. */
export async function shareOrDownload(blob: Blob, cat: Cat): Promise<"shared" | "downloaded" | "cancelled"> {
  const fileName = `michicare-${cat.name.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, "-")}.png`;
  const file = new File([blob], fileName, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: `${cat.name} · MichiCare` });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "downloaded";
}
