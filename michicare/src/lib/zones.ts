// Zonas fijas para que refugios, adoptantes y avisos usen siempre el mismo texto.
// Una zona se guarda como "Barrio, Región" (ej: "Palermo, CABA"); las provincias, solo con su nombre ("Mendoza").
// Un aviso puede ser por región entera ("CABA") y coincide con cualquier zona de esa región.

export type Region = { name: string; zones: string[] };

export const REGIONS: Region[] = [
  {
    name: "CABA",
    zones: [
      "Agronomía", "Almagro", "Balvanera", "Barracas", "Belgrano", "Boedo", "Caballito", "Chacarita", "Coghlan",
      "Colegiales", "Constitución", "Flores", "Floresta", "La Boca", "La Paternal", "Liniers", "Mataderos",
      "Monte Castro", "Montserrat", "Nueva Pompeya", "Núñez", "Palermo", "Parque Avellaneda", "Parque Chacabuco",
      "Parque Chas", "Parque Patricios", "Puerto Madero", "Recoleta", "Retiro", "Saavedra", "San Cristóbal",
      "San Nicolás", "San Telmo", "Vélez Sarsfield", "Versalles", "Villa Crespo", "Villa del Parque",
      "Villa Devoto", "Villa General Mitre", "Villa Lugano", "Villa Luro", "Villa Ortúzar", "Villa Pueyrredón",
      "Villa Real", "Villa Riachuelo", "Villa Santa Rita", "Villa Soldati", "Villa Urquiza",
    ],
  },
  {
    name: "GBA Norte",
    zones: ["Escobar", "José C. Paz", "Malvinas Argentinas", "Pilar", "San Fernando", "San Isidro", "San Martín", "San Miguel", "Tigre", "Vicente López"],
  },
  {
    name: "GBA Oeste",
    zones: ["General Rodríguez", "Hurlingham", "Ituzaingó", "La Matanza", "Marcos Paz", "Merlo", "Moreno", "Morón", "Tres de Febrero"],
  },
  {
    name: "GBA Sur",
    zones: [
      "Almirante Brown", "Avellaneda", "Berazategui", "Cañuelas", "Esteban Echeverría", "Ezeiza", "Florencio Varela",
      "Lanús", "Lomas de Zamora", "Presidente Perón", "Quilmes", "San Vicente",
    ],
  },
  { name: "Gran La Plata", zones: ["La Plata", "Berisso", "Ensenada"] },
  {
    name: "Interior de Buenos Aires",
    zones: ["Bahía Blanca", "Campana", "Junín", "Luján", "Mar del Plata", "Olavarría", "Pergamino", "Tandil", "Zárate", "Otra localidad"],
  },
  // Resto del país: por provincia
  ...[
    "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja",
    "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan", "San Luis", "Santa Cruz", "Santa Fe",
    "Santiago del Estero", "Tierra del Fuego", "Tucumán",
  ].map((name) => ({ name, zones: [] })),
];

/** Texto que se guarda para una zona. */
export const zoneValue = (region: Region, zone?: string) => (zone ? `${zone}, ${region.name}` : region.name);

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** ¿La zona de un refugio/persona cae dentro de lo elegido (zona exacta o región entera)? */
export function zoneMatches(city: string | null | undefined, wanted: string): boolean {
  if (!city) return false;
  const c = norm(city);
  const w = norm(wanted);
  return c === w || c.endsWith(`, ${w}`);
}

/** Todas las opciones planas, para buscar. */
export const ALL_ZONES: { value: string; zone: string; region: string; isRegion: boolean }[] = REGIONS.flatMap((r) => [
  { value: r.name, zone: r.name, region: r.name, isRegion: true },
  ...r.zones.map((z) => ({ value: zoneValue(r, z), zone: z, region: r.name, isRegion: false })),
]);

/** ¿Es una de las zonas de la lista? */
export const isKnownZone = (value: string) => ALL_ZONES.some((z) => norm(z.value) === norm(value));

export function searchZones(query: string, includeRegions: boolean) {
  const q = norm(query);
  const found = ALL_ZONES.filter(
    (z) =>
      (includeRegions || !z.isRegion || REGIONS.find((r) => r.name === z.region)!.zones.length === 0) &&
      (!q || norm(z.zone).includes(q) || norm(z.region).includes(q))
  );
  // Primero las que empiezan con lo escrito ("lan" → Lanús antes que Coghlan)
  const rank = (z: (typeof found)[number]) => (norm(z.zone).startsWith(q) ? 0 : norm(z.zone).split(/\s+/).some((w) => w.startsWith(q)) ? 1 : 2);
  return q ? [...found].sort((a, b) => rank(a) - rank(b)) : found;
}
