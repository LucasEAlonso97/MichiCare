import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text } from "react-native";
import { CatForm } from "../../../../src/components/CatForm";
import { ErrorView, Loading } from "../../../../src/components/Loading";
import { fonts, colorsTheme } from "../../../../src/themes/colors";
import { useAuth } from "../../../../src/lib/auth";
import { getCat, updateCat } from "../../../../src/lib/api";
import { useLoad } from "../../../../src/lib/useLoad";

export default function EditCat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data: cat, loading, error, reload } = useLoad(() => getCat(id), [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!cat) return <ErrorView message="Gatito no encontrado" />;

  const { id: _id, createdAt: _c, shelterId: _s, shelter: _sh, ...initial } = cat;

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Editar a {cat.name}</Text>
      <CatForm
        key={cat.id}
        initial={initial}
        submitLabel="Guardar cambios"
        onSubmit={async (data) => {
          await updateCat(profile!.id, cat.id, data);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text, paddingHorizontal: 16, paddingTop: 12 },
});
