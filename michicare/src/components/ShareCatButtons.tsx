// Compartir un michi: WhatsApp (texto + link) y "Compartir" con la foto donde el celu lo permite.
import { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "./Icon";
import { colorsTheme, palette } from "../themes/colors";
import { Cat, formatAge, personalityLabel } from "../types/cat";
import { michiUrl } from "../lib/links";

const WHATSAPP_GREEN = "#1FA855";

/** Texto para mandar por WhatsApp o redes. */
export function catShareText(cat: Cat, shelterName?: string | null): string {
  const busca = cat.lookingFor === "transito" ? "un tránsito" : cat.lookingFor === "ambos" ? "familia o tránsito" : "familia";
  const zone = cat.shelter?.city?.trim();
  const living = [cat.goodWithCats && "gatos", cat.goodWithDogs && "perros", cat.goodWithKids && "chicos"].filter(Boolean);
  const desc = cat.description.trim().split("\n")[0];
  const lines = [
    `${cat.urgency === "alta" ? "🚨 ¡URGENTE! " : "🐾 "}${cat.name} busca ${busca}`,
    `${cat.sex === "hembra" ? "Hembra" : "Macho"} · ${formatAge(cat.ageMonths)}${zone ? ` · ${zone}` : ""}`,
    desc ? (desc.length > 160 ? `${desc.slice(0, 157)}…` : desc) : "",
    living.length ? `Se lleva bien con ${living.join(", ").replace(/, ([^,]*)$/, " y $1")} 💛` : "",
    cat.personality.length ? cat.personality.slice(0, 3).map((p) => personalityLabel(p, cat.sex)).join(" · ") : "",
    [cat.neutered && (cat.sex === "hembra" ? "Castrada" : "Castrado"), cat.vaccinated && (cat.sex === "hembra" ? "vacunada" : "vacunado"), cat.fivFelv === "negativo" && "FIV/FeLV negativo"]
      .filter(Boolean)
      .join(", ")
      .replace(/^./, (c) => c.toUpperCase()),
  ];
  const footer = [
    `Conocé a ${cat.name} 👉 ${michiUrl(cat.id)}`,
    shelterName || cat.shelter?.displayName ? `— ${shelterName || cat.shelter?.displayName} en MichiCare` : "",
  ];
  const clean = (l: string[]) => l.filter((x) => x.trim() !== "").join("\n");
  return `${clean(lines)}\n\n${clean(footer)}`;
}

export function ShareCatButtons({ cat, shelterName }: { cat: Cat; shelterName?: string | null }) {
  const [msg, setMsg] = useState("");
  if (cat.status === "adoptado") return null;
  const text = catShareText(cat, shelterName);

  const whatsapp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    if (Platform.OS === "web") window.open(url, "_blank", "noopener");
    else Linking.openURL(url);
  };

  const share = async () => {
    setMsg("");
    if (Platform.OS !== "web") return whatsapp();
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      // Con foto, si el celu lo permite (Android/iPhone)
      if (nav.share && cat.photos[0]) {
        const blob = await fetch(cat.photos[0]).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
        const file = blob ? new File([blob], `${cat.name}.jpg`, { type: blob.type || "image/jpeg" }) : null;
        if (file && nav.canShare?.({ files: [file], text })) {
          await nav.share({ files: [file], text });
          return;
        }
      }
      if (nav.share) {
        await nav.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setMsg("✓ Texto y link copiados: pegalos donde quieras");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("No se pudo compartir. Probá con WhatsApp.");
    }
  };

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Pressable style={({ pressed }) => [styles.btn, styles.wa, pressed && { opacity: 0.85 }]} onPress={whatsapp} accessibilityLabel={`Compartir a ${cat.name} por WhatsApp`}>
          <Icon name="logo-whatsapp" size={20} color="#fff" />
          <Text style={styles.waText}>WhatsApp</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.btn, styles.other, pressed && { opacity: 0.85 }]} onPress={share} accessibilityLabel={`Compartir a ${cat.name}`}>
          <Icon name="share-social-outline" size={20} color={palette.cacao} />
          <Text style={styles.otherText}>Compartir</Text>
        </Pressable>
      </View>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", borderRadius: 999, paddingVertical: 11 },
  wa: { backgroundColor: WHATSAPP_GREEN },
  waText: { color: "#fff", fontWeight: "800" },
  other: { backgroundColor: colorsTheme.card, borderWidth: 1, borderColor: colorsTheme.border },
  otherText: { color: palette.cacao, fontWeight: "800" },
  msg: { color: palette.salviaDark, fontWeight: "700", fontSize: 13, textAlign: "center" },
});
