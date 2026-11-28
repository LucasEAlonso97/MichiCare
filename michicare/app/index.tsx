import { Redirect } from "expo-router";
import { homeFor, useAuth } from "../src/lib/auth";
import { Loading } from "../src/components/Loading";

export default function Index() {
  const { loading, profile } = useAuth();
  if (loading) return <Loading />;
  return <Redirect href={profile ? homeFor(profile.role) : "/auth/login"} />;
}
