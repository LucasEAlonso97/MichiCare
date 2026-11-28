import Ionicons from "@expo/vector-icons/Ionicons";
import { ComponentProps } from "react";
import { colorsTheme } from "../themes/colors";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Íconos dibujados (se ven igual en todos los celus, a diferencia de los emojis). */
export function Icon({ name, size = 20, color = colorsTheme.text }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}
