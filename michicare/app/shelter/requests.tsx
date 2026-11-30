import { useMemo, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { RequestStatusBadge } from "../../src/components/Badges";
import { ContactLinks } from "../../src/components/ContactLinks";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { AdoptionRequest, REQUEST_TYPE_LABEL, RequestStatus } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { listContacts, listShelterRequests, markAdoptedBy, setRequestStatus } from "../../src/lib/api";
import { Icon } from "../../src/components/Icon";
import { PawRain } from "../../src/components/PawRain";
import { useLoad } from "../../src/lib/useLoad";

type Tab = "pendiente" | "resueltas";

export default function ShelterRequests() {
  const { profile } = useAuth();
  const shelterId = profile!.shelterId!;
  const { data, error, loading, reload } = useLoad(async () => {
    const requests = await listShelterRequests(shelterId);
    const contacts = await listContacts(requests.map((r) => r.userId));
    return { requests, contacts };
  }, [shelterId]);
  const [tab, setTab] = useState<Tab>("pendiente");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [openCommit, setOpenCommit] = useState<string | null>(null);
  const [confirmAdopt, setConfirmAdopt] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const adopt = async (r: AdoptionRequest) => {
    setBusyId(r.id);
    setActionError("");
    try {
      await markAdoptedBy(r.catId, r.userId);
      setConfirmAdopt(null);
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 3200);
      await reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const visible = useMemo(
    () =>
      (data?.requests ?? []).filter((r) =>
        tab === "pendiente" ? r.status === "pendiente" : r.status !== "pendiente"
      ),
    [data, tab]
  );

  if (loading) return <Loading text="Cargando solicitudes..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const respond = async (r: AdoptionRequest, status: RequestStatus) => {
    setBusyId(r.id);
    setActionError("");
    try {
      await setRequestStatus(r.id, status);
      await reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = (data?.requests ?? []).filter((r) => r.status === "pendiente").length;

  return (
    <SafeAreaView style={styles.container}>
      {celebrate ? <PawRain /> : null}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>‹ Panel</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>Solicitudes</Text>

      <View style={styles.tabs}>
        {(
          [
            ["pendiente", `Pendientes (${pendingCount})`],
            ["resueltas", "Respondidas"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {actionError ? <Text style={styles.danger}>{actionError}</Text> : null}

      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
        onRefresh={reload}
        refreshing={false}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {tab === "pendiente" ? "No tenés solicitudes pendientes." : "Todavía no respondiste solicitudes."}
          </Text>
        }
        renderItem={({ item: r }) => {
          const contact = data?.contacts[r.userId];
          return (
            <View style={styles.card}>
              <Pressable style={styles.catRow} onPress={() => router.push(`/shelter/cat/${r.catId}`)}>
                {r.cat?.photos[0] ? (
                  <Image source={{ uri: r.cat.photos[0] }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Text>🐱</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.catName}>
                    {REQUEST_TYPE_LABEL[r.type]} de {r.cat?.name ?? "—"}
                  </Text>
                  <Text style={styles.muted}>{new Date(r.createdAt).toLocaleDateString("es-AR")}</Text>
                </View>
                <RequestStatusBadge status={r.status} />
              </Pressable>

              <Text style={styles.applicant}>
                👤 {r.applicant?.displayName || "Sin nombre"}
                {r.applicant?.city ? ` · ${r.applicant.city}` : ""}
              </Text>
              <Text style={styles.muted}>
                Vive en {r.housing === "casa" ? "casa" : "departamento"} ·{" "}
                {r.hasOtherPets ? "tiene otros animales" : "no tiene otros animales"}
              </Text>
              {r.message ? <Text style={styles.message}>“{r.message}”</Text> : null}
              {r.commitments.length ? (
                <Pressable onPress={() => setOpenCommit(openCommit === r.id ? null : r.id)}>
                  <Text style={styles.commitSummary}>
                    🤝 Aceptó el compromiso ({r.commitments.length} puntos) {openCommit === r.id ? "▴" : "▾"}
                  </Text>
                  {openCommit === r.id
                    ? r.commitments.map((c) => (
                        <Text key={c} style={styles.commitItem}>
                          ✓ {c}
                        </Text>
                      ))
                    : null}
                </Pressable>
              ) : null}
              {contact ? <ContactLinks contact={contact} /> : null}

              {r.status === "pendiente" && (
                <View style={styles.actions}>
                  <Pressable
                    disabled={busyId === r.id}
                    style={[styles.btn, styles.reject]}
                    onPress={() => respond(r, "rechazada")}
                  >
                    <Text style={styles.rejectText}>Rechazar</Text>
                  </Pressable>
                  <Pressable
                    disabled={busyId === r.id}
                    style={[styles.btn, styles.accept, busyId === r.id && { opacity: 0.6 }]}
                    onPress={() => respond(r, "aceptada")}
                  >
                    <Text style={styles.acceptText}>{busyId === r.id ? "..." : "Aceptar"}</Text>
                  </Pressable>
                </View>
              )}
              {r.status === "aceptada" && r.type === "adopcion" && r.cat?.status !== "adoptado" ? (
                confirmAdopt === r.id ? (
                  <View style={styles.adoptConfirm}>
                    <Text style={styles.adoptConfirmText}>
                      ¿{r.cat?.name} ya se fue a vivir con {r.applicant?.displayName || "esta persona"}? Va a pasar a
                      Adoptad{r.cat?.sex === "macho" ? "o" : "a"}, su familia va a ver la libreta sanitaria y le vamos a
                      pedir fotos de seguimiento.
                    </Text>
                    <View style={styles.actions}>
                      <Pressable style={[styles.btn, styles.reject]} onPress={() => setConfirmAdopt(null)}>
                        <Text style={styles.rejectText}>Todavía no</Text>
                      </Pressable>
                      <Pressable
                        disabled={busyId === r.id}
                        style={[styles.btn, styles.adoptBtn, busyId === r.id && { opacity: 0.6 }]}
                        onPress={() => adopt(r)}
                      >
                        <Text style={styles.acceptText}>{busyId === r.id ? "..." : "Sí, ¡se fue a casa!"}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable style={styles.adoptCta} onPress={() => setConfirmAdopt(r.id)}>
                    <Icon name="home-outline" size={18} color="#fff" />
                    <Text style={styles.acceptText}>Marcar a {r.cat?.name} como adoptad{r.cat?.sex === "macho" ? "o" : "a"}</Text>
                  </Pressable>
                )
              ) : null}
              {r.status === "aceptada" && r.cat?.status === "adoptado" ? (
                <Pressable style={styles.adoptedRow} onPress={() => router.push(`/cuidado/${r.catId}`)}>
                  <Icon name="sparkles-outline" size={16} color={colorsTheme.success} />
                  <Text style={styles.adoptedText}>Adoptad{r.cat?.sex === "macho" ? "o" : "a"} · ver libreta y seguimiento</Text>
                </Pressable>
              ) : null}
              {r.status === "pendiente" && (
                <Text style={styles.hint}>
                  Al aceptar, {r.cat?.name} pasa a “En proceso” y la persona ve tu contacto.
                </Text>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg, paddingHorizontal: 16 },
  topBar: { paddingVertical: 12 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  danger: { color: colorsTheme.error, marginBottom: 8 },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text, marginBottom: 12 },
  tabs: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 12, padding: 4, marginBottom: 12 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: "center" },
  tabActive: { backgroundColor: colorsTheme.primary },
  tabText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  tabTextActive: { color: "#fff" },
  empty: { textAlign: "center", color: colorsTheme.muted, marginTop: 24 },
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 12,
    gap: 6,
  },
  catRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  thumbEmpty: { backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  catName: { fontWeight: "800", color: colorsTheme.text },
  muted: { color: colorsTheme.muted, fontSize: 12 },
  applicant: { fontWeight: "700", color: colorsTheme.text, marginTop: 4 },
  message: { color: colorsTheme.text, fontStyle: "italic" },
  commitSummary: { color: colorsTheme.success, fontWeight: "800", fontSize: 13 },
  commitItem: { color: colorsTheme.text, fontSize: 12, marginTop: 3, marginLeft: 6 },
  actions: { flexDirection: "row", gap: 8, marginTop: 6 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  reject: { borderWidth: 1, borderColor: colorsTheme.border },
  rejectText: { color: colorsTheme.tabText, fontWeight: "700" },
  accept: { backgroundColor: colorsTheme.primary },
  acceptText: { color: "#fff", fontWeight: "800" },
  adoptCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colorsTheme.success,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 6,
  },
  adoptBtn: { backgroundColor: colorsTheme.success },
  adoptConfirm: { backgroundColor: colorsTheme.successBg, borderRadius: 12, padding: 12, gap: 6, marginTop: 6 },
  adoptConfirmText: { color: colorsTheme.text, lineHeight: 20 },
  adoptedRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  adoptedText: { color: colorsTheme.success, fontWeight: "800" },
  hint: { fontSize: 11, color: colorsTheme.muted },
});
