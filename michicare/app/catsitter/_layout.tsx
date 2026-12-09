import { Redirect, Stack } from "expo-router";
import { homeFor, useAuth } from "../../src/lib/auth";
import { Loading } from "../../src/components/Loading";

// Sección del catsitter: solo para cuentas de catsitter
export default function CatsitterLayout() {
  const { loading, profile } = useAuth();
  if (loading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (profile.role !== "catsitter") return <Redirect href={homeFor(profile)} />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
