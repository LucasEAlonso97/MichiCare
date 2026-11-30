export type Urgency = "alta" | "media" | "baja";
export type CatStatus = "disponible" | "en_proceso" | "en_transito" | "adoptado";
export type LookingFor = "adopcion" | "transito" | "ambos";
export type Sex = "macho" | "hembra";

export type ShelterInfo = { id: string; displayName: string; city: string | null; verified?: boolean };

export type Cat = {
  id: string;
  shelterId: string;
  shelter?: ShelterInfo;
  name: string;
  photos: string[]; // URLs públicas de Supabase Storage (o URIs locales antes de subir)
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
  adopterId?: string | null;
  adoptedAt?: number | null;
};

export type CatInput = Omit<Cat, "id" | "createdAt" | "shelterId" | "shelter" | "adopterId" | "adoptedAt">;

export type UserRole = "user" | "shelter";

export type Profile = {
  id: string;
  role: UserRole;
  displayName: string;
  city: string | null;
  shelterDescription: string | null;
  shelterNeeds: string | null;
  donationAlias: string | null;
  adoptionCommitments: string | null;
  verified: boolean;
  isAdmin: boolean;
  /** Refugio que gestiona: el propio (cuenta de refugio) o del que es voluntarix. */
  shelterId: string | null;
  shelterName: string | null;
  shelterVerified: boolean;
  /** true si es la cuenta del refugio (no un voluntarix). */
  isShelterOwner: boolean;
};

export type NotificationKind =
  | "request_new"
  | "request_accepted"
  | "request_rejected"
  | "health_reminder"
  | "followup_request"
  | "followup_new"
  | "shelter_verified"
  | "admin_new_shelter"
  | "admin_new_report"
  | "team_joined"
  | "cat_alert"
  | "foster_invite";

export type ReportReason = "venta" | "falso" | "maltrato" | "spam" | "otro";
export const REPORT_REASON: Record<ReportReason, string> = {
  venta: "Venden o cobran por el animal",
  falso: "Información falsa o engañosa",
  maltrato: "Posible maltrato o descuido",
  spam: "Spam o publicación que no es de un michi",
  otro: "Otro motivo",
};

export type HealthKind = "vacuna" | "desparasitacion" | "castracion" | "control" | "otro";

export const HEALTH_KIND: Record<HealthKind, { label: string; icon: string; placeholder: string; defaultMonths: number | null }> = {
  vacuna: { label: "Vacuna", icon: "💉", placeholder: "Triple felina, antirrábica…", defaultMonths: 12 },
  desparasitacion: { label: "Desparasitación", icon: "🪱", placeholder: "Interna, externa (pipeta)…", defaultMonths: 3 },
  castracion: { label: "Castración", icon: "✂️", placeholder: "Castración", defaultMonths: null },
  control: { label: "Control", icon: "🩺", placeholder: "Control general, análisis…", defaultMonths: 12 },
  otro: { label: "Otro", icon: "📝", placeholder: "Tratamiento, medicación…", defaultMonths: null },
};

export type HealthRecord = {
  id: string;
  catId: string;
  kind: HealthKind;
  title: string;
  doneOn: string; // YYYY-MM-DD
  nextDue: string | null; // YYYY-MM-DD
  notes: string;
};

export type Followup = {
  id: string;
  catId: string;
  userId: string;
  photoUrl: string;
  message: string;
  createdAt: number;
};

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  requestId: string | null;
  catId: string | null;
  read: boolean;
  createdAt: number;
};

export type Contact = { phone: string; instagram: string };

export type RequestType = "adopcion" | "transito";
export type RequestStatus = "pendiente" | "aceptada" | "rechazada";
export type Housing = "casa" | "departamento";

export type AdoptionRequest = {
  id: string;
  catId: string;
  userId: string;
  type: RequestType;
  status: RequestStatus;
  housing: Housing;
  hasOtherPets: boolean;
  message: string;
  commitments: string[];
  createdAt: number;
  cat?: { id: string; name: string; photos: string[]; shelterId: string; shelterName?: string; status?: CatStatus; sex?: Sex };
  applicant?: { displayName: string; city: string | null };
};

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  pendiente: "Pendiente",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
};

export const REQUEST_TYPE_LABEL: Record<RequestType, string> = {
  adopcion: "Adopción",
  transito: "Tránsito",
};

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

/** "3 meses", "1 año", "2 años y 4 meses". */
export function formatAge(months: number): string {
  const m = Math.max(0, Math.round(months));
  if (m === 0) return "Menos de 1 mes";
  const years = Math.floor(m / 12);
  const rest = m % 12;
  const y = years ? `${years} ${years === 1 ? "año" : "años"}` : "";
  const mm = rest ? `${rest} ${rest === 1 ? "mes" : "meses"}` : "";
  return y && mm ? `${y} y ${mm}` : y || mm;
}

/** Urgentes primero; a igual urgencia, los que llevan más tiempo publicados. */
export function sortByPriority(cats: Cat[]): Cat[] {
  return [...cats].sort(
    (a, b) => URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency] || a.createdAt - b.createdAt
  );
}
