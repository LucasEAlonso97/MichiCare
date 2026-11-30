// Tarjeta para activar las notificaciones push en este celu.
// variant "banner": aparece solo si conviene activarlas (y se puede cerrar). "full": siempre, con el estado.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Icon } from "./Icon";
import { colorsTheme, fonts, palette } from "../themes/colors";
import { disablePush, enablePush, getPushState, PushState } from "../lib/push";

const HIDDEN_KEY = "michicare-push-banner-oculto";

export function PushCard({ variant = "banner" }: { variant?: "banner" | "full" }) {
  const [state, setState] = useState<PushState | null>(null);
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getPushState().then(setState).catch(() => setState("unsupported"));
    AsyncStorage.getItem(HIDDEN_KEY)
      .then((v) => setHidden(v === "1"))
      .catch(() => setHidden(false));
  }, []);

  if (!state) return null;
  if (variant === "banner" && (hidden || state === "on" || state === "unsupported")) return null;

  const enable = async () => {
    setBusy(true);
    setError("");
    try {
      setState(await enablePush());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const disable = async () => {
    setBusy(true);
    try {
      await disablePush();
      setState("off");
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    setHidden(true);
    AsyncStorage.setItem(HIDDEN_KEY, "1").catch(() => {});
  };

  const text: Record<PushState, string> = {
    off: "Enterate al toque de solicitudes, pedidos de tránsito y michis nuevos, aunque tengas la app cerrada.",
    on: "Te llegan los avisos a este celu aunque tengas la app cerrada.",
    "ios-install": "En iPhone, primero agregá MichiCare a tu pantalla de inicio: tocá Compartir ⬆️ y “Agregar a inicio”. Después abrila desde ahí y activá los avisos.",
    denied: "Bloqueaste las notificaciones para MichiCare. Para activarlas, permitilas desde la configuración del navegador (el candado al lado de la dirección).",
    unsupported: "Este navegador no permite notificaciones. Probá desde Chrome en Android o con MichiCare agregada a la pantalla de inicio.",
  };

  return (
    <View style={[styles.card, state === "on" && styles.cardOn]}>
      <View style={styles.row}>
        <View style={[styles.icon, state === "on" && { backgroundColor: palette.salviaDark }]}>
          <Icon name={state === "on" ? "notifications" : "notifications-outline"} size={20} color="#fff" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>{state === "on" ? "Notificaciones activadas ✓" : "Activá las notificaciones"}</Text>
          <Text style={styles.text}>{text[state]}</Text>
        </View>
        {variant === "banner" ? (
          <Pressable onPress={close} hitSlop={10} accessibilityLabel="Cerrar">
            <Icon name="close" size={18} color={colorsTheme.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {state === "off" ? (
        <Pressable style={[styles.btn, busy && { opacity: 0.6 }]} onPress={enable} disabled={busy}>
          <Text style={styles.btnText}>{busy ? "Activando…" : "Activar en este celu"}</Text>
        </Pressable>
      ) : null}
      {state === "on" && variant === "full" ? (
        <Pressable onPress={disable} disabled={busy} style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
          <Text style={styles.link}>Desactivar en este celu</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.mielLight, borderRadius: 18, padding: 14, gap: 10 },
  cardOn: { backgroundColor: palette.salviaLight },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: palette.terracota, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.title, fontSize: 16, color: colorsTheme.text },
  text: { color: colorsTheme.text, fontSize: 13, lineHeight: 18 },
  error: { color: colorsTheme.error, fontSize: 13 },
  btn: { backgroundColor: palette.terracota, borderRadius: 999, paddingVertical: 11, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "800" },
  link: { color: colorsTheme.tabText, fontWeight: "800", fontSize: 13 },
});
