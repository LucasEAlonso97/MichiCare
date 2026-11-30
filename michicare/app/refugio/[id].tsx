import { useState } from "react";
import { FlatList, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatCard } from "../../src/components/CatCard";
import { ErrorView, Loading } from "../../src/components/Loading";
import { fonts, colorsTheme, palette } from "../../src/themes/colors";
import { sortByPriority } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { getShelter, listMyCats } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { VerifiedBadge } from "../../src/components/VerifiedBadge";
import { ReportLink } from "../../src/components/ReportLink";
import { markShared } from "../../src/components/FirstSteps";

const LOGO = require("../../src/assets/logo.png");

/** Página pública del refugio: se puede compartir (ej: en la bio de Instagram). */
export default function ShelterPublicPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [copied, setCopied] = useState(false);
  const [aliasCopied, setAliasCopied] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => {
    const [shelter, cats] = await Promise.all([getShelter(id), listMyCats(id)]);
    return { shelter, cats };
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!data?.shelter) return <ErrorView message="No encontramos este refugio" />;

  const { shelter, cats } = data;
  const waiting = sortByPriority(cats.filter((c) => c.status !== "adoptado"));
  const adopted = cats.filter((c) => c.status === "adoptado");
  const isOwner = !!profile?.shelterId && profile.shelterId === shelter.id;
  if (isOwner) markShared(shelter.id);
  const catHref = (catId: string) => (isOwner ? `/shelter/cat/${catId}` : profile ? `/user/cat/${catId}` : "/auth/register");

  const copyLink = async () => {
    if (Platform.OS !== "web") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  const copyAlias = async () => {
    if (Platform.OS !== "web" || !shelter.donationAlias) return;
    try {
      await navigator.clipboard.writeText(shelter.donationAlias);
      setAliasCopied(true);
      setTimeout(() => setAliasCopied(false), 2500);
    } catch {}
  };

  const header = (
    <View style={{ gap: 14 }}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
        <Text style={styles.link}>‹ Volver</Text>
      </Pressable>

      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Image source={LOGO} style={{ width: 54, height: 46 }} resizeMode="contain" />
        </View>
        <Text style={styles.name}>{shelter.displayName}</Text>
        {shelter.verified ? (
          <VerifiedBadge onColor />
        ) : (
          <View style={styles.reviewPill}>
            <Text style={styles.reviewText}>⏳ En revisión</Text>
          </View>
        )}
        {shelter.city ? <Text style={styles.city}>📍 {shelter.city}</Text> : null}
        {shelter.description ? <Text style={styles.desc}>{shelter.description}</Text> : null}
        <View style={styles.stats}>
          <Stat n={waiting.length} label="buscan hogar" />
          <Stat n={adopted.length} label={adopted.length === 1 ? "adoptado" : "adoptados"} />
        </View>
        {Platform.OS === "web" ? (
          <Pressable style={styles.copyBtn} onPress={copyLink}>
            <Text style={styles.copyText}>{copied ? "✓ Link copiado" : "Copiar link de esta página"}</Text>
          </Pressable>
        ) : null}
        {isOwner ? <Text style={styles.ownerHint}>Pegá este link en la bio de Instagram del refugio.</Text> : null}
      </View>

      {shelter.needs || shelter.donationAlias ? (
        <View style={styles.helpCard}>
          <Text style={styles.helpTitle}>Cómo ayudar 🧡</Text>
          {shelter.needs
            ? shelter.needs
                .split("\n")
                .map((n) => n.trim())
                .filter(Boolean)
                .map((n) => (
                  <Text key={n} style={styles.helpItem}>
                    • {n}
                  </Text>
                ))
            : null}
          {shelter.donationAlias ? (
            <Pressable style={styles.aliasBtn} onPress={copyAlias}>
              <Text style={styles.aliasText}>
                {aliasCopied ? "✓ Alias copiado" : `💸 Alias: ${shelter.donationAlias}  ·  Copiar`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {!isOwner ? (
        <Pressable style={styles.fosterCta} onPress={() => router.push("/transito")} accessibilityRole="button">
          <Text style={styles.fosterEmoji}>🏠</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.fosterTitle}>¿Podés ser tránsito?</Text>
            <Text style={styles.fosterText}>Ofrecete y los refugios te escriben cuando un michi te necesita.</Text>
          </View>
          <Text style={styles.fosterArrow}>›</Text>
        </Pressable>
      ) : null}

      <Text style={styles.section}>Buscan hogar 🏡</Text>
      {!waiting.length ? <Text style={styles.empty}>Ahora no hay michis esperando. ¡Volvé pronto!</Text> : null}
    </View>
  );

  const footer = adopted.length ? (
    <View style={{ gap: 10, marginTop: 10 }}>
      <Text style={styles.section}>¡Ya encontraron familia! 🎉</Text>
      <View style={styles.adoptedGrid}>
        {adopted.map((c) => (
          <View key={c.id} style={styles.adoptedItem}>
            {c.photos[0] ? (
              <Image source={{ uri: c.photos[0] }} style={styles.adoptedPhoto} />
            ) : (
              <View style={[styles.adoptedPhoto, styles.adoptedEmpty]}>
                <Image source={LOGO} style={{ width: 40, height: 34 }} resizeMode="contain" />
              </View>
            )}
            <Text style={styles.adoptedName} numberOfLines={1}>
              {c.name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={waiting}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            {footer}
            {!isOwner ? <ReportLink shelterId={shelter.id} /> : null}
          </>
        }
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        renderItem={({ item }) => (
          <CatCard cat={{ ...item, shelter: undefined }} onPress={() => router.push(catHref(item.id))} />
        )}
      />
    </SafeAreaView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  hero: {
    backgroundColor: colorsTheme.primary,
    borderRadius: 24,
    padding: 20,
    alignItems: "center",
    gap: 6,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: palette.crema,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  reviewPill: { backgroundColor: "rgba(255,247,238,0.25)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  reviewText: { color: "#FFF7EE", fontWeight: "800", fontSize: 12 },
  name: { fontSize: 26, fontFamily: fonts.title, color: palette.crema, textAlign: "center" },
  city: { color: palette.terracotaLight, fontWeight: "600" },
  desc: { color: palette.crema, textAlign: "center", lineHeight: 20, marginTop: 4 },
  stats: { flexDirection: "row", gap: 10, marginTop: 10 },
  stat: { backgroundColor: "rgba(255,247,238,0.18)", borderRadius: 14, paddingVertical: 8, paddingHorizontal: 16, alignItems: "center" },
  statN: { color: palette.crema, fontSize: 22, fontFamily: fonts.title },
  statLabel: { color: palette.terracotaLight, fontSize: 12, fontWeight: "600" },
  copyBtn: { backgroundColor: palette.miel, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginTop: 10 },
  copyText: { color: palette.cacao, fontWeight: "800" },
  ownerHint: { color: palette.terracotaLight, fontSize: 12, marginTop: 4 },
  helpCard: {
    backgroundColor: colorsTheme.accentLight,
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  fosterCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: palette.salviaLight,
    borderRadius: 18,
    padding: 14,
  },
  fosterEmoji: { fontSize: 28 },
  fosterTitle: { fontSize: 16, fontWeight: "800", color: palette.salviaDark },
  fosterText: { color: colorsTheme.text, fontSize: 13, lineHeight: 18 },
  fosterArrow: { fontSize: 26, color: palette.salviaDark, fontWeight: "800" },
  helpTitle: { fontSize: 17, fontWeight: "800", color: palette.salviaDark },
  helpItem: { color: colorsTheme.text, fontSize: 14 },
  aliasBtn: { backgroundColor: palette.salvia, borderRadius: 12, padding: 12, marginTop: 6, alignItems: "center" },
  aliasText: { color: "#fff", fontWeight: "800" },
  section: { fontSize: 18, fontFamily: fonts.title, color: colorsTheme.text },
  empty: { color: colorsTheme.muted },
  adoptedGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  adoptedItem: { width: "30%", gap: 4 },
  adoptedPhoto: { width: "100%", aspectRatio: 1, borderRadius: 16 },
  adoptedEmpty: { backgroundColor: colorsTheme.accentLight, alignItems: "center", justifyContent: "center" },
  adoptedName: { textAlign: "center", fontWeight: "700", color: colorsTheme.text, fontSize: 13 },
});
