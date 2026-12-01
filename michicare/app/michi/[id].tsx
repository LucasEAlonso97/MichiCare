import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatDetails, CatHeader, CatPhotos } from "../../src/components/CatInfo";
import { ErrorView, Loading } from "../../src/components/Loading";
import { fonts, colorsTheme, palette } from "../../src/themes/colors";
import { useAuth } from "../../src/lib/auth";
import { getCat, registerCatView } from "../../src/lib/api";
import { useEffect } from "react";
import { useLoad } from "../../src/lib/useLoad";
import { ReportLink } from "../../src/components/ReportLink";
import { ShareCatButtons } from "../../src/components/ShareCatButtons";

/** Ficha pública de un michi: se abre desde el QR de la tarjeta o un link, sin necesidad de cuenta. */
export default function PublicMichi() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data: cat, loading, error, reload } = useLoad(() => getCat(id), [id]);

  useEffect(() => {
    if (cat?.id) registerCatView(cat.id);
  }, [cat?.id]);

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!cat) return <ErrorView message="No encontramos a este michi" />;

  const adopted = cat.status === "adoptado";
  const lo = cat.sex === "hembra" ? "la" : "lo";
  const isOwner = !!profile?.shelterId && profile.shelterId === cat.shelterId;

  const apply = () => {
    if (isOwner) router.push(`/shelter/cat/${cat.id}`);
    else if (profile?.role === "user") router.push(`/user/cat/${cat.id}`);
    else router.push("/auth/register");
  };

  const ctaLabel = isOwner
    ? "Ver en mi panel"
    : cat.lookingFor === "transito"
      ? `Quiero darle tránsito a ${cat.name}`
      : `Quiero adoptar${cat.lookingFor === "ambos" ? " o transitar" : ""} a ${cat.name}`;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.topBar}>
          <Text style={styles.brand}>🐾 MichiCare</Text>
          {!profile ? (
            <Pressable onPress={() => router.push("/auth/login")}>
              <Text style={styles.link}>Iniciar sesión</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => router.replace("/")}>
              <Text style={styles.link}>Ir al inicio</Text>
            </Pressable>
          )}
        </View>

        <CatPhotos photos={cat.photos} />

        <View style={styles.content}>
          {adopted ? (
            <View style={styles.adoptedBanner}>
              <Text style={styles.adoptedText}>🎉 ¡{cat.name} ya encontró familia! Gracias por difundir.</Text>
            </View>
          ) : null}
          <CatHeader cat={cat} />
          <CatDetails cat={cat} />

          {!adopted ? (
            <>
              <Pressable style={styles.cta} onPress={apply}>
                <Text style={styles.ctaText}>{ctaLabel}</Text>
              </Pressable>
              {!profile ? (
                <Text style={styles.ctaHint}>Creá tu cuenta gratis en un minuto para postularte. 🧡</Text>
              ) : null}
              <Text style={styles.footer}>¿Conocés a alguien que pueda adoptar{lo}? Compartilo 👇</Text>
              <ShareCatButtons cat={cat} />
            </>
          ) : (
            <Pressable
              style={[styles.cta, { backgroundColor: palette.salvia }]}
              onPress={() => router.push(profile ? "/" : "/auth/register")}
            >
              <Text style={styles.ctaText}>Conocé a otros michis que esperan hogar</Text>
            </Pressable>
          )}
        </View>
        {!isOwner ? <ReportLink catId={cat.id} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 },
  brand: { fontSize: 18, fontFamily: fonts.title, color: colorsTheme.primary },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  content: { padding: 16, gap: 6 },
  adoptedBanner: { backgroundColor: colorsTheme.accentLight, borderRadius: 14, padding: 12, marginBottom: 6 },
  adoptedText: { color: palette.salviaDark, fontWeight: "800" },
  cta: { backgroundColor: colorsTheme.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center", marginTop: 24 },
  ctaText: { color: "#fff", fontWeight: "800", fontSize: 16, textAlign: "center", paddingHorizontal: 10 },
  ctaHint: { color: colorsTheme.muted, fontSize: 13, textAlign: "center", marginTop: 6 },
  footer: { color: colorsTheme.muted, fontSize: 12, textAlign: "center", marginTop: 14 },
});
