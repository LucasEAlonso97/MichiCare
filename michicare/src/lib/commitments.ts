import { Cat, RequestType } from "../types/cat";

/** Compromisos que la persona acepta antes de postularse. El refugio puede sumar los suyos. */
export function buildCommitments(cat: Pick<Cat, "sex" | "neutered" | "name">, type: RequestType, shelterExtras?: string | null): string[] {
  const la = cat.sex === "hembra" ? "la" : "lo";
  const base =
    type === "adopcion"
      ? [
          ...(cat.neutered ? [] : [`Castrar${la} cuando tenga la edad indicada por el veterinario.`]),
          "Poner redes de protección en ventanas y balcones antes de que llegue.",
          `Darle alimento balanceado, agua fresca y llevar${la} al veterinario cuando lo necesite.`,
          "Mantener sus vacunas y desparasitaciones al día.",
          `No regalar${la}, venderl${la === "la" ? "a" : "o"} ni abandonar${la}. Si no puedo seguir cuidándol${la === "la" ? "a" : "o"}, aviso al refugio.`,
          "Mandar fotos de cómo está cuando el refugio me las pida.",
        ]
      : [
          `Cuidar${la} hasta que encuentre familia, y avisar con tiempo si no puedo seguir.`,
          "Poner redes de protección en ventanas y balcones antes de que llegue.",
          `Llevar${la} a los controles que indique el refugio.`,
          `No dar${la} en adopción por mi cuenta: las adopciones las decide el refugio.`,
        ];
  const extras = (shelterExtras ?? "")
    .split("\n")
    .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean);
  return [...base, ...extras];
}
