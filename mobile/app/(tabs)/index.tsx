import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { clearDemoDataMobile } from "../../src/db/local-db";
import { useFinance } from "../../src/context/FinanceContext";
import {
  Card,
  COLORS,
  MonthSelectorBar,
  ScreenContainer,
  StatusBadge,
} from "../../src/components/ui";
import { formatDateBR, formatYearMonthSlash } from "../../src/lib/date";
import { formatBRL, formatPctBR } from "../../src/lib/money";
import { BUDGET_MODE_LABELS } from "../../src/lib/types";

export default function DashboardMobileScreen() {
  const router = useRouter();
  const {
    user,
    yearMonth,
    setYearMonth,
    dashboard,
    refreshData,
    hideValues,
    toggleHideValues,
    pendingUsersCount,
    syncing,
    syncWithCloud,
  } = useFinance();

  const money = (value: number) => (hideValues ? "R$ •••••" : formatBRL(value));

  if (!dashboard || !user) {
    return (
      <ScreenContainer>
        <Text style={styles.loadingText}>Carregando painel mensal...</Text>
      </ScreenContainer>
    );
  }

  const { summary, natureComparison, categories, alerts, creditCardInvoices } = dashboard;
  const firstName = user.name.split(" ")[0];
  const isSuperAdmin = user.role === "SUPER_ADMIN";

  async function handleClearDemo() {
    if (!user) return;
    await clearDemoDataMobile(user.id, true);
    await refreshData();
  }

  return (
    <ScreenContainer>
      {/* Top Fintech Greeting Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.name.slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={styles.headerMeta}>
            <View style={styles.nameRow}>
              <Text style={styles.greeting} numberOfLines={1}>
                Olá, {firstName}
              </Text>
              {isSuperAdmin ? (
                <View style={styles.adminPill}>
                  <Text style={styles.adminPillText}>ADMIN</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.subGreeting} numberOfLines={1}>
              {BUDGET_MODE_LABELS[dashboard.budgetMode]} • Renda {money(dashboard.effectiveIncome)}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hideValues ? "Mostrar valores" : "Ocultar valores"}
            onPress={toggleHideValues}
            style={({ pressed }) => [styles.circleBtn, pressed ? { opacity: 0.7 } : null]}
          >
            <Ionicons
              name={hideValues ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={COLORS.text}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sincronizar"
            onPress={() => syncWithCloud()}
            disabled={syncing}
            style={({ pressed }) => [
              styles.circleBtn,
              syncing ? { opacity: 0.5 } : null,
              pressed ? { opacity: 0.7 } : null,
            ]}
          >
            <Ionicons name="sync-outline" size={20} color={COLORS.primary} />
          </Pressable>
        </View>
      </View>

      {/* SuperAdmin Pending Approvals Banner */}
      {isSuperAdmin && pendingUsersCount > 0 ? (
        <Pressable
          onPress={() => router.push("/admin")}
          style={({ pressed }) => [styles.adminBanner, pressed ? { opacity: 0.85 } : null]}
        >
          <View style={styles.adminBannerIcon}>
            <Ionicons name="shield-checkmark" size={20} color="#92400e" />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.adminBannerTitle}>
              {pendingUsersCount}{" "}
              {pendingUsersCount === 1
                ? "cadastro aguardando aprovação"
                : "cadastros aguardando aprovação"}
            </Text>
            <Text style={styles.adminBannerSub}>Toque aqui para liberar ou recusar acessos</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#92400e" />
        </Pressable>
      ) : null}

      <MonthSelectorBar yearMonth={yearMonth} onChange={setYearMonth} />

      {/* Fintech Hero Balance Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroDecor} />
        <View style={styles.heroTopRow}>
          <Text style={styles.heroLabel}>Saldo Livre Após Reserva</Text>
          <View style={styles.monthTag}>
            <Text style={styles.monthTagText}>{formatYearMonthSlash(yearMonth)}</Text>
          </View>
        </View>
        <Text
          style={[
            styles.heroValue,
            summary.balanceAfterReserve < 0 ? { color: "#fda4af" } : null,
          ]}
        >
          {money(summary.balanceAfterReserve)}
        </Text>

        <View style={styles.heroStatsRow}>
          <View style={styles.heroStatPill}>
            <View style={styles.heroStatHead}>
              <Ionicons name="arrow-up-circle" size={14} color="#6ee7b7" />
              <Text style={styles.heroStatLabel}>Receitas</Text>
            </View>
            <Text style={styles.heroStatIncome} numberOfLines={1}>
              {money(summary.totalIncome)}
            </Text>
          </View>

          <View style={styles.heroStatPill}>
            <View style={styles.heroStatHead}>
              <Ionicons name="arrow-down-circle" size={14} color="#fda4af" />
              <Text style={styles.heroStatLabel}>Despesas</Text>
            </View>
            <Text style={styles.heroStatExpense} numberOfLines={1}>
              {money(summary.totalExpense)}
            </Text>
          </View>

          <View style={styles.heroStatPill}>
            <View style={styles.heroStatHead}>
              <Ionicons name="shield-checkmark" size={14} color="#7dd3fc" />
              <Text style={styles.heroStatLabel}>Aportes</Text>
            </View>
            <Text style={styles.heroStatSave} numberOfLines={1}>
              {money(summary.totalSaved)}
            </Text>
          </View>
        </View>
      </View>

      {/* Tactile Quick Actions Row */}
      <View style={styles.quickRow}>
        {[
          {
            label: "Lançar",
            icon: "add-circle" as const,
            bg: COLORS.primaryLight,
            fg: COLORS.primary,
            onPress: () => router.push("/(tabs)/lancamentos"),
          },
          {
            label: "Cartões",
            icon: "card" as const,
            bg: "#eef2ff",
            fg: "#4338ca",
            onPress: () => router.push("/(tabs)/cartoes"),
          },
          {
            label: "Reserva",
            icon: "shield-checkmark" as const,
            bg: "#ecfeff",
            fg: "#0e7490",
            onPress: () => router.push("/(tabs)/reserva"),
          },
          {
            label: "Metas",
            icon: "options" as const,
            bg: "#fef3c7",
            fg: "#b45309",
            onPress: () => router.push("/metas"),
          },
        ].map((action) => (
          <Pressable
            key={action.label}
            onPress={action.onPress}
            style={({ pressed }) => [styles.quickItem, pressed ? { opacity: 0.75 } : null]}
          >
            <View style={[styles.quickCircle, { backgroundColor: action.bg }]}>
              <Ionicons name={action.icon} size={22} color={action.fg} />
            </View>
            <Text style={styles.quickLabel}>{action.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* RN03 Demo Banner */}
      {dashboard.hasDemoDataActive ? (
        <View style={styles.demoBanner}>
          <Ionicons name="sparkles" size={18} color={COLORS.warning} />
          <View style={styles.demoTextWrap}>
            <Text style={styles.demoTitle}>Modo demonstração ativo</Text>
            <Text style={styles.demoDesc}>
              Ao lançar seus dados reais ou limpar, os exemplos saem automaticamente.
            </Text>
          </View>
          <Pressable onPress={handleClearDemo} style={styles.clearDemoBtn}>
            <Text style={styles.clearDemoText}>Limpar</Text>
          </Pressable>
        </View>
      ) : null}

      {/* RF07.3 + RN04 Alerts */}
      {alerts.length > 0 ? (
        <View style={styles.alertBanner}>
          <View style={styles.alertTitleRow}>
            <Ionicons name="warning" size={18} color={COLORS.expense} />
            <Text style={styles.alertTitle}>
              {alerts.length}{" "}
              {alerts.length === 1
                ? "categoria exige atenção no orçamento"
                : "categorias exigem atenção no orçamento"}
            </Text>
          </View>
          {alerts.map((a) => (
            <Text key={a.categoryId} style={styles.alertItem}>
              • {a.categoryName}: {formatPctBR(a.consumedPct)} ({money(a.realizedAmount)} de{" "}
              {money(a.targetAmount)})
            </Text>
          ))}
        </View>
      ) : null}

      {/* Secondary KPIs */}
      <View style={styles.kpiRow}>
        <Card style={styles.kpiHalf}>
          <View style={styles.kpiIconRow}>
            <Text style={styles.kpiLabel}>% Poupado</Text>
            <Ionicons
              name={summary.savingsRateDeltaPts >= 0 ? "trending-up" : "trending-down"}
              size={16}
              color={summary.savingsRateDeltaPts >= 0 ? COLORS.income : COLORS.warning}
            />
          </View>
          <Text style={styles.kpiBig}>{formatPctBR(summary.savingsRatePct)}</Text>
          <Text style={styles.kpiSub}>
            {summary.savingsRateDeltaPts >= 0 ? "+" : ""}
            {summary.savingsRateDeltaPts.toFixed(1).replace(".", ",")} p.p. vs anterior
          </Text>
        </Card>
        <Card style={styles.kpiHalf}>
          <View style={styles.kpiIconRow}>
            <Text style={styles.kpiLabel}>Disponível</Text>
            <Ionicons name="wallet-outline" size={16} color={COLORS.primary} />
          </View>
          <Text
            style={[
              styles.kpiBig,
              {
                color: summary.remainingBudgetToSpend >= 0 ? COLORS.primary : COLORS.expense,
              },
            ]}
          >
            {money(summary.remainingBudgetToSpend)}
          </Text>
          <Text style={styles.kpiSub}>Teto: {money(summary.totalExpenseBudget)}</Text>
        </Card>
      </View>

      {/* Fixas vs Variáveis (RF07.4) */}
      <Card>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Fixas vs. Variáveis</Text>
          <Pressable onPress={() => router.push("/metas")}>
            <Text style={styles.linkText}>Ajustar metas</Text>
          </Pressable>
        </View>

        {[
          { label: "Despesas Fixas", item: natureComparison.fixed, color: COLORS.primary },
          { label: "Despesas Variáveis", item: natureComparison.variable, color: COLORS.info },
        ].map((row) => {
          const widthPct = Math.min(100, Math.max(0, row.item.pct));
          return (
            <View key={row.label} style={styles.natureBlock}>
              <View style={styles.natureTop}>
                <Text style={styles.natureName}>{row.label}</Text>
                <Text
                  style={[
                    styles.naturePct,
                    row.item.pct > 100 ? { color: COLORS.expense } : null,
                  ]}
                >
                  {formatPctBR(row.item.pct)}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${widthPct}%`,
                      backgroundColor: row.item.pct > 100 ? COLORS.expense : row.color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.natureSub}>
                Realizado {money(row.item.realized)} • Meta {money(row.item.target)}
              </Text>
            </View>
          );
        })}
      </Card>

      {/* Faturas dos Cartões (RF02.3) */}
      {creditCardInvoices.length > 0 ? (
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Faturas ({formatYearMonthSlash(yearMonth)})
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/cartoes")}>
              <Text style={styles.linkText}>Ver cartões</Text>
            </Pressable>
          </View>
          {creditCardInvoices.map((inv) => (
            <View key={inv.paymentMethodId} style={styles.invoiceRow}>
              <View style={styles.invoiceLeft}>
                <View style={styles.invoiceIcon}>
                  <Ionicons name="card" size={16} color={COLORS.primary} />
                </View>
                <View>
                  <Text style={styles.invoiceName}>{inv.cardName}</Text>
                  <Text style={styles.invoiceSub}>
                    Vence {formatDateBR(inv.dueDate)} • {inv.itemsCount} item(ns)
                  </Text>
                </View>
              </View>
              <Text style={styles.invoiceAmount}>{money(inv.totalAmount)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Acompanhamento por Categoria (RF07.3) */}
      <Card>
        <Text style={styles.sectionTitle}>Metas por Categoria</Text>
        <Text style={styles.sectionSub}>
          Alerta automático a partir de {formatPctBR(dashboard.warningThresholdPct)}
        </Text>

        <View style={styles.catList}>
          {categories.map((cat) => {
            const widthPct = Math.min(100, Math.max(0, cat.consumedPct));
            const barColor =
              cat.status === "ESTOUROU"
                ? COLORS.expense
                : cat.status === "ATENCAO"
                  ? COLORS.warning
                  : COLORS.income;

            return (
              <View key={cat.categoryId} style={styles.catItem}>
                <View style={styles.catTop}>
                  <View style={styles.catNameRow}>
                    <View style={[styles.dot, { backgroundColor: cat.color }]} />
                    <Text style={styles.catName}>{cat.categoryName}</Text>
                  </View>
                  <StatusBadge status={cat.status} />
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${widthPct}%`, backgroundColor: barColor },
                    ]}
                  />
                </View>

                <View style={styles.catBottom}>
                  <Text style={styles.catMetaText}>
                    {money(cat.realizedAmount)} / {money(cat.targetAmount)}
                  </Text>
                  <Text style={styles.catMetaText}>
                    Média 3m: {money(cat.avgLast3Months)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  loadingText: {
    textAlign: "center",
    marginTop: 40,
    color: COLORS.muted,
  },
  flex1: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#6ee7b7",
    fontSize: 15,
    fontWeight: "800",
  },
  headerMeta: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  greeting: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.text,
  },
  adminPill: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminPillText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#92400e",
  },
  subGreeting: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  adminBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FEF3C7",
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  adminBannerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#FDE68A",
    alignItems: "center",
    justifyContent: "center",
  },
  adminBannerTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#78350F",
  },
  adminBannerSub: {
    fontSize: 11,
    color: "#92400E",
    marginTop: 1,
  },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 26,
    padding: 20,
    overflow: "hidden",
    shadowColor: "#042F2E",
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  heroDecor: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(52,211,153,0.12)",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroLabel: {
    fontSize: 12,
    color: "#a7f3d0",
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  monthTag: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  monthTagText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#ecfdf5",
  },
  heroValue: {
    fontSize: 34,
    fontWeight: "800",
    color: "#ffffff",
    marginTop: 6,
    letterSpacing: -0.6,
  },
  heroStatsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 18,
  },
  heroStatPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.09)",
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  heroStatHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  heroStatLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#d1fae5",
  },
  heroStatIncome: {
    fontSize: 12,
    fontWeight: "800",
    color: "#86efac",
  },
  heroStatExpense: {
    fontSize: 12,
    fontWeight: "800",
    color: "#fda4af",
  },
  heroStatSave: {
    fontSize: 12,
    fontWeight: "800",
    color: "#7dd3fc",
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  quickItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.text,
  },
  demoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.warningBg,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#fde68a",
  },
  demoTextWrap: {
    flex: 1,
  },
  demoTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#92400e",
  },
  demoDesc: {
    fontSize: 11,
    color: "#92400e",
    marginTop: 2,
  },
  clearDemoBtn: {
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: "center",
    borderRadius: 10,
  },
  clearDemoText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.warning,
  },
  alertBanner: {
    backgroundColor: "#fff1f2",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "#fecdd3",
    gap: 4,
  },
  alertTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },
  alertItem: {
    fontSize: 12,
    color: COLORS.expense,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 12,
  },
  kpiHalf: {
    flex: 1,
    gap: 5,
  },
  kpiIconRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kpiLabel: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "700",
  },
  kpiBig: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.text,
  },
  kpiSub: {
    fontSize: 11,
    color: COLORS.muted,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
    marginBottom: 10,
  },
  linkText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  natureBlock: {
    marginTop: 10,
    gap: 6,
  },
  natureTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  natureName: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  naturePct: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },
  natureSub: {
    fontSize: 11,
    color: COLORS.muted,
  },
  progressTrack: {
    height: 8,
    backgroundColor: "#E2E8F0",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  invoiceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  invoiceLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  invoiceIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  invoiceName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  invoiceSub: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 1,
  },
  invoiceAmount: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
  },
  catList: {
    gap: 14,
  },
  catItem: {
    gap: 6,
  },
  catTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  catNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  catName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  catBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  catMetaText: {
    fontSize: 11,
    color: COLORS.muted,
  },
});
