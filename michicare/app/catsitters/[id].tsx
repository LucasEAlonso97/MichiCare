// Perfil público de un catsitter: presentación, servicios y precios, zonas y reseñas.
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { Icon } from "../../src/components/Icon";
import { ReportLink } from "../../src/components/ReportLink";
import { RatingLine, SitterAvatar, Stars } from "../../src/components/Sitter";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { formatPrice, SITTER_SERVICES } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { getCatsitter, listSitterReviews } from "../../src/lib/api";
import { sitterUrl } from "../../src/lib/links";
import { useLoad } from "../../src/lib/useLoad";

export default function CatsitterProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data, error, loading, reload } = useLoad(async () => {
    const [sitter, reviews] = await Promise.all([getCatsitter(id), listSitterReviews(id)]);
    return { sitter, reviews };
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;
  const s = data?.sitter;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/catsitters"));
  if (!s)
    return (
      <SafeAreaView style={[styles.container, { padding: 24, justifyContent: "center", gap: 12 }]}>
        <Text style={styles.center}>Este perfil no está disponible ahora (puede estar en pausa o en revisión).</Text>
        <Pressable onPress={() => router.replace("/catsitters")} style={{ alignSelf: "center" }}>
          <Text style={styles.link}>Ver otros catsitters ›</Text>
        </Pressable>
      </SafeAreaView>
    );

  const isMe = profile?.id === s.id;
  const consult = () => router.push(profile ? `/catsitters/consultar/${s.id}` : "/auth/login");
  const share = () => {
    const text = `🐱 Mirá a ${s.displayName}, catsitter en MichiCare 👉 ${sitterUrl(s.id)}`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    if (Platform.OS === "web") window.open(url, "_blank", "noopener");
    else Linking.openURL(url);
  };
  const months = Math.max(0, Math.floor((Date.now() - s.since) / (30 * 86_400_000)));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Catsitters</Text>
        </Pressable>

        <View style={styles.head}>
          <SitterAvatar uri={s.photoUrl} name={s.displayName} size={112} />
          <View style={styles.nameRow}>
            <Text style={styles.name}>{s.displayName}</Text>
          </View>
          <View style={styles.verified}>
            <Icon name="shield-checkmark" size={14} color={palette.salviaDark} />
            <Text style={styles.verifiedText}>Verificado por MichiCare</Text>
          </View>
          <RatingLine rating={s.rating} reviews={s.reviews} />
          <Text style={styles.meta}>
            {s.city ? `Vive en ${s.city} · ` : ""}
            {months < 1 ? "Se sumó este mes" : months === 1 ? "Hace 1 mes en MichiCare" : `Hace ${months} meses en MichiCare`}
          </Text>
        </View>

        {!isMe ? (
          <Pressable style={styles.cta} onPress={consult} accessibilityRole="button">
            <Icon name="chatbubble-ellipses" size={20} color="#fff" />
            <Text style={styles.ctaText}>{profile ? `Consultar a ${s.displayName.split(" ")[0]}` : "Ingresá para consultar"}</Text>
          </Pressable>
        ) : (
          <Text style={styles.me}>Así ven tu perfil los clientes 👀</Text>
        )}

        <View style={styles.card}>
          <Text style={styles.section}>Sobre mí</Text>
          <Text style={styles.text}>{s.bio}</Text>
          {s.experience ? (
            <>
              <Text style={[styles.section, { marginTop: 8 }]}>Experiencia</Text>
              <Text style={styles.text}>{s.experience}</Text>
            </>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Servicios y precios</Text>
          {s.services.map((k) => {
            const price = k === "alojamiento" ? s.priceNight : s.priceVisit;
            return (
              <View key={k} style={styles.service}>
                <Text style={styles.serviceEmoji}>{SITTER_SERVICES[k].emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.serviceName}>{SITTER_SERVICES[k].label}</Text>
                  <Text style={styles.serviceHint}>{SITTER_SERVICES[k].hint}</Text>
                </View>
                <Text style={styles.price}>
                  {price != null ? `${formatPrice(price)}${k === "alojamiento" ? "/noche" : "/visita"}` : "Consultar"}
                </Text>
              </View>
            );
          })}
          {s.priceNotes ? <Text style={styles.notes}>💬 {s.priceNotes}</Text> : null}
          <Text style={styles.notes}>🐈 Hasta {s.maxCats >= 5 ? "5 o más" : s.maxCats} {s.maxCats === 1 ? "michi" : "michis"} por cuidado</Text>
          <Text style={styles.fine}>El pago se arregla directo con {s.displayName.split(" ")[0]}. MichiCare no cobra comisión.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Zonas</Text>
          <View style={styles.zones}>
            {s.zones.map((z) => (
              <Text key={z} style={styles.zone}>
                📍 {z}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Reseñas ({data!.reviews.length})</Text>
          {data!.reviews.length ? (
            data!.reviews.map((v) => (
              <View key={v.id} style={styles.review}>
                <View style={styles.reviewTop}>
                  <Stars value={v.rating} />
                  <Text style={styles.reviewWho}>
                    {v.clientName} · {new Date(v.createdAt).toLocaleDateString("es-AR", { month: "short", year: "numeric" })}
                  </Text>
                </View>
                {v.comment ? <Text style={styles.text}>{v.comment}</Text> : null}
              </View>
            ))
          ) : (
            <Text style={styles.muted}>Todavía no tiene reseñas. Solo pueden opinar quienes la contrataron por MichiCare.</Text>
          )}
        </View>

        <Pressable style={styles.share} onPress={share}>
          <Icon name="logo-whatsapp" size={18} color={palette.salviaDark} />
          <Text style={styles.shareText}>Recomendar por WhatsApp</Text>
        </Pressable>
        {!isMe ? <ReportLink sitterId={s.id} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 12, paddingBottom: 48, maxWidth: 640, width: "100%", alignSelf: "center" },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  center: { color: colorsTheme.text, textAlign: "center", lineHeight: 20 },
  head: { alignItems: "center", gap: 6, marginTop: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 28, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  verified: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: palette.salviaLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  verifiedText: { color: palette.salviaDark, fontWeight: "800", fontSize: 12 },
  meta: { color: colorsTheme.muted, fontSize: 13, textAlign: "center" },
  cta: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colorsTheme.primary,
    borderRadius: 999,
    paddingVertical: 14,
  },
  ctaText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  me: { textAlign: "center", color: colorsTheme.muted, fontWeight: "700" },
  card: { backgroundColor: colorsTheme.card, borderRadius: 20, borderWidth: 1, borderColor: colorsTheme.border, padding: 16, gap: 8 },
  section: { fontSize: 17, fontFamily: fonts.title, color: colorsTheme.text },
  text: { color: colorsTheme.text, lineHeight: 21 },
  muted: { color: colorsTheme.muted, lineHeight: 19 },
  service: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colorsTheme.border },
  serviceEmoji: { fontSize: 24 },
  serviceName: { fontWeight: "800", color: colorsTheme.text },
  serviceHint: { color: colorsTheme.muted, fontSize: 12 },
  price: { fontWeight: "900", color: palette.terracotaDark, textAlign: "right" },
  notes: { color: colorsTheme.text, fontSize: 13 },
  fine: { color: colorsTheme.muted, fontSize: 12, marginTop: 4 },
  zones: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  zone: {
    backgroundColor: colorsTheme.tabBg,
    color: colorsTheme.text,
    fontWeight: "700",
    fontSize: 13,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  review: { borderTopWidth: 1, borderTopColor: colorsTheme.border, paddingTop: 8, gap: 4 },
  reviewTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  reviewWho: { color: colorsTheme.muted, fontSize: 12, flexShrink: 1, textAlign: "right" },
  share: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingVertical: 10 },
  shareText: { color: palette.salviaDark, fontWeight: "800" },
});
