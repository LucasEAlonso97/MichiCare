import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ErrorView, Loading } from "../../src/components/Loading";
import { formStyles } from "../../src/components/FormField";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { useAuth } from "../../src/lib/auth";
import { inviteInfo, joinShelter } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";

export const PENDING_INVITE_KEY = "michicare:pendingInvite";

/** Link de invitación para sumarse como voluntarix a un refugio. */
export default function JoinShelter() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { profile, loading: authLoading, refreshProfile } = useAuth();
  const { data: info, loading, error, reload } = useLoad(() => inviteInfo(code), [code]);
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState("");

  // Si no tiene sesión, guardamos el código para retomarlo después de entrar o registrarse
  useEffect(() => {
    if (!authLoading && !profile && code) AsyncStorage.setItem(PENDING_INVITE_KEY, code).catch(() => {});
  }, [authLoading, profile, code]);

  if (authLoading || loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!info || !info.valid)
    return <ErrorView message="Esta invitación no es válida o venció. Pedile al refugio un link nuevo." />;

  const join = async () => {
    setBusy(true);
    setJoinError("");
    try {
      await joinShelter(code);
      await AsyncStorage.removeItem(PENDING_INVITE_KEY).catch(() => {});
      await refreshProfile();
      router.replace("/shelter");
    } catch (e) {
      setJoinError((e as Error).message);
      setBusy(false);
    }
  };

  const alreadyIn = profile?.shelterId === info.shelterId;

  return (
    <View style={styles.container}>
      <View style={styles.logo}>
        <Image source={require("../../src/assets/logo.png")} style={{ width: 70, height: 58 }} resizeMode="contain" />
      </View>
      <Text style={styles.small}>Te invitan a sumarte al equipo de</Text>
      <Text style={styles.title}>{info.shelterName}</Text>
      <Text style={styles.text}>
        Como voluntarix vas a poder cargar michis, responder solicitudes y completar la libreta sanitaria, con tu propia
        cuenta.
      </Text>

      {alreadyIn ? (
        <Pressable style={formStyles.primaryBtn} onPress={() => router.replace("/shelter")}>
          <Text style={formStyles.primaryBtnText}>Ya sos parte del equipo · Ir al panel</Text>
        </Pressable>
      ) : profile ? (
        <>
          {joinError ? <Text style={formStyles.error}>{joinError}</Text> : null}
          <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={join} disabled={busy}>
            <Text style={formStyles.primaryBtnText}>{busy ? "Sumándote…" : `Sumarme como ${profile.displayName || "voluntarix"}`}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable style={formStyles.primaryBtn} onPress={() => router.push("/auth/register")}>
            <Text style={formStyles.primaryBtnText}>Crear mi cuenta</Text>
          </Pressable>
          <Pressable style={{ paddingVertical: 12 }} onPress={() => router.push("/auth/login")}>
            <Text style={formStyles.link}>Ya tengo cuenta</Text>
          </Pressable>
          <Text style={styles.hint}>
            Creá una cuenta personal ("Quiero adoptar / transitar"). Después de entrar volvés a esta pantalla para confirmar.
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg, padding: 24, justifyContent: "center", gap: 12 },
  logo: {
    alignSelf: "center",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: palette.terracotaLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  small: { color: colorsTheme.muted, textAlign: "center" },
  title: { fontSize: 28, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  text: { color: colorsTheme.text, textAlign: "center", lineHeight: 21, marginBottom: 8 },
  hint: { color: colorsTheme.muted, fontSize: 12, textAlign: "center" },
});
