import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatCard } from "../../src/components/CatCard";
import { FadeIn } from "../../src/components/FadeIn";
import { ErrorView, Loading } from "../../src/components/Loading";
import { colorsTheme, statusColors } from "../../src/themes/colors";
import { CatStatus, sortByPriority, STATUS_LABEL } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { HeaderActions } from "../../src/components/HeaderActions";
import { listMyCats, listShelterRequests } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";

const STATUSES = Object.keys(STATUS_LABEL) as CatStatus[];

export default function ShelterPanel() {
  const { profile } = useAuth();
  const shelterId = profile!.id;
  const { data, error, loading, reload } = useLoad(
    async () => {
      const [cats, requests] = await Promise.all([listMyCats(shelterId), listShelterRequests(shelterId)]);
      return { cats, pending: requests.filter((r) => r.status === "pendiente").length };
    },
    [shelterId]
  );
  const cats = useMemo(() => data?.cats ?? [], [data]);
  const pending = data?.pending ?? 0;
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

  if (loading) return <Loading text="Cargando tus gatitos..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {profile!.displayName || "Panel del refugio"}
          </Text>
          <Text style={styles.subtitle}>
            {cats.length} {cats.length === 1 ? "gatito" : "gatitos"} · {urgentCount}{" "}
            {urgentCount === 1 ? "urgente" : "urgentes"}
          </Text>
        </View>
        <HeaderActions />
      </View>

      <Pressable style={styles.publicBtn} onPress={() => router.push(`/refugio/${shelterId}`)}>
        <Text style={styles.publicText}>🏠 Ver mi página pública</Text>
        <Text style={styles.link}>›</Text>
      </Pressable>

      <Pressable style={styles.requestsBtn} onPress={() => router.push("/shelter/requests")}>
        <Text style={styles.requestsText}>📨 Solicitudes</Text>
        {pending > 0 ? (
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingText}>{pending} {pending === 1 ? "nueva" : "nuevas"}</Text>
          </View>
        ) : (
          <Text style={styles.subtitle}>Sin pendientes</Text>
        )}
      </Pressable>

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
        contentContainerStyle={{ gap: 14, paddingBottom: 90 }}
        renderItem={({ item, index }) => (
          <FadeIn index={index}>
            <CatCard cat={item} showStatus onPress={() => router.push(`/shelter/cat/${item.id}`)} />
          </FadeIn>
        )}
        onRefresh={reload}
        refreshing={false}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {cats.length === 0
              ? "Todavía no cargaste gatitos.\nTocá “Agregar gatito” para empezar."
              : "No hay gatitos en este estado."}
          </Text>
        }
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
  publicBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colorsTheme.primaryLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  publicText: { fontWeight: "800", color: colorsTheme.primaryDark },
  requestsBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  requestsText: { fontWeight: "800", color: colorsTheme.text },
  pendingBadge: { backgroundColor: colorsTheme.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  pendingText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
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
