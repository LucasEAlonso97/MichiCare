// Panel del catsitter: estado del perfil, consultas recibidas y reseñas.
import { useMemo, useState } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { HeaderActions } from "../../src/components/HeaderActions";
import { ContactLinks } from "../../src/components/ContactLinks";
import { Icon, IconName } from "../../src/components/Icon";
import { ErrorView, Loading } from "../../src/components/Loading";
import { PushCard } from "../../src/components/PushCard";
import { RatingLine, Stars } from "../../src/components/Sitter";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { Contact, formatDateRange, SITTER_SERVICES, SITTER_STATUS_LABEL, SitterRequest, SitterRequestStatus } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { getMySitterProfile, listContacts, listSitterInbox, listSitterReviews, setSitterRequestStatus } from "../../src/lib/api";
import { sitterUrl } from "../../src/lib/links";
import { useLoad } from "../../src/lib/useLoad";

const LOGO = require("../../src/assets/logo.png");

export default function CatsitterHome() {
  const { profile } = useAuth();
  const uid = profile!.id;
  const { data, error, loading, reload, setData } = useLoad(async () => {
    const [sitter, inbox, reviews] = await Promise.all([getMySitterProfile(uid), listSitterInbox(uid), listSitterReviews(uid)]);
    const accepted = inbox.filter((r) => r.status === "aceptada").map((r) => r.clientId);
    const contacts: Record<string, Contact> = await listContacts(accepted).catch(() => ({}));
    return { sitter, inbox, reviews, contacts };
  }, [uid]);
  const [tab, setTab] = useState<"pendientes" | "respondidas">("pendientes");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const pending = useMemo(() => (data?.inbox ?? []).filter((r) => r.status === "pendiente"), [data]);
  const answered = useMemo(() => (data?.inbox ?? []).filter((r) => r.status !== "pendiente"), [data]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const sitter = data?.sitter ?? null;
  const complete = !!sitter && sitter.zones.length > 0 && sitter.services.length > 0;
  const verified = !!profile?.verified;
  const reviews = data?.reviews ?? [];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;

  // Qué le falta para aparecer en la búsqueda
  const status: { icon: IconName; color: string; bg: string; title: string; text: string; cta?: string } = !complete
    ? {
        icon: "create-outline",
        color: palette.terracotaDark,
        bg: palette.terracotaLight,
        title: "Completá tu perfil",
        text: "Contá qué servicios ofrecés, en qué zonas y a qué precio. Una buena foto y una linda presentación ayudan mucho.",
        cta: "Completar mi perfil",
      }
    : !verified
      ? {
          icon: "hourglass-outline",
          color: "#8A5A0B",
          bg: palette.mielLight,
          title: "Tu perfil está en revisión",
          text: "El equipo de MichiCare revisa cada catsitter antes de mostrarlo, porque vas a entrar a casas de otras personas. Te avisamos apenas esté listo.",
        }
      : !sitter!.active
        ? {
            icon: "pause-circle-outline",
            color: colorsTheme.muted,
            bg: colorsTheme.tabBg,
            title: "Estás en pausa",
            text: "No aparecés en la búsqueda. Cuando quieras volver a tomar clientes, activalo desde tu perfil.",
            cta: "Ir a mi perfil",
          }
        : {
            icon: "checkmark-circle",
            color: palette.salviaDark,
            bg: palette.salviaLight,
            title: "¡Estás visible!",
            text: "Aparecés en la búsqueda de catsitters de tus zonas. Compartí tu perfil para que te encuentren más rápido.",
          };

  const share = () => {
    const text = `🐱 Soy catsitter en MichiCare: cuido a tu michi cuando no estás. Mirá mi perfil y consultame 👉 ${sitterUrl(uid)}`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    if (Platform.OS === "web") window.open(url, "_blank", "noopener");
    else Linking.openURL(url);
  };

  const respond = async (r: SitterRequest, status: SitterRequestStatus) => {
    setBusy(r.id);
    setActionError("");
    try {
      await setSitterRequestStatus(r.id, status);
      const inbox = data!.inbox.map((x) => (x.id === r.id ? { ...x, status } : x));
      const contacts = status === "aceptada" ? { ...data!.contacts, ...(await listContacts([r.clientId]).catch(() => ({}))) } : data!.contacts;
      setData({ ...data!, inbox, contacts });
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const list = tab === "pendientes" ? pending : answered;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroWho}>
              <View style={styles.logo}>
                <Image source={LOGO} style={{ width: 32, height: 27 }} resizeMode="contain" />
              </View>
              <Text style={styles.hello}>Catsitter 🐱</Text>
            </View>
            <HeaderActions onColor />
          </View>
          <Text style={styles.name} numberOfLines={2}>
            {profile?.displayName}
          </Text>
          <View style={{ marginTop: 6 }}>
            {avg != null ? (
              <View style={styles.heroRating}>
                <Stars value={avg} size={16} />
                <Text style={styles.heroRatingText}>
                  {avg.toFixed(1)} · {reviews.length} {reviews.length === 1 ? "reseña" : "reseñas"}
                </Text>
              </View>
            ) : (
              <Text style={styles.heroSub}>Todavía no tenés reseñas: ¡la primera llega con tu primer cliente!</Text>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          {[
            { icon: "person-circle-outline" as IconName, label: "Mi perfil", onPress: () => router.push("/catsitter/perfil") },
            {
              icon: "eye-outline" as IconName,
              label: "Mi página",
              onPress: () => router.push(`/catsitters/${uid}`),
              disabled: !complete || !verified,
            },
            { icon: "logo-whatsapp" as IconName, label: "Compartir", onPress: share, disabled: !complete || !verified },
          ].map((a) => (
            <Pressable
              key={a.label}
              onPress={a.onPress}
              disabled={a.disabled}
              style={({ pressed }) => [styles.action, (pressed || a.disabled) && { opacity: a.disabled ? 0.4 : 0.7 }]}
              accessibilityLabel={a.label === "Mi perfil" ? "Editar mi perfil de catsitter" : a.label}
            >
              <View style={styles.actionIcon}>
                <Icon name={a.icon} size={24} color={palette.terracotaDark} />
                {a.label === "Mi perfil" && !complete ? <View style={styles.dot} /> : null}
              </View>
              <Text style={styles.actionLabel}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.section}>
          <Pressable
            style={[styles.status, { backgroundColor: status.bg }]}
            onPress={status.cta ? () => router.push("/catsitter/perfil") : undefined}
            disabled={!status.cta}
          >
            <Icon name={status.icon} size={26} color={status.color} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.statusTitle, { color: status.color }]}>{status.title}</Text>
              <Text style={styles.statusText}>{status.text}</Text>
              {status.cta ? <Text style={styles.statusCta}>{status.cta} ›</Text> : null}
            </View>
          </Pressable>
          <PushCard />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Consultas</Text>
          <View style={styles.tabs}>
            {(
              [
                ["pendientes", `Nuevas (${pending.length})`],
                ["respondidas", "Respondidas"],
              ] as const
            ).map(([k, label]) => (
              <Pressable key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabActive]}>
                <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {actionError ? <Text style={styles.error}>{actionError}</Text> : null}
          {list.length === 0 ? (
            <Text style={styles.empty}>
              {tab === "pendientes"
                ? verified && complete
                  ? "No tenés consultas nuevas. Compartí tu perfil para que te encuentren 🐾"
                  : "Cuando tu perfil esté visible, acá van a llegar las consultas."
                : "Todavía no respondiste consultas."}
            </Text>
          ) : (
            list.map((r) => {
              const contact = data?.contacts[r.clientId];
              return (
                <View key={r.id} style={styles.req}>
                  <View style={styles.reqTop}>
                    <Text style={styles.reqName}>👤 {r.clientName || "Alguien"}</Text>
                    {r.status !== "pendiente" ? (
                      <Text style={[styles.badge, r.status === "aceptada" ? styles.badgeOk : styles.badgeOff]}>
                        {SITTER_STATUS_LABEL[r.status]}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.reqLine}>
                    {SITTER_SERVICES[r.service].emoji} {SITTER_SERVICES[r.service].label} · {formatDateRange(r.startDate, r.endDate)}
                  </Text>
                  <Text style={styles.reqLine}>
                    🐈 {r.catsCount} {r.catsCount === 1 ? "michi" : "michis"}
                    {r.zone || r.clientCity ? ` · 📍 ${r.zone || r.clientCity}` : ""}
                  </Text>
                  {r.message ? <Text style={styles.reqMsg}>“{r.message}”</Text> : null}
                  {r.status === "pendiente" ? (
                    <View style={styles.reqBtns}>
                      <Pressable style={[styles.btn, styles.btnOff]} disabled={busy === r.id} onPress={() => respond(r, "rechazada")}>
                        <Text style={styles.btnOffText}>No puedo</Text>
                      </Pressable>
                      <Pressable style={[styles.btn, styles.btnOk]} disabled={busy === r.id} onPress={() => respond(r, "aceptada")}>
                        <Text style={styles.btnOkText}>{busy === r.id ? "…" : "Aceptar"}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  {r.status === "pendiente" ? (
                    <Text style={styles.hint}>Al aceptar, se pasan los WhatsApp para coordinar precio y detalles.</Text>
                  ) : null}
                  {r.status === "aceptada" ? (
                    <>
                      {contact ? <ContactLinks contact={contact} /> : null}
                      <Pressable onPress={() => respond(r, "cancelada")} disabled={busy === r.id} style={{ alignSelf: "flex-start" }}>
                        <Text style={styles.cancel}>Cancelar este cuidado</Text>
                      </Pressable>
                    </>
                  ) : null}
                </View>
              );
            })
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reseñas</Text>
          {reviews.length ? (
            <>
              <RatingLine rating={avg} reviews={reviews.length} />
              {reviews.map((v) => (
                <View key={v.id} style={styles.review}>
                  <View style={styles.reqTop}>
                    <Stars value={v.rating} />
                    <Text style={styles.reviewWho}>
                      {v.clientName} · {new Date(v.createdAt).toLocaleDateString("es-AR")}
                    </Text>
                  </View>
                  {v.comment ? <Text style={styles.reqMsg}>{v.comment}</Text> : null}
                </View>
              ))}
            </>
          ) : (
            <Text style={styles.empty}>Las reseñas las dejan tus clientes después de cada cuidado.</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  hero: {
    backgroundColor: palette.terracota,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 58,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  heroWho: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  logo: { width: 46, height: 46, borderRadius: 23, backgroundColor: palette.crema, alignItems: "center", justifyContent: "center" },
  hello: { color: palette.terracotaLight, fontSize: 15, fontFamily: fonts.medium },
  name: { color: palette.crema, fontSize: 26, fontFamily: fonts.title, marginTop: 12 },
  heroSub: { color: palette.crema, fontSize: 14, lineHeight: 20 },
  heroRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    backgroundColor: palette.crema,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroRatingText: { color: palette.cacao, fontWeight: "800" },
  actions: {
    flexDirection: "row",
    marginHorizontal: 14,
    marginTop: -40,
    backgroundColor: colorsTheme.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    paddingVertical: 14,
    paddingHorizontal: 6,
    shadowColor: palette.cacao,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  action: { flex: 1, alignItems: "center", gap: 6 },
  actionIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: palette.terracotaLight, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontSize: 12, color: colorsTheme.text, fontWeight: "700" },
  dot: { position: "absolute", top: 6, right: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: colorsTheme.error },
  section: { paddingHorizontal: 16, marginTop: 18, gap: 10 },
  sectionTitle: { fontSize: 20, fontFamily: fonts.title, color: colorsTheme.text },
  status: { flexDirection: "row", gap: 12, borderRadius: 18, padding: 14, alignItems: "flex-start" },
  statusTitle: { fontWeight: "900", fontSize: 15 },
  statusText: { color: colorsTheme.text, fontSize: 13, lineHeight: 19 },
  statusCta: { color: colorsTheme.primary, fontWeight: "800", marginTop: 4 },
  tabs: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 14, padding: 4 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: "center" },
  tabActive: { backgroundColor: colorsTheme.primary },
  tabText: { fontWeight: "700", color: colorsTheme.tabText },
  tabTextActive: { color: "#fff" },
  empty: { color: colorsTheme.muted, textAlign: "center", padding: 16, lineHeight: 20 },
  req: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 6 },
  reqTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  reqName: { fontWeight: "800", fontSize: 16, color: colorsTheme.text, flexShrink: 1 },
  reqLine: { color: colorsTheme.text },
  reqMsg: { color: colorsTheme.text, fontStyle: "italic", lineHeight: 20 },
  badge: { fontSize: 12, fontWeight: "800", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  badgeOk: { backgroundColor: palette.salviaLight, color: palette.salviaDark },
  badgeOff: { backgroundColor: colorsTheme.tabBg, color: colorsTheme.muted },
  reqBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
  btn: { flex: 1, borderRadius: 999, paddingVertical: 11, alignItems: "center" },
  btnOk: { backgroundColor: colorsTheme.primary },
  btnOkText: { color: "#fff", fontWeight: "800" },
  btnOff: { borderWidth: 1, borderColor: colorsTheme.border, backgroundColor: colorsTheme.card },
  btnOffText: { color: colorsTheme.text, fontWeight: "800" },
  hint: { fontSize: 11, color: colorsTheme.muted },
  cancel: { color: colorsTheme.error, fontWeight: "700", fontSize: 13, paddingVertical: 4 },
  error: { color: colorsTheme.error, textAlign: "center" },
  review: { backgroundColor: colorsTheme.card, borderRadius: 16, borderWidth: 1, borderColor: colorsTheme.border, padding: 12, gap: 6 },
  reviewWho: { color: colorsTheme.muted, fontSize: 12, flexShrink: 1, textAlign: "right" },
});
