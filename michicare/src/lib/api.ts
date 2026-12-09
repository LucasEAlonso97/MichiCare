import { Image } from "react-native";
import * as ImageManipulator from "expo-image-manipulator";
import { supabase } from "./supabase";
import {
  Catsitter,
  SitterProfileInput,
  SitterRequest,
  SitterRequestStatus,
  SitterReview,
  SitterService,
  AdoptionQuestion,
  RequestAnswer,
  RequestNote,
  RequestStage,
  ReportReason,
  Followup,
  HealthKind,
  HealthRecord,
  AppNotification,
  AdoptionRequest,
  Cat,
  CatInput,
  Contact,
  Housing,
  RequestStatus,
  RequestType,
} from "../types/cat";

// ───────────── Mapeo DB ↔ app ─────────────

const CAT_COLUMNS =
  "id, shelter_id, adopter_id, adopted_at, name, photos, age_months, sex, urgency, status, looking_for, neutered, vaccinated, dewormed, health_notes, good_with_cats, good_with_dogs, good_with_kids, description, fiv_felv, personality, color, special_needs, created_at";

type CatRow = {
  id: string;
  shelter_id: string;
  name: string;
  photos: string[];
  age_months: number;
  sex: Cat["sex"];
  urgency: Cat["urgency"];
  status: Cat["status"];
  looking_for: Cat["lookingFor"];
  neutered: boolean;
  vaccinated: boolean;
  dewormed: boolean;
  health_notes: string;
  good_with_cats: boolean;
  good_with_dogs: boolean;
  good_with_kids: boolean;
  description: string;
  fiv_felv?: Cat["fivFelv"];
  personality?: Cat["personality"];
  color?: string;
  special_needs?: string;
  created_at: string;
  adopter_id?: string | null;
  adopted_at?: string | null;
  shelter?: { id: string; display_name: string; city: string | null; verified?: boolean } | null;
};

function toCat(r: CatRow): Cat {
  return {
    id: r.id,
    shelterId: r.shelter_id,
    shelter: r.shelter
      ? { id: r.shelter.id, displayName: r.shelter.display_name, city: r.shelter.city, verified: r.shelter.verified }
      : undefined,
    name: r.name,
    photos: r.photos ?? [],
    ageMonths: r.age_months,
    sex: r.sex,
    urgency: r.urgency,
    status: r.status,
    lookingFor: r.looking_for,
    neutered: r.neutered,
    vaccinated: r.vaccinated,
    dewormed: r.dewormed,
    healthNotes: r.health_notes,
    goodWithCats: r.good_with_cats,
    goodWithDogs: r.good_with_dogs,
    goodWithKids: r.good_with_kids,
    description: r.description,
    fivFelv: r.fiv_felv ?? "sin_testear",
    personality: r.personality ?? [],
    color: r.color ?? "",
    specialNeeds: r.special_needs ?? "",
    createdAt: new Date(r.created_at).getTime(),
    adopterId: r.adopter_id ?? null,
    adoptedAt: r.adopted_at ? new Date(r.adopted_at).getTime() : null,
  };
}

function toRow(c: CatInput) {
  return {
    name: c.name,
    photos: c.photos,
    age_months: c.ageMonths,
    sex: c.sex,
    urgency: c.urgency,
    status: c.status,
    looking_for: c.lookingFor,
    neutered: c.neutered,
    vaccinated: c.vaccinated,
    dewormed: c.dewormed,
    health_notes: c.healthNotes,
    good_with_cats: c.goodWithCats,
    good_with_dogs: c.goodWithDogs,
    good_with_kids: c.goodWithKids,
    description: c.description,
    fiv_felv: c.fivFelv,
    personality: c.personality,
    color: c.color.trim(),
    special_needs: c.specialNeeds.trim(),
  };
}

// Sin tipos generados, supabase-js infiere los joins N→1 como arrays; en runtime son objetos.
// Por eso tipamos las filas a mano y aceptamos `unknown` acá.
function check<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ───────────── Fotos ─────────────

const BUCKET = "cat-photos";

const MAX_PHOTO_SIDE = 1280;

function imageSize(uri: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => Image.getSize(uri, (width, height) => resolve({ width, height }), () => resolve(null)));
}

