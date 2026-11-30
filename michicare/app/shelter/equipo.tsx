import { useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { Icon } from "../../src/components/Icon";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { useAuth } from "../../src/lib/auth";
import { createInvite, removeMember, shelterTeam } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { appBaseUrl } from "../../src/lib/links";

/** Equipo del refugio: invitar voluntarixs y ver quiénes están. */
export default function TeamScreen() {
  const { profile, refreshProfile } = useAuth();
  const shelterId = profile!.shelterId!;
  const isOwner = profile!.isShelterOwner;
  const { data: team, error, loading, reload } = useLoad(() => shelterTeam(shelterId), [shelterId]);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (error && !team) return <ErrorView message={error} onRetry={reload} />;

  const makeLink = async () => {
    setBusy(true);
    setActionError("");
    try {
      const code = await createInvite();
      setLink(new URL(`unirse/${code}`, appBaseUrl()).href);
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const shareText = link
    ? `¡Sumate al equipo de ${profile!.shelterName} en MichiCare! Con este link te unís como voluntarix: ${link}`
    : "";

  const remove = async (userId: string, self: boolean) => {
    setActionError("");
    try {
      await removeMember(shelterId, userId);
      setConfirm(null);
      if (self) {
        await refreshProfile();
        router.replace("/");
      } else await reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/shelter"))}>
          <Text style={styles.link}>‹ Panel</Text>
        </Pressable>
        <Text style={styles.title}>Equipo de {profile!.shelterName}</Text>
        <Text style={styles.muted}>
          Cada voluntarix entra con su propia cuenta y puede cargar michis, responder solicitudes y completar la libreta.
          Solo la cuenta del refugio edita el perfil y maneja el equipo.
        </Text>

        {isOwner ? (
          <View style={styles.inviteCard}>
            <View style={styles.inviteHead}>
              <Icon name="person-add-outline" size={22} color={palette.terracotaDark} />
              <Text style={styles.inviteTitle}>Invitar voluntarixs</Text>
            </View>
            {!link ? (
              <>
                <Text style={styles.text}>
                  Generá un link y mandalo por WhatsApp. Quien lo abra crea su cuenta (o entra con la que tiene) y se suma.
                </Text>
                <Pressable style={[styles.primaryBtn, busy && { opacity: 0.6 }]} onPress={makeLink} disabled={busy}>
                  <Text style={styles.primaryText}>{busy ? "Generando…" : "Generar link de invitación"}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.linkText} selectable>
                  {link}
                </Text>
                <Text style={styles.hint}>Sirve por 7 días y para varias personas.</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: "#25A35A" }]}
                    onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(shareText)}`)}
                  >
                    <Icon name="logo-whatsapp" size={18} color="#fff" />
                    <Text style={styles.primaryText}>WhatsApp</Text>
                  </Pressable>
                  {Platform.OS === "web" ? (
                    <Pressable
                      style={[styles.secondaryBtn, { flex: 1 }]}
                      onPress={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2500);
                        } catch {}
                      }}
                    >
                      <Text style={styles.secondaryText}>{copied ? "✓ Copiado" : "Copiar link"}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </>
            )}
          </View>
        ) : null}

        {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

        <Text style={styles.section}>
          Voluntarixs {team?.length ? `(${team.length})` : ""}
        </Text>
        {team?.length ? (
          team.map((m) => {
            const self = m.userId === profile!.id;
            return (
              <View key={m.userId} style={styles.member}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(m.displayName || "?").slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>
                    {m.displayName || "Sin nombre"}
                    {self ? " (vos)" : ""}
                  </Text>
                  <Text style={styles.muted}>
                    {m.email} · desde {new Date(m.joinedAt).toLocaleDateString("es-AR")}
                  </Text>
                </View>
                {isOwner || self ? (
                  confirm === m.userId ? (
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text style={styles.danger} onPress={() => remove(m.userId, self)}>
                        {self ? "Sí, salir" : "Sí, sacar"}
                      </Text>
                      <Text style={styles.muted} onPress={() => setConfirm(null)}>
                        No
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.danger} onPress={() => setConfirm(m.userId)}>
                      {self ? "Salir" : "Sacar"}
                    </Text>
                  )
                ) : null}
              </View>
            );
          })
        ) : (
          <Text style={styles.muted}>Todavía no hay voluntarixs. {isOwner ? "¡Invitá al primero!" : ""}</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 6 },
  muted: { color: colorsTheme.muted, fontSize: 13, lineHeight: 18 },
  text: { color: colorsTheme.text, lineHeight: 20 },
  hint: { color: colorsTheme.muted, fontSize: 12 },
  error: { color: colorsTheme.error },
  danger: { color: colorsTheme.error, fontWeight: "800" },
  section: { fontSize: 17, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 10 },
  inviteCard: {
    backgroundColor: palette.terracotaLight,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    marginTop: 6,
  },
  inviteHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  inviteTitle: { fontSize: 17, fontFamily: fonts.title, color: palette.terracotaDark },
  linkText: { backgroundColor: colorsTheme.card, borderRadius: 10, padding: 10, color: colorsTheme.text, fontSize: 13 },
  primaryBtn: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colorsTheme.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  primaryText: { color: "#fff", fontWeight: "800" },
  secondaryBtn: {
    borderWidth: 2,
    borderColor: colorsTheme.primary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colorsTheme.card,
  },
  secondaryText: { color: colorsTheme.primary, fontWeight: "800" },
  member: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 12,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.salviaLight, alignItems: "center", justifyContent: "center" },
  avatarText: { color: palette.salviaDark, fontFamily: fonts.title, fontSize: 18 },
  memberName: { fontWeight: "800", color: colorsTheme.text },
});
