import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { RequestStatusBadge } from "../../src/components/Badges";
import { ContactLinks } from "../../src/components/ContactLinks";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { REQUEST_TYPE_LABEL } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { listContacts, listMyRequests } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";

export default function MyRequests() {
  const { profile } = useAuth();
  const { data, error, loading, reload } = useLoad(async () => {
    const requests = await listMyRequests(profile!.id);
    // Solo vuelven los contactos de refugios que aceptaron (lo controla la base de datos).
    const shelterIds = requests.filter((r) => r.status === "aceptada" && r.cat).map((r) => r.cat!.shelterId);
    const contacts = await listContacts(shelterIds);
    return { requests, contacts };
  }, [profile?.id]);

  if (loading) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  return (
    <SafeAreaView style={styles.container}>
      <Pressable style={{ paddingVertical: 12 }} onPress={() => router.back()}>
        <Text style={styles.link}>‹ Volver</Text>
      </Pressable>
      <Text style={styles.title}>Mis solicitudes</Text>

      <FlatList
        data={data?.requests ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
        onRefresh={reload}
        refreshing={false}
        ListEmptyComponent={
          <Text style={styles.empty}>Todavía no mandaste solicitudes. ¡Buscá un michi que te necesite!</Text>
        }
        renderItem={({ item: r }) => {
          const contact = r.cat && data?.contacts[r.cat.shelterId];
          return (
            <View style={styles.card}>
              <Pressable style={styles.row} onPress={() => router.push(`/user/cat/${r.catId}`)}>
                {r.cat?.photos[0] ? (
                  <Image source={{ uri: r.cat.photos[0] }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Text>🐱</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {REQUEST_TYPE_LABEL[r.type]} de {r.cat?.name ?? "—"}
                  </Text>
                  <Text style={styles.muted}>
                    {r.cat?.shelterName ?? ""} · {new Date(r.createdAt).toLocaleDateString("es-AR")}
                  </Text>
                </View>
                <RequestStatusBadge status={r.status} />
              </Pressable>

              {r.status === "aceptada" && (
                <View style={styles.accepted}>
                  <Text style={styles.acceptedText}>
                    🎉 ¡{r.cat?.shelterName ?? "El refugio"} aceptó tu solicitud! Escribiles para coordinar:
                  </Text>
                  {contact ? <ContactLinks contact={contact} /> : null}
                </View>
              )}
              {r.status === "pendiente" && (
                <Text style={styles.muted}>El refugio todavía no respondió.</Text>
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
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text, marginBottom: 12 },
  empty: { textAlign: "center", color: colorsTheme.muted, marginTop: 24 },
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 12,
    gap: 8,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  thumbEmpty: { backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  name: { fontWeight: "800", color: colorsTheme.text },
  muted: { color: colorsTheme.muted, fontSize: 12 },
  accepted: { backgroundColor: colorsTheme.successBg, borderRadius: 10, padding: 10, gap: 8 },
  acceptedText: { color: colorsTheme.success, fontWeight: "600" },
});
