// Paleta "Hogar cálido": terracota, crema, salvia, miel y cacao.
// Cálida y cercana: que refugios y adoptantes se sientan en casa.

export const palette = {
  terracota: "#D9764A",
  terracotaDark: "#B85A30",
  terracotaLight: "#FFE9D6",
  crema: "#FFF7EE",
  salvia: "#7A9E7E",
  salviaDark: "#4F7354",
  salviaLight: "#E5EFE3",
  miel: "#F2B84B",
  mielLight: "#FDF0D3",
  cacao: "#3D2C29",
  cacaoSoft: "#7A5A4F",
  arena: "#F0DCCB",
  rosa: "#F2A6A0",
} as const;

export const colorsTheme = {
  bg: palette.crema,
  text: palette.cacao,
  muted: palette.cacaoSoft,
  card: "#FFFFFF",
  border: palette.arena,
  tabBg: "#F7E8DA",
  tabText: "#5C433C",
  primary: palette.terracota,
  primaryDark: palette.terracotaDark,
  primaryLight: palette.terracotaLight,
  accent: palette.salvia,
  accentLight: palette.salviaLight,
  highlight: palette.miel,
  error: "#C2412D",
  errorBg: "#FCE4DE",
  success: palette.salviaDark,
  successBg: palette.salviaLight,
  inputText: palette.cacao,
  placeholder: "#B39A8E",
  webOuter: "#F3E3D3",
};

export const urgencyColors = {
  alta: { bg: palette.terracota, fg: "#FFFFFF" },
  media: { bg: palette.mielLight, fg: "#8A5A0B" },
  baja: { bg: palette.salviaLight, fg: palette.salviaDark },
} as const;

export const statusColors = {
  disponible: { bg: palette.salviaLight, fg: palette.salviaDark },
  en_proceso: { bg: palette.mielLight, fg: "#8A5A0B" },
  en_transito: { bg: palette.terracotaLight, fg: palette.terracotaDark },
  adoptado: { bg: "#EFE6DF", fg: "#6B5750" },
} as const;

export const requestColors = {
  pendiente: { bg: palette.mielLight, fg: "#8A5A0B" },
  aceptada: { bg: palette.salviaLight, fg: palette.salviaDark },
  rechazada: { bg: "#EFE6DF", fg: "#6B5750" },
} as const;

// Fredoka: la misma letra redondeada de las historias de Instagram, para títulos.
export const fonts = {
  title: "Fredoka_600SemiBold",
  titleBold: "Fredoka_700Bold",
  medium: "Fredoka_500Medium",
} as const;
