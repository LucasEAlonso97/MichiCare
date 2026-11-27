import { createContext, ReactNode, useContext, useMemo, useState } from "react";
import { Cat, CatInput } from "../types/cat";

// Store en memoria. Se reemplaza por Supabase cuando esté el proyecto creado.

type CatsContextValue = {
  cats: Cat[];
  getCat: (id: string) => Cat | undefined;
  addCat: (input: CatInput) => Cat;
  updateCat: (id: string, changes: Partial<CatInput>) => void;
  removeCat: (id: string) => void;
};

const CatsContext = createContext<CatsContextValue | null>(null);

const DAY = 24 * 60 * 60 * 1000;

const base = {
  photos: [],
  healthNotes: "",
  neutered: false,
  vaccinated: false,
  dewormed: true,
  goodWithCats: true,
  goodWithDogs: false,
  goodWithKids: true,
};

const SEED: Cat[] = [
  {
    ...base,
    id: "1",
    name: "Pimienta",
    ageMonths: 2,
    sex: "hembra",
    urgency: "alta",
    status: "disponible",
    lookingFor: "transito",
    description: "Rescatada de la calle con sus hermanitos. Necesita tránsito urgente para terminar de recuperarse.",
    healthNotes: "En tratamiento por conjuntivitis.",
    createdAt: Date.now() - 3 * DAY,
  },
  {
    ...base,
    id: "2",
    name: "Tom",
    ageMonths: 36,
    sex: "macho",
    urgency: "media",
    status: "en_proceso",
    lookingFor: "adopcion",
    neutered: true,
    vaccinated: true,
    goodWithDogs: true,
    description: "Tranquilo y muy mimoso. Ideal para departamento.",
    createdAt: Date.now() - 20 * DAY,
  },
  {
    ...base,
    id: "3",
    name: "Luna",
    ageMonths: 8,
    sex: "hembra",
    urgency: "baja",
    status: "en_transito",
    lookingFor: "adopcion",
    neutered: true,
    vaccinated: true,
    description: "Juguetona y curiosa. Está en tránsito con una familia y busca hogar definitivo.",
    createdAt: Date.now() - 45 * DAY,
  },
];

export function CatsProvider({ children }: { children: ReactNode }) {
  const [cats, setCats] = useState<Cat[]>(SEED);

  const value = useMemo<CatsContextValue>(
    () => ({
      cats,
      getCat: (id) => cats.find((c) => c.id === id),
      addCat: (input) => {
        const cat: Cat = { ...input, id: String(Date.now()), createdAt: Date.now() };
        setCats((prev) => [...prev, cat]);
        return cat;
      },
      updateCat: (id, changes) =>
        setCats((prev) => prev.map((c) => (c.id === id ? { ...c, ...changes } : c))),
      removeCat: (id) => setCats((prev) => prev.filter((c) => c.id !== id)),
    }),
    [cats]
  );

  return <CatsContext.Provider value={value}>{children}</CatsContext.Provider>;
}

export function useCats() {
  const ctx = useContext(CatsContext);
  if (!ctx) throw new Error("useCats debe usarse dentro de <CatsProvider>");
  return ctx;
}
