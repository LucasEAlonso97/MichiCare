import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { colorsTheme, palette } from "../themes/colors";
import { countUnreadNotifications } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Icon } from "./Icon";

const POLL_MS = 30_000;

/** Campanita con contador, perfil y salir. `onColor` para usar sobre el encabezado terracota. */
export function HeaderActions({ onColor }: { onColor?: boolean }) {
  const { signOut } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    countUnreadNotifications().then(setUnread).catch(() => {});
  }, []);

  useFocusEffect(refresh);
  useEffect(() => {
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const btn = [styles.iconBtn, onColor ? styles.iconBtnOnColor : styles.iconBtnLight];
  const iconColor = onColor ? palette.crema : colorsTheme.text;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push("/notifications")}
        style={btn}
        accessibilityLabel={`Notificaciones${unread ? `, ${unread} sin leer` : ""}`}
      >
        <Icon name="notifications-outline" size={20} color={iconColor} />
        {unread > 0 && (
          <View style={[styles.badge, onColor && { borderColor: palette.terracota }]}>
            <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
          </View>
        )}
      </Pressable>
      <Pressable onPress={() => router.push("/profile")} style={btn} accessibilityLabel="Mi perfil">
        <Icon name="person-outline" size={20} color={iconColor} />
      </Pressable>
      <Pressable
        onPress={async () => {
          await signOut();
          router.replace("/auth/login");
        }}
        style={[styles.logout, onColor ? styles.iconBtnOnColor : styles.iconBtnLight]}
        accessibilityLabel="Cerrar sesión"
      >
        <Icon name="log-out-outline" size={17} color={onColor ? palette.crema : colorsTheme.primary} />
        <Text style={[styles.logoutText, onColor && { color: palette.crema }]}>Salir</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  iconBtnLight: { backgroundColor: colorsTheme.card, borderWidth: 1, borderColor: colorsTheme.border },
  iconBtnOnColor: { backgroundColor: "rgba(255,247,238,0.18)" },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: palette.miel,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colorsTheme.bg,
  },
  badgeText: { color: palette.cacao, fontSize: 10, fontWeight: "900" },
  logout: { height: 40, paddingHorizontal: 12, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 4 },
  logoutText: { color: colorsTheme.primary, fontWeight: "800", fontSize: 13 },
});
