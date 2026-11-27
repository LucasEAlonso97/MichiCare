export const colorsTheme = {
  bg: "#F8FAFC",
  text: "#2F3433",
  muted: "#6B7280",
  card: "#FFFFFF",
  border: "#E5E7EB",
  tabBg: "#F1F5F9",
  tabText: "#334155",
  primary: "#3A5A78",
  primaryLight: "#EAF1F7",
  error: "#EF4444",
  inputText: "#0F172A",
  placeholder: "#94A3B8",
};

export const urgencyColors = {
  alta: { bg: "#FEE2E2", fg: "#B91C1C" },
  media: { bg: "#FEF3C7", fg: "#92400E" },
  baja: { bg: "#E0F2FE", fg: "#075985" },
} as const;

export const statusColors = {
  disponible: { bg: "#DCFCE7", fg: "#166534" },
  en_proceso: { bg: "#EDE9FE", fg: "#5B21B6" },
  en_transito: { bg: "#FFEDD5", fg: "#9A3412" },
  adoptado: { bg: "#F1F5F9", fg: "#334155" },
} as const;
