import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { FinanceProvider, useFinance } from "../src/context/FinanceContext";
import { OnboardingSheet } from "../src/components/OnboardingModal";
import { UpdateBanner } from "../src/components/UpdateBanner";
import { COLORS } from "../src/components/ui";

function RootNavigator() {
  const { booting, user } = useFinance();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (booting) return;
    const inLogin = segments[0] === "login";
    if (!user && !inLogin) {
      router.replace("/login");
    } else if (user && inLogin) {
      router.replace("/(tabs)");
    }
  }, [booting, user, segments, router]);

  if (booting) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.card },
          headerTintColor: COLORS.text,
          headerTitleStyle: { fontWeight: "800", fontSize: 16 },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ title: "SuperAdmin • Aprovações" }} />
        <Stack.Screen name="fixos" options={{ title: "Fixos (Recorrências)" }} />
        <Stack.Screen name="parcelamentos" options={{ title: "Parcelamentos" }} />
        <Stack.Screen name="metas" options={{ title: "Metas e Orçamento" }} />
        <Stack.Screen name="relatorios" options={{ title: "Relatório Anual" }} />
        <Stack.Screen name="cadastros" options={{ title: "Categorias e Meios" }} />
        <Stack.Screen name="arquivos" options={{ title: "Importar / Exportar" }} />
        <Stack.Screen name="sincronizar" options={{ title: "Sincronizar com Nuvem" }} />
      </Stack>
      <UpdateBanner />
      <OnboardingSheet />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FinanceProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </FinanceProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bg,
  },
});
