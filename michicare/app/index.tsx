import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { homeFor, useAuth } from "../src/lib/auth";
import { Loading } from "../src/components/Loading";
import { WELCOME_KEY } from "./bienvenida";

export default function Index() {
  const { loading, profile } = useAuth();
  const [seenWelcome, setSeenWelcome] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(WELCOME_KEY)
      .then((v) => setSeenWelcome(v === "1"))
      .catch(() => setSeenWelcome(true));
  }, []);

  if (loading || seenWelcome === null) return <Loading />;
  if (profile) return <Redirect href={homeFor(profile.role)} />;
  return <Redirect href={seenWelcome ? "/auth/login" : "/bienvenida"} />;
}
