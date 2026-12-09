// Buscador público de catsitters: por zona y servicio. Se puede ver sin cuenta.
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { ChoiceChip } from "../../src/components/Choice";
import { ZonePickerModal } from "../../src/components/ZonePicker";
import { SitterCard } from "../../src/components/Sitter";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import {
  Catsitter,
  SITTER_SERVICE_KEYS,
  SITTER_SERVICES,
  SitterService,
} from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { searchCatsitters } from "../../src/lib/api";
import { zoneMatches } from "../../src/lib/zones";
import { useLoad } from "../../src/lib/useLoad";

/** ¿El catsitter cubre la zona buscada? (zona exacta, o una región que la incluye, o un barrio dentro de la región buscada) */
function covers(s: Catsitter, zone: string) {
  return s.zones.some((z) => zoneMatches(zone, z) || zoneMatches(z, zone));
}

export default function CatsitterSearch() {
  const { profile } = useAuth();
  const { data, error, loading, reload } = useLoad(searchCatsitters, []);
  const [zone, setZone] = useState<string | null>(profile?.city ?? null);
  const [service, setService] = useState<SitterService | null>(null);
  const [picker, setPicker] = useState(false);
  // Arrancamos en la zona de la persona (una sola vez, cuando carga su perfil)
  const [zoneTouched, setZoneTouched] = useState(false);
  useEffect(() => {
    if (!zoneTouched && profile?.city) setZone(profile.city);
  }, [profile?.city, zoneTouched]);

  const all = data ?? [];
  const results = useMemo(
    () =>
      all.filter(
        (s) =>
          (!zone || covers(s, zone)) &&
          (!service || s.services.includes(service)),
      ),
    [all, zone, service],
  );
  // Si en la zona no hay nadie, sugerimos sacar el filtro de zona
  const elsewhere =
    zone && results.length === 0
      ? all.filter((s) => !service || s.services.includes(service)).length
      : 0;

  if (loading && !data) return <Loading text="Buscando catsitters…" />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const header = (
    <View style={{ gap: 12 }}>
      <Pressable onPress={back}>
        <Text style={styles.link}>‹ Volver</Text>
      </Pressable>
      <View style={styles.hero}>
        <Text style={styles.heroEmoji}>🐱🧳</Text>
        <Text style={styles.title}>Catsitters</Text>
        <Text style={styles.heroText}>
          ¿Te vas de viaje? Encontrá a alguien de confianza que cuide a tu
          michi. Todos los perfiles están verificados por MichiCare y tienen
          reseñas de otros clientes.
        </Text>
      </View>

      <Pressable
        style={styles.zoneBtn}
        onPress={() => setPicker(true)}
        accessibilityLabel={`Zona: ${zone ?? "todas"}`}
      >
        <Text style={styles.zoneEmoji}>📍</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.zoneLabel}>Zona</Text>
          <Text style={styles.zoneValue} numberOfLines={1}>
            {zone ?? "Todas las zonas"}
          </Text>
        </View>
        {zone ? (
          <Pressable
            onPress={() => {
              setZoneTouched(true);
              setZone(null);
            }}
            hitSlop={10}
            accessibilityLabel="Ver todas las zonas"
          >
            <Text style={styles.clear}>Todas</Text>
          </Pressable>
        ) : null}
        <Text style={styles.change}>Cambiar</Text>
      </Pressable>
      <ZonePickerModal
        visible={picker}
        regions
        title="¿Dónde está tu michi?"
        onClose={() => setPicker(false)}
        onPick={(z) => {
          setZoneTouched(true);
          setZone(z);
        }}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 6 }}
      >
        <ChoiceChip
          label="Todos los servicios"
          active={!service}
          onPress={() => setService(null)}
        />
        {SITTER_SERVICE_KEYS.map((s) => (
          <ChoiceChip
            key={s}
            label={`${SITTER_SERVICES[s].emoji} ${SITTER_SERVICES[s].label}`}
            active={service === s}
            onPress={() => setService(service === s ? null : s)}
          />
        ))}
      </ScrollView>

      <Text style={styles.count}>
        {results.length === 1 ? "1 catsitter" : `${results.length} catsitters`}
        {zone ? ` en ${zone}` : ""}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={results}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        contentContainerStyle={{
          padding: 16,
          gap: 12,
          paddingBottom: 48,
          maxWidth: 640,
          width: "100%",
          alignSelf: "center",
        }}
        renderItem={({ item }) => (
          <SitterCard
            sitter={item}
            onPress={() => router.push(`/catsitters/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🐾</Text>
            <Text style={styles.emptyText}>
              {all.length === 0
                ? "Todavía no hay catsitters verificados. ¡Pronto va a haber!"
                : `No encontramos catsitters${zone ? ` en ${zone}` : ""}${service ? " con ese servicio" : ""}.`}
            </Text>
            {elsewhere ? (
              <Pressable
                onPress={() => {
                  setZoneTouched(true);
                  setZone(null);
                }}
              >
                <Text style={styles.link}>
                  Ver{" "}
                  {elsewhere === 1
                    ? "1 en otra zona"
                    : `${elsewhere} en otras zonas`}{" "}
                  ›
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
        ListFooterComponent={
          profile?.role !== "catsitter" ? (
            <Pressable
              style={styles.join}
              onPress={() =>
                router.push(
                  profile ? "/profile" : "/auth/register?tipo=catsitter",
                )
              }
            >
              <Text style={styles.joinTitle}>¿Sos catsitter?</Text>
              <Text style={styles.joinText}>
                {profile
                  ? "Para ofrecer tus servicios, creá una cuenta de catsitter con otro mail."
                  : "Creá tu perfil gratis, poné tu precio y tu zona, y recibí consultas de clientes. Sin comisiones."}
              </Text>
              {!profile ? (
                <Text style={styles.joinCta}>Sumarme como catsitter ›</Text>
              ) : null}
            </Pressable>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  hero: {
    backgroundColor: palette.mielLight,
    borderRadius: 22,
    padding: 18,
    gap: 6,
  },
  heroEmoji: { fontSize: 34 },
  title: { fontSize: 28, fontFamily: fonts.title, color: colorsTheme.text },
  heroText: { color: colorsTheme.text, lineHeight: 20 },
  zoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 16,
    padding: 12,
  },
  zoneEmoji: { fontSize: 22 },
  zoneLabel: { fontSize: 11, color: colorsTheme.muted, fontWeight: "700" },
  zoneValue: { fontSize: 15, color: colorsTheme.text, fontWeight: "800" },
  clear: {
    color: colorsTheme.muted,
    fontWeight: "700",
    fontSize: 13,
    marginRight: 8,
  },
  change: { color: colorsTheme.primary, fontWeight: "800" },
  count: { color: colorsTheme.muted, fontWeight: "700", fontSize: 13 },
  empty: { alignItems: "center", gap: 10, padding: 24 },
  emptyEmoji: { fontSize: 40 },
  emptyText: { color: colorsTheme.text, textAlign: "center", lineHeight: 20 },
  join: {
    backgroundColor: palette.salviaLight,
    borderRadius: 18,
    padding: 16,
    gap: 4,
    marginTop: 8,
  },
  joinTitle: {
    fontFamily: fonts.title,
    fontSize: 17,
    color: palette.salviaDark,
  },
  joinText: { color: colorsTheme.text, lineHeight: 19 },
  joinCta: { color: palette.salviaDark, fontWeight: "800", marginTop: 4 },
});
