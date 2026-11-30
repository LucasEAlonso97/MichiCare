import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet, Text } from "react-native";
import { CatForm } from "../../../src/components/CatForm";
import { fonts, colorsTheme } from "../../../src/themes/colors";
import { useAuth } from "../../../src/lib/auth";
import { createCat } from "../../../src/lib/api";

export default function NewCat() {
  const { profile } = useAuth();
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Nuevo gatito</Text>
      <CatForm
        submitLabel="Guardar gatito"
        onSubmit={async (data) => {
          await createCat(profile!.shelterId!, profile!.id, data);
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
