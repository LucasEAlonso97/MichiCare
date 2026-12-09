import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { Icon } from "../src/components/Icon";
import { colorsTheme, fonts, palette } from "../src/themes/colors";
import { REPORT_REASON } from "../src/types/cat";
import { useAuth } from "../src/lib/auth";
import {
  AdminCatsitter,
  adminCatsitters,
  adminReports,
  adminResolveReport,
  adminSetVerified,
  adminShelters,
  AdminShelter,
} from "../src/lib/api";
import { SITTER_SERVICES } from "../src/types/cat";
import { useLoad } from "../src/lib/useLoad";

type Tab = "refugios" | "catsitters" | "denuncias";

/** Panel de administración: aprobar refugios y revisar denuncias. Solo para admins. */
export default function AdminScreen() {
  const { profile, loading: authLoading } = useAuth();
  const { data, error, loading, reload } = useLoad(async () => {
    if (!profile?.isAdmin) return null;
    const [shelters, reports, sitters] = await Promise.all([adminShelters(), adminReports(), adminCatsitters().catch(() => [])]);
    return { shelters, reports, sitters };
  }, [profile?.isAdmin]);
  const [tab, setTab] = useState<Tab>("refugios");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [showResolved, setShowResolved] = useState(false);

  const pending = useMemo(() => (data?.shelters ?? []).filter((s) => !s.verified), [data]);
  const verified = useMemo(() => (data?.shelters ?? []).filter((s) => s.verified), [data]);
  const pendingSitters = useMemo(() => (data?.sitters ?? []).filter((s) => !s.verified), [data]);
  const verifiedSitters = useMemo(() => (data?.sitters ?? []).filter((s) => s.verified), [data]);
  const openReports = useMemo(() => (data?.reports ?? []).filter((r) => r.status === "abierta"), [data]);
  const closedReports = useMemo(() => (data?.reports ?? []).filter((r) => r.status !== "abierta"), [data]);

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (!profile.isAdmin) return <ErrorView message="Esta sección es solo para el equipo de MichiCare." />;
  if (loading) return <Loading text="Cargando panel…" />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setActionError("");
    try {
      await fn();
      await reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const ShelterCard = ({ s }: { s: AdminShelter }) => (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{s.displayName || "(sin nombre)"}</Text>
          <Text style={styles.muted}>
            {s.city || "Sin zona"} · {s.cats} {s.cats === 1 ? "michi" : "michis"} · desde{" "}
            {new Date(s.createdAt).toLocaleDateString("es-AR")}
          </Text>
        </View>
        {s.openReports ? (
          <View style={styles.reportPill}>
            <Icon name="flag" size={12} color={colorsTheme.error} />
            <Text style={styles.reportPillText}>{s.openReports}</Text>
          </View>
        ) : null}
      </View>
      {s.description ? <Text style={styles.desc}>{s.description}</Text> : null}
      <View style={styles.contactRow}>
        {s.email ? <Contact icon="mail-outline" text={s.email} onPress={() => Linking.openURL(`mailto:${s.email}`)} /> : null}
        {s.phone ? (
          <Contact
            icon="logo-whatsapp"
            text={s.phone}
            onPress={() => {
              let d = s.phone!.replace(/\D/g, "").replace(/^0/, "");
              if (d.length === 10) d = `549${d}`;
              Linking.openURL(`https://wa.me/${d}`);
            }}
          />
        ) : null}
        {s.instagram ? (
          <Contact
            icon="logo-instagram"
            text={s.instagram}
            onPress={() => Linking.openURL(`https://instagram.com/${s.instagram!.replace(/^@/, "")}`)}
          />
        ) : null}
      </View>
      <View style={styles.btnRow}>
        <Pressable style={styles.ghostBtn} onPress={() => router.push(`/refugio/${s.id}`)}>
          <Text style={styles.ghostText}>Ver página</Text>
        </Pressable>
        {s.verified ? (
          <Pressable
            style={[styles.dangerBtn, busy === s.id && { opacity: 0.6 }]}
            disabled={busy === s.id}
            onPress={() => run(s.id, () => adminSetVerified(s.id, false))}
          >
            <Text style={styles.btnText}>Quitar verificación</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.okBtn, busy === s.id && { opacity: 0.6 }]}
            disabled={busy === s.id}
            onPress={() => run(s.id, () => adminSetVerified(s.id, true))}
          >
            <Icon name="shield-checkmark" size={16} color="#fff" />
            <Text style={styles.btnText}>Aprobar</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  const waLink = (phone: string) => {
    let d = phone.replace(/\D/g, "").replace(/^0/, "");
    if (d.length === 10) d = `549${d}`;
    return `https://wa.me/${d}`;
  };

  const SitterCard = ({ s }: { s: AdminCatsitter }) => (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>🐱 {s.displayName || "(sin nombre)"}</Text>
          <Text style={styles.muted}>
            {s.city || "Sin zona"} · {s.requests} {s.requests === 1 ? "consulta" : "consultas"}
            {s.rating != null ? ` · ⭐ ${s.rating.toFixed(1)}` : ""} · desde {new Date(s.createdAt).toLocaleDateString("es-AR")}
          </Text>
        </View>
        {s.openReports ? (
          <View style={styles.reportPill}>
            <Icon name="flag" size={12} color={colorsTheme.error} />
            <Text style={styles.reportPillText}>{s.openReports}</Text>
          </View>
        ) : null}
      </View>
      {s.services.length ? (
        <Text style={styles.muted}>{s.services.map((k) => `${SITTER_SERVICES[k].emoji} ${SITTER_SERVICES[k].label}`).join(" · ")}</Text>
      ) : (
        <Text style={[styles.muted, { color: colorsTheme.error }]}>Todavía no completó su perfil</Text>
      )}
      {s.zones.length ? <Text style={styles.muted}>📍 {s.zones.join(", ")}</Text> : null}
      {s.bio ? <Text style={styles.desc}>{s.bio}</Text> : null}
      <View style={styles.contactRow}>
        {s.email ? <Contact icon="mail-outline" text={s.email} onPress={() => Linking.openURL(`mailto:${s.email}`)} /> : null}
        {s.phone ? <Contact icon="logo-whatsapp" text={s.phone} onPress={() => Linking.openURL(waLink(s.phone!))} /> : null}
        {s.instagram ? (
          <Contact
            icon="logo-instagram"
            text={s.instagram}
            onPress={() => Linking.openURL(`https://instagram.com/${s.instagram!.replace(/^@/, "")}`)}
          />
        ) : null}
      </View>
      <View style={styles.btnRow}>
        {s.verified ? (
          <>
            <Pressable style={styles.ghostBtn} onPress={() => router.push(`/catsitters/${s.id}`)}>
              <Text style={styles.ghostText}>Ver perfil</Text>
            </Pressable>
            <Pressable
              style={[styles.dangerBtn, busy === s.id && { opacity: 0.6 }]}
              disabled={busy === s.id}
              onPress={() => run(s.id, () => adminSetVerified(s.id, false))}
            >
              <Text style={styles.btnText}>Quitar verificación</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            style={[styles.okBtn, busy === s.id && { opacity: 0.6 }]}
            disabled={busy === s.id}
            onPress={() => run(s.id, () => adminSetVerified(s.id, true))}
            accessibilityLabel={`Aprobar a ${s.displayName}`}
          >
            <Icon name="shield-checkmark" size={16} color="#fff" />
            <Text style={styles.btnText}>Aprobar</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <View style={styles.titleRow}>
          <Icon name="shield-half-outline" size={24} color={colorsTheme.primary} />
          <Text style={styles.title}>Administración</Text>
        </View>

        <View style={styles.tabs}>
          {(
            [
              ["refugios", `Refugios${pending.length ? ` (${pending.length})` : ""}`],
              ["catsitters", `Catsitters${pendingSitters.length ? ` (${pendingSitters.length})` : ""}`],
              ["denuncias", `Denuncias${openReports.length ? ` (${openReports.length})` : ""}`],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

        {tab === "catsitters" ? (
          <>
            <Text style={styles.section}>Por aprobar</Text>
            {pendingSitters.length ? (
              pendingSitters.map((s) => <SitterCard key={s.id} s={s} />)
            ) : (
              <Text style={styles.muted}>No hay catsitters esperando aprobación. 🎉</Text>
            )}
            <Text style={styles.section}>Verificados ({verifiedSitters.length})</Text>
            {verifiedSitters.map((s) => (
              <SitterCard key={s.id} s={s} />
            ))}
            <Text style={styles.hint}>
              Van a entrar a casas ajenas: antes de aprobar, hablá con cada catsitter (mejor una videollamada), mirá su
              Instagram y pedí referencias.
            </Text>
          </>
        ) : tab === "refugios" ? (
          <>
            <Text style={styles.section}>Por aprobar</Text>
            {pending.length ? (
              pending.map((s) => <ShelterCard key={s.id} s={s} />)
            ) : (
              <Text style={styles.muted}>No hay refugios esperando aprobación. 🎉</Text>
            )}
            <Text style={styles.section}>Verificados ({verified.length})</Text>
            {verified.map((s) => (
              <ShelterCard key={s.id} s={s} />
            ))}
            <Text style={styles.hint}>
              Antes de aprobar, conviene escribirles y chequear su Instagram para confirmar que es un refugio real.
            </Text>
          </>
        ) : (
          <>
            {openReports.length ? null : <Text style={styles.muted}>No hay denuncias abiertas. 🎉</Text>}
            {[...openReports, ...(showResolved ? closedReports : [])].map((r) => (
              <View key={r.id} style={[styles.card, r.status !== "abierta" && { opacity: 0.6 }]}>
                <View style={styles.cardHead}>
                  <Icon name="flag" size={18} color={r.status === "abierta" ? colorsTheme.error : colorsTheme.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{REPORT_REASON[r.reason]}</Text>
                    <Text style={styles.muted}>
                      {r.catName ? `Michi: ${r.catName} · ` : ""}
                      {r.shelterName ? `Perfil: ${r.shelterName}` : ""} · {new Date(r.createdAt).toLocaleDateString("es-AR")}
                      {r.status !== "abierta" ? ` · ${r.status}` : ""}
                    </Text>
                  </View>
                </View>
                {r.details ? <Text style={styles.desc}>“{r.details}”</Text> : null}
                <View style={styles.btnRow}>
                  {r.catId ? (
                    <Pressable style={styles.ghostBtn} onPress={() => router.push(`/michi/${r.catId}`)}>
                      <Text style={styles.ghostText}>Ver michi</Text>
                    </Pressable>
                  ) : null}
                  {r.shelterId ? (
                    <Pressable
                      style={styles.ghostBtn}
                      onPress={() =>
                        router.push(
                          (data?.sitters ?? []).some((x) => x.id === r.shelterId) ? `/catsitters/${r.shelterId}` : `/refugio/${r.shelterId}`
                        )
                      }
                    >
                      <Text style={styles.ghostText}>Ver perfil</Text>
                    </Pressable>
                  ) : null}
                </View>
                {r.status === "abierta" ? (
                  <View style={styles.btnRow}>
                    <Pressable
                      style={styles.ghostBtn}
                      disabled={busy === r.id}
                      onPress={() => run(r.id, () => adminResolveReport(r.id, "descartada"))}
                    >
                      <Text style={styles.ghostText}>Descartar</Text>
                    </Pressable>
                    {r.shelterId ? (
                      <Pressable
                        style={styles.dangerBtn}
                        disabled={busy === r.id}
                        onPress={() =>
                          run(r.id, async () => {
                            await adminSetVerified(r.shelterId!, false);
                            await adminResolveReport(r.id, "resuelta");
                          })
                        }
                      >
                        <Text style={styles.btnText}>Ocultar refugio</Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      style={styles.okBtn}
                      disabled={busy === r.id}
                      onPress={() => run(r.id, () => adminResolveReport(r.id, "resuelta"))}
                    >
                      <Text style={styles.btnText}>Resuelta</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
            {closedReports.length ? (
              <Pressable onPress={() => setShowResolved(!showResolved)}>
                <Text style={styles.link}>
                  {showResolved ? "Ocultar las ya revisadas" : `Ver las ya revisadas (${closedReports.length})`}
                </Text>
              </Pressable>
            ) : null}
            <Text style={styles.hint}>
              “Ocultar refugio” le quita la verificación: sus michis dejan de verse hasta que lo vuelvas a aprobar.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Contact({ icon, text, onPress }: { icon: "mail-outline" | "logo-whatsapp" | "logo-instagram"; text: string; onPress: () => void }) {
  return (
    <Pressable style={styles.contact} onPress={onPress}>
      <Icon name={icon} size={14} color={colorsTheme.primary} />
      <Text style={styles.contactText} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text },
  tabs: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 14, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: "center" },
  tabActive: { backgroundColor: palette.cacao },
  tabText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  tabTextActive: { color: palette.crema },
  error: { color: colorsTheme.error },
  section: { fontSize: 17, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 8 },
  muted: { color: colorsTheme.muted, fontSize: 13 },
  hint: { color: colorsTheme.muted, fontSize: 12, marginTop: 8 },
  card: { backgroundColor: colorsTheme.card, borderRadius: 16, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 8 },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardTitle: { fontWeight: "800", color: colorsTheme.text, fontSize: 15 },
  desc: { color: colorsTheme.text, lineHeight: 20 },
  contactRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  contact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colorsTheme.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: "100%",
  },
  contactText: { color: colorsTheme.primaryDark, fontWeight: "700", fontSize: 12, flexShrink: 1 },
  reportPill: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colorsTheme.errorBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  reportPillText: { color: colorsTheme.error, fontWeight: "800", fontSize: 12 },
  btnRow: { flexDirection: "row", gap: 8 },
  ghostBtn: { flex: 1, borderWidth: 1, borderColor: colorsTheme.border, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  ghostText: { color: colorsTheme.tabText, fontWeight: "700" },
  okBtn: { flex: 1, flexDirection: "row", gap: 6, justifyContent: "center", backgroundColor: colorsTheme.success, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  dangerBtn: { flex: 1, backgroundColor: colorsTheme.error, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "800" },
});
