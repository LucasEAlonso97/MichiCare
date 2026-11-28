import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { getCat, getFollowup } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { renderStory, shareOrDownload, storySupported } from "../../src/lib/story";

const APP_URL = "https://lucasealonso97.github.io/MichiCare/";

export default function StoryScreen() {
  const { id, followup: followupId } = useLocalSearchParams<{ id: string; followup?: string }>();
  const { data, loading, error, reload } = useLoad(async () => {
    const [cat, fu] = await Promise.all([getCat(id), followupId ? getFollowup(followupId) : Promise.resolve(null)]);
    return { cat, fu };
  }, [id, followupId]);
  const cat = data?.cat ?? null;
  const fu = data?.fu ?? null;
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [renderError, setRenderError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!cat || !storySupported) return;
    let url: string | null = null;
    let alive = true;
    setRenderError("");
    const followup =
      fu && cat.adoptedAt
        ? { photoUrl: fu.photoUrl, message: fu.message, daysHome: Math.max(0, Math.floor((fu.createdAt - cat.adoptedAt) / 86_400_000)) }
        : fu
          ? { photoUrl: fu.photoUrl, message: fu.message, daysHome: 0 }
          : undefined;
    renderStory(cat, APP_URL, followup)
      .then((b) => {
        if (!alive) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setPreview(url);
      })
      .catch((e) => alive && setRenderError((e as Error).message));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [cat, fu]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!cat) return <ErrorView message="Gatito no encontrado" />;

  if (!storySupported) {
    return (
      <ErrorView message="Las historias por ahora se generan desde la web app. Abrí MichiCare en el navegador del celu." />
    );
  }

  const share = async () => {
    if (!blob) return;
    setStatus("");
    const res = await shareOrDownload(blob, cat);
    if (res === "downloaded") setStatus("Imagen descargada. Subila a tu historia desde Instagram.");
    if (res === "shared") setStatus("¡Listo! 🧡");
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <Text style={styles.title}>Historia de {cat.name} 📸</Text>
        <Text style={styles.muted}>Compartila en Instagram para que más gente la vea.</Text>

        <View style={styles.previewWrap}>
          {preview ? (
            <Image source={{ uri: preview }} style={styles.preview} resizeMode="contain" />
          ) : renderError ? (
            <Text style={styles.error}>{renderError}</Text>
          ) : (
            <View style={styles.generating}>
              <ActivityIndicator color={colorsTheme.primary} />
              <Text style={styles.muted}>Armando la historia...</Text>
            </View>
          )}
        </View>

        <Pressable
          onPress={share}
          disabled={!blob}
          style={[styles.primaryBtn, !blob && { opacity: 0.5 }]}
          accessibilityLabel="Compartir historia"
        >
          <Text style={styles.primaryBtnText}>Compartir en historia</Text>
        </Pressable>
        {status ? <Text style={styles.status}>{status}</Text> : null}
        <Text style={styles.tip}>
          En el celu se abre el menú para compartir: elegí Instagram → Historias. Si no aparece, la imagen se
          descarga y la subís desde Instagram.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 6 },
  muted: { color: colorsTheme.muted },
  previewWrap: {
    alignSelf: "center",
    width: "78%",
    maxWidth: 340,
    aspectRatio: 9 / 16,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: colorsTheme.primaryLight,
    marginVertical: 8,
  },
  preview: { width: "100%", height: "100%" },
  generating: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  error: { color: colorsTheme.error, padding: 16, textAlign: "center" },
  primaryBtn: { backgroundColor: colorsTheme.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  status: { color: colorsTheme.success, fontWeight: "700", textAlign: "center" },
  tip: { color: colorsTheme.muted, fontSize: 12, textAlign: "center" },
});
