import React, { useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import { useFinance } from "../../src/context/FinanceContext";
import { checkForUpdatesManually } from "../../src/components/UpdateBanner";
import { Card, COLORS, PrimaryButton, ScreenContainer } from "../../src/components/ui";

const MENU_ITEMS = [
  {
    href: "/fixos",
    title: "Fixos (Recorrências Mensais)",
    sub: "Salário, aluguel, assinaturas e contas fixas",
    icon: "repeat-outline" as const,
    bg: "#ECFDF5",
    fg: "#0F766E",
  },
  {
    href: "/parcelamentos",
    title: "Parcelamentos e Financiamentos",
    sub: "Saldo devedor, parcelas restantes e quitação",
    icon: "layers-outline" as const,
    bg: "#EEF2FF",
    fg: "#4338CA",
  },
  {
    href: "/metas",
    title: "Motor de Metas e Orçamento",
    sub: "Modos Contas primeiro / Reserva primeiro e alerta 85%",
    icon: "options-outline" as const,
    bg: "#FEF3C7",
    fg: "#B45309",
  },
  {
    href: "/relatorios",
    title: "Relatório Anual (12 Meses)",
    sub: "Visão Jan–Dez de receitas, despesas e reserva",
    icon: "bar-chart-outline" as const,
    bg: "#E0F2FE",
    fg: "#0369A1",
  },
  {
    href: "/cadastros",
    title: "Categorias e Meios de Pagamento",
    sub: "Personalize categorias, cores e dados de exemplo",
    icon: "settings-outline" as const,
    bg: "#F1F5F9",
    fg: "#334155",
  },
  {
    href: "/arquivos",
    title: "Importar OFX/CSV e Exportar CSV",
    sub: "Importe extratos bancários e compartilhe planilhas",
    icon: "document-text-outline" as const,
    bg: "#FDF2F8",
    fg: "#BE185D",
  },
  {
    href: "/sincronizar",
    title: "Sincronização com a Nuvem",
    sub: "Gerenciar conexão e sincronizar com a versão Web",
    icon: "cloud-done-outline" as const,
    bg: "#ECFEFF",
    fg: "#0E7490",
  },
];

export default function MaisMobileScreen() {
  const router = useRouter();
  const { user, logout, pendingUsersCount, syncing, syncWithCloud } = useFinance();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const appVersion = Constants.expoConfig?.version || "1.0.0";
  const shortUpdateId = Updates.updateId ? Updates.updateId.slice(0, 8) : "embutida";

  async function handleCheckUpdate() {
    setCheckingUpdate(true);
    try {
      const res = await checkForUpdatesManually();
      if (res.status === "updated") {
        Alert.alert("Atualização Pronta!", res.message, [
          { text: "Depois", style: "cancel" },
          {
            text: "Reiniciar e Aplicar",
            onPress: () => Updates.reloadAsync().catch(() => {}),
          },
        ]);
      } else if (res.status === "native_required" && res.downloadUrl) {
        const url = res.downloadUrl;
        Alert.alert("Nova Versão Disponível", res.message, [
          { text: "Agora não", style: "cancel" },
          { text: "Baixar APK", onPress: () => Linking.openURL(url).catch(() => {}) },
        ]);
      } else {
        Alert.alert("Atualizações", res.message);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }

  return (
    <ScreenContainer>
      <Text style={styles.screenTitle}>Menu e Conta</Text>

      {user ? (
        <View style={styles.profileBanner}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{user.name.slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={styles.flex1}>
            <View style={styles.nameRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {user.name}
              </Text>
              <View style={[styles.rolePill, isSuperAdmin ? styles.roleAdmin : styles.roleUser]}>
                <Text
                  style={[
                    styles.rolePillText,
                    isSuperAdmin ? { color: "#78350F" } : { color: "#D1FAE5" },
                  ]}
                >
                  {isSuperAdmin ? "SUPERADMIN" : "CONTA PRIVADA"}
                </Text>
              </View>
            </View>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user.email}
            </Text>
            <Pressable
              onPress={() => syncWithCloud()}
              disabled={syncing}
              style={styles.syncChip}
            >
              <Ionicons name="sync" size={13} color="#6ee7b7" />
              <Text style={styles.syncChipText}>
                {syncing ? "Sincronizando..." : "Sincronizar agora com a nuvem"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* SuperAdmin Exclusive Entry */}
      {isSuperAdmin ? (
        <Pressable
          onPress={() => router.push("/admin")}
          style={({ pressed }) => [styles.adminCard, pressed ? { opacity: 0.85 } : null]}
        >
          <View style={styles.adminIcon}>
            <Ionicons name="shield-checkmark" size={24} color="#92400E" />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.adminTitle}>Painel SuperAdmin • Aprovações</Text>
            <Text style={styles.adminSub}>
              Aprovar, recusar ou suspender acessos de novos usuários
            </Text>
          </View>
          {pendingUsersCount > 0 ? (
            <View style={styles.pendingPill}>
              <Text style={styles.pendingPillText}>{pendingUsersCount}</Text>
            </View>
          ) : (
            <Ionicons name="chevron-forward" size={18} color="#92400E" />
          )}
        </Pressable>
      ) : null}

      <View style={styles.menuGroup}>
        {MENU_ITEMS.map((item) => (
          <Pressable
            key={item.href}
            onPress={() => router.push(item.href as never)}
            style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.78 } : null]}
          >
            <View style={[styles.iconWrap, { backgroundColor: item.bg }]}>
              <Ionicons name={item.icon} size={21} color={item.fg} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSub}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </Pressable>
        ))}
      </View>

      <Pressable
        disabled={checkingUpdate}
        onPress={handleCheckUpdate}
        style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.78 } : null]}
      >
        <View style={[styles.iconWrap, { backgroundColor: "#ECFDF5" }]}>
          <Ionicons name="sparkles-outline" size={21} color={COLORS.primary} />
        </View>
        <View style={styles.flex1}>
          <Text style={styles.menuTitle}>
            {checkingUpdate ? "Verificando atualizações..." : "Atualização Automática do App"}
          </Text>
          <Text style={styles.menuSub}>
            Versão v{appVersion} • Build OTA: {shortUpdateId} (Toque para checar)
          </Text>
        </View>
        <Ionicons name="refresh" size={18} color={COLORS.primary} />
      </Pressable>

      <Card style={styles.privacyCard}>
        <Ionicons name="lock-closed" size={16} color={COLORS.primary} />
        <Text style={styles.privacyText}>
          Privacidade garantida: seus lançamentos e saldos são isolados exclusivamente para sua
          conta.
        </Text>
      </Card>

      <PrimaryButton
        label="Sair da Conta"
        variant="danger"
        onPress={() => {
          Alert.alert(
            "Sair da conta",
            "Deseja encerrar a sessão atual neste aparelho?",
            [
              { text: "Cancelar", style: "cancel" },
              { text: "Sair", style: "destructive", onPress: logout },
            ]
          );
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  profileBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 24,
    padding: 18,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: { color: "#6ee7b7", fontSize: 18, fontWeight: "800" },
  flex1: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  userName: { fontSize: 16, fontWeight: "800", color: "#ffffff" },
  rolePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  roleAdmin: { backgroundColor: "#FCD34D" },
  roleUser: { backgroundColor: "rgba(16,185,129,0.28)" },
  rolePillText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.4 },
  userEmail: { fontSize: 12, color: "rgba(209,250,229,0.8)", marginTop: 2 },
  syncChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  syncChipText: { fontSize: 11, fontWeight: "700", color: "#a7f3d0" },
  adminCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FEF3C7",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#F59E0B",
  },
  adminIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#FDE68A",
    alignItems: "center",
    justifyContent: "center",
  },
  adminTitle: { fontSize: 14, fontWeight: "800", color: "#78350F" },
  adminSub: { fontSize: 12, color: "#92400E", marginTop: 2 },
  pendingPill: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#D97706",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  pendingPillText: { color: "#ffffff", fontSize: 12, fontWeight: "800" },
  menuGroup: { gap: 10 },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 68,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: { fontSize: 14, fontWeight: "800", color: COLORS.text },
  menuSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  privacyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.primaryLight,
    borderColor: "#a7f3d0",
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.primaryDark,
    lineHeight: 17,
    fontWeight: "600",
  },
});
