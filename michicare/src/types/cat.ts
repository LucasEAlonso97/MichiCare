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
  fivFelv: FivFelv;
  personality: Personality[];
  color: string;
  specialNeeds: string;
  createdAt: number;
  adopterId?: string | null;
  adoptedAt?: number | null;
};

export type CatInput = Omit<Cat, "id" | "createdAt" | "shelterId" | "shelter" | "adopterId" | "adoptedAt">;

export type UserRole = "user" | "shelter" | "catsitter";

// ───────────── Salud y carácter ─────────────
export type FivFelv = "sin_testear" | "negativo" | "fiv_positivo" | "felv_positivo" | "ambos_positivo";
export const FIV_FELV: Record<FivFelv, string> = {
  sin_testear: "Sin testear",
  negativo: "Negativo",
  fiv_positivo: "FIV positivo",
  felv_positivo: "FeLV positivo",
  ambos_positivo: "FIV y FeLV positivo",
};

export type Personality =
  | "mimoso"
  | "jugueton"
  | "tranquilo"
  | "timido"
  | "independiente"
  | "curioso"
  | "charlatan"
  | "dormilon"
  | "sociable"
  | "energico";
const PERSONALITY_WORDS: Record<Personality, [string, string, string]> = {
  // [macho, hembra, emoji]
  mimoso: ["Mimoso", "Mimosa", "🥰"],
  jugueton: ["Juguetón", "Juguetona", "🧶"],
  tranquilo: ["Tranquilo", "Tranquila", "😌"],
  timido: ["Tímido", "Tímida", "🙈"],
  independiente: ["Independiente", "Independiente", "🐾"],
  curioso: ["Curioso", "Curiosa", "🔍"],
  charlatan: ["Charlatán", "Charlatana", "🗣️"],
  dormilon: ["Dormilón", "Dormilona", "😴"],
  sociable: ["Sociable", "Sociable", "🤝"],
  energico: ["Enérgico", "Enérgica", "⚡"],
};
export const PERSONALITIES = Object.keys(PERSONALITY_WORDS) as Personality[];
export const MAX_PERSONALITY = 6;
export function personalityLabel(p: Personality, sex: Sex, emoji = true): string {
  const [m, f, e] = PERSONALITY_WORDS[p];
  return `${emoji ? `${e} ` : ""}${sex === "hembra" ? f : m}`;
}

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
  | "foster_invite"
  | "sitter_request"
  | "sitter_response"
  | "sitter_review"
  | "sitter_verified"
  | "admin_new_catsitter";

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
  answers: RequestAnswer[];
  createdAt: number;
  cat?: { id: string; name: string; photos: string[]; shelterId: string; shelterName?: string; status?: CatStatus; sex?: Sex };
  applicant?: { displayName: string; city: string | null };
};

// ───────────── Formulario propio del refugio ─────────────
export type QuestionKind = "texto" | "si_no";
export type AdoptionQuestion = {
  id: string;
  text: string;
  kind: QuestionKind;
  required: boolean;
  /** Para qué solicitudes aparece */
  for: "ambos" | "adopcion" | "transito";
};
export type RequestAnswer = { question: string; answer: string };
export const MAX_QUESTIONS = 15;

/** Preguntas que suelen usar los refugios, para sumar con un toque. */
export const SUGGESTED_QUESTIONS: Omit<AdoptionQuestion, "id">[] = [
  { text: "¿Todas las personas de la casa están de acuerdo con adoptar?", kind: "si_no", required: true, for: "ambos" },
  { text: "¿Alquilás? Si es así, ¿te permiten tener mascotas?", kind: "texto", required: true, for: "adopcion" },
  { text: "¿Tuviste gatos antes? ¿Qué pasó con ellos?", kind: "texto", required: false, for: "adopcion" },
  { text: "¿Cuántas horas por día quedaría solo/a?", kind: "texto", required: false, for: "ambos" },
  { text: "¿Qué harías con el michi si te mudás o te vas de vacaciones?", kind: "texto", required: true, for: "adopcion" },
  { text: "¿Las ventanas y balcones ya tienen red de protección?", kind: "si_no", required: true, for: "ambos" },
  { text: "¿Aceptás una visita al hogar antes de la entrega?", kind: "si_no", required: true, for: "ambos" },
  { text: "¿Por cuánto tiempo podés transitar?", kind: "texto", required: true, for: "transito" },
];

// ───────────── Seguimiento interno de solicitudes ─────────────
export type RequestStage = "nueva" | "contactada" | "entrevista" | "visita";
export const REQUEST_STAGE: Record<RequestStage, { label: string; emoji: string }> = {
  nueva: { label: "Nueva", emoji: "🆕" },
  contactada: { label: "Contactada", emoji: "📞" },
  entrevista: { label: "Entrevista", emoji: "💬" },
  visita: { label: "Visita al hogar", emoji: "🏠" },
};
export type RequestNote = { id: string; authorId: string | null; authorName: string; body: string; createdAt: number };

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

// ───────────── Catsitters ─────────────
export type SitterService = "visitas" | "alojamiento" | "medicacion" | "traslados";
export const SITTER_SERVICES: Record<SitterService, { label: string; emoji: string; hint: string }> = {
  visitas: { label: "Visitas a domicilio", emoji: "🏠", hint: "Comida, piedritas, agua fresca y mimos en su casa" },
  alojamiento: { label: "Alojamiento", emoji: "🛏️", hint: "El michi se queda en la casa del catsitter" },
  medicacion: { label: "Medicación y cuidados", emoji: "💊", hint: "Pastillas, insulina, curaciones" },
  traslados: { label: "Traslados al veterinario", emoji: "🚗", hint: "Lo lleva y lo trae" },
};
export const SITTER_SERVICE_KEYS = Object.keys(SITTER_SERVICES) as SitterService[];

/** Perfil que edita el catsitter */
export type SitterProfileInput = {
  active: boolean;
  bio: string;
  experience: string;
  photoUrl: string | null;
  zones: string[];
  services: SitterService[];
  priceVisit: number | null;
  priceNight: number | null;
  priceNotes: string;
  maxCats: number;
};

/** Catsitter como lo ve el público (solo verificados y activos) */
export type Catsitter = Omit<SitterProfileInput, "active"> & {
  id: string;
  displayName: string;
  city: string | null;
  rating: number | null;
  reviews: number;
  since: number;
};

export type SitterRequestStatus = "pendiente" | "aceptada" | "rechazada" | "cancelada";
export const SITTER_STATUS_LABEL: Record<SitterRequestStatus, string> = {
  pendiente: "Esperando respuesta",
  aceptada: "Aceptada",
  rechazada: "No puede",
  cancelada: "Cancelada",
};
export type SitterRequest = {
  id: string;
  sitterId: string;
  clientId: string;
  service: SitterService;
  startDate: string; // AAAA-MM-DD
  endDate: string;
  catsCount: number;
  zone: string;
  message: string;
  status: SitterRequestStatus;
  createdAt: number;
  sitterName?: string;
  sitterPhoto?: string | null;
  clientName?: string;
  clientCity?: string | null;
  reviewed?: boolean;
};

export type SitterReview = { id: string; rating: number; comment: string; createdAt: number; clientName: string; requestId: string };

/** "$ 8.000" */
export function formatPrice(n: number | null | undefined): string {
  if (n == null) return "";
  return `$ ${n.toLocaleString("es-AR")}`;
}

/** "12/12 al 15/12" a partir de fechas AAAA-MM-DD */
export function formatDateRange(start: string, end: string): string {
  const f = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return start === end ? f(start) : `${f(start)} al ${f(end)}`;
}
