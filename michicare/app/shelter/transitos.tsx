// Hogares de tránsito disponibles: el refugio ve quién se ofreció y le pide tránsito para un michi.
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { Icon } from "../../src/components/Icon";
import { ChoiceChip } from "../../src/components/Choice";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { useAuth } from "../../src/lib/auth";
import { FOSTER_DURATION, FosterListItem, inviteFoster, listFosterHomes, listMyCats, listMyFosterInvites } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { sortByPriority } from "../../src/types/cat";

function ago(ts: number) {
  const d = Math.floor((Date.now() - ts) / 86_400_000);
  return d < 1 ? "hoy" : d === 1 ? "ayer" : d < 60 ? `hace ${d} días` : `hace ${Math.floor(d / 30)} meses`;
}

export default function FosterHomes() {
  const { profile } = useAuth();
  const shelterId = profile!.shelterId!;
  const verified = profile!.shelterVerified;
  const { data, error, loading, reload, setData } = useLoad(async () => {
    if (!verified) return null;
    const [homes, cats, invites] = await Promise.all([listFosterHomes(), listMyCats(shelterId), listMyFosterInvites()]);
    // Michis que pueden ir a tránsito, los más urgentes primero
    const needing = sortByPriority(cats.filter((c) => c.status === "disponible" && c.lookingFor !== "adopcion"));
    return { homes, needing, invites };
  }, [shelterId, verified]);

  const [zone, setZone] = useState<string | null>(null);
  const [kittens, setKittens] = useState(false);
  const [special, setSpecial] = useState(false);
  const [noDogs, setNoDogs] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});

  const zones = useMemo(() => {
    const set = new Set<string>();
    (data?.homes ?? []).forEach((h) => h.city?.trim() && set.add(h.city.trim()));
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [data]);

  const visible = useMemo(
    () =>
      (data?.homes ?? []).filter(
        (h) => (!zone || h.city?.trim() === zone) && (!kittens || h.kittens) && (!special || h.specialCare) && (!noDogs || !h.hasDogs)
      ),
    [data, zone, kittens, special, noDogs]
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/shelter"));

  if (!verified) {
    return (
      <SafeAreaView style={[styles.container, { padding: 24, justifyContent: "center", gap: 12 }]}>
        <Text style={styles.bigEmoji}>🏠</Text>
        <Text style={styles.title}>Hogares de tránsito</Text>
        <Text style={styles.center}>
          Para cuidar a quienes se ofrecen, la lista la ven solo los refugios verificados. Cuando el equipo de MichiCare
          verifique tu refugio, vas a poder pedirles tránsito desde acá.
        </Text>
        <Pressable onPress={back} style={{ alignSelf: "center", padding: 10 }}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  if (loading && !data) return <Loading text="Buscando tránsitos..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const needing = data?.needing ?? [];
  const invites = data?.invites ?? new Set<string>();

  const ask = async (home: FosterListItem, catId: string) => {
    const key = `${catId}:${home.userId}`;
    setBusy(key);
    setErr((e) => ({ ...e, [home.userId]: "" }));
    try {
      await inviteFoster(home.userId, catId);
      if (data) setData({ ...data, invites: new Set([...invites, key]) });
    } catch (e) {
      setErr((x) => ({ ...x, [home.userId]: (e as Error).message }));
    } finally {
      setBusy(null);
    }
  };

  const header = (
    <View style={{ gap: 10 }}>
      <Pressable onPress={back}>
        <Text style={styles.link}>‹ Volver</Text>
      </Pressable>
      <Text style={styles.title}>Hogares de tránsito</Text>
      <Text style={styles.muted}>
        Personas que se ofrecieron a transitar. No ves su teléfono: les mandás un pedido para un michi y, si pueden, se
        postulan como cualquier solicitud.
      </Text>
      {needing.length === 0 ? (
        <View style={styles.tip}>
          <Icon name="information-circle-outline" size={18} color="#8A5A0B" />
          <Text style={styles.tipText}>Para pedir tránsito, el michi tiene que estar disponible y buscar tránsito (o adopción o tránsito).</Text>
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chips}>
        {zones.length > 1 ? (
          <>
            <ChoiceChip label="Todas las zonas" icon="location-outline" active={!zone} onPress={() => setZone(null)} />
            {zones.map((z) => (
              <ChoiceChip key={z} label={z} active={zone === z} onPress={() => setZone(zone === z ? null : z)} />
            ))}
          </>
        ) : null}
        <ChoiceChip label="🍼 Bebés" active={kittens} onPress={() => setKittens(!kittens)} />
        <ChoiceChip label="💊 Cuidados especiales" active={special} onPress={() => setSpecial(!special)} />
        <ChoiceChip label="Sin perros" active={noDogs} onPress={() => setNoDogs(!noDogs)} />
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={visible}
        keyExtractor={(h) => h.userId}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}
        onRefresh={reload}
        refreshing={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.bigEmoji}>🏡</Text>
            <Text style={styles.center}>
              {data?.homes.length
                ? "Nadie coincide con esos filtros."
                : "Todavía nadie se ofreció como tránsito. Compartí tu página: desde ahí la gente puede ofrecerse."}
            </Text>
          </View>
        }
        renderItem={({ item: h }) => {
          const tags = [
            h.hasCats && "🐱 Tiene gatos",
            h.hasDogs && "🐶 Tiene perros",
            h.hasKids && "🧒 Hay chicos",
            h.kittens && "🍼 Puede con bebés",
            h.specialCare && "💊 Cuidados especiales",
          ].filter(Boolean) as string[];
          const isOpen = open === h.userId;
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(h.displayName || "?").slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{h.displayName || "Sin nombre"}</Text>
                  <Text style={styles.meta}>
                    {h.city || "Zona sin completar"} · se ofreció {ago(h.updatedAt)}
                  </Text>
                </View>
              </View>
              <Text style={styles.offer}>
                {h.capacity >= 3 ? "3 o más michis" : h.capacity === 1 ? "1 michi" : "2 michis"} · {FOSTER_DURATION[h.duration]}
              </Text>
              {tags.length ? (
                <View style={styles.tags}>
                  {tags.map((t) => (
                    <Text key={t} style={styles.tag}>
                      {t}
                    </Text>
                  ))}
                </View>
              ) : null}
              {h.notes ? <Text style={styles.notes}>“{h.notes}”</Text> : null}

              {needing.length ? (
                isOpen ? (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.askLabel}>¿Para qué michi?</Text>
                    {needing.map((c) => {
                      const key = `${c.id}:${h.userId}`;
                      const sent = invites.has(key);
                      return (
                        <Pressable
                          key={c.id}
                          disabled={sent || busy === key}
                          onPress={() => ask(h, c.id)}
                          style={[styles.catBtn, sent && styles.catBtnSent]}
                        >
                          <Text style={[styles.catBtnText, sent && { color: palette.salviaDark }]}>
                            {sent ? `✓ Pedido enviado para ${c.name}` : busy === key ? "Enviando…" : `Pedir tránsito para ${c.name}`}
                            {!sent && c.urgency === "alta" ? " 🔥" : ""}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {err[h.userId] ? <Text style={styles.error}>{err[h.userId]}</Text> : null}
                  </View>
                ) : (
                  <Pressable style={styles.askBtn} onPress={() => setOpen(h.userId)}>
                    <Icon name="paper-plane-outline" size={18} color="#fff" />
                    <Text style={styles.askBtnText}>Pedirle tránsito</Text>
                  </Pressable>
                )
              ) : null}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  muted: { color: colorsTheme.muted, fontSize: 13, lineHeight: 19 },
  center: { color: colorsTheme.text, textAlign: "center", lineHeight: 21 },
  bigEmoji: { fontSize: 44, textAlign: "center" },
  tip: { flexDirection: "row", gap: 8, backgroundColor: palette.mielLight, borderRadius: 14, padding: 12 },
  tipText: { flex: 1, color: colorsTheme.text, fontSize: 13 },
  chips: { gap: 6, paddingBottom: 4, alignItems: "center" },
  empty: { alignItems: "center", padding: 24, gap: 10 },
  card: { backgroundColor: colorsTheme.card, borderRadius: 20, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 10 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.salviaLight, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.title, fontSize: 20, color: palette.salviaDark },
  name: { fontFamily: fonts.title, fontSize: 17, color: colorsTheme.text },
  meta: { color: colorsTheme.muted, fontSize: 12 },
  offer: { fontWeight: "800", color: colorsTheme.text },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { backgroundColor: colorsTheme.tabBg, color: colorsTheme.text, fontSize: 12, fontWeight: "700", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, overflow: "hidden" },
  notes: { color: colorsTheme.text, fontStyle: "italic", lineHeight: 19 },
  askLabel: { fontWeight: "800", color: colorsTheme.text },
  askBtn: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: palette.salviaDark, borderRadius: 999, paddingVertical: 11 },
  askBtnText: { color: "#fff", fontWeight: "800" },
  catBtn: { borderWidth: 1, borderColor: palette.salviaDark, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  catBtnSent: { backgroundColor: palette.salviaLight, borderColor: palette.salviaLight },
  catBtnText: { color: palette.salviaDark, fontWeight: "800", textAlign: "center" },
  error: { color: colorsTheme.error, fontSize: 13 },
});
