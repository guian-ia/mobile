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
  const { user, yearMonth, setYearMonth, dashboard, refreshData } = useFinance();

  if (!dashboard || !user) {
    return (
      <ScreenContainer>
        <Text style={styles.loadingText}>Carregando painel mensal...</Text>
      </ScreenContainer>
    );
  }

  const { summary, natureComparison, categories, alerts, creditCardInvoices } = dashboard;

  async function handleClearDemo() {
    if (!user) return;
    await clearDemoDataMobile(user.id, true);
    await refreshData();
  }

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.greeting}>Olá, {user.name.split(" ")[0]}</Text>
          <Text style={styles.subGreeting}>
            {BUDGET_MODE_LABELS[dashboard.budgetMode]} • Renda base{" "}
            {formatBRL(dashboard.effectiveIncome)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/lancamentos")}
          style={({ pressed }) => [styles.quickAddBtn, pressed ? { opacity: 0.8 } : null]}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.quickAddText}>Lançar</Text>
        </Pressable>
      </View>

      <MonthSelectorBar yearMonth={yearMonth} onChange={setYearMonth} />

      {/* RN03 Demo Banner */}
      {dashboard.hasDemoDataActive ? (
        <View style={styles.demoBanner}>
          <View style={styles.demoTextWrap}>
            <Text style={styles.demoTitle}>Modo demonstração ativo</Text>
            <Text style={styles.demoDesc}>
              Ao registrar um gasto real ou tocar em limpar, os exemplos deixam de entrar nos
              cálculos.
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
            <Ionicons name="warning" size={18} color={COLORS.warning} />
            <Text style={styles.alertTitle}>
              {alerts.length}{" "}
              {alerts.length === 1
                ? "categoria exige atenção no orçamento"
                : "categorias exigem atenção no orçamento"}
            </Text>
          </View>
          {alerts.map((a) => (
            <Text key={a.categoryId} style={styles.alertItem}>
              • {a.categoryName}: {formatPctBR(a.consumedPct)} ({formatBRL(a.realizedAmount)} de{" "}
              {formatBRL(a.targetAmount)})
            </Text>
          ))}
        </View>
      ) : null}

      {/* Hero Balance Card */}
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>Saldo Após a Reserva</Text>
        <Text style={styles.heroValue}>{formatBRL(summary.balanceAfterReserve)}</Text>
        <View style={styles.heroStatsRow}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Receitas</Text>
            <Text style={styles.heroStatIncome}>{formatBRL(summary.totalIncome)}</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Despesas</Text>
            <Text style={styles.heroStatExpense}>{formatBRL(summary.totalExpense)}</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Aportes</Text>
            <Text style={styles.heroStatSave}>{formatBRL(summary.totalSaved)}</Text>
          </View>
        </View>
      </View>

      {/* Secondary KPIs */}
      <View style={styles.kpiRow}>
        <Card style={styles.kpiHalf}>
          <Text style={styles.kpiLabel}>% Renda Poupada</Text>
          <Text style={styles.kpiBig}>{formatPctBR(summary.savingsRatePct)}</Text>
          <Text style={styles.kpiSub}>
            {summary.savingsRateDeltaPts >= 0 ? "+" : ""}
            {summary.savingsRateDeltaPts.toFixed(1).replace(".", ",")} p.p. vs anterior
          </Text>
        </Card>
        <Card style={styles.kpiHalf}>
          <Text style={styles.kpiLabel}>Limite Disponível</Text>
          <Text
            style={[
              styles.kpiBig,
              {
                color: summary.remainingBudgetToSpend >= 0 ? COLORS.primary : COLORS.expense,
              },
            ]}
          >
            {formatBRL(summary.remainingBudgetToSpend)}
          </Text>
          <Text style={styles.kpiSub}>Meta: {formatBRL(summary.totalExpenseBudget)}</Text>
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
                <Text style={styles.naturePct}>{formatPctBR(row.item.pct)}</Text>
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
                Realizado {formatBRL(row.item.realized)} • Meta {formatBRL(row.item.target)}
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
              <View>
                <Text style={styles.invoiceName}>{inv.cardName}</Text>
                <Text style={styles.invoiceSub}>
                  Vence {formatDateBR(inv.dueDate)} • {inv.itemsCount} item(ns)
                </Text>
              </View>
              <Text style={styles.invoiceAmount}>{formatBRL(inv.totalAmount)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Acompanhamento por Categoria (RF07.3) */}
      <Card>
        <Text style={styles.sectionTitle}>Metas por Categoria</Text>
        <Text style={styles.sectionSub}>
          Limite de alerta configurado em {formatPctBR(dashboard.warningThresholdPct)}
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
                    {formatBRL(cat.realizedAmount)} / {formatBRL(cat.targetAmount)}
                  </Text>
                  <Text style={styles.catMetaText}>
                    Média 3m: {formatBRL(cat.avgLast3Months)}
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
  },
  subGreeting: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  quickAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  quickAddText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
  },
  demoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.warningBg,
    borderRadius: 14,
    padding: 12,
  },
  demoTextWrap: {
    flex: 1,
  },
  demoTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.warning,
  },
  demoDesc: {
    fontSize: 11,
    color: "#92400e",
    marginTop: 2,
  },
  clearDemoBtn: {
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    minHeight: 38,
    justifyContent: "center",
    borderRadius: 10,
  },
  clearDemoText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.warning,
  },
  alertBanner: {
    backgroundColor: "#fff1f2",
    borderRadius: 14,
    padding: 12,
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
    fontWeight: "700",
    color: COLORS.text,
  },
  alertItem: {
    fontSize: 12,
    color: COLORS.expense,
  },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    padding: 18,
  },
  heroLabel: {
    fontSize: 12,
    color: "#99f6e4",
    fontWeight: "600",
  },
  heroValue: {
    fontSize: 30,
    fontWeight: "800",
    color: "#ffffff",
    marginTop: 4,
  },
  heroStatsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
  },
  heroStat: {
    gap: 2,
  },
  heroStatLabel: {
    fontSize: 11,
    color: "#ccfbf1",
  },
  heroStatIncome: {
    fontSize: 13,
    fontWeight: "700",
    color: "#86efac",
  },
  heroStatExpense: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fda4af",
  },
  heroStatSave: {
    fontSize: 13,
    fontWeight: "700",
    color: "#7dd3fc",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 12,
  },
  kpiHalf: {
    flex: 1,
    gap: 4,
  },
  kpiLabel: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "600",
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
    fontWeight: "700",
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
    gap: 5,
  },
  natureTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  natureName: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  naturePct: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  natureSub: {
    fontSize: 11,
    color: COLORS.muted,
  },
  progressTrack: {
    height: 8,
    backgroundColor: "#e2e8f0",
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
  invoiceName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  invoiceSub: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 2,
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
