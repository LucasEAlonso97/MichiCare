import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatDetails, CatHeader, CatPhotos, catInfoStyles } from "../../../src/components/CatInfo";
import { ErrorView, Loading } from "../../../src/components/Loading";
import { colorsTheme, palette, statusColors } from "../../../src/themes/colors";
import { CatStatus, STATUS_LABEL } from "../../../src/types/cat";
import { deleteCat, getCat, setCatStatus } from "../../../src/lib/api";
import { useLoad } from "../../../src/lib/useLoad";
import { ShareStoryButton } from "../../../src/components/ShareStoryButton";
import { Icon } from "../../../src/components/Icon";
import { ShareCatButtons } from "../../../src/components/ShareCatButtons";
import { useAuth } from "../../../src/lib/auth";

export default function ShelterCatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data: cat, loading, error, reload, setData } = useLoad(() => getCat(id), [id]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState("");

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!cat) return <ErrorView message="Gatito no encontrado" />;

  const changeStatus = async (s: CatStatus) => {
    const prev = cat.status;
    setData({ ...cat, status: s }); // optimista
    try {
      await setCatStatus(cat.id, s);
      setActionError("");
    } catch (e) {
      setData({ ...cat, status: prev });
      setActionError((e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>‹ Volver</Text>
          </Pressable>
          <Pressable onPress={() => router.push(`/shelter/cat/edit/${cat.id}`)}>
            <Text style={styles.link}>Editar</Text>
          </Pressable>
        </View>

        <CatPhotos photos={cat.photos} />

        <View style={styles.content}>
          <CatHeader cat={{ ...cat, shelter: undefined }} />
          <ShareCatButtons cat={cat} shelterName={profile?.shelterName} />
          <ShareStoryButton catId={cat.id} adopted={cat.status === "adoptado"} />
          {cat.status !== "adoptado" ? (
            <Pressable style={styles.cardBtn} onPress={() => router.push(`/tarjeta/${cat.id}`)}>
              <Icon name="qr-code-outline" size={18} color={colorsTheme.primary} />
              <Text style={styles.cardText}>Tarjeta con QR para ferias</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.careBtn} onPress={() => router.push(`/cuidado/${cat.id}`)}>
            <Icon name="medkit-outline" size={18} color={palette.salviaDark} />
            <Text style={styles.careText}>Libreta sanitaria{cat.status === "adoptado" ? " y seguimiento" : ""}</Text>
          </Pressable>

          <Text style={catInfoStyles.section}>Estado</Text>
          <View style={styles.statusRow}>
            {(Object.keys(STATUS_LABEL) as CatStatus[]).map((s) => {
              const active = cat.status === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => !active && changeStatus(s)}
                  style={[
                    styles.statusChip,
                    { borderColor: statusColors[s].fg },
                    active && { backgroundColor: statusColors[s].bg },
                  ]}
                >
                  <Text style={[styles.statusChipText, { color: statusColors[s].fg }]}>
                    {active ? "● " : ""}
                    {STATUS_LABEL[s]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {actionError ? <Text style={styles.danger}>{actionError}</Text> : null}

          <CatDetails cat={cat} />

          <View style={{ marginTop: 28 }}>
            {confirmDelete ? (
              <View style={styles.confirmBox}>
                <Text>¿Eliminar a {cat.name}? También se borran sus solicitudes. No se puede deshacer.</Text>
                <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
                  <Pressable
                    onPress={async () => {
                      try {
                        await deleteCat(cat.id);
                        router.back();
                      } catch (e) {
                        setActionError((e as Error).message);
                      }
                    }}
                  >
                    <Text style={styles.danger}>Sí, eliminar</Text>
                  </Pressable>
                  <Pressable onPress={() => setConfirmDelete(false)}>
                    <Text style={styles.link}>Cancelar</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable onPress={() => setConfirmDelete(true)}>
                <Text style={styles.danger}>Eliminar gatito</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  topBar: { flexDirection: "row", justifyContent: "space-between", padding: 16 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  danger: { color: colorsTheme.error, fontWeight: "700" },
  content: { padding: 16, gap: 6 },
  cardBtn: { borderWidth: 2, borderColor: colorsTheme.primary, borderRadius: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  cardText: { color: colorsTheme.primary, fontWeight: "800", fontSize: 15 },
  careBtn: { backgroundColor: colorsTheme.accentLight, borderRadius: 16, paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  careText: { color: palette.salviaDark, fontWeight: "800", fontSize: 15 },
  statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  statusChipText: { fontSize: 12, fontWeight: "700" },
  confirmBox: { backgroundColor: colorsTheme.errorBg, borderRadius: 12, padding: 12 },
});
