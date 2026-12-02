import React from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useFinance } from "../../src/context/FinanceContext";
import { Card, COLORS, PrimaryButton, ScreenContainer } from "../../src/components/ui";

const MENU_ITEMS = [
  {
    href: "/fixos",
    title: "Fixos (Recorrências Mensais)",
    sub: "Salário, aluguel, assinaturas e contas fixas",
    icon: "repeat-outline" as const,
  },
  {
    href: "/parcelamentos",
    title: "Parcelamentos e Financiamentos",
    sub: "Saldo devedor, parcelas restantes e previsão de quitação",
    icon: "layers-outline" as const,
  },
  {
    href: "/metas",
    title: "Motor de Metas e Orçamento",
    sub: "Modos Contas primeiro / Reserva primeiro e alerta 85%",
    icon: "options-outline" as const,
  },
  {
    href: "/relatorios",
    title: "Relatório Anual (12 Meses)",
    sub: "Matriz Jan–Dez de receitas, despesas, categorias e reserva",
    icon: "bar-chart-outline" as const,
  },
  {
    href: "/cadastros",
    title: "Categorias e Meios de Pagamento",
    sub: "Personalize categorias, pesos sugeridos e dados de exemplo",
    icon: "settings-outline" as const,
  },
  {
    href: "/arquivos",
    title: "Importar OFX/CSV e Exportar CSV",
    sub: "Importe extratos bancários e compartilhe planilhas",
    icon: "document-text-outline" as const,
  },
  {
    href: "/sincronizar",
    title: "Sincronizar com a Plataforma Web",
    sub: "Conecte opcionalmente ao servidor Next.js para enviar/baixar dados",
    icon: "cloud-upload-outline" as const,
  },
];

export default function MaisMobileScreen() {
  const router = useRouter();
  const { user, logout } = useFinance();

  return (
    <ScreenContainer>
      <Text style={styles.screenTitle}>Mais Módulos</Text>

      {user ? (
        <Card style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{user.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <Text style={styles.badgeLocal}>Banco SQLite Local Ativo (Offline-First)</Text>
          </View>
        </Card>
      ) : null}

      <View style={styles.menuGroup}>
        {MENU_ITEMS.map((item) => (
          <Pressable
            key={item.href}
            onPress={() => router.push(item.href as never)}
            style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.78 } : null]}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={item.icon} size={22} color={COLORS.primary} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSub}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </Pressable>
        ))}
      </View>

      <PrimaryButton
        label="Sair desta Conta no Aparelho"
        variant="danger"
        onPress={() => {
          Alert.alert("Sair", "Deseja desconectar a sessão atual? Seus dados locais continuarão salvos.", [
            { text: "Cancelar", style: "cancel" },
            { text: "Sair", style: "destructive", onPress: logout },
          ]);
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  profileCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: { color: "#fff", fontSize: 20, fontWeight: "800" },
  flex1: { flex: 1 },
  userName: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  userEmail: { fontSize: 12, color: COLORS.muted },
  badgeLocal: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: "700",
    marginTop: 3,
  },
  menuGroup: { gap: 10 },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 68,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  menuSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
});
