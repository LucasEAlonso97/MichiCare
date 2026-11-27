import { StyleSheet, Text, View } from "react-native";
import { CatStatus, STATUS_LABEL, Urgency, URGENCY_LABEL } from "../types/cat";
import { statusColors, urgencyColors } from "../themes/colors";

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const c = urgencyColors[urgency];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>
        {urgency === "alta" ? "⚠ " : ""}
        {URGENCY_LABEL[urgency]}
      </Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: CatStatus }) {
  const c = statusColors[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: "flex-start" },
  text: { fontSize: 11, fontWeight: "700" },
});
