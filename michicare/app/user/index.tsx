import { useMemo, useState } from "react";
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatCard } from "../../src/components/CatCard";
import { FadeIn } from "../../src/components/FadeIn";
import { PushCard } from "../../src/components/PushCard";
import { HeaderActions } from "../../src/components/HeaderActions";
import { Icon, IconName } from "../../src/components/Icon";
import { ErrorView, Loading } from "../../src/components/Loading";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { Cat, HEALTH_KIND, sortByPriority } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import {
  getMyAlert,
  getMyFosterHome,
  listFavoriteIds,
  listHealth,
  listMyAdoptedCats,
  listMyRequests,
  listPublicCats,
  setFavorite,
} from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { daysUntil, relativeDays } from "../../src/lib/dates";

const LOGO = require("../../src/assets/logo.png");

type Seeking = "todos" | "adopcion" | "transito";
type Living = "goodWithCats" | "goodWithDogs" | "goodWithKids";

const LIVING: [Living, string][] = [
  ["goodWithCats", "🐱 Con gatos"],
  ["goodWithDogs", "🐶 Con perros"],
  ["goodWithKids", "🧒 Con niños"],
];

type News = { key: string; icon: IconName; color: string; bg: string; text: string; onPress: () => void };

// A propósito NO hay filtro por edad (ver docs/REQUERIMIENTOS.md).

