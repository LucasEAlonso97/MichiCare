import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text } from "react-native";
import { CatForm } from "../../../../src/components/CatForm";
import { useCats } from "../../../../src/store/CatsContext";
import { colorsTheme } from "../../../../src/themes/colors";

export default function EditCat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCat, updateCat } = useCats();
  const cat = getCat(id);

  if (!cat) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Gatito no encontrado</Text>
      </SafeAreaView>
    );
  }

  const { id: _id, createdAt: _c, ...initial } = cat;

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Editar a {cat.name}</Text>
      <CatForm
        initial={initial}
        submitLabel="Guardar cambios"
        onSubmit={(data) => {
          updateCat(cat.id, data);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  title: { fontSize: 22, fontWeight: "800", color: colorsTheme.text, paddingHorizontal: 16, paddingTop: 12 },
});