/** Achica la foto (lado mayor ≤ 1280 px) y la pasa a JPEG comprimido. Las fotos del celu pesan 3-5 MB; así quedan en ~200 KB. */
async function compressPhoto(uri: string): Promise<string> {
  try {
    const size = await imageSize(uri);
    const actions: ImageManipulator.Action[] = [];
    if (size && Math.max(size.width, size.height) > MAX_PHOTO_SIDE) {
      actions.push({
        resize: size.width >= size.height ? { width: MAX_PHOTO_SIDE } : { height: MAX_PHOTO_SIDE },
      });
    }
    const out = await ImageManipulator.manipulateAsync(uri, actions, {
      compress: 0.75,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    return out.uri;
  } catch {
    return uri; // si algo falla, se sube la original
  }
}

async function uploadPhoto(userId: string, originalUri: string): Promise<string> {
  const uri = await compressPhoto(originalUri);
  const blob = await (await fetch(uri)).blob();
  const type = blob.type || "image/jpeg";
  const ext = type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const body = await blob.arrayBuffer();
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: type });
  if (error) throw new Error(`No se pudo subir una foto: ${error.message}`);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Sube las fotos nuevas (URIs locales) y deja las que ya son URLs. */
async function resolvePhotos(userId: string, photos: string[]): Promise<string[]> {
  return Promise.all(photos.map((p) => (/^https?:\/\//.test(p) ? p : uploadPhoto(userId, p))));
}

// ───────────── Gatitos ─────────────

export async function listMyCats(shelterId: string): Promise<Cat[]> {
  const rows = check<CatRow[]>(
    await supabase.from("cats").select(CAT_COLUMNS).eq("shelter_id", shelterId)
  );
  return rows.map(toCat);
}

/** Gatitos para adoptantes: todos menos los adoptados, con el refugio. */
export async function listPublicCats(): Promise<Cat[]> {
  const rows = check<CatRow[]>(
    await supabase
      .from("cats")
      .select(`${CAT_COLUMNS}, shelter:profiles!cats_shelter_id_fkey(id, display_name, city, verified)`)
      .neq("status", "adoptado")
  );
  return rows.map(toCat);
}

export async function getCat(id: string): Promise<Cat | null> {
  const row = check<CatRow | null>(
    await supabase
      .from("cats")
      .select(`${CAT_COLUMNS}, shelter:profiles!cats_shelter_id_fkey(id, display_name, city, verified)`)
      .eq("id", id)
      .maybeSingle()
  );
  return row ? toCat(row) : null;
}

/** `uploaderId`: quien carga (las fotos van a su carpeta; puede ser un voluntarix). */
export async function createCat(shelterId: string, uploaderId: string, input: CatInput): Promise<void> {
  const photos = await resolvePhotos(uploaderId, input.photos);
  check(await supabase.from("cats").insert({ ...toRow({ ...input, photos }), shelter_id: shelterId }));
}

export async function updateCat(uploaderId: string, id: string, input: CatInput): Promise<void> {
  const photos = await resolvePhotos(uploaderId, input.photos);
  check(await supabase.from("cats").update(toRow({ ...input, photos })).eq("id", id));
}

/** Marca al michi como adoptado por quien hizo esta solicitud (debe estar aceptada). */
export async function markAdoptedBy(catId: string, adopterId: string): Promise<void> {
  check(await supabase.from("cats").update({ status: "adoptado", adopter_id: adopterId }).eq("id", catId));
}

export async function setCatStatus(id: string, status: Cat["status"]): Promise<void> {
  check(await supabase.from("cats").update({ status }).eq("id", id));
}

export async function deleteCat(id: string): Promise<void> {
  check(await supabase.from("cats").delete().eq("id", id));
}

// ───────────── Solicitudes ─────────────

const REQ_COLUMNS = "id, cat_id, user_id, type, status, housing, has_other_pets, message, commitments, answers, created_at";

type ReqRow = {
  id: string;
  cat_id: string;
  user_id: string;
  type: RequestType;
  status: RequestStatus;
  housing: Housing;
  has_other_pets: boolean;
  message: string;
  commitments?: string[] | null;
  answers?: RequestAnswer[] | null;
  created_at: string;
  cat?: {
    id: string;
    name: string;
    photos: string[];
    shelter_id: string;
    status?: Cat["status"];
    sex?: Cat["sex"];
    shelter?: { display_name: string } | null;
  } | null;
  applicant?: { display_name: string; city: string | null } | null;
};

function toRequest(r: ReqRow): AdoptionRequest {
  return {
    id: r.id,
    catId: r.cat_id,
    userId: r.user_id,
    type: r.type,
    status: r.status,
    housing: r.housing,
    hasOtherPets: r.has_other_pets,
    message: r.message,
    commitments: r.commitments ?? [],
    answers: r.answers ?? [],
    createdAt: new Date(r.created_at).getTime(),
    cat: r.cat
      ? {
          id: r.cat.id,
          name: r.cat.name,
          photos: r.cat.photos ?? [],
          shelterId: r.cat.shelter_id,
          shelterName: r.cat.shelter?.display_name,
          status: r.cat.status,
          sex: r.cat.sex,
        }
      : undefined,
    applicant: r.applicant
      ? { displayName: r.applicant.display_name, city: r.applicant.city }
      : undefined,
  };
}

export async function createRequest(
  userId: string,
  data: {
    catId: string;
    type: RequestType;
    housing: Housing;
    hasOtherPets: boolean;
    message: string;
    commitments: string[];
    answers?: RequestAnswer[];
  }
): Promise<void> {
  const res = await supabase.from("adoption_requests").insert({
    answers: data.answers ?? [],
    user_id: userId,
    cat_id: data.catId,
    type: data.type,
    housing: data.housing,
    has_other_pets: data.hasOtherPets,
    message: data.message.trim(),
    commitments: data.commitments,
  });
  if (res.error?.code === "23505") throw new Error("Ya enviaste una solicitud de este tipo para este gatito");
  check(res);
}

/** Solicitudes que hizo el adoptante (RLS filtra las propias). */
export async function listMyRequests(userId: string): Promise<AdoptionRequest[]> {
  const rows = check<ReqRow[]>(
    await supabase
      .from("adoption_requests")
      .select(
        `${REQ_COLUMNS}, cat:cats(id, name, photos, shelter_id, shelter:profiles!cats_shelter_id_fkey(display_name))`
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
  );
  return rows.map(toRequest);
}

/** Solicitudes recibidas por el refugio (RLS filtra las de sus gatitos). */
export async function listShelterRequests(shelterId: string): Promise<AdoptionRequest[]> {
  const rows = check<ReqRow[]>(
    await supabase
      .from("adoption_requests")
      .select(
        `${REQ_COLUMNS}, cat:cats!inner(id, name, photos, shelter_id, status, sex), applicant:profiles!adoption_requests_user_id_fkey(display_name, city)`
      )
      .eq("cat.shelter_id", shelterId)
      .order("created_at", { ascending: false })
  );
  return rows.map(toRequest);
}

export async function setRequestStatus(id: string, status: RequestStatus): Promise<void> {
  check(await supabase.from("adoption_requests").update({ status }).eq("id", id));
}

/** Una solicitud recibida, para la pantalla de detalle del refugio. */
export async function getShelterRequest(id: string): Promise<AdoptionRequest | null> {
  const row = check<ReqRow | null>(
    await supabase
      .from("adoption_requests")
      .select(
        `${REQ_COLUMNS}, cat:cats!inner(id, name, photos, shelter_id, status, sex), applicant:profiles!adoption_requests_user_id_fkey(display_name, city)`
      )
      .eq("id", id)
      .maybeSingle()
  );
  return row ? toRequest(row) : null;
}

// ───────────── Seguimiento interno (solo el equipo del refugio) ─────────────

export type RequestProgress = { stage: RequestStage; notes: number };

/** Etapa y cantidad de notas de cada solicitud. */
export async function listRequestProgress(ids: string[]): Promise<Record<string, RequestProgress>> {
  if (!ids.length) return {};
  const [stages, notes] = await Promise.all([
    supabase.from("request_progress").select("request_id, stage").in("request_id", ids),
    supabase.from("request_notes").select("request_id").in("request_id", ids),
  ]);
  const out: Record<string, RequestProgress> = {};
  ids.forEach((id) => (out[id] = { stage: "nueva", notes: 0 }));
  check<{ request_id: string; stage: RequestStage }[]>(stages).forEach((r) => (out[r.request_id].stage = r.stage));
  check<{ request_id: string }[]>(notes).forEach((r) => out[r.request_id].notes++);
  return out;
}

export async function setRequestStage(requestId: string, userId: string, stage: RequestStage): Promise<void> {
  check(
    await supabase
      .from("request_progress")
      .upsert({ request_id: requestId, stage, updated_by: userId, updated_at: new Date().toISOString() })
  );
}

export async function listRequestNotes(requestId: string): Promise<RequestNote[]> {
  type Row = { id: string; author_id: string | null; body: string; created_at: string; author?: { display_name: string } | null };
  const rows = check<Row[]>(
    await supabase
      .from("request_notes")
      .select("id, author_id, body, created_at, author:profiles!request_notes_author_id_fkey(display_name)")
      .eq("request_id", requestId)
      .order("created_at")
  );
  return rows.map((r) => ({
    id: r.id,
    authorId: r.author_id,
    authorName: r.author?.display_name || "Alguien del equipo",
    body: r.body,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function addRequestNote(requestId: string, userId: string, body: string): Promise<void> {
  check(await supabase.from("request_notes").insert({ request_id: requestId, author_id: userId, body: body.trim() }));
}

export async function deleteRequestNote(id: string): Promise<void> {
  check(await supabase.from("request_notes").delete().eq("id", id));
}

/** Contactos de varios perfiles (solo vuelven los que RLS permite ver). */
export async function listContacts(ids: string[]): Promise<Record<string, Contact>> {
  if (!ids.length) return {};
  const rows = check<{ id: string; phone: string; instagram: string }[]>(
    await supabase.from("profile_contacts").select("id, phone, instagram").in("id", [...new Set(ids)])
  );
  return Object.fromEntries(rows.map((r) => [r.id, { phone: r.phone, instagram: r.instagram }]));
}

/** Contacto de otro perfil. Devuelve null si RLS no lo permite. */
export async function getContact(profileId: string): Promise<Contact | null> {
  const row = check<{ phone: string; instagram: string } | null>(
    await supabase.from("profile_contacts").select("phone, instagram").eq("id", profileId).maybeSingle()
  );
  return row;
}

// ───────────── Perfil ─────────────

export async function getMyContact(userId: string): Promise<Contact> {
  const row = await getContact(userId);
  return row ?? { phone: "", instagram: "" };
}

export async function updateMyProfile(
  userId: string,
  data: {
    displayName: string;
    city: string;
    shelterDescription?: string;
    shelterNeeds?: string;
    donationAlias?: string;
    adoptionCommitments?: string;
    phone: string;
    instagram?: string;
  }
): Promise<void> {
  const profileChanges: Record<string, string | null> = {
    display_name: data.displayName.trim(),
    city: data.city.trim() || null,
  };
  if (data.shelterDescription !== undefined)
    profileChanges.shelter_description = data.shelterDescription.trim() || null;
  if (data.shelterNeeds !== undefined) profileChanges.shelter_needs = data.shelterNeeds.trim() || null;
  if (data.donationAlias !== undefined) profileChanges.donation_alias = data.donationAlias.trim() || null;
  if (data.adoptionCommitments !== undefined)
    profileChanges.adoption_commitments = data.adoptionCommitments.trim() || null;

  check(await supabase.from("profiles").update(profileChanges).eq("id", userId));
  check(
    await supabase
      .from("profile_contacts")
      .update({ phone: data.phone.trim(), instagram: (data.instagram ?? "").trim() })
      .eq("id", userId)
  );
}

// ───────────── Notificaciones ─────────────

type NotifRow = {
  id: string;
  kind: AppNotification["kind"];
  title: string;
  body: string;
  request_id: string | null;
  cat_id: string | null;
  read_at: string | null;
  created_at: string;
};

export async function listNotifications(): Promise<AppNotification[]> {
  const rows = check<NotifRow[]>(
    await supabase
      .from("notifications")
      .select("id, kind, title, body, request_id, cat_id, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    requestId: r.request_id,
    catId: r.cat_id,
    read: !!r.read_at,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function countUnreadNotifications(): Promise<number> {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function markAllNotificationsRead(): Promise<void> {
  check(await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null));
}

// ───────────── Página pública del refugio ─────────────

export type PublicShelter = {
  id: string;
  displayName: string;
  city: string | null;
  description: string | null;
  needs: string | null;
  donationAlias: string | null;
  commitments: string | null;
  questions: AdoptionQuestion[];
  verified: boolean;
};

/** Guarda el formulario propio del refugio (solo la cuenta del refugio). */
export async function saveMyQuestions(userId: string, questions: AdoptionQuestion[]): Promise<void> {
  const clean = questions
    .map((q) => ({ ...q, text: q.text.trim() }))
    .filter((q) => q.text.length > 0)
    .slice(0, 15);
  check(await supabase.from("profiles").update({ adoption_questions: clean }).eq("id", userId));
}

export async function getShelter(id: string): Promise<PublicShelter | null> {
  type Row = {
    id: string;
    role: string;
    display_name: string;
    city: string | null;
    shelter_description: string | null;
    shelter_needs: string | null;
    donation_alias: string | null;
    adoption_commitments: string | null;
    adoption_questions: AdoptionQuestion[] | null;
    verified: boolean;
  };
  const row = check<Row | null>(
    await supabase
      .from("profiles")
      .select("id, role, display_name, city, shelter_description, shelter_needs, donation_alias, adoption_commitments, adoption_questions, verified")
      .eq("id", id)
      .maybeSingle()
  );
  if (!row || row.role !== "shelter") return null;
  return {
    id: row.id,
    displayName: row.display_name,
    city: row.city,
    description: row.shelter_description,
    needs: row.shelter_needs,
    donationAlias: row.donation_alias,
    commitments: row.adoption_commitments,
    questions: row.adoption_questions ?? [],
    verified: row.verified,
  };
}

// ───────────── Favoritos ─────────────

export async function listFavoriteIds(): Promise<Set<string>> {
  const rows = check<{ cat_id: string }[]>(await supabase.from("favorites").select("cat_id"));
  return new Set(rows.map((r) => r.cat_id));
}

export async function setFavorite(userId: string, catId: string, on: boolean): Promise<void> {
  if (on) {
    const res = await supabase.from("favorites").insert({ user_id: userId, cat_id: catId });
    if (res.error && res.error.code !== "23505") throw new Error(res.error.message);
  } else {
    check(await supabase.from("favorites").delete().eq("user_id", userId).eq("cat_id", catId));
  }
}

// ───────────── Cuidado: libreta sanitaria y seguimiento ─────────────

/** Michis que adoptó esta persona. */
export async function listMyAdoptedCats(userId: string): Promise<Cat[]> {
  const rows = check<CatRow[]>(
    await supabase
      .from("cats")
      .select(`${CAT_COLUMNS}, shelter:profiles!cats_shelter_id_fkey(id, display_name, city, verified)`)
      .eq("adopter_id", userId)
      .eq("status", "adoptado")
      .order("adopted_at", { ascending: false })
  );
  return rows.map(toCat);
}

type HealthRow = {
  id: string;
  cat_id: string;
  kind: HealthKind;
  title: string;
  done_on: string;
  next_due: string | null;
  notes: string;
};

export async function listHealth(catId: string): Promise<HealthRecord[]> {
  const rows = check<HealthRow[]>(
    await supabase
      .from("health_records")
      .select("id, cat_id, kind, title, done_on, next_due, notes")
      .eq("cat_id", catId)
      .order("done_on", { ascending: false })
  );
  return rows.map((r) => ({
    id: r.id,
    catId: r.cat_id,
    kind: r.kind,
    title: r.title,
    doneOn: r.done_on,
    nextDue: r.next_due,
    notes: r.notes,
  }));
}

export async function addHealth(rec: Omit<HealthRecord, "id">): Promise<void> {
  check(
    await supabase.from("health_records").insert({
      cat_id: rec.catId,
      kind: rec.kind,
      title: rec.title.trim(),
      done_on: rec.doneOn,
      next_due: rec.nextDue,
      notes: rec.notes.trim(),
    })
  );
}

export async function deleteHealth(id: string): Promise<void> {
  check(await supabase.from("health_records").delete().eq("id", id));
}

type FollowupRow = { id: string; cat_id: string; user_id: string; photo_url: string; message: string; created_at: string };
const toFollowup = (r: FollowupRow): Followup => ({
  id: r.id,
  catId: r.cat_id,
  userId: r.user_id,
  photoUrl: r.photo_url,
  message: r.message,
  createdAt: new Date(r.created_at).getTime(),
});

export async function listFollowups(catId: string): Promise<Followup[]> {
  const rows = check<FollowupRow[]>(
    await supabase
      .from("followups")
      .select("id, cat_id, user_id, photo_url, message, created_at")
      .eq("cat_id", catId)
      .order("created_at", { ascending: false })
  );
  return rows.map(toFollowup);
}

export async function getFollowup(id: string): Promise<Followup | null> {
  const row = check<FollowupRow | null>(
    await supabase.from("followups").select("id, cat_id, user_id, photo_url, message, created_at").eq("id", id).maybeSingle()
  );
  return row ? toFollowup(row) : null;
}

export async function addFollowup(userId: string, catId: string, localUri: string, message: string): Promise<void> {
  const photoUrl = await uploadPhoto(userId, localUri);
  check(await supabase.from("followups").insert({ cat_id: catId, user_id: userId, photo_url: photoUrl, message: message.trim() }));
}

// ───────────── Panel del refugio: lo que necesita atención ─────────────

export type AttentionItem =
  | { kind: "health"; catId: string; catName: string; label: string; dueOn: string }
  | { kind: "followup"; catId: string; catName: string; createdAt: number };

/** Vacunas/controles que vencen en ≤14 días (o vencidos) y fotos de seguimiento de la última semana. */
export async function listShelterAttention(shelterId: string): Promise<AttentionItem[]> {
  const in14 = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const [health, fus] = await Promise.all([
    supabase
      .from("health_records")
      .select("id, cat_id, kind, title, done_on, next_due, cat:cats!inner(name, shelter_id, status)")
      .eq("cat.shelter_id", shelterId)
      .neq("cat.status", "adoptado")
      .order("done_on", { ascending: false }),
    supabase
      .from("followups")
      .select("cat_id, created_at, cat:cats!inner(name, shelter_id)")
      .eq("cat.shelter_id", shelterId)
      .gte("created_at", weekAgo)
      .order("created_at", { ascending: false }),
  ]);
  type H = { cat_id: string; kind: HealthKind; title: string; next_due: string | null; cat: { name: string } };
  type F = { cat_id: string; created_at: string; cat: { name: string } };
  const hRows = check<H[]>(health);
  const fRows = check<F[]>(fus);

  // Solo el registro más reciente de cada tipo por michi
  const seen = new Set<string>();
  const items: AttentionItem[] = [];
  for (const h of hRows) {
    const key = `${h.cat_id}:${h.kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (h.next_due && h.next_due <= in14)
      items.push({ kind: "health", catId: h.cat_id, catName: h.cat.name, label: h.title || h.kind, dueOn: h.next_due });
  }
  items.sort((a, b) => (a.kind === "health" && b.kind === "health" ? a.dueOn.localeCompare(b.dueOn) : 0));

  const fuSeen = new Set<string>();
  for (const f of fRows) {
    if (fuSeen.has(f.cat_id)) continue;
    fuSeen.add(f.cat_id);
    items.push({ kind: "followup", catId: f.cat_id, catName: f.cat.name, createdAt: new Date(f.created_at).getTime() });
  }
  return items;
}

// ───────────── Borrar mi cuenta ─────────────

/** Borra las fotos de la persona y después su cuenta (y en cascada, todos sus datos). */
export async function deleteMyAccount(userId: string): Promise<void> {
  // 1) Fotos en su carpeta del Storage (michis y seguimientos)
  for (;;) {
    const { data: files, error } = await supabase.storage.from(BUCKET).list(userId, { limit: 100 });
    if (error || !files?.length) break;
    const paths = files.map((f) => `${userId}/${f.name}`);
    const { error: rmError } = await supabase.storage.from(BUCKET).remove(paths);
    if (rmError) break; // si falla, seguimos: lo importante es borrar los datos
    if (files.length < 100) break;
  }
  // 2) La cuenta
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error(error.message);
  await supabase.auth.signOut();
}

// ───────────── Denuncias y administración ─────────────

export async function reportContent(target: { catId?: string; shelterId?: string }, reason: ReportReason, details: string): Promise<void> {
  check(
    await supabase.from("reports").insert({
      cat_id: target.catId ?? null,
      shelter_id: target.shelterId ?? null,
      reason,
      details: details.trim().slice(0, 1000),
    })
  );
}

export type AdminShelter = {
  id: string;
  displayName: string;
  city: string | null;
  description: string | null;
  verified: boolean;
  phone: string | null;
  instagram: string | null;
  email: string | null;
  createdAt: number;
  cats: number;
  openReports: number;
};

export async function adminShelters(): Promise<AdminShelter[]> {
  type Row = {
    id: string;
    display_name: string;
    city: string | null;
    shelter_description: string | null;
    verified: boolean;
    phone: string | null;
    instagram: string | null;
    email: string | null;
    created_at: string;
    cats: number;
    open_reports: number;
  };
  const rows = check<Row[]>(await supabase.rpc("admin_shelters"));
  return rows.map((r) => ({
    id: r.id,
    displayName: r.display_name,
    city: r.city,
    description: r.shelter_description,
    verified: r.verified,
    phone: r.phone,
    instagram: r.instagram,
    email: r.email,
    createdAt: new Date(r.created_at).getTime(),
    cats: Number(r.cats),
    openReports: Number(r.open_reports),
  }));
}

export async function adminSetVerified(shelterId: string, verified: boolean): Promise<void> {
  check(await supabase.rpc("admin_set_verified", { p_shelter: shelterId, p_verified: verified }));
}

export type AdminReport = {
  id: string;
  reason: ReportReason;
  details: string;
  status: "abierta" | "resuelta" | "descartada";
  createdAt: number;
  catId: string | null;
  catName: string | null;
  shelterId: string | null;
  shelterName: string | null;
};

export async function adminReports(): Promise<AdminReport[]> {
  type Row = {
    id: string;
    reason: ReportReason;
    details: string;
    status: AdminReport["status"];
    created_at: string;
    cat_id: string | null;
    shelter_id: string | null;
    cat?: { name: string; shelter_id: string; shelter?: { display_name: string } | null } | null;
    shelter?: { display_name: string } | null;
  };
  const rows = check<Row[]>(
    await supabase
      .from("reports")
      .select(
        "id, reason, details, status, created_at, cat_id, shelter_id, cat:cats(name, shelter_id, shelter:profiles!cats_shelter_id_fkey(display_name)), shelter:profiles!reports_shelter_id_fkey(display_name)"
      )
      .order("created_at", { ascending: false })
  );
  return rows.map((r) => ({
    id: r.id,
    reason: r.reason,
    details: r.details,
    status: r.status,
    createdAt: new Date(r.created_at).getTime(),
    catId: r.cat_id,
    catName: r.cat?.name ?? null,
    shelterId: r.shelter_id ?? r.cat?.shelter_id ?? null,
    shelterName: r.shelter?.display_name ?? r.cat?.shelter?.display_name ?? null,
  }));
}

export async function adminResolveReport(id: string, status: "resuelta" | "descartada"): Promise<void> {
  check(await supabase.from("reports").update({ status, resolved_at: new Date().toISOString() }).eq("id", id));
}

// ───────────── Equipo del refugio ─────────────

export type TeamMember = { userId: string; displayName: string; email: string | null; joinedAt: number };

export async function shelterTeam(shelterId: string): Promise<TeamMember[]> {
  type Row = { user_id: string; display_name: string; email: string | null; joined_at: string };
  const rows = check<Row[]>(await supabase.rpc("shelter_team", { p_shelter: shelterId }));
  return rows.map((r) => ({ userId: r.user_id, displayName: r.display_name, email: r.email, joinedAt: new Date(r.joined_at).getTime() }));
}

export async function createInvite(): Promise<string> {
  return check<string>(await supabase.rpc("create_shelter_invite"));
}

export async function inviteInfo(code: string): Promise<{ shelterId: string; shelterName: string; valid: boolean } | null> {
  const rows = check<{ shelter_id: string; shelter_name: string; valid: boolean }[]>(
    await supabase.rpc("invite_info", { p_code: code })
  );
  const r = rows[0];
  return r ? { shelterId: r.shelter_id, shelterName: r.shelter_name, valid: r.valid } : null;
}

export async function joinShelter(code: string): Promise<void> {
  check(await supabase.rpc("join_shelter", { p_code: code }));
}

export async function removeMember(shelterId: string, userId: string): Promise<void> {
  check(await supabase.from("shelter_members").delete().eq("shelter_id", shelterId).eq("user_id", userId));
}

// ───────────── Visitas por michi ─────────────

const viewed = new Set<string>();

/** Cuenta una visita a la ficha (una por michi por sesión; las del propio refugio no cuentan). */
export function registerCatView(catId: string) {
  if (viewed.has(catId)) return;
  viewed.add(catId);
  supabase.rpc("register_cat_view", { p_cat: catId }).then(
    () => {},
    () => {}
  );
}

export type CatStats = { views7d: number; viewsTotal: number; favorites: number };

export async function shelterCatStats(shelterId: string): Promise<Record<string, CatStats>> {
  type Row = { cat_id: string; views_7d: number; views_total: number; favorites: number };
  const rows = check<Row[]>(await supabase.rpc("shelter_cat_stats", { p_shelter: shelterId }));
  return Object.fromEntries(
    rows.map((r) => [r.cat_id, { views7d: Number(r.views_7d), viewsTotal: Number(r.views_total), favorites: Number(r.favorites) }])
  );
}

// ───────────── Avisos por zona ─────────────

export type CatAlert = {
  active: boolean;
  zones: string[];
  lookingFor: "adopcion" | "transito" | "ambos";
  needsCats: boolean;
  needsDogs: boolean;
  needsKids: boolean;
  onlyUrgent: boolean;
};

type AlertRow = {
  active: boolean;
  zones: string[];
  looking_for: CatAlert["lookingFor"];
  needs_cats: boolean;
  needs_dogs: boolean;
  needs_kids: boolean;
  only_urgent: boolean;
};

export async function getMyAlert(userId: string): Promise<CatAlert | null> {
  const r = check<AlertRow | null>(
    await supabase
      .from("cat_alerts")
      .select("active, zones, looking_for, needs_cats, needs_dogs, needs_kids, only_urgent")
      .eq("user_id", userId)
      .maybeSingle()
  );
  return r
    ? {
        active: r.active,
        zones: r.zones ?? [],
        lookingFor: r.looking_for,
        needsCats: r.needs_cats,
        needsDogs: r.needs_dogs,
        needsKids: r.needs_kids,
        onlyUrgent: r.only_urgent,
      }
    : null;
}

export async function saveMyAlert(userId: string, a: CatAlert): Promise<void> {
  const row: AlertRow & { user_id: string } = {
    user_id: userId,
    active: a.active,
    zones: a.zones,
    looking_for: a.lookingFor,
    needs_cats: a.needsCats,
    needs_dogs: a.needsDogs,
    needs_kids: a.needsKids,
    only_urgent: a.onlyUrgent,
  };
  check(await supabase.from("cat_alerts").upsert(row));
}

export async function deleteMyAlert(userId: string): Promise<void> {
  check(await supabase.from("cat_alerts").delete().eq("user_id", userId));
}

/** Zonas donde hay refugios con michis publicados (las mismas del filtro). */
export async function listZones(): Promise<string[]> {
  const cats = await listPublicCats();
  const set = new Set<string>();
  cats.forEach((c) => c.shelter?.city?.trim() && set.add(c.shelter.city.trim()));
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

// ───────────── Hogares de tránsito ─────────────

export type FosterDuration = "semanas" | "meses" | "lo_que_haga_falta";
export const FOSTER_DURATION: Record<FosterDuration, string> = {
  semanas: "Unas semanas",
  meses: "Algunos meses",
  lo_que_haga_falta: "Lo que haga falta",
};

export type FosterHome = {
  active: boolean;
  capacity: number;
  duration: FosterDuration;
  hasCats: boolean;
  hasDogs: boolean;
  hasKids: boolean;
  kittens: boolean;
  specialCare: boolean;
  notes: string;
};

type FosterRow = {
  active: boolean;
  capacity: number;
  duration: FosterDuration;
  has_cats: boolean;
  has_dogs: boolean;
  has_kids: boolean;
  kittens: boolean;
  special_care: boolean;
  notes: string;
};

const fosterFromRow = (r: FosterRow): FosterHome => ({
  active: r.active,
  capacity: r.capacity,
  duration: r.duration,
  hasCats: r.has_cats,
  hasDogs: r.has_dogs,
  hasKids: r.has_kids,
  kittens: r.kittens,
  specialCare: r.special_care,
  notes: r.notes ?? "",
});

export async function getMyFosterHome(userId: string): Promise<FosterHome | null> {
  const r = check<FosterRow | null>(
    await supabase
      .from("foster_homes")
      .select("active, capacity, duration, has_cats, has_dogs, has_kids, kittens, special_care, notes")
      .eq("user_id", userId)
      .maybeSingle()
  );
  return r ? fosterFromRow(r) : null;
}

export async function saveMyFosterHome(userId: string, f: FosterHome): Promise<void> {
  check(
    await supabase.from("foster_homes").upsert({
      user_id: userId,
      active: f.active,
      capacity: f.capacity,
      duration: f.duration,
      has_cats: f.hasCats,
      has_dogs: f.hasDogs,
      has_kids: f.hasKids,
      kittens: f.kittens,
      special_care: f.specialCare,
      notes: f.notes.trim(),
    })
  );
}

export async function deleteMyFosterHome(userId: string): Promise<void> {
  check(await supabase.from("foster_homes").delete().eq("user_id", userId));
}

export type FosterListItem = FosterHome & { userId: string; displayName: string; city: string | null; updatedAt: number };

/** Tránsitos disponibles (solo refugios verificados y su equipo). */
export async function listFosterHomes(): Promise<FosterListItem[]> {
  type Row = FosterRow & { user_id: string; display_name: string; city: string | null; updated_at: string };
  const rows = check<Row[]>(await supabase.rpc("foster_homes_list"));
  return rows.map((r) => ({
    ...fosterFromRow({ ...r, active: true }),
    userId: r.user_id,
    displayName: r.display_name,
    city: r.city,
    updatedAt: new Date(r.updated_at).getTime(),
  }));
}

/** Pedidos ya enviados: claves "catId:userId". */
export async function listMyFosterInvites(): Promise<Set<string>> {
  const rows = check<{ cat_id: string; user_id: string }[]>(await supabase.rpc("my_foster_invites"));
  return new Set(rows.map((r) => `${r.cat_id}:${r.user_id}`));
}

export async function inviteFoster(userId: string, catId: string): Promise<void> {
  check(await supabase.rpc("invite_foster", { p_user: userId, p_cat: catId }));
}

// ───────────── Catsitters ─────────────

type SitterRow = {
  active?: boolean;
  bio: string;
  experience: string;
  photo_url: string | null;
  zones: string[];
  services: SitterService[];
  price_visit: number | null;
  price_night: number | null;
  price_notes: string;
  max_cats: number;
};
const SITTER_COLUMNS = "active, bio, experience, photo_url, zones, services, price_visit, price_night, price_notes, max_cats";

const sitterInputFromRow = (r: SitterRow): SitterProfileInput => ({
  active: r.active ?? true,
  bio: r.bio ?? "",
  experience: r.experience ?? "",
  photoUrl: r.photo_url,
  zones: r.zones ?? [],
  services: r.services ?? [],
  priceVisit: r.price_visit,
  priceNight: r.price_night,
  priceNotes: r.price_notes ?? "",
  maxCats: r.max_cats ?? 3,
});

/** El perfil propio del catsitter (null si todavía no lo armó). */
export async function getMySitterProfile(userId: string): Promise<SitterProfileInput | null> {
  const r = check<SitterRow | null>(
    await supabase.from("catsitter_profiles").select(SITTER_COLUMNS).eq("user_id", userId).maybeSingle()
  );
  return r ? sitterInputFromRow(r) : null;
}

/** Guarda el perfil. Si `newPhotoUri` es una foto nueva del celu, la comprime y la sube primero. */
export async function saveMySitterProfile(userId: string, p: SitterProfileInput, newPhotoUri?: string | null): Promise<void> {
  let photoUrl = p.photoUrl;
  if (newPhotoUri && !/^https?:/.test(newPhotoUri)) photoUrl = await uploadPhoto(userId, newPhotoUri);
  check(
    await supabase.from("catsitter_profiles").upsert({
      user_id: userId,
      active: p.active,
      bio: p.bio.trim(),
      experience: p.experience.trim(),
      photo_url: photoUrl,
      zones: p.zones,
      services: p.services,
      price_visit: p.priceVisit,
      price_night: p.priceNight,
      price_notes: p.priceNotes.trim(),
      max_cats: p.maxCats,
    })
  );
}

type SitterSearchRow = SitterRow & {
  user_id: string;
  display_name: string;
  city: string | null;
  rating: number | string | null;
  reviews: number | string;
  since: string;
};
const catsitterFromRow = (r: SitterSearchRow): Catsitter => {
  const { active: _active, ...rest } = sitterInputFromRow(r);
  return {
    ...rest,
    id: r.user_id,
    displayName: r.display_name,
    city: r.city,
    rating: r.rating == null ? null : Number(r.rating),
    reviews: Number(r.reviews ?? 0),
    since: new Date(r.since).getTime(),
  };
};

/** Catsitters verificados y activos (los mejor reseñados primero). */
export async function searchCatsitters(): Promise<Catsitter[]> {
  return check<SitterSearchRow[]>(await supabase.rpc("search_catsitters")).map(catsitterFromRow);
}

export async function getCatsitter(id: string): Promise<Catsitter | null> {
  const rows = check<SitterSearchRow[]>(await supabase.rpc("search_catsitters", { p_id: id }));
  return rows[0] ? catsitterFromRow(rows[0]) : null;
}

export async function listSitterReviews(sitterId: string): Promise<SitterReview[]> {
  type Row = { id: string; rating: number; comment: string; created_at: string; request_id: string; client?: { display_name: string } | null };
  const rows = check<Row[]>(
    await supabase
      .from("sitter_reviews")
      .select("id, rating, comment, created_at, request_id, client:profiles!sitter_reviews_client_id_fkey(display_name)")
      .eq("sitter_id", sitterId)
      .order("created_at", { ascending: false })
  );
  return rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: new Date(r.created_at).getTime(),
    clientName: r.client?.display_name || "Alguien",
    requestId: r.request_id,
  }));
}

type SitterReqRow = {
  id: string;
  sitter_id: string;
  client_id: string;
  service: SitterService;
  start_date: string;
  end_date: string;
  cats_count: number;
  zone: string;
  message: string;
  status: SitterRequestStatus;
  created_at: string;
  sitter?: { display_name: string } | null;
  client?: { display_name: string; city: string | null } | null;
};
const SITTER_REQ_COLUMNS = "id, sitter_id, client_id, service, start_date, end_date, cats_count, zone, message, status, created_at";
const sitterRequestFromRow = (r: SitterReqRow): SitterRequest => ({
  id: r.id,
  sitterId: r.sitter_id,
  clientId: r.client_id,
  service: r.service,
  startDate: r.start_date,
  endDate: r.end_date,
  catsCount: r.cats_count,
  zone: r.zone,
  message: r.message,
  status: r.status,
  createdAt: new Date(r.created_at).getTime(),
  sitterName: r.sitter?.display_name,
  clientName: r.client?.display_name,
  clientCity: r.client?.city ?? null,
});

export async function createSitterRequest(
  clientId: string,
  d: { sitterId: string; service: SitterService; startDate: string; endDate: string; catsCount: number; zone: string; message: string }
): Promise<void> {
  check(
    await supabase.from("sitter_requests").insert({
      client_id: clientId,
      sitter_id: d.sitterId,
      service: d.service,
      start_date: d.startDate,
      end_date: d.endDate,
      cats_count: d.catsCount,
      zone: d.zone.trim(),
      message: d.message.trim(),
    })
  );
}

/** Consultas que recibió el catsitter. */
export async function listSitterInbox(sitterId: string): Promise<SitterRequest[]> {
  const rows = check<SitterReqRow[]>(
    await supabase
      .from("sitter_requests")
      .select(`${SITTER_REQ_COLUMNS}, client:profiles!sitter_requests_client_id_fkey(display_name, city)`)
      .eq("sitter_id", sitterId)
      .order("created_at", { ascending: false })
  );
  return rows.map(sitterRequestFromRow);
}

/** Consultas que mandó el cliente (con foto del catsitter y si ya dejó reseña). */
export async function listMySitterRequests(clientId: string): Promise<SitterRequest[]> {
  const [rows, reviews] = await Promise.all([
    supabase
      .from("sitter_requests")
      .select(`${SITTER_REQ_COLUMNS}, sitter:profiles!sitter_requests_sitter_id_fkey(display_name)`)
      .eq("client_id", clientId)
      .order("created_at", { ascending: false }),
    supabase.from("sitter_reviews").select("request_id").eq("client_id", clientId),
  ]);
  const reviewed = new Set(check<{ request_id: string }[]>(reviews).map((r) => r.request_id));
  return check<SitterReqRow[]>(rows).map((r) => ({ ...sitterRequestFromRow(r), reviewed: reviewed.has(r.id) }));
}

export async function setSitterRequestStatus(id: string, status: SitterRequestStatus): Promise<void> {
  check(await supabase.from("sitter_requests").update({ status }).eq("id", id));
}

export async function addSitterReview(clientId: string, req: SitterRequest, rating: number, comment: string): Promise<void> {
  check(
    await supabase.from("sitter_reviews").insert({
      request_id: req.id,
      sitter_id: req.sitterId,
      client_id: clientId,
      rating,
      comment: comment.trim().slice(0, 600),
    })
  );
}

export type AdminCatsitter = {
  id: string;
  displayName: string;
  city: string | null;
  bio: string;
  verified: boolean;
  phone: string | null;
  instagram: string | null;
  email: string | null;
  createdAt: number;
  zones: string[];
  services: SitterService[];
  requests: number;
  rating: number | null;
  openReports: number;
};

export async function adminCatsitters(): Promise<AdminCatsitter[]> {
  type Row = {
    id: string;
    display_name: string;
    city: string | null;
    bio: string;
    verified: boolean;
    phone: string | null;
    instagram: string | null;
    email: string | null;
    created_at: string;
    zones: string[];
    services: SitterService[];
    requests: number;
    rating: number | string | null;
    open_reports: number;
  };
  return check<Row[]>(await supabase.rpc("admin_catsitters")).map((r) => ({
    id: r.id,
    displayName: r.display_name,
    city: r.city,
    bio: r.bio,
    verified: r.verified,
    phone: r.phone,
    instagram: r.instagram,
    email: r.email,
    createdAt: new Date(r.created_at).getTime(),
    zones: r.zones ?? [],
    services: r.services ?? [],
    requests: Number(r.requests),
    rating: r.rating == null ? null : Number(r.rating),
    openReports: Number(r.open_reports),
  }));
}
