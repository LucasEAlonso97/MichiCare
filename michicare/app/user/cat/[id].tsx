import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatDetails, CatHeader, CatPhotos } from "../../../src/components/CatInfo";
import { ErrorView, Loading } from "../../../src/components/Loading";
import { RequestStatusBadge } from "../../../src/components/Badges";
import { colorsTheme } from "../../../src/themes/colors";
import { REQUEST_TYPE_LABEL, RequestType } from "../../../src/types/cat";
import { useAuth } from "../../../src/lib/auth";
import { getCat, listFavoriteIds, listMyRequests, registerCatView, setFavorite } from "../../../src/lib/api";
import { useEffect } from "react";
import { FavoriteButton } from "../../../src/components/FavoriteButton";
import { useLoad } from "../../../src/lib/useLoad";
import { ShareStoryButton } from "../../../src/components/ShareStoryButton";
import { ReportLink } from "../../../src/components/ReportLink";
import { ShareCatButtons } from "../../../src/components/ShareCatButtons";

export default function UserCatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data, loading, error, reload, setData } = useLoad(async () => {
    const [cat, mine, favs] = await Promise.all([getCat(id), listMyRequests(profile!.id), listFavoriteIds()]);
    return { cat, myRequests: mine.filter((r) => r.catId === id), fav: favs.has(id) };
  }, [id, profile?.id]);

  useEffect(() => {
    if (data?.cat?.id) registerCatView(data.cat.id);
  }, [data?.cat?.id]);

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const cat = data?.cat;
  if (!cat || cat.status === "adoptado") return <ErrorView message="Este gatito ya no está disponible" />;

  const types: RequestType[] =
    cat.lookingFor === "ambos" ? ["adopcion", "transito"] : [cat.lookingFor as RequestType];
  const sentTypes = new Set(data!.myRequests.map((r) => r.type));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>‹ Volver</Text>
          </Pressable>
        </View>

        <CatPhotos photos={cat.photos} />

        <View style={styles.content}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <CatHeader cat={cat} />
            </View>
            <FavoriteButton
              active={data!.fav}
              onPress={async () => {
                const on = !data!.fav;
                setData({ ...data!, fav: on });
                try {
                  await setFavorite(profile!.id, cat.id, on);
                } catch {
                  setData({ ...data!, fav: !on });
                }
              }}
            />
          </View>
          <ShareCatButtons cat={cat} />
          <ShareStoryButton catId={cat.id} compact />
          {cat.status === "en_proceso" && (
            <Text style={styles.note}>Este gatito ya tiene una solicitud en proceso, pero podés postularte igual.</Text>
          )}

          <CatDetails cat={cat} />

          <View style={styles.ctaBox}>
            {data!.myRequests.map((r) => (
              <View key={r.id} style={styles.sentRow}>
                <Text style={styles.sentText}>Tu solicitud de {REQUEST_TYPE_LABEL[r.type].toLowerCase()}</Text>
                <RequestStatusBadge status={r.status} />
              </View>
            ))}
            {types
              .filter((t) => !sentTypes.has(t))
              .map((t) => (
                <Pressable
                  key={t}
                  style={[styles.cta, t === "transito" && styles.ctaSecondary]}
                  onPress={() => router.push(`/user/request/${cat.id}?type=${t}`)}
                >
                  <Text style={[styles.ctaText, t === "transito" && styles.ctaTextSecondary]}>
                    {t === "adopcion" ? `Quiero adoptar a ${cat.name}` : `Quiero darle tránsito a ${cat.name}`}
                  </Text>
                </Pressable>
              ))}
          </View>
        </View>
        {!(cat.shelterId === profile?.id) ? <ReportLink catId={cat.id} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  topBar: { padding: 16 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  content: { padding: 16, gap: 6 },
  note: { backgroundColor: colorsTheme.highlight + "33", color: "#8A5A0B", padding: 10, borderRadius: 10, fontSize: 12 },
  ctaBox: { marginTop: 24, gap: 10 },
  sentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 12,
  },
  sentText: { color: colorsTheme.text, fontWeight: "600" },
  cta: { backgroundColor: colorsTheme.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  ctaSecondary: { backgroundColor: colorsTheme.card, borderWidth: 2, borderColor: colorsTheme.primary },
  ctaText: { color: "#fff", fontWeight: "800" },
  ctaTextSecondary: { color: colorsTheme.primary },
});