export default function UserHome() {
  const { profile } = useAuth();
  const userId = profile!.id;
  const { data, error, loading, reload } = useLoad(listPublicCats, []);
  const { data: favs, setData: setFavs } = useLoad(listFavoriteIds, []);
  const { data: mine } = useLoad(async () => {
    const [requests, myCats, alert, foster] = await Promise.all([
      listMyRequests(userId),
      listMyAdoptedCats(userId),
      getMyAlert(userId).catch(() => null),
      getMyFosterHome(userId).catch(() => null),
    ]);
    const health = (await Promise.all(myCats.map((c) => listHealth(c.id).catch(() => [])))).flat();
    return { requests, myCats, health, alert, foster };
  }, [userId]);

  const [onlyFavs, setOnlyFavs] = useState(false);
  const [seeking, setSeeking] = useState<Seeking>("todos");
  const [city, setCity] = useState<string | null>(null);
  const [living, setLiving] = useState<Living[]>([]);

  const toggleFav = async (catId: string) => {
    const on = !favs?.has(catId);
    const next = new Set(favs ?? []);
    if (on) next.add(catId);
    else next.delete(catId);
    setFavs(next); // optimista
    try {
      await setFavorite(userId, catId, on);
    } catch {
      setFavs(favs);
    }
  };

  const cities = useMemo(() => {
    const set = new Set<string>();
    (data ?? []).forEach((c) => c.shelter?.city && set.add(c.shelter.city.trim()));
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [data]);

  const visible = useMemo(() => {
    const matches = (c: Cat) =>
      (seeking === "todos" || c.lookingFor === seeking || c.lookingFor === "ambos") &&
      (!city || c.shelter?.city?.trim() === city) &&
      living.every((l) => c[l]) &&
      (!onlyFavs || !!favs?.has(c.id));
    return sortByPriority((data ?? []).filter(matches));
  }, [data, seeking, city, living, onlyFavs, favs]);

  const news = useMemo<News[]>(() => {
    const list: News[] = [];
    for (const r of mine?.requests ?? []) {
      if (r.status === "aceptada" && r.cat?.status !== "adoptado")
        list.push({
          key: `acc-${r.id}`,
          icon: "sparkles-outline",
          color: palette.salviaDark,
          bg: palette.salviaLight,
          text: `¡${r.cat?.shelterName ?? "El refugio"} aceptó tu solicitud para ${r.cat?.name ?? "un michi"}! Escribiles para coordinar`,
          onPress: () => router.push("/user/requests"),
        });
    }
    // Próximas vacunas/controles de mis michis (último registro de cada tipo)
    const seen = new Set<string>();
    for (const h of mine?.health ?? []) {
      const k = `${h.catId}:${h.kind}`;
      if (seen.has(k)) continue;
      seen.add(k);
      if (!h.nextDue) continue;
      const d = daysUntil(h.nextDue);
      if (d > 14) continue;
      const catName = mine?.myCats.find((c) => c.id === h.catId)?.name ?? "tu michi";
      list.push({
        key: `h-${h.id}`,
        icon: "medkit-outline",
        color: "#8A5A0B",
        bg: palette.mielLight,
        text: `${h.title || HEALTH_KIND[h.kind].label} de ${catName} ${d < 0 ? `venció ${relativeDays(d)}` : relativeDays(d)}`,
        onPress: () => router.push(`/cuidado/${h.catId}`),
      });
    }
    if (profile?.shelterId)
      list.unshift({
        key: "team",
        icon: "people-outline",
        color: palette.cacao,
        bg: palette.mielLight,
        text: `Ir al panel de ${profile.shelterName ?? "tu refugio"} (sos voluntarix)`,
        onPress: () => router.push("/shelter"),
      });
    const pending = (mine?.requests ?? []).filter((r) => r.status === "pendiente").length;
    if (pending)
      list.push({
        key: "pending",
        icon: "time-outline",
        color: palette.terracotaDark,
        bg: colorsTheme.card,
        text: pending === 1 ? "Tenés 1 solicitud esperando respuesta" : `Tenés ${pending} solicitudes esperando respuesta`,
        onPress: () => router.push("/user/requests"),
      });
    return list;
  }, [mine, profile?.shelterId, profile?.shelterName]);

  if (loading) return <Loading text="Buscando michis..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const all = data ?? [];
  const urgent = all.filter((c) => c.urgency === "alta").length;
  const myCats = mine?.myCats ?? [];
  const accepted = (mine?.requests ?? []).filter((r) => r.status === "aceptada").length;

  const toggleLiving = (l: Living) => setLiving((prev) => (prev.includes(l) ? prev.filter((x) => x !== l) : [...prev, l]));

  const actions: { icon: IconName; label: string; bg: string; color: string; badge?: number; active?: boolean; onPress: () => void }[] = [
    {
      icon: "mail-outline",
      label: "Solicitudes",
      bg: palette.terracotaLight,
      color: palette.terracotaDark,
      badge: accepted,
      onPress: () => router.push("/user/requests"),
    },
    {
      icon: onlyFavs ? "heart" : "heart-outline",
      label: "Favoritos",
      bg: onlyFavs ? palette.terracota : palette.terracotaLight,
      color: onlyFavs ? "#fff" : palette.terracotaDark,
      badge: favs?.size,
      active: onlyFavs,
      onPress: () => setOnlyFavs(!onlyFavs),
    },
    { icon: "person-outline", label: "Mi perfil", bg: palette.mielLight, color: "#8A5A0B", onPress: () => router.push("/profile") },
  ];
  if (myCats.length)
    actions.splice(2, 0, {
      icon: "medkit-outline",
      label: myCats.length === 1 ? myCats[0].name : "Mis michis",
      bg: palette.salviaLight,
      color: palette.salviaDark,
      onPress: () => router.push(`/cuidado/${myCats[0].id}`),
    });

  const header = (
    <View>
      {/* Encabezado */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroWho}>
            <View style={styles.avatar}>
              <Image source={LOGO} style={{ width: 32, height: 27 }} resizeMode="contain" />
            </View>
            <Text style={styles.hello}>Hola 👋</Text>
          </View>
          <HeaderActions onColor />
        </View>
        <Text style={styles.name} numberOfLines={2}>
          {profile?.displayName || "¡Bienvenidx!"}
        </Text>
        <Text style={styles.summary}>
          {all.length === 0 ? (
            "Pronto va a haber michis buscando hogar 🐾"
          ) : (
            <>
              {all.length} {all.length === 1 ? "michi busca" : "michis buscan"} hogar
              {urgent > 0 ? (
                <>
                  {" · "}
                  <Text style={styles.summaryTag}>
                    {" "}
                    {urgent} {urgent === 1 ? "urgente" : "urgentes"}{" "}
                  </Text>
                </>
              ) : null}
            </>
          )}
        </Text>
      </View>

      {/* Accesos rápidos */}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.95 }] }]}
            accessibilityLabel={a.label}
            accessibilityState={a.active !== undefined ? { selected: a.active } : undefined}
          >
            <View style={[styles.actionIcon, { backgroundColor: a.bg }]}>
              <Icon name={a.icon} size={22} color={a.color} />
              {a.badge ? (
                <View style={styles.actionBadge}>
                  <Text style={styles.actionBadgeText}>{a.badge > 9 ? "9+" : a.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.actionLabel} numberOfLines={1}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Sumá tu ayuda: avisos por zona y ofrecerse como tránsito */}
      <View style={styles.helpRow}>
        <Pressable
          style={({ pressed }) => [styles.help, { backgroundColor: palette.mielLight }, pressed && { opacity: 0.85 }]}
          onPress={() => router.push("/avisos")}
          accessibilityLabel="Avisos de michis nuevos"
        >
          <Text style={styles.helpEmoji}>🔔</Text>
          <Text style={styles.helpTitle}>Avisos</Text>
          <Text style={styles.helpText} numberOfLines={2}>
            {mine?.alert?.active
              ? mine.alert.zones.length
                ? `Activos en ${mine.alert.zones.length === 1 ? mine.alert.zones[0] : `${mine.alert.zones.length} zonas`}`
                : "Activos en todas las zonas"
              : mine?.alert
                ? "En pausa"
                : "Te avisamos de michis nuevos en tu zona"}
          </Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.help, { backgroundColor: palette.salviaLight }, pressed && { opacity: 0.85 }]}
          onPress={() => router.push("/transito")}
          accessibilityLabel="Ofrecerme como tránsito"
        >
          <Text style={styles.helpEmoji}>🏠</Text>
          <Text style={styles.helpTitle}>Tránsito</Text>
          <Text style={styles.helpText} numberOfLines={2}>
            {mine?.foster?.active ? "Estás disponible ✓" : mine?.foster ? "En pausa" : "Ofrecete a cuidar un michi por un tiempo"}
          </Text>
        </Pressable>
      </View>

      <Pressable
        style={({ pressed }) => [styles.sitterBanner, pressed && { opacity: 0.9 }]}
        onPress={() => router.push("/catsitters")}
        accessibilityLabel="Buscar catsitters"
      >
        <Text style={styles.sitterEmoji}>🐱🧳</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.sitterTitle}>¿Te vas de viaje?</Text>
          <Text style={styles.sitterText}>Encontrá catsitters verificados de tu zona</Text>
        </View>
        <Pressable onPress={() => router.push("/consultas")} hitSlop={8} accessibilityLabel="Mis consultas a catsitters">
          <Text style={styles.sitterLink}>Mis consultas</Text>
        </Pressable>
      </Pressable>

      <View style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <PushCard />
      </View>

      {/* Mis michis adoptados (si hay más de uno) */}
      {myCats.length > 1 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mis michis 🏡</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12 }}>
            {myCats.map((c) => (
              <Pressable key={c.id} style={styles.myCat} onPress={() => router.push(`/cuidado/${c.id}`)}>
                {c.photos[0] ? (
                  <Image source={{ uri: c.photos[0] }} style={styles.myCatPhoto} />
                ) : (
                  <View style={[styles.myCatPhoto, styles.myCatEmpty]}>
                    <Image source={LOGO} style={{ width: 30, height: 25 }} resizeMode="contain" />
                  </View>
                )}
                <Text style={styles.myCatName} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Novedades */}
      {news.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Novedades</Text>
          {news.map((n) => (
            <Pressable
              key={n.key}
              onPress={n.onPress}
              style={({ pressed }) => [
                styles.news,
                { backgroundColor: n.bg },
                n.bg === colorsTheme.card && styles.newsOutline,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Icon name={n.icon} size={20} color={n.color} />
              <Text style={styles.newsText}>{n.text}</Text>
              <Icon name="chevron-forward" size={18} color={n.color} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Filtros */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{onlyFavs ? "Tus favoritos ❤️" : "Michis que buscan hogar"}</Text>
        <Text style={styles.sectionSub}>Primero, los que más lo necesitan</Text>
        <View style={styles.segmented}>
          {(
            [
              ["todos", "Todos"],
              ["adopcion", "Adopción"],
              ["transito", "Tránsito"],
            ] as [Seeking, string][]
          ).map(([k, label]) => (
            <Pressable key={k} onPress={() => setSeeking(k)} style={[styles.segment, seeking === k && styles.segmentActive]}>
              <Text style={[styles.segmentText, seeking === k && styles.segmentTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chips}>
          {cities.length > 1 ? (
            <>
              <Chip icon="location-outline" label="Todas las zonas" active={!city} onPress={() => setCity(null)} />
              {cities.map((c) => (
                <Chip key={c} label={c} active={city === c} onPress={() => setCity(city === c ? null : c)} />
              ))}
              <View style={styles.chipDivider} />
            </>
          ) : null}
          {LIVING.map(([l, label]) => (
            <Chip key={l} label={label} active={living.includes(l)} onPress={() => toggleLiving(l)} />
          ))}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 40 }}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        onRefresh={reload}
        refreshing={false}
        renderItem={({ item, index }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <FadeIn index={index}>
              <CatCard
                cat={item}
                favorite={!!favs?.has(item.id)}
                onToggleFavorite={() => toggleFav(item.id)}
                onPress={() => router.push(`/user/cat/${item.id}`)}
              />
            </FadeIn>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>{onlyFavs ? "🤍" : "🐾"}</Text>
            <Text style={styles.emptyText}>
              {onlyFavs
                ? "Todavía no guardaste favoritos. Tocá el corazón de un michi para guardarlo."
                : all.length
                  ? "Ningún michi coincide con los filtros."
                  : "Todavía no hay michis publicados."}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function Chip({ label, active, onPress, icon }: { label: string; active: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      {icon ? <Icon name={icon} size={14} color={active ? palette.crema : colorsTheme.tabText} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  hero: {
    backgroundColor: palette.terracota,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 58,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  heroWho: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: palette.crema, alignItems: "center", justifyContent: "center" },
  hello: { color: palette.terracotaLight, fontSize: 15, fontFamily: fonts.medium },
  name: { color: palette.crema, fontSize: 26, fontFamily: fonts.title, marginTop: 12 },
  summary: { color: palette.crema, fontSize: 17, marginTop: 4, fontFamily: fonts.medium, lineHeight: 26 },
  summaryTag: { backgroundColor: palette.miel, color: palette.cacao, fontFamily: fonts.title },
  actions: {
    flexDirection: "row",
    marginHorizontal: 14,
    marginTop: -40,
    backgroundColor: colorsTheme.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    paddingVertical: 14,
    paddingHorizontal: 6,
    shadowColor: palette.cacao,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  action: { flex: 1, alignItems: "center", gap: 6 },
  actionIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  actionBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: palette.salviaDark,
    borderWidth: 2,
    borderColor: colorsTheme.card,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  actionBadgeText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  actionLabel: { fontSize: 12, color: colorsTheme.text, fontWeight: "700" },
  section: { paddingHorizontal: 16, marginTop: 20, gap: 8 },
  sitterBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: palette.cacao,
    borderRadius: 18,
    padding: 14,
  },
  sitterEmoji: { fontSize: 26 },
  sitterTitle: { fontFamily: fonts.title, fontSize: 16, color: palette.crema },
  sitterText: { color: palette.crema, fontSize: 12, opacity: 0.9 },
  sitterLink: { color: palette.miel, fontWeight: "800", fontSize: 12 },
  helpRow: { flexDirection: "row", gap: 10, paddingHorizontal: 16, marginTop: 14 },
  help: { flex: 1, borderRadius: 18, padding: 12, gap: 2 },
  helpEmoji: { fontSize: 22 },
  helpTitle: { fontFamily: fonts.title, fontSize: 16, color: colorsTheme.text },
  helpText: { color: colorsTheme.text, fontSize: 12, lineHeight: 16 },
  sectionTitle: { fontSize: 17, color: colorsTheme.text, fontFamily: fonts.title },
  sectionSub: { color: colorsTheme.muted, fontSize: 13, marginTop: -6 },
  myCat: { width: 72, alignItems: "center", gap: 4 },
  myCatPhoto: { width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: palette.salviaLight },
  myCatEmpty: { backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  myCatName: { fontWeight: "800", color: colorsTheme.text, fontSize: 13 },
  news: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  newsOutline: { borderWidth: 1, borderColor: colorsTheme.border },
  newsText: { flex: 1, color: colorsTheme.text, fontWeight: "600", fontSize: 14, lineHeight: 19 },
  segmented: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 14, padding: 4 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: "center" },
  segmentActive: { backgroundColor: palette.cacao },
  segmentText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  segmentTextActive: { color: palette.crema },
  chips: { gap: 6, paddingBottom: 12, alignItems: "center" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: palette.cacao, borderColor: palette.cacao },
  chipText: { fontSize: 12, color: colorsTheme.tabText, fontWeight: "700" },
  chipTextActive: { color: palette.crema },
  chipDivider: { width: 1, height: 22, backgroundColor: colorsTheme.border, marginHorizontal: 4 },
  empty: { alignItems: "center", padding: 32, gap: 10 },
  emptyEmoji: { fontSize: 40 },
  emptyText: { color: colorsTheme.muted, textAlign: "center" },
});
