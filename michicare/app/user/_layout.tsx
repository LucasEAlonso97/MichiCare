import { Redirect, Stack } from "expo-router";
import { homeFor, useAuth } from "../../src/lib/auth";
import { Loading } from "../../src/components/Loading";

export default function UserLayout() {
  const { loading, profile } = useAuth();
  if (loading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (profile.role !== "user") return <Redirect href={homeFor(profile.role)} />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
