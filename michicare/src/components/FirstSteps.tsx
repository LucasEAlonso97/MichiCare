import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorsTheme, fonts, palette } from "../themes/colors";
import { Icon } from "./Icon";

export type Step = { key: string; label: string; hint: string; done: boolean; onPress: () => void };

const hiddenKey = (shelterId: string) => `michicare:firstStepsHidden:${shelterId}`;
export const sharedKey = (shelterId: string) => `michicare:sharedPage:${shelterId}`;

/** Marca el paso "Compartí tu página" como hecho (se llama al abrir/copiar la página o crear una historia). */
export function markShared(shelterId: string) {
  AsyncStorage.setItem(sharedKey(shelterId), "1").catch(() => {});
}

/** Lista de primeros pasos para refugios nuevos. Desaparece al completarla o si la ocultan. */
export function FirstSteps({ shelterId, steps }: { shelterId: string; steps: Step[] }) {
  const [hidden, setHidden] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(hiddenKey(shelterId))
      .then((v) => setHidden(v === "1"))
      .catch(() => setHidden(false));
  }, [shelterId]);

  const done = steps.filter((s) => s.done).length;
  if (hidden !== false || done === steps.length) return null;

  const hide = () => {
    setHidden(true);
    AsyncStorage.setItem(hiddenKey(shelterId), "1").catch(() => {});
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Primeros pasos 🐾</Text>
          <Text style={styles.sub}>
            {done} de {steps.length} listos · así más gente encuentra a tus michis
          </Text>
        </View>
        <Pressable onPress={hide} accessibilityLabel="Ocultar primeros pasos" hitSlop={10}>
          <Icon name="close" size={20} color={colorsTheme.muted} />
        </Pressable>
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${(done / steps.length) * 100}%` }]} />
      </View>
      {steps.map((s) => (
        <Pressable
          key={s.key}
          onPress={s.done ? undefined : s.onPress}
          style={({ pressed }) => [styles.step, pressed && !s.done && { opacity: 0.7 }]}
        >
          <View style={[styles.check, s.done && styles.checkDone]}>
            {s.done ? <Icon name="checkmark" size={15} color="#fff" /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.stepLabel, s.done && styles.stepDone]}>{s.label}</Text>
            {!s.done ? <Text style={styles.stepHint}>{s.hint}</Text> : null}
          </View>
          {!s.done ? <Icon name="chevron-forward" size={18} color={palette.terracotaDark} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 20,
    backgroundColor: colorsTheme.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 16,
    gap: 10,
  },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: { fontSize: 17, fontFamily: fonts.title, color: colorsTheme.text },
  sub: { color: colorsTheme.muted, fontSize: 12, marginTop: 2 },
  bar: { height: 8, borderRadius: 4, backgroundColor: colorsTheme.tabBg, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4, backgroundColor: palette.salvia },
  step: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colorsTheme.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkDone: { backgroundColor: palette.salvia, borderColor: palette.salvia },
  stepLabel: { color: colorsTheme.text, fontWeight: "700", fontSize: 14 },
  stepDone: { color: colorsTheme.muted, textDecorationLine: "line-through", fontWeight: "600" },
  stepHint: { color: colorsTheme.muted, fontSize: 12, marginTop: 1 },
});
