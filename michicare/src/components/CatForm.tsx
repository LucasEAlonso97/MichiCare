import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { colorsTheme } from "../themes/colors";
import { ChoiceChip } from "./Choice";
import {
  CatInput,
  FIV_FELV,
  FivFelv,
  MAX_PERSONALITY,
  PERSONALITIES,
  personalityLabel,
  CatStatus,
  LOOKING_FOR_LABEL,
  LookingFor,
  Sex,
  STATUS_LABEL,
  Urgency,
  URGENCY_LABEL,
} from "../types/cat";

const EMPTY: CatInput = {
  name: "",
  photos: [],
  ageMonths: 0,
  sex: "hembra",
  urgency: "media",
  status: "disponible",
  lookingFor: "adopcion",
  neutered: false,
  vaccinated: false,
  dewormed: false,
  healthNotes: "",
  goodWithCats: false,
  goodWithDogs: false,
  goodWithKids: false,
  description: "",
  fivFelv: "sin_testear",
  personality: [],
  color: "",
  specialNeeds: "",
};

type Props = {
  initial?: CatInput;
  submitLabel: string;
  onSubmit: (data: CatInput) => Promise<void> | void;
  onCancel: () => void;
};

export function CatForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [data, setData] = useState<CatInput>(initial ?? EMPTY);
  // La edad se carga en años + meses y se guarda en meses
  const [yearsText, setYearsText] = useState(initial && initial.ageMonths >= 12 ? String(Math.floor(initial.ageMonths / 12)) : "");
  const [monthsText, setMonthsText] = useState(initial ? String(initial.ageMonths % 12) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof CatInput>(key: K, value: CatInput[K]) =>
    setData((d) => ({ ...d, [key]: value }));

  const pickPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.7,
    });
    if (!res.canceled) set("photos", [...data.photos, ...res.assets.map((a) => a.uri)].slice(0, 6));
  };

  const handleSubmit = async () => {
    if (!data.name.trim()) return setError("El nombre es obligatorio");
    const years = yearsText.trim() ? parseInt(yearsText, 10) : 0;
    const months = monthsText.trim() ? parseInt(monthsText, 10) : 0;
    if (!yearsText.trim() && !monthsText.trim()) return setError("Contanos la edad aproximada (años y/o meses)");
    if (Number.isNaN(years) || Number.isNaN(months) || years < 0 || months < 0 || years > 30)
      return setError("Revisá la edad: usá solo números");
    if (months > 11) return setError("En meses poné de 0 a 11 (12 meses = 1 año)");
    const age = years * 12 + months;
    setError("");
    setBusy(true);
    try {
      await onSubmit({ ...data, name: data.name.trim(), ageMonths: age });
    } catch (e) {
      setError((e as Error).message || "No se pudo guardar. Probá de nuevo.");
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Fotos */}
      <Text style={styles.section}>Fotos</Text>
      <ScrollView horizontal contentContainerStyle={{ gap: 8 }} showsHorizontalScrollIndicator={false}>
        {data.photos.map((uri, i) => (
          <View key={uri}>
            <Pressable
              onPress={() => i > 0 && set("photos", [uri, ...data.photos.filter((p) => p !== uri)])}
              accessibilityLabel={i === 0 ? "Foto principal" : "Usar como foto principal"}
            >
              <Image source={{ uri }} style={[styles.thumb, i === 0 && styles.mainThumb]} />
            </Pressable>
            <Text style={[styles.thumbLabel, i === 0 && styles.thumbLabelMain]}>
              {i === 0 ? "⭐ Principal" : "Tocá para destacar"}
            </Text>
            <Pressable
              style={styles.removePhoto}
              onPress={() => set("photos", data.photos.filter((p) => p !== uri))}
            >
              <Text style={{ color: "#fff", fontWeight: "800" }}>×</Text>
            </Pressable>
          </View>
        ))}
        {data.photos.length < 6 && (
          <Pressable style={[styles.thumb, styles.addPhoto]} onPress={pickPhotos}>
            <Text style={{ fontSize: 26, color: colorsTheme.primary }}>+</Text>
            <Text style={{ fontSize: 11, color: colorsTheme.primary }}>Agregar</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Datos básicos */}
      <Text style={styles.section}>Datos</Text>
      <Text style={styles.label}>Nombre *</Text>
      <TextInput
        style={styles.input}
        value={data.name}
        onChangeText={(v) => set("name", v)}
        placeholder="Ej: Pimienta"
        placeholderTextColor={colorsTheme.placeholder}
      />
      <Text style={styles.label}>Edad aproximada *</Text>
      <View style={styles.ageRow}>
        <View style={styles.ageField}>
          <TextInput
            style={[styles.input, styles.ageInput]}
            value={yearsText}
            onChangeText={(v) => setYearsText(v.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="0"
            placeholderTextColor={colorsTheme.placeholder}
            accessibilityLabel="Años"
          />
          <Text style={styles.ageUnit}>años</Text>
        </View>
        <View style={styles.ageField}>
          <TextInput
            style={[styles.input, styles.ageInput]}
            value={monthsText}
            onChangeText={(v) => setMonthsText(v.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="0"
            placeholderTextColor={colorsTheme.placeholder}
            accessibilityLabel="Meses"
          />
          <Text style={styles.ageUnit}>meses</Text>
        </View>
      </View>
      <Text style={styles.label}>Sexo</Text>
      <Segmented<Sex>
        value={data.sex}
        options={[
          ["hembra", "Hembra"],
          ["macho", "Macho"],
        ]}
        onChange={(v) => set("sex", v)}
      />
      <Text style={styles.label}>Color o pelaje</Text>
      <TextInput
        style={styles.input}
        value={data.color}
        onChangeText={(v) => set("color", v)}
        maxLength={40}
        placeholder="Ej: atigrado gris, negro, tricolor"
        placeholderTextColor={colorsTheme.placeholder}
      />

      {/* Publicación */}
      <Text style={styles.section}>Publicación</Text>
      <Text style={styles.label}>Urgencia</Text>
      <Segmented<Urgency>
        value={data.urgency}
        options={(Object.keys(URGENCY_LABEL) as Urgency[]).map((u) => [u, URGENCY_LABEL[u]])}
        onChange={(v) => set("urgency", v)}
      />
      <Text style={styles.label}>Busca</Text>
      <Segmented<LookingFor>
        value={data.lookingFor}
        options={(Object.keys(LOOKING_FOR_LABEL) as LookingFor[]).map((l) => [
          l,
          l === "ambos" ? "Ambos" : LOOKING_FOR_LABEL[l],
        ])}
        onChange={(v) => set("lookingFor", v)}
      />
      <Text style={styles.label}>Estado</Text>
      <Segmented<CatStatus>
        value={data.status}
        options={(Object.keys(STATUS_LABEL) as CatStatus[]).map((s) => [s, STATUS_LABEL[s]])}
        onChange={(v) => set("status", v)}
      />

      {/* Salud */}
      <Text style={styles.section}>Salud</Text>
      <Toggle label="Castrado/a" value={data.neutered} onChange={(v) => set("neutered", v)} />
      <Toggle label="Vacunado/a" value={data.vaccinated} onChange={(v) => set("vaccinated", v)} />
      <Toggle label="Desparasitado/a" value={data.dewormed} onChange={(v) => set("dewormed", v)} />
      <Text style={styles.label}>Test de FIV / FeLV</Text>
      <View style={styles.wrap}>
        {(Object.keys(FIV_FELV) as FivFelv[]).map((k) => (
          <ChoiceChip key={k} label={FIV_FELV[k]} active={data.fivFelv === k} onPress={() => set("fivFelv", k)} />
        ))}
      </View>
      {data.fivFelv !== "sin_testear" && data.fivFelv !== "negativo" ? (
        <Text style={styles.hint}>
          Un michi positivo puede tener una vida larga y feliz. Contá en “Necesidades especiales” qué cuidados necesita.
        </Text>
      ) : null}
      <Text style={styles.label}>Necesidades especiales</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={data.specialNeeds}
        onChangeText={(v) => set("specialNeeds", v)}
        maxLength={500}
        placeholder="Ej: le falta un ojo, dieta renal, medicación diaria (dejalo vacío si no tiene)"
        placeholderTextColor={colorsTheme.placeholder}
        multiline
      />
      <Text style={styles.label}>Otras notas de salud</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={data.healthNotes}
        onChangeText={(v) => set("healthNotes", v)}
        placeholder="Condiciones especiales, tratamientos..."
        placeholderTextColor={colorsTheme.placeholder}
        multiline
      />

      {/* Carácter */}
      <Text style={styles.section}>Carácter</Text>
      <Text style={styles.hint}>Elegí hasta {MAX_PERSONALITY}: ayuda a que lo encuentre la familia indicada.</Text>
      <View style={styles.wrap}>
        {PERSONALITIES.map((p) => {
          const on = data.personality.includes(p);
          return (
            <ChoiceChip
              key={p}
              label={personalityLabel(p, data.sex)}
              active={on}
              onPress={() =>
                set(
                  "personality",
                  on ? data.personality.filter((x) => x !== p) : data.personality.length < MAX_PERSONALITY ? [...data.personality, p] : data.personality
                )
              }
            />
          );
        })}
      </View>

      {/* Convivencia */}
      <Text style={styles.section}>Convivencia</Text>
      <Toggle label="Se lleva bien con gatos" value={data.goodWithCats} onChange={(v) => set("goodWithCats", v)} />
      <Toggle label="Se lleva bien con perros" value={data.goodWithDogs} onChange={(v) => set("goodWithDogs", v)} />
      <Toggle label="Se lleva bien con niños" value={data.goodWithKids} onChange={(v) => set("goodWithKids", v)} />

      <Text style={styles.section}>Historia</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={data.description}
        onChangeText={(v) => set("description", v)}
        placeholder="Contá su historia y su carácter"
        placeholderTextColor={colorsTheme.placeholder}
        multiline
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
        onPress={handleSubmit}
        disabled={busy}
      >
        <Text style={styles.primaryBtnText}>
          {busy ? (data.photos.length ? "Subiendo fotos y guardando..." : "Guardando...") : submitLabel}
        </Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} onPress={onCancel}>
        <Text style={styles.secondaryBtnText}>Cancelar</Text>
      </Pressable>
    </ScrollView>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          onPress={() => onChange(key)}
          style={[styles.segment, value === key && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, value === key && styles.segmentTextActive]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colorsTheme.primary, false: colorsTheme.border }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ageRow: { flexDirection: "row", gap: 12 },
  ageField: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  ageInput: { flex: 1, width: 0, minWidth: 0, textAlign: "center" }, // width 0: en la web el input trae un ancho propio
  ageUnit: { color: colorsTheme.text, fontWeight: "700" },
  container: { padding: 16, paddingBottom: 40, gap: 8 },
  section: { fontSize: 15, fontWeight: "800", color: colorsTheme.text, marginTop: 14 },
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colorsTheme.inputText,
  },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hint: { fontSize: 12, color: colorsTheme.muted, lineHeight: 17 },
  thumb: { width: 90, height: 90, borderRadius: 12 },
  mainThumb: { borderWidth: 3, borderColor: colorsTheme.highlight },
  thumbLabel: { fontSize: 9, color: colorsTheme.muted, textAlign: "center", marginTop: 3, width: 90 },
  thumbLabelMain: { fontSize: 11, color: colorsTheme.text, fontWeight: "800" },
  addPhoto: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colorsTheme.primary,
    backgroundColor: colorsTheme.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  removePhoto: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  segmented: { flexDirection: "row", flexWrap: "wrap", backgroundColor: colorsTheme.tabBg, borderRadius: 12, padding: 4, gap: 4 },
  segment: { flexGrow: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 10, alignItems: "center" },
  segmentActive: { backgroundColor: colorsTheme.primary },
  segmentText: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText },
  segmentTextActive: { color: "#fff" },
  toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 2 },
  toggleLabel: { color: colorsTheme.text },
  error: { color: colorsTheme.error, fontSize: 13, marginTop: 6 },
  primaryBtn: { marginTop: 16, backgroundColor: colorsTheme.primary, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontWeight: "800" },
  secondaryBtn: { paddingVertical: 12, alignItems: "center" },
  secondaryBtnText: { color: colorsTheme.primary, fontWeight: "700" },
});
