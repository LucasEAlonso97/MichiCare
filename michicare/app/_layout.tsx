import { Stack } from "expo-router";
import { CatsProvider } from "../src/store/CatsContext";

export default function RootLayout() {
  return (
    <CatsProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </CatsProvider>
  );
}
