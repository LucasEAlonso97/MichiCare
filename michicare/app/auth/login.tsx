import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";

export default function Login() {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: "600" }}>Login</Text>

      <Pressable onPress={() => router.replace("/user")}>
        <Text>Entrar como Usuario</Text>
      </Pressable>

      <Pressable onPress={() => router.replace("/shelter")}>
        <Text>Entrar como Refugio</Text>
      </Pressable>
    </View>
  );
}
