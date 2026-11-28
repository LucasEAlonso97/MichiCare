import { StyleSheet, Text, View } from "react-native";
import {
  CatStatus,
  REQUEST_STATUS_LABEL,
  RequestStatus,
  STATUS_LABEL,
  Urgency,
  URGENCY_LABEL,
} from "../types/cat";
import { requestColors, statusColors, urgencyColors } from "../themes/colors";

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const c = urgencyColors[urgency];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>
        {urgency === "alta" ? "🔥 " : ""}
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

const REQUEST_COLORS = requestColors;

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const c = REQUEST_COLORS[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{REQUEST_STATUS_LABEL[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: "flex-start" },
  text: { fontSize: 12, fontWeight: "800" },
});
