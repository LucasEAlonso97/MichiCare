import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatCard } from "../../src/components/CatCard";
import { ErrorView, Loading } from "../../src/components/Loading";
import { colorsTheme } from "../../src/themes/colors";
import { Cat, sortByPriority } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { listPublicCats } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";

type Seeking = "todos" | "adopcion" | "transito";
type Living = "goodWithCats" | "goodWithDogs" | "goodWithKids";

const LIVING: [Living, string][] = [
  ["goodWithCats", "🐱 Con gatos"],
  ["goodWithDogs", "🐶 Con perros"],
  ["goodWithKids", "🧒 Con niños"],
];

// A propósito NO hay filtro por edad (ver docs/REQUERIMIENTOS.md).

export default function UserHome() {
  const { profile, signOut } = useAuth();
  const { data, error, loading, reload } = useLoad(listPublicCats, []);
  const [seeking, setSeeking] = useState<Seeking>("todos");
  const [city, setCity] = useState<string | null>(null);
  const [living, setLiving] = useState<Living[]>([]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    (data ?? []).forEach((c) => c.shelter?.city && set.add(c.shelter.city.trim()));
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [data]);

  const visible = useMemo(() => {
    const matches = (c: Cat) =>
      (seeking === "todos" || c.lookingFor === seeking || c.lookingFor === "ambos") &&
      (!city || c.shelter?.city?.trim() === city) &&
      living.every((l) => c[l]);
    return sortByPriority((data ?? []).filter(matches));
  }, [data, seeking, city, living]);

  if (loading) return <Loading text="Buscando michis..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const toggleLiving = (l: Living) =>
    setLiving((prev) => (prev.includes(l) ? prev.filter((x) => x !== l) : [...prev, l]));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Hola{profile?.displayName ? `, ${profile.displayName}` : ""} 👋</Text>
          <Text style={styles.subtitle}>Primero, los que más necesitan un hogar</Text>
        </View>
        <Pressable
          onPress={async () => {
            await signOut();
            router.replace("/auth/login");
          }}
        >
          <Text style={styles.link}>Salir</Text>
        </Pressable>
      </View>

      <Pressable style={styles.myRequests} onPress={() => router.push("/user/requests")}>
        <Text style={styles.myRequestsText}>📨 Mis solicitudes</Text>
        <Text style={styles.link}>Ver ›</Text>
      </Pressable>

      {/* Filtros */}
      <View style={styles.segmented}>
        {(
          [
            ["todos", "Todos"],
            ["adopcion", "Adopción"],
            ["transito", "Tránsito"],
          ] as [Seeking, string][]
        ).map(([k, label]) => (
          <Pressable key={k} onPress={() => setSeeking(k)} style={[styles.segment, seeking === k && styles.segmentActive]}>
            <Text style={[styles.segmentText, seeking === k && styles.segmentTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {cities.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="📍 Todas las zonas" active={!city} onPress={() => setCity(null)} />
          {cities.map((c) => (
            <Chip key={c} label={c} active={city === c} onPress={() => setCity(city === c ? null : c)} />
          ))}
        </ScrollView>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {LIVING.map(([l, label]) => (
          <Chip key={l} label={label} active={living.includes(l)} onPress={() => toggleLiving(l)} />
        ))}
      </ScrollView>

      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
        onRefresh={reload}
        refreshing={false}
        renderItem={({ item }) => <CatCard cat={item} onPress={() => router.push(`/user/cat/${item.id}`)} />}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {data?.length ? "Ningún gatito coincide con los filtros." : "Todavía no hay gatitos publicados."}
          </Text>
        }
      />
    </SafeAreaView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg, paddingHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 8 },
  title: { fontSize: 22, fontWeight: "800", color: colorsTheme.text },
  subtitle: { fontSize: 13, color: colorsTheme.muted, marginTop: 2 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  myRequests: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  myRequestsText: { fontWeight: "800", color: colorsTheme.text },
  segmented: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 12, padding: 4, marginBottom: 8 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center" },
  segmentActive: { backgroundColor: colorsTheme.primary },
  segmentText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  segmentTextActive: { color: "#fff" },
  chips: { gap: 6, paddingBottom: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colorsTheme.primaryLight, borderColor: colorsTheme.primary },
  chipText: { fontSize: 12, color: colorsTheme.tabText, fontWeight: "600" },
  chipTextActive: { color: colorsTheme.primary, fontWeight: "800" },
  empty: { textAlign: "center", color: colorsTheme.muted, marginTop: 24 },
});
