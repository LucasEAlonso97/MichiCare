export type Urgency = "alta" | "media" | "baja";
export type CatStatus = "disponible" | "en_proceso" | "en_transito" | "adoptado";
export type LookingFor = "adopcion" | "transito" | "ambos";
export type Sex = "macho" | "hembra";

export type Cat = {
  id: string;
  name: string;
  photos: string[]; // URIs locales por ahora; luego URLs de Supabase Storage
  ageMonths: number;
  sex: Sex;
  urgency: Urgency;
  status: CatStatus;
  lookingFor: LookingFor;
  neutered: boolean;
  vaccinated: boolean;
  dewormed: boolean;
  healthNotes: string;
  goodWithCats: boolean;
  goodWithDogs: boolean;
  goodWithKids: boolean;
  description: string;
  createdAt: number;
};

export type CatInput = Omit<Cat, "id" | "createdAt">;

export const URGENCY_LABEL: Record<Urgency, string> = {
  alta: "Urgente",
  media: "Media",
  baja: "Baja",
};

export const URGENCY_ORDER: Record<Urgency, number> = { alta: 0, media: 1, baja: 2 };

export const STATUS_LABEL: Record<CatStatus, string> = {
  disponible: "Disponible",
  en_proceso: "En proceso",
  en_transito: "En tránsito",
  adoptado: "Adoptado",
};

export const LOOKING_FOR_LABEL: Record<LookingFor, string> = {
  adopcion: "Adopción",
  transito: "Tránsito",
  ambos: "Adopción o tránsito",
};

export function formatAge(months: number): string {
  if (months < 12) return `${months} ${months === 1 ? "mes" : "meses"}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? "año" : "años"}`;
}

/** Urgentes primero; a igual urgencia, los que llevan más tiempo publicados. */
export function sortByPriority(cats: Cat[]): Cat[] {
  return [...cats].sort(
    (a, b) => URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency] || a.createdAt - b.createdAt
  );
}
