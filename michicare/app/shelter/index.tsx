import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCats } from "../../src/store/CatsContext";
import { CatCard } from "../../src/components/CatCard";
import { colorsTheme, statusColors } from "../../src/themes/colors";
import { CatStatus, sortByPriority, STATUS_LABEL } from "../../src/types/cat";

const STATUSES = Object.keys(STATUS_LABEL) as CatStatus[];

export default function ShelterPanel() {
  const { cats } = useCats();
  const [filter, setFilter] = useState<CatStatus | null>(null);

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<CatStatus, number>;
    cats.forEach((cat) => c[cat.status]++);
    return c;
  }, [cats]);

  const urgentCount = cats.filter((c) => c.urgency === "alta" && c.status !== "adoptado").length;

  const visible = useMemo(
    () => sortByPriority(filter ? cats.filter((c) => c.status === filter) : cats),
    [cats, filter]
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Panel del refugio</Text>
          <Text style={styles.subtitle}>
            {cats.length} gatitos · {urgentCount} urgentes
          </Text>
        </View>
        <Pressable onPress={() => router.replace("/auth/login")}>
          <Text style={styles.link}>Salir</Text>
        </Pressable>
      </View>

      {/* Vista de estados */}
      <View style={styles.statusGrid}>
        {STATUSES.map((s) => {
          const active = filter === s;
          return (
            <Pressable
              key={s}
              onPress={() => setFilter(active ? null : s)}
              style={[
                styles.statusBox,
                { backgroundColor: statusColors[s].bg },
                active && { borderColor: statusColors[s].fg },
              ]}
            >
              <Text style={[styles.statusCount, { color: statusColors[s].fg }]}>{counts[s]}</Text>
              <Text style={[styles.statusLabel, { color: statusColors[s].fg }]}>{STATUS_LABEL[s]}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>
          {filter ? STATUS_LABEL[filter] : "Todos"} · por urgencia
        </Text>
        {filter && (
          <Pressable onPress={() => setFilter(null)}>
            <Text style={styles.link}>Ver todos</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 90 }}
        renderItem={({ item }) => (
          <CatCard cat={item} onPress={() => router.push(`/shelter/cat/${item.id}`)} />
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay gatitos en este estado.</Text>}
      />

      <Pressable style={styles.fab} onPress={() => router.push("/shelter/cat/new")}>
        <Text style={styles.fabText}>+ Agregar gatito</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg, paddingHorizontal: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12 },
  title: { fontSize: 22, fontWeight: "800", color: colorsTheme.text },
  subtitle: { fontSize: 13, color: colorsTheme.muted, marginTop: 2 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  statusGrid: { flexDirection: "row", gap: 8, marginBottom: 14 },
  statusBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  statusCount: { fontSize: 20, fontWeight: "800" },
  statusLabel: { fontSize: 10, fontWeight: "700", textAlign: "center" },
  listHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colorsTheme.tabText },
  empty: { textAlign: "center", color: colorsTheme.muted, marginTop: 24 },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 16,
    left: 16,
    backgroundColor: colorsTheme.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  fabText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
