import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Contact } from "../types/cat";
import { colorsTheme } from "../themes/colors";

/** Botones para escribir por WhatsApp / abrir Instagram. */
export function ContactLinks({ contact }: { contact: Contact }) {
  let digits = contact.phone.replace(/\D/g, "").replace(/^0/, "");
  // Número argentino sin código de país (ej: 11 2345 6789) → formato WhatsApp 549...
  if (digits.length === 10) digits = `549${digits}`;
  const ig = contact.instagram.replace(/^@/, "").trim();
  return (
    <View style={styles.row}>
      {digits ? (
        <Pressable style={styles.btn} onPress={() => Linking.openURL(`https://wa.me/${digits}`)}>
          <Text style={styles.text}>💬 WhatsApp {contact.phone}</Text>
        </Pressable>
      ) : null}
      {ig ? (
        <Pressable style={styles.btn} onPress={() => Linking.openURL(`https://instagram.com/${ig}`)}>
          <Text style={styles.text}>📷 @{ig}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  btn: { backgroundColor: colorsTheme.primaryLight, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  text: { color: colorsTheme.primary, fontWeight: "700", fontSize: 12 },
});
