import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useFinance } from "../../src/context/FinanceContext";
import { COLORS } from "../../src/components/ui";

export default function TabsLayout() {
  const { user, pendingUsersCount } = useFinance();
  const showAdminDot = user?.role === "SUPER_ADMIN" && pendingUsersCount > 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: "#94A3B8",
        tabBarStyle: {
          backgroundColor: COLORS.card,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: Platform.OS === "ios" ? 88 : 68,
          paddingBottom: Platform.OS === "ios" ? 26 : 10,
          paddingTop: 8,
          elevation: 10,
          shadowColor: "#0F172A",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -4 },
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Início",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "pie-chart" : "pie-chart-outline"}
              size={size}
              color={typeof color === "string" ? color : COLORS.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="lancamentos"
        options={{
          title: "Lançar",
          tabBarIcon: ({ focused }) => (
            <View style={[styles.centerPill, focused ? styles.centerPillActive : null]}>
              <Ionicons name="add" size={22} color="#ffffff" />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="cartoes"
        options={{
          title: "Cartões",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "card" : "card-outline"}
              size={size}
              color={typeof color === "string" ? color : COLORS.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reserva"
        options={{
          title: "Reserva",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "shield-checkmark" : "shield-checkmark-outline"}
              size={size}
              color={typeof color === "string" ? color : COLORS.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="mais"
        options={{
          title: "Mais",
          tabBarIcon: ({ color, size, focused }) => (
            <View>
              <Ionicons
                name={focused ? "grid" : "grid-outline"}
                size={size}
                color={typeof color === "string" ? color : COLORS.muted}
              />
              {showAdminDot ? <View style={styles.badgeDot} /> : null}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  centerPill: {
    width: 38,
    height: 30,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  centerPillActive: {
    backgroundColor: COLORS.primaryDark,
  },
  badgeDot: {
    position: "absolute",
    top: -2,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#F59E0B",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
});
