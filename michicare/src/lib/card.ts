// Tarjeta imprimible (A6 a 300 dpi: 1240×1748) con foto, datos y QR a la página pública del michi.
// Pensada para ferias y jornadas de adopción.
import QRCode from "qrcode";
import { Cat, formatAge, LOOKING_FOR_LABEL, URGENCY_LABEL } from "../types/cat";
import { palette, urgencyColors } from "../themes/colors";
import { catTraits } from "../components/CatCard";
import { drawCover, font, loadFont, loadImage, pill, roundRect } from "./story";

export const CARD_W = 1240;
export const CARD_H = 1748;

export async function renderCard(cat: Cat, michiUrl: string): Promise<Blob> {
  await loadFont();
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d")!;

  const qrDataUrl = await QRCode.toDataURL(michiUrl, {
    margin: 1,
    width: 420,
    errorCorrectionLevel: "M",
    color: { dark: palette.cacao, light: "#FFFFFF" },
  });
  const [photo, logo, qr] = await Promise.all([
    cat.photos[0] ? loadImage(cat.photos[0]) : Promise.resolve(null),
    loadImage(new URL("logo.png", document.baseURI).href),
    loadImage(qrDataUrl),
  ]);

  // Fondo y franja superior
  ctx.fillStyle = palette.crema;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = palette.terracota;
  ctx.fillRect(0, 0, CARD_W, 190);

  if (logo) {
    ctx.fillStyle = palette.crema;
    ctx.beginPath();
    ctx.arc(120, 95, 62, 0, Math.PI * 2);
    ctx.fill();
    const lw = 92;
    const lh = (logo.height / logo.width) * lw;
    ctx.drawImage(logo, 120 - lw / 2, 95 - lh / 2, lw, lh);
  }
  ctx.fillStyle = palette.crema;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = font(700, 64);
  ctx.fillText("MichiCare", 205, 80);
  ctx.font = font(500, 34);
  ctx.fillStyle = palette.terracotaLight;
  ctx.fillText("Adoptá · Transitá · Cambiá una vida", 207, 135);

  // Foto
  const px = 70;
  const py = 240;
  const pw = CARD_W - 140;
  const ph = 690;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 36);
  ctx.clip();
  if (photo) drawCover(ctx, photo, px, py, pw, ph);
  else {
    ctx.fillStyle = palette.terracotaLight;
    ctx.fillRect(px, py, pw, ph);
    if (logo) {
      const lw = 380;
      const lh = (logo.height / logo.width) * lw;
      ctx.drawImage(logo, CARD_W / 2 - lw / 2, py + ph / 2 - lh / 2, lw, lh);
    }
  }
  ctx.restore();

  // Urgencia sobre la foto
  const uc = urgencyColors[cat.urgency];
  ctx.font = font(700, 40);
  const uText = `${cat.urgency === "alta" ? "🔥 " : ""}${URGENCY_LABEL[cat.urgency]}`;
  const uw = ctx.measureText(uText).width + 60;
  pill(ctx, uText, px + 30 + uw / 2, py + 30, { bg: uc.bg, fg: uc.fg, size: 40, padX: 30, h: 76, weight: 700 });

  // Nombre y datos
  ctx.fillStyle = palette.cacao;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  let nameSize = 120;
  ctx.font = font(700, nameSize);
  while (ctx.measureText(cat.name).width > pw - 120 && nameSize > 64) {
    nameSize -= 6;
    ctx.font = font(700, nameSize);
  }
  ctx.fillText(cat.name, px, py + ph + 140);
  const nameW = ctx.measureText(cat.name).width;
  ctx.font = font(700, 80);
  ctx.fillStyle = cat.sex === "hembra" ? palette.terracota : palette.salviaDark;
  ctx.fillText(cat.sex === "hembra" ? "♀" : "♂", px + nameW + 24, py + ph + 132);

  ctx.font = font(500, 42);
  ctx.fillStyle = palette.cacaoSoft;
  ctx.fillText(`${formatAge(cat.ageMonths)} · Busca ${LOOKING_FOR_LABEL[cat.lookingFor].toLowerCase()}`, px, py + ph + 205);

  // Rasgos (columna izquierda)
  const traits = catTraits(cat, 4);
  ctx.font = font(600, 34);
  let ty = py + ph + 240;
  for (const t of traits) {
    const w = ctx.measureText(t).width + 44;
    ctx.fillStyle = palette.salviaLight;
    roundRect(ctx, px, ty, w, 60, 30);
    ctx.fill();
    ctx.fillStyle = palette.salviaDark;
    ctx.textBaseline = "middle";
    ctx.fillText(t, px + 22, ty + 32);
    ctx.textBaseline = "alphabetic";
    ty += 74;
  }

  // QR (columna derecha)
  const qs = 330;
  const qx = CARD_W - 70 - qs;
  const qy = py + ph + 245;
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, qx - 20, qy - 20, qs + 40, qs + 40, 28);
  ctx.fill();
  ctx.strokeStyle = palette.arena;
  ctx.lineWidth = 4;
  ctx.stroke();
  if (qr) ctx.drawImage(qr, qx, qy, qs, qs);
  ctx.fillStyle = palette.cacao;
  ctx.textAlign = "center";
  ctx.font = font(700, 36);
  ctx.fillText("📱 Escaneame", qx + qs / 2, qy + qs + 66);
  ctx.font = font(500, 28);
  ctx.fillStyle = palette.cacaoSoft;
  ctx.fillText("y postulate desde el celu", qx + qs / 2, qy + qs + 104);

  // Pie
  ctx.fillStyle = palette.terracota;
  ctx.fillRect(0, CARD_H - 90, CARD_W, 90);
  ctx.fillStyle = palette.crema;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font(600, 34);
  ctx.fillText(cat.shelter?.displayName ? `🏠 ${cat.shelter.displayName}` : "MichiCare", CARD_W / 2, CARD_H - 45);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo generar la tarjeta"))), "image/png")
  );
}

/** Abre el diálogo de impresión con la tarjeta en tamaño A6. */
export function printCard(blobUrl: string, title: string) {
  const safeTitle = title.replace(/[<>&"']/g, "");
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><title>${safeTitle}</title>
<style>@page{size:A6;margin:0}html,body{margin:0}img{width:105mm;height:148mm;display:block}</style>
</head><body><img src="${blobUrl}" onload="setTimeout(function(){window.print()},200)"></body></html>`);
  w.document.close();
  return true;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
