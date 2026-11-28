import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { getCat } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { michiUrl } from "../../src/lib/links";
import { downloadBlob, printCard, renderCard } from "../../src/lib/card";
import { Icon } from "../../src/components/Icon";

/** Tarjeta imprimible con QR para ferias y jornadas de adopción. */
export default function CardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: cat, loading, error, reload } = useLoad(() => getCat(id), [id]);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [renderError, setRenderError] = useState("");
  const [copied, setCopied] = useState(false);
  const isWeb = Platform.OS === "web" && typeof document !== "undefined";

  useEffect(() => {
    if (!cat || !isWeb) return;
    let alive = true;
    let url: string | null = null;
    renderCard(cat, michiUrl(cat.id))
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
  }, [cat, isWeb]);

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!cat) return <ErrorView message="Gatito no encontrado" />;
  if (!isWeb) return <ErrorView message="La tarjeta por ahora se genera desde la web app." />;

  const fileName = `tarjeta-${cat.name.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, "-")}.png`;
  const link = michiUrl(cat.id);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <Text style={styles.title}>Tarjeta para ferias</Text>
        <Text style={styles.muted}>
          Imprimila en tamaño A6 (un cuarto de hoja A4) y ponela al lado de {cat.name} en las jornadas de adopción. El
          QR lleva a su ficha pública.
        </Text>

        <View style={styles.previewWrap}>
          {preview ? (
            <Image source={{ uri: preview }} style={styles.preview} resizeMode="contain" />
          ) : renderError ? (
            <Text style={styles.error}>{renderError}</Text>
          ) : (
            <View style={styles.generating}>
              <ActivityIndicator color={colorsTheme.primary} />
              <Text style={styles.muted}>Armando la tarjeta…</Text>
            </View>
          )}
        </View>

        <Pressable
          style={[styles.primaryBtn, !preview && { opacity: 0.5 }]}
          disabled={!preview}
          onPress={() => preview && printCard(preview, `Tarjeta de ${cat.name}`)}
        >
          <Icon name="print-outline" size={19} color="#fff" />
          <Text style={styles.primaryText}>Imprimir</Text>
        </Pressable>
        <Pressable
          style={[styles.secondaryBtn, !blob && { opacity: 0.5 }]}
          disabled={!blob}
          onPress={() => blob && downloadBlob(blob, fileName)}
        >
          <Icon name="download-outline" size={19} color={colorsTheme.primary} />
          <Text style={styles.secondaryText}>Descargar imagen</Text>
        </Pressable>

        <View style={styles.linkBox}>
          <Text style={styles.linkLabel}>Link de su ficha pública (se ve sin cuenta):</Text>
          <Text style={styles.linkText} selectable>
            {link}
          </Text>
          <Pressable
            onPress={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              } catch {}
            }}
          >
            <Text style={styles.copy}>{copied ? "✓ Copiado" : "Copiar link"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 6 },
  muted: { color: colorsTheme.muted, lineHeight: 20 },
  previewWrap: {
    alignSelf: "center",
    width: "82%",
    maxWidth: 360,
    aspectRatio: 1240 / 1748,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: colorsTheme.primaryLight,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: colorsTheme.border,
  },
  preview: { width: "100%", height: "100%" },
  generating: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  error: { color: colorsTheme.error, padding: 16, textAlign: "center" },
  primaryBtn: { backgroundColor: colorsTheme.primary, borderRadius: 16, paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  secondaryBtn: { borderWidth: 2, borderColor: colorsTheme.primary, borderRadius: 16, paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  secondaryText: { color: colorsTheme.primary, fontWeight: "800", fontSize: 15 },
  linkBox: { backgroundColor: colorsTheme.card, borderRadius: 14, borderWidth: 1, borderColor: colorsTheme.border, padding: 12, gap: 6, marginTop: 6 },
  linkLabel: { color: colorsTheme.muted, fontSize: 12 },
  linkText: { color: colorsTheme.text, fontSize: 13 },
  copy: { color: colorsTheme.primary, fontWeight: "800" },
});
