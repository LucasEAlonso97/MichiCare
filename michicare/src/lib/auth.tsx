import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { authRedirectUrl, supabase } from "./supabase";
import { Profile, UserRole } from "../types/cat";
import { setErrorContext } from "./errors";
import { disablePush, refreshPush } from "./push";

export type SignUpData = {
  email: string;
  password: string;
  role: UserRole;
  displayName: string;
  city: string;
  phone: string;
  instagram?: string;
  captchaToken?: string;
};

type AuthContextValue = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** captchaToken: solo si está activa la protección anti-robots (Turnstile). */
  signIn: (email: string, password: string, captchaToken?: string) => Promise<Profile>;
  /** Devuelve "confirm_email" si Supabase pide confirmar el correo antes de entrar. */
  signUp: (data: SignUpData) => Promise<Profile | "confirm_email">;
  signOut: () => Promise<void>;
  /** Manda el mail para elegir una contraseña nueva. */
  sendPasswordReset: (email: string, captchaToken?: string) => Promise<void>;
  /** Cambia la contraseña de la sesión actual (después de entrar por el link del mail). */
  updatePassword: (password: string) => Promise<void>;
  /** Vuelve a leer el perfil (por ejemplo, después de editarlo). */
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchProfile(userId: string): Promise<Profile> {
  const [{ data, error }, admin, memberships] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, display_name, city, shelter_description, shelter_needs, donation_alias, adoption_commitments, verified")
      .eq("id", userId)
      .single(),
    supabase.rpc("is_admin"),
    supabase
      .from("shelter_members")
      .select("shelter_id, shelter:profiles!shelter_members_shelter_id_fkey(display_name, verified)")
      .eq("user_id", userId)
      .order("created_at")
      .limit(1),
  ]);
  const membership = (memberships.data?.[0] ?? null) as unknown as {
    shelter_id: string;
    shelter: { display_name: string; verified: boolean } | null;
  } | null;
  const isShelterOwner = data?.role === "shelter";
  if (error) throw error;
  return {
    id: data.id,
    role: data.role,
    displayName: data.display_name,
    city: data.city,
    shelterDescription: data.shelter_description,
    shelterNeeds: data.shelter_needs,
    donationAlias: data.donation_alias,
    adoptionCommitments: data.adoption_commitments,
    verified: !!data.verified,
    isAdmin: admin.data === true,
    isShelterOwner,
    shelterId: isShelterOwner ? data.id : (membership?.shelter_id ?? null),
    shelterName: isShelterOwner ? data.display_name : (membership?.shelter?.display_name ?? null),
    shelterVerified: isShelterOwner ? !!data.verified : !!membership?.shelter?.verified,
  };
}

export function translateAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Email o contraseña incorrectos";
  if (/already registered/i.test(message)) return "Ya existe una cuenta con ese email";
  if (/password should be at least/i.test(message)) return "La contraseña debe tener al menos 6 caracteres";
  if (/email not confirmed/i.test(message)) return "Tenés que confirmar tu email antes de entrar";
  if (/invalid.*email|unable to validate email/i.test(message)) return "El email no es válido";
  if (/signups? (are|is) disabled|signups not allowed/i.test(message))
    return "Por ahora no se pueden crear cuentas nuevas. Probá más tarde.";
  if (/same.*password|different from the old/i.test(message)) return "La contraseña nueva tiene que ser distinta a la anterior";
  if (/auth session missing/i.test(message)) return "El link venció. Pedí uno nuevo desde “Olvidé mi contraseña”.";
  if (/rate limit|too many requests/i.test(message))
    return "Demasiados intentos seguidos. Esperá un momento y probá de nuevo.";
  if (/failed to fetch|network/i.test(message)) return "No hay conexión. Revisá tu internet y probá de nuevo.";
  if (/captcha/i.test(message)) return "No pudimos verificar que no seas un robot. Esperá unos segundos y probá de nuevo.";
  if (/email address not authorized|error sending .*email/i.test(message))
    return "No pudimos mandarte el mail. Probá de nuevo en un rato o escribinos.";
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // Si este celu ya tenía las push activadas, se vuelven a guardar para esta cuenta
  useEffect(() => {
    if (profile?.id) refreshPush();
  }, [profile?.id]);

  // Sentry solo sabe el tipo de cuenta, nunca quién es
  useEffect(() => setErrorContext(profile ? (profile.shelterId ? "refugio" : "adoptante") : null), [profile]);

  const loadSession = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setProfile(null);
      return null;
    }
    const p = await fetchProfile(s.user.id);
    setProfile(p);
    return p;
  }, []);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => loadSession(data.session))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") {
        setSession(null);
        setProfile(null);
      } else if (event === "TOKEN_REFRESHED") {
        setSession(s);
      } else if (event === "PASSWORD_RECOVERY") {
        // Entró por el link de "olvidé mi contraseña"
        loadSession(s).catch(() => {});
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [loadSession]);

  const value: AuthContextValue = {
    session,
    profile,
    loading,
    signIn: async (email, password, captchaToken) => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        options: captchaToken ? { captchaToken } : undefined,
      });
      if (error) throw new Error(translateAuthError(error.message));
      return (await loadSession(data.session))!;
    },
    signUp: async (d) => {
      const { data, error } = await supabase.auth.signUp({
        email: d.email.trim(),
        password: d.password,
        options: {
          captchaToken: d.captchaToken || undefined,
          emailRedirectTo: authRedirectUrl(),
          data: {
            role: d.role,
            display_name: d.displayName.trim(),
            city: d.city.trim(),
            phone: d.phone.trim(),
            instagram: (d.instagram ?? "").trim(),
            terms_accepted: true,
          },
        },
      });
      if (error) throw new Error(translateAuthError(error.message));
      if (!data.session) return "confirm_email";
      return (await loadSession(data.session))!;
    },
    signOut: async () => {
      // Que este celu deje de recibir avisos de esta cuenta
      await disablePush().catch(() => {});
      await supabase.auth.signOut();
    },
    sendPasswordReset: async (email, captchaToken) => {
      const base = authRedirectUrl();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        captchaToken: captchaToken || undefined,
        redirectTo: base ? new URL("auth/nueva-clave", base).href : undefined,
      });
      if (error) throw new Error(translateAuthError(error.message));
    },
    updatePassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(translateAuthError(error.message));
    },
    refreshProfile: async () => {
      if (session) setProfile(await fetchProfile(session.user.id));
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}

/** Adónde va cada persona al entrar: la cuenta del refugio y sus voluntarixs, al panel; el resto, al listado. */
export function homeFor(profile: Pick<Profile, "role" | "shelterId">) {
  if (profile.role === "catsitter") return "/catsitter";
  return profile.role === "shelter" || profile.shelterId ? "/shelter" : "/user";
}
