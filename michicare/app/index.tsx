import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { homeFor, useAuth } from "../src/lib/auth";
import { Loading } from "../src/components/Loading";
import { WELCOME_KEY } from "./bienvenida";
import { PENDING_INVITE_KEY } from "./unirse/[code]";

export default function Index() {
  const { loading, profile } = useAuth();
  const [seenWelcome, setSeenWelcome] = useState<boolean | null>(null);
  const [pendingInvite, setPendingInvite] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    AsyncStorage.getItem(WELCOME_KEY)
      .then((v) => setSeenWelcome(v === "1"))
      .catch(() => setSeenWelcome(true));
    AsyncStorage.getItem(PENDING_INVITE_KEY)
      .then((v) => setPendingInvite(v))
      .catch(() => setPendingInvite(null));
  }, []);

  if (loading || seenWelcome === null || pendingInvite === undefined) return <Loading />;
  // Si llegó por un link de invitación antes de tener cuenta, lo retomamos al entrar
  if (profile && pendingInvite) return <Redirect href={`/unirse/${pendingInvite}`} />;
  if (profile) return <Redirect href={homeFor(profile)} />;
  return <Redirect href={seenWelcome ? "/auth/login" : "/bienvenida"} />;
}
