import { useEffect } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { colorsTheme } from "../src/themes/colors";
import { AppNotification } from "../src/types/cat";
import { useAuth } from "../src/lib/auth";
import { listNotifications, markAllNotificationsRead } from "../src/lib/api";
import { useLoad } from "../src/lib/useLoad";

const ICON: Record<AppNotification["kind"], string> = {
  request_new: "📨",
  request_accepted: "🎉",
  request_rejected: "🐾",
  health_reminder: "🩺",
  followup_request: "📸",
  followup_new: "🏡",
};

function timeAgo(ts: number) {
  const min = Math.round((Date.now() - ts) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export default function Notifications() {
  const { profile, loading: authLoading } = useAuth();
  const { data, error, loading, reload } = useLoad(listNotifications, [profile?.id]);

  // Al abrir la pantalla se marcan como leídas (se siguen mostrando resaltadas esta vez).
  const hasUnread = !!data?.some((n) => !n.read);
  useEffect(() => {
    if (hasUnread) markAllNotificationsRead().catch(() => {});
  }, [hasUnread]);

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (loading) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const open = (n: AppNotification) => {
    if (n.kind === "request_new") router.push("/shelter/requests");
    else if (n.kind === "request_accepted" || n.kind === "request_rejected") router.push("/user/requests");
    else if (n.catId) router.push(`/cuidado/${n.catId}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Pressable style={{ paddingVertical: 12 }} onPress={() => router.back()}>
        <Text style={styles.link}>‹ Volver</Text>
      </Pressable>
      <Text style={styles.title}>Notificaciones</Text>

      <FlatList
        data={data ?? []}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ gap: 8, paddingBottom: 40 }}
        onRefresh={reload}
        refreshing={false}
        ListEmptyComponent={<Text style={styles.empty}>No tenés notificaciones todavía.</Text>}
        renderItem={({ item: n }) => (
          <Pressable style={[styles.card, !n.read && styles.unread]} onPress={() => open(n)}>
            <Text style={styles.icon}>{ICON[n.kind]}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.cardTitle}>{n.title}</Text>
              {n.body ? <Text style={styles.body}>{n.body}</Text> : null}
              <Text style={styles.time}>{timeAgo(n.createdAt)}</Text>
            </View>
            {!n.read && <View style={styles.dot} />}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg, paddingHorizontal: 16 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 22, fontWeight: "800", color: colorsTheme.text, marginBottom: 12 },
  empty: { textAlign: "center", color: colorsTheme.muted, marginTop: 24 },
  card: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 12,
  },
  unread: { backgroundColor: colorsTheme.primaryLight, borderColor: colorsTheme.primary },
  icon: { fontSize: 20 },
  cardTitle: { fontWeight: "800", color: colorsTheme.text },
  body: { color: colorsTheme.text, fontSize: 13 },
  time: { color: colorsTheme.muted, fontSize: 11, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colorsTheme.primary, marginTop: 6 },
});
