import { useMemo, useState } from "react";
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CatCard, waitingDays } from "../../src/components/CatCard";
import { FadeIn } from "../../src/components/FadeIn";
import { Icon, IconName } from "../../src/components/Icon";
import { ErrorView, Loading } from "../../src/components/Loading";
import { PushCard } from "../../src/components/PushCard";
import { HeaderActions } from "../../src/components/HeaderActions";
import { colorsTheme, fonts, palette, statusColors } from "../../src/themes/colors";
import { CatStatus, sortByPriority, STATUS_LABEL } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import {
  AttentionItem,
  CatStats,
  listFosterHomes,
  listMyCats,
  listShelterAttention,
  listShelterRequests,
  shelterCatStats,
  shelterTeam,
} from "../../src/lib/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FirstSteps, sharedKey, Step } from "../../src/components/FirstSteps";
import { useLoad } from "../../src/lib/useLoad";
import { daysUntil, relativeDays } from "../../src/lib/dates";

const LOGO = require("../../src/assets/logo.png");
const STATUSES = Object.keys(STATUS_LABEL) as CatStatus[];

type Attention = { key: string; icon: IconName; color: string; bg: string; text: string; onPress: () => void };

export default function ShelterPanel() {
  const { profile } = useAuth();
  const shelterId = profile!.shelterId!;
  const { data, error, loading, reload } = useLoad(async () => {
    const [cats, requests, attention] = await Promise.all([
      listMyCats(shelterId),
      listShelterRequests(shelterId),
      listShelterAttention(shelterId).catch(() => [] as AttentionItem[]),
    ]);
    const [stats, team, shared, fosters] = await Promise.all([
      shelterCatStats(shelterId).catch(() => ({}) as Record<string, CatStats>),
      shelterTeam(shelterId).catch(() => []),
      AsyncStorage.getItem(sharedKey(shelterId)).catch(() => null),
      profile!.shelterVerified ? listFosterHomes().then((h) => h.length).catch(() => 0) : Promise.resolve(0),
    ]);
    return {
      cats,
      pending: requests.filter((r) => r.status === "pendiente").length,
      attention,
      stats,
      teamSize: team.length,
      shared: shared === "1",
      fosters,
    };
  }, [shelterId]);
  const cats = useMemo(() => data?.cats ?? [], [data]);
  const pending = data?.pending ?? 0;
  const [filter, setFilter] = useState<CatStatus | null>(null);

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<CatStatus, number>;
    cats.forEach((cat) => c[cat.status]++);
    return c;
  }, [cats]);

  const visible = useMemo(() => sortByPriority(filter ? cats.filter((c) => c.status === filter) : cats), [cats, filter]);

  const attention = useMemo<Attention[]>(() => {
    const list: Attention[] = [];
    if (pending > 0)
      list.push({
        key: "requests",
        icon: "mail-unread-outline",
        color: palette.terracotaDark,
        bg: palette.terracotaLight,
        text: pending === 1 ? "Tenés 1 solicitud nueva para responder" : `Tenés ${pending} solicitudes nuevas para responder`,
        onPress: () => router.push("/shelter/requests"),
      });
    for (const a of data?.attention ?? []) {
      if (a.kind === "health") {
        const d = daysUntil(a.dueOn);
        list.push({
          key: `h-${a.catId}-${a.label}`,
          icon: "medkit-outline",
          color: "#8A5A0B",
          bg: palette.mielLight,
          text: `${a.label} de ${a.catName} ${d < 0 ? `venció ${relativeDays(d)}` : `vence ${relativeDays(d)}`}`,
          onPress: () => router.push(`/cuidado/${a.catId}`),
        });
      } else {
        list.push({
          key: `f-${a.catId}`,
          icon: "camera-outline",
          color: palette.salviaDark,
          bg: palette.salviaLight,
          text: `Llegaron fotos de ${a.catName} en su nuevo hogar`,
          onPress: () => router.push(`/cuidado/${a.catId}`),
        });
      }
    }
    // Michis urgentes que buscan tránsito y hay gente ofreciéndose
    const urgentFoster = cats.find((c) => c.status === "disponible" && c.urgency === "alta" && c.lookingFor !== "adopcion");
    if (urgentFoster && data?.fosters)
      list.push({
        key: `t-${urgentFoster.id}`,
        icon: "home-outline",
        color: palette.salviaDark,
        bg: palette.salviaLight,
        text: `${data.fosters === 1 ? "Hay 1 hogar de tránsito disponible" : `Hay ${data.fosters} hogares de tránsito disponibles`}. ¿Le pedimos ayuda para ${urgentFoster.name}?`,
        onPress: () => router.push("/shelter/transitos"),
      });
    const longWait = cats.filter((c) => waitingDays(c) >= 30).sort((a, b) => waitingDays(b) - waitingDays(a))[0];
    if (longWait)
      list.push({
        key: `w-${longWait.id}`,
        icon: "megaphone-outline",
        color: palette.terracotaDark,
        bg: colorsTheme.card,
        text: `${longWait.name} espera hace ${waitingDays(longWait)} días. ¿Le hacemos una historia?`,
        onPress: () => router.push(`/story/${longWait.id}`),
      });
    return list;
  }, [data, pending, cats]);

  if (loading) return <Loading text="Cargando tus michis..." />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const available = cats.filter((c) => c.status !== "adoptado");
  const urgent = available.filter((c) => c.urgency === "alta").length;
  const summary =
    cats.length === 0
      ? "Cargá tu primer michi para empezar 🐾"
      : urgent > 0
        ? { pre: urgent === 1 ? "1 michi necesita hogar" : `${urgent} michis necesitan hogar`, tag: "urgente" }
        : available.length > 0
          ? `${available.length} ${available.length === 1 ? "michi busca" : "michis buscan"} hogar`
          : "¡Todos tus michis encontraron familia! 🎉";

  const actions: { icon: IconName; label: string; bg: string; color: string; badge?: number; onPress: () => void }[] = [
    { icon: "add", label: "Nuevo michi", bg: palette.terracota, color: "#fff", onPress: () => router.push("/shelter/cat/new") },
    {
      icon: "mail-outline",
      label: "Solicitudes",
      bg: palette.terracotaLight,
      color: palette.terracotaDark,
      badge: pending,
      onPress: () => router.push("/shelter/requests"),
    },
    {
      icon: "storefront-outline",
      label: "Mi página",
      bg: palette.salviaLight,
      color: palette.salviaDark,
      onPress: () => router.push(`/refugio/${shelterId}`),
    },
    { icon: "people-outline", label: "Equipo", bg: palette.mielLight, color: "#8A5A0B", onPress: () => router.push("/shelter/equipo") },
    {
      icon: "home-outline",
      label: "Tránsitos",
      bg: palette.salviaLight,
      color: palette.salviaDark,
      badge: data?.fosters || undefined,
      onPress: () => router.push("/shelter/transitos"),
    },
  ];

  const firstSteps: Step[] = [
    {
      key: "perfil",
      label: "Completá el perfil del refugio",
      hint: "Una descripción y tu zona generan confianza",
      done: !!profile!.shelterDescription && !!profile!.city,
      onPress: () => router.push("/profile"),
    },
    {
      key: "michi",
      label: "Cargá tu primer michi",
      hint: "Empezá por el que más necesita hogar",
      done: cats.length > 0,
      onPress: () => router.push("/shelter/cat/new"),
    },
    {
      key: "fotos",
      label: "Sumale fotos lindas",
      hint: "Las fichas con foto reciben muchas más solicitudes",
      done: cats.some((c) => c.photos.length > 0),
      onPress: () => (cats[0] ? router.push(`/shelter/cat/edit/${cats[0].id}`) : router.push("/shelter/cat/new")),
    },
    {
      key: "ayuda",
      label: "Contá cómo ayudar",
      hint: "Qué necesitan y el alias para donar",
      done: !!profile!.shelterNeeds || !!profile!.donationAlias,
      onPress: () => router.push("/profile"),
    },
    {
      key: "compartir",
      label: "Compartí tu página en Instagram",
      hint: "Ponela en la bio para que te encuentren",
      done: !!data?.shared,
      onPress: () => router.push(`/refugio/${shelterId}`),
    },
    {
      key: "equipo",
      label: "Invitá a tu equipo",
      hint: "Que los voluntarios usen su propia cuenta",
      done: (data?.teamSize ?? 0) > 0,
      onPress: () => router.push("/shelter/equipo"),
    },
  ];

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
          {profile!.shelterName || "Refugio"}
        </Text>
        {!profile!.isShelterOwner ? (
          <Pressable style={styles.volunteerChip} onPress={() => router.push("/user")}>
            <Icon name="people-outline" size={14} color={palette.cacao} />
            <Text style={styles.volunteerText}>Sos voluntarix · Ver michis como adoptante ›</Text>
          </Pressable>
        ) : null}
        {typeof summary === "string" ? (
          <Text style={styles.summary}>{summary}</Text>
        ) : (
          <Text style={styles.summary}>
            {summary.pre} <Text style={styles.summaryTag}> {summary.tag} </Text>
          </Text>
        )}
      </View>

      {!profile!.shelterVerified ? (
        <View style={styles.reviewBanner}>
          <Icon name="hourglass-outline" size={20} color="#8A5A0B" />
          <View style={{ flex: 1 }}>
            <Text style={styles.reviewTitle}>Tu refugio está en revisión</Text>
            <Text style={styles.reviewText}>
              Ya podés cargar tus michis. Se van a ver en MichiCare cuando aprobemos tu refugio (suele tardar menos de 48
              horas). Te avisamos por la 🔔.
            </Text>
          </View>
        </View>
      ) : null}

      {/* Accesos rápidos */}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.95 }] }]}
            accessibilityLabel={a.label}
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

      <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <PushCard />
      </View>

      {/* Necesita tu atención */}
      {attention.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Necesita tu atención</Text>
          {attention.map((a) => (
            <Pressable
              key={a.key}
              onPress={a.onPress}
              style={({ pressed }) => [
                styles.attention,
                { backgroundColor: a.bg },
                a.bg === colorsTheme.card && styles.attentionOutline,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Icon name={a.icon} size={20} color={a.color} />
              <Text style={styles.attentionText}>{a.text}</Text>
              <Icon name="chevron-forward" size={18} color={a.color} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {profile!.isShelterOwner ? <FirstSteps shelterId={shelterId} steps={firstSteps} /> : null}

      {/* Filtros por estado */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tus michis</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.filters}>
          <FilterChip label="Todos" count={cats.length} active={!filter} onPress={() => setFilter(null)} />
          {STATUSES.map((s) => (
            <FilterChip
              key={s}
              label={STATUS_LABEL[s]}
              count={counts[s]}
              color={statusColors[s].fg}
              active={filter === s}
              onPress={() => setFilter(filter === s ? null : s)}
            />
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
                showStatus
                stats={data?.stats[item.id]}
                onPress={() => router.push(`/shelter/cat/${item.id}`)}
              />
            </FadeIn>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🐾</Text>
            <Text style={styles.emptyText}>
              {cats.length === 0 ? "Todavía no cargaste michis." : "No hay michis en este estado."}
            </Text>
            {cats.length === 0 ? (
              <Pressable style={styles.emptyBtn} onPress={() => router.push("/shelter/cat/new")}>
                <Icon name="add" size={18} color="#fff" />
                <Text style={styles.emptyBtnText}>Cargar el primero</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />
    </SafeAreaView>
  );
}

function FilterChip({
  label,
  count,
  active,
  color,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  color?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, { color: active ? palette.crema : (color ?? colorsTheme.text) }]}>{label}</Text>
      <View style={[styles.chipCount, active && styles.chipCountActive]}>
        <Text style={[styles.chipCountText, active && { color: palette.cacao }]}>{count}</Text>
      </View>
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
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: palette.crema,
    alignItems: "center",
    justifyContent: "center",
  },
  hello: { color: palette.terracotaLight, fontSize: 15, fontFamily: fonts.medium },
  name: { color: palette.crema, fontSize: 26, fontFamily: fonts.title, marginTop: 12 },
  volunteerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: palette.crema,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 6,
  },
  volunteerText: { color: palette.cacao, fontWeight: "800", fontSize: 12 },
  summary: { color: palette.crema, fontSize: 17, marginTop: 4, fontFamily: fonts.medium, lineHeight: 26 },
  summaryTag: { backgroundColor: palette.miel, color: palette.cacao, fontFamily: fonts.title, borderRadius: 6 },
  reviewBanner: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 14,
    marginTop: -40,
    marginBottom: 50,
    backgroundColor: palette.mielLight,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.miel,
    padding: 14,
  },
  reviewTitle: { fontFamily: fonts.title, fontSize: 15, color: palette.cacao },
  reviewText: { color: palette.cacao, fontSize: 13, lineHeight: 18, marginTop: 2 },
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
    backgroundColor: palette.terracota,
    borderWidth: 2,
    borderColor: colorsTheme.card,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  actionBadgeText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  actionLabel: { fontSize: 11, color: colorsTheme.text, fontWeight: "700" },
  section: { paddingHorizontal: 16, marginTop: 20, gap: 8 },
  sectionTitle: { fontSize: 17, color: colorsTheme.text, fontFamily: fonts.title },
  attention: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  attentionOutline: { borderWidth: 1, borderColor: colorsTheme.border },
  attentionText: { flex: 1, color: colorsTheme.text, fontWeight: "600", fontSize: 14, lineHeight: 19 },
  filters: { gap: 8, paddingBottom: 12, alignItems: "center" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: palette.cacao, borderColor: palette.cacao },
  chipText: { fontWeight: "700", fontSize: 13 },
  chipCount: { backgroundColor: colorsTheme.bg, borderRadius: 999, minWidth: 22, paddingHorizontal: 6, paddingVertical: 1, alignItems: "center" },
  chipCountActive: { backgroundColor: palette.miel },
  chipCountText: { fontSize: 12, fontWeight: "800", color: colorsTheme.muted },
  empty: { alignItems: "center", padding: 32, gap: 10 },
  emptyEmoji: { fontSize: 40 },
  emptyText: { color: colorsTheme.muted, textAlign: "center" },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colorsTheme.primary,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  emptyBtnText: { color: "#fff", fontWeight: "800" },
});
