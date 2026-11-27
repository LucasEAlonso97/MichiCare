import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text } from "react-native";
import { CatForm } from "../../../src/components/CatForm";
import { useCats } from "../../../src/store/CatsContext";
import { colorsTheme } from "../../../src/themes/colors";

export default function NewCat() {
  const { addCat } = useCats();
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Nuevo gatito</Text>
      <CatForm
        submitLabel="Guardar gatito"
        onSubmit={(data) => {
          addCat(data);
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
