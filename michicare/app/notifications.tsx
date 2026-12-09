import { useEffect } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { fonts, colorsTheme, palette } from "../src/themes/colors";
import { Icon, IconName } from "../src/components/Icon";
import { PushCard } from "../src/components/PushCard";
import { AppNotification } from "../src/types/cat";
import { useAuth } from "../src/lib/auth";
import { listNotifications, markAllNotificationsRead } from "../src/lib/api";
import { useLoad } from "../src/lib/useLoad";

const ICON: Record<AppNotification["kind"], { name: IconName; color: string; bg: string }> = {
  request_new: { name: "mail-unread-outline", color: palette.terracotaDark, bg: palette.terracotaLight },
  request_accepted: { name: "sparkles-outline", color: palette.salviaDark, bg: palette.salviaLight },
  request_rejected: { name: "paw-outline", color: "#6B5750", bg: "#EFE6DF" },
  health_reminder: { name: "medkit-outline", color: "#8A5A0B", bg: palette.mielLight },
  followup_request: { name: "camera-outline", color: palette.terracotaDark, bg: palette.terracotaLight },
  followup_new: { name: "home-outline", color: palette.salviaDark, bg: palette.salviaLight },
  shelter_verified: { name: "shield-checkmark-outline", color: palette.salviaDark, bg: palette.salviaLight },
  admin_new_shelter: { name: "storefront-outline", color: palette.terracotaDark, bg: palette.terracotaLight },
  admin_new_report: { name: "flag-outline", color: colorsTheme.error, bg: colorsTheme.errorBg },
  team_joined: { name: "people-outline", color: "#8A5A0B", bg: palette.mielLight },
  cat_alert: { name: "notifications-outline", color: palette.terracotaDark, bg: palette.terracotaLight },
  foster_invite: { name: "home-outline", color: palette.salviaDark, bg: palette.salviaLight },
  sitter_request: { name: "chatbubble-ellipses-outline", color: palette.terracotaDark, bg: palette.terracotaLight },
  sitter_response: { name: "chatbubbles-outline", color: palette.salviaDark, bg: palette.salviaLight },
  sitter_review: { name: "star-outline", color: "#8A5A0B", bg: palette.mielLight },
  sitter_verified: { name: "shield-checkmark-outline", color: palette.salviaDark, bg: palette.salviaLight },
  admin_new_catsitter: { name: "person-add-outline", color: palette.cacao, bg: palette.mielLight },
};
// Por si la base suma un tipo nuevo antes que la app: que no se rompa la pantalla
const DEFAULT_ICON = { name: "notifications-outline" as IconName, color: palette.cacao, bg: palette.mielLight };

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
    else if (n.kind === "admin_new_shelter" || n.kind === "admin_new_report") router.push("/admin");
    else if (n.kind === "shelter_verified") router.push("/shelter");
    else if (n.kind === "team_joined") router.push("/shelter/equipo");
    else if (n.kind === "sitter_request" || n.kind === "sitter_review" || n.kind === "sitter_verified") router.push("/catsitter");
    else if (n.kind === "sitter_response") router.push(profile?.role === "catsitter" ? "/catsitter" : "/consultas");
    else if (n.kind === "admin_new_catsitter") router.push("/admin");
    else if ((n.kind === "cat_alert" || n.kind === "foster_invite") && n.catId) router.push(`/user/cat/${n.catId}`);
    else if (n.catId) router.push(`/cuidado/${n.catId}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Pressable style={{ paddingVertical: 12 }} onPress={() => router.back()}>
        <Text style={styles.link}>‹ Volver</Text>
      </Pressable>
      <Text style={styles.title}>Notificaciones</Text>
      <View style={{ marginBottom: 12 }}>
        <PushCard variant="full" />
      </View>

      <FlatList
        data={data ?? []}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ gap: 8, paddingBottom: 40 }}
        onRefresh={reload}
        refreshing={false}
        ListEmptyComponent={<Text style={styles.empty}>No tenés notificaciones todavía.</Text>}
        renderItem={({ item: n }) => (
          <Pressable style={[styles.card, !n.read && styles.unread]} onPress={() => open(n)}>
            <View style={[styles.iconWrap, { backgroundColor: (ICON[n.kind] ?? DEFAULT_ICON).bg }]}>
              <Icon name={(ICON[n.kind] ?? DEFAULT_ICON).name} size={20} color={(ICON[n.kind] ?? DEFAULT_ICON).color} />
            </View>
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
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text, marginBottom: 12 },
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
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontWeight: "800", color: colorsTheme.text },
  body: { color: colorsTheme.text, fontSize: 13 },
  time: { color: colorsTheme.muted, fontSize: 11, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colorsTheme.primary, marginTop: 6 },
});
