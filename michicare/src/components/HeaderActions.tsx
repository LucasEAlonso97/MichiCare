import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { colorsTheme } from "../themes/colors";
import { countUnreadNotifications } from "../lib/api";
import { useAuth } from "../lib/auth";

const POLL_MS = 30_000;

/** Campanita con contador de no leídas + acceso al perfil. */
export function HeaderActions() {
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

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push("/notifications")}
        style={styles.iconBtn}
        accessibilityLabel={`Notificaciones${unread ? `, ${unread} sin leer` : ""}`}
      >
        <Text style={styles.icon}>🔔</Text>
        {unread > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
          </View>
        )}
      </Pressable>
      <Pressable onPress={() => router.push("/profile")} style={styles.iconBtn} accessibilityLabel="Mi perfil">
        <Text style={styles.icon}>👤</Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          await signOut();
          router.replace("/auth/login");
        }}
        style={styles.logout}
        accessibilityLabel="Cerrar sesión"
      >
        <Text style={styles.logoutText}>Salir</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 18 },
  logout: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: { color: colorsTheme.primary, fontWeight: "800", fontSize: 13 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colorsTheme.error,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
});
