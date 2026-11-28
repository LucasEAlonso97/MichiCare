import { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatCard } from "../../src/components/CatCard";
import { FadeIn } from "../../src/components/FadeIn";
import { ErrorView, Loading } from "../../src/components/Loading";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { Cat, sortByPriority } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { HeaderActions } from "../../src/components/HeaderActions";
import {
  listFavoriteIds,
  listMyAdoptedCats,
  listPublicCats,
  setFavorite,
} from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { Icon } from "../../src/components/Icon";

type Seeking = "todos" | "adopcion" | "transito";
type Living = "goodWithCats" | "goodWithDogs" | "goodWithKids";

const LIVING: [Living, string][] = [
  ["goodWithCats", "🐱 Con gatos"],
  ["goodWithDogs", "🐶 Con perros"],
  ["goodWithKids", "🧒 Con niños"],
];

// A propósito NO hay filtro por edad (ver docs/REQUERIMIENTOS.md).

export default function UserHome() {
  const { profile } = useAuth();
  const { data, error, loading, reload } = useLoad(listPublicCats, []);
  const { data: favs, setData: setFavs } = useLoad(listFavoriteIds, []);
  const { data: myCats } = useLoad(() => listMyAdoptedCats(profile!.id), [profile?.id]);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const toggleFav = async (catId: string) => {
    const on = !favs?.has(catId);
    const next = new Set(favs ?? []);
    if (on) next.add(catId);
    else next.delete(catId);
    setFavs(next); // optimista
    try {
      await setFavorite(profile!.id, catId, on);
    } catch {
      setFavs(favs);
    }
  };
  const [seeking, setSeeking] = useState<Seeking>("todos");
  const [city, setCity] = useState<string | null>(null);
  const [living, setLiving] = useState<Living[]>([]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    (data ?? []).forEach(
      (c) => c.shelter?.city && set.add(c.shelter.city.trim()),
    );
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [data]);

  const visible = useMemo(() => {
    const matches = (c: Cat) =>
      (seeking === "todos" ||
        c.lookingFor === seeking ||
        c.lookingFor === "ambos") &&
      (!city || c.shelter?.city?.trim() === city) &&
      living.every((l) => c[l]) &&
      (!onlyFavs || !!favs?.has(c.id));
    return sortByPriority((data ?? []).filter(matches));
  }, [data, seeking, city, living, onlyFavs, favs]);

  if (loading) return <Loading text="Buscando michis..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const toggleLiving = (l: Living) =>
    setLiving((prev) =>
      prev.includes(l) ? prev.filter((x) => x !== l) : [...prev, l],
    );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            Hola{profile?.displayName ? `, ${profile.displayName}` : ""} 👋
          </Text>
          <Text style={styles.subtitle}>
            Primero, los que más necesitan un hogar
          </Text>
        </View>
        <HeaderActions />
      </View>

      {myCats?.length ? (
        <View style={styles.myCats}>
          <Text style={styles.myCatsTitle}>Mis michis 🏡</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
            {myCats.map((c) => (
              <Pressable key={c.id} style={styles.myCat} onPress={() => router.push(`/cuidado/${c.id}`)}>
                {c.photos[0] ? (
                  <Image source={{ uri: c.photos[0] }} style={styles.myCatPhoto} />
                ) : (
                  <View style={[styles.myCatPhoto, styles.myCatEmpty]}>
                    <Text style={{ fontSize: 24 }}>🐱</Text>
                  </View>
                )}
                <Text style={styles.myCatName} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={styles.myCatSub}>Libreta</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <Pressable
        style={styles.myRequests}
        onPress={() => router.push("/user/requests")}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="mail-outline" size={18} color={colorsTheme.primary} />
          <Text style={styles.myRequestsText}>Mis solicitudes</Text>
        </View>
        <Text style={styles.link}>Ver ›</Text>
      </Pressable>

      {/* Filtros */}
      <View style={styles.segmented}>
        {(
          [
            ["todos", "Todos"],
            ["adopcion", "Adopción"],
            ["transito", "Tránsito"],
          ] as [Seeking, string][]
        ).map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => setSeeking(k)}
            style={[styles.segment, seeking === k && styles.segmentActive]}
          >
            <Text
              style={[
                styles.segmentText,
                seeking === k && styles.segmentTextActive,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {cities.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}
        >
          <Chip
            label="📍 Todas las zonas"
            active={!city}
            onPress={() => setCity(null)}
          />
          {cities.map((c) => (
            <Chip
              key={c}
              label={c}
              active={city === c}
              onPress={() => setCity(city === c ? null : c)}
            />
          ))}
        </ScrollView>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label={`❤️ Favoritos${favs?.size ? ` (${favs.size})` : ""}`}
          active={onlyFavs}
          onPress={() => setOnlyFavs(!onlyFavs)}
        />
        {LIVING.map(([l, label]) => (
          <Chip
            key={l}
            label={label}
            active={living.includes(l)}
            onPress={() => toggleLiving(l)}
          />
        ))}
      </ScrollView>

      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ gap: 14, paddingBottom: 40 }}
        onRefresh={reload}
        refreshing={false}
        renderItem={({ item, index }) => (
          <FadeIn index={index}>
            <CatCard
              cat={item}
              favorite={!!favs?.has(item.id)}
              onToggleFavorite={() => toggleFav(item.id)}
              onPress={() => router.push(`/user/cat/${item.id}`)}
            />
          </FadeIn>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {onlyFavs
              ? "Todavía no guardaste favoritos. Tocá 🤍 en un michi."
              : data?.length
                ? "Ningún gatito coincide con los filtros."
                : "Todavía no hay gatitos publicados."}
          </Text>
        }
      />
    </SafeAreaView>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colorsTheme.bg,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 8,
  },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text },
  subtitle: { fontSize: 13, color: colorsTheme.muted, marginTop: 2 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  myCats: { backgroundColor: colorsTheme.accentLight, borderRadius: 18, padding: 12, marginBottom: 12, gap: 8 },
  myCatsTitle: { fontWeight: "800", color: colorsTheme.text, fontSize: 15 },
  myCat: { width: 84, alignItems: "center", gap: 3 },
  myCatPhoto: { width: 64, height: 64, borderRadius: 32 },
  myCatEmpty: { backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  myCatName: { fontWeight: "800", color: colorsTheme.text, fontSize: 13 },
  myCatSub: { fontSize: 11, color: colorsTheme.success, fontWeight: "700" },
  myRequests: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  myRequestsText: { fontWeight: "800", color: colorsTheme.text },
  segmented: {
    flexDirection: "row",
    backgroundColor: colorsTheme.tabBg,
    borderRadius: 12,
    padding: 4,
    marginBottom: 8,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  segmentActive: { backgroundColor: colorsTheme.primary },
  segmentText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  segmentTextActive: { color: "#fff" },
  chipsScroll: { flexGrow: 0, flexShrink: 0 },
  chips: { gap: 6, paddingBottom: 8, alignItems: "center" },
  chip: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: colorsTheme.primaryLight,
    borderColor: colorsTheme.primary,
  },
  chipText: { fontSize: 12, color: colorsTheme.tabText, fontWeight: "600" },
  chipTextActive: { color: colorsTheme.primary, fontWeight: "800" },
  empty: { textAlign: "center", color: colorsTheme.muted, marginTop: 24 },
});
