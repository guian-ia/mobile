import React, { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { updateLocalSettings, upsertLocalBudgetOverride } from "../src/db/local-db";
import { useFinance } from "../src/context/FinanceContext";
import {
  Card,
  COLORS,
  MonthSelectorBar,
  PrimaryButton,
  ScreenContainer,
  StatusBadge,
} from "../src/components/ui";
import { formatBRL, formatPctBR } from "../src/lib/money";
import type { BudgetMode, SavingsGoalType } from "../src/lib/types";

export default function MetasMobileScreen() {
  const { user, yearMonth, setYearMonth, settings, dashboard, refreshData } = useFinance();

  const [income, setIncome] = useState("0");
  const [savingsGoal, setSavingsGoal] = useState("15");
  const [goalType, setGoalType] = useState<SavingsGoalType>("PERCENT");
  const [budgetMode, setBudgetMode] = useState<BudgetMode>("BILLS_FIRST");
  const [warningPct, setWarningPct] = useState("85");
  const [overridesMap, setOverridesMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (settings) {
      setIncome(String(settings.monthlyIncomeEstimate));
      setSavingsGoal(String(settings.monthlySavingsGoal));
      setGoalType(settings.savingsGoalType);
      setBudgetMode(settings.budgetMode);
      setWarningPct(String(Math.round(Number(settings.warningThresholdPct) * 100)));
    }
  }, [settings]);

  useEffect(() => {
    if (dashboard) {
      const m: Record<string, string> = {};
      for (const c of dashboard.categories) {
        m[c.categoryId] = c.targetAmount.toFixed(2);
      }
      setOverridesMap(m);
    }
  }, [dashboard]);

  if (!dashboard || !user) return null;

  async function saveGlobal() {
    if (!user) return;
    await updateLocalSettings(user.id, {
      monthlyIncomeEstimate: Number(income.replace(",", ".")) || 0,
      monthlySavingsGoal: Number(savingsGoal.replace(",", ".")) || 0,
      savingsGoalType: goalType,
      budgetMode,
      warningThresholdPct: Math.min(1, Math.max(0.1, (Number(warningPct) || 85) / 100)),
    });
    await refreshData();
    Alert.alert("Salvo", "Parâmetros do orçamento atualizados!");
  }

  return (
    <ScreenContainer>
      <MonthSelectorBar yearMonth={yearMonth} onChange={setYearMonth} />

      <Card>
        <Text style={styles.secTitle}>Motor de Orçamento (RF03 / RN04)</Text>
        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Renda Estimada (R$)</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={income}
              onChangeText={setIncome}
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Alerta Atenção (%)</Text>
            <TextInput
              keyboardType="number-pad"
              value={warningPct}
              onChangeText={setWarningPct}
              style={styles.input}
            />
          </View>
        </View>

        <View style={[styles.row2, { marginTop: 10 }]}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Meta Economia</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={savingsGoal}
              onChangeText={setSavingsGoal}
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Tipo</Text>
            <View style={styles.seg}>
              <Pressable
                onPress={() => setGoalType("PERCENT")}
                style={[styles.segBtn, goalType === "PERCENT" ? styles.segActive : null]}
              >
                <Text style={goalType === "PERCENT" ? styles.segTxtAct : styles.segTxt}>%</Text>
              </Pressable>
              <Pressable
                onPress={() => setGoalType("FIXED")}
                style={[styles.segBtn, goalType === "FIXED" ? styles.segActive : null]}
              >
                <Text style={goalType === "FIXED" ? styles.segTxtAct : styles.segTxt}>R$</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={[styles.row2, { marginTop: 10, marginBottom: 12 }]}>
          <Pressable
            onPress={() => setBudgetMode("BILLS_FIRST")}
            style={[styles.modeBtn, budgetMode === "BILLS_FIRST" ? styles.modeActive : null]}
          >
            <Text style={styles.modeTxt}>Contas primeiro</Text>
          </Pressable>
          <Pressable
            onPress={() => setBudgetMode("SAVINGS_FIRST")}
            style={[styles.modeBtn, budgetMode === "SAVINGS_FIRST" ? styles.modeActive : null]}
          >
            <Text style={styles.modeTxt}>Reserva primeiro</Text>
          </Pressable>
        </View>

        <PrimaryButton label="Salvar Parâmetros Globais" onPress={saveGlobal} />
      </Card>

      <Card>
        <Text style={styles.secTitle}>Metas Mensais por Categoria</Text>
        <Text style={styles.sub}>
          Sobrescreva manualmente a meta deste mês ou restaure o peso padrão.
        </Text>

        {dashboard.categories.map((c) => (
          <View key={c.categoryId} style={styles.catRow}>
            <View style={styles.rowBetween}>
              <Text style={styles.catName}>
                {c.categoryName} ({c.defaultWeightPct}%)
              </Text>
              <StatusBadge status={c.status} />
            </View>
            <Text style={styles.sub}>
              Realizado: {formatBRL(c.realizedAmount)} ({formatPctBR(c.consumedPct)})
            </Text>

            <View style={styles.overrideRow}>
              <TextInput
                keyboardType="decimal-pad"
                value={overridesMap[c.categoryId] ?? ""}
                onChangeText={(v) => setOverridesMap((p) => ({ ...p, [c.categoryId]: v }))}
                style={[styles.input, styles.flex1]}
              />
              <Pressable
                onPress={async () => {
                  const num = Number((overridesMap[c.categoryId] ?? "0").replace(",", "."));
                  if (Number.isFinite(num) && num >= 0) {
                    await upsertLocalBudgetOverride(user.id, c.categoryId, yearMonth, num);
                    await refreshData();
                  }
                }}
                style={styles.applyBtn}
              >
                <Text style={styles.applyTxt}>Aplicar</Text>
              </Pressable>
              {c.isOverridden ? (
                <Pressable
                  onPress={async () => {
                    await upsertLocalBudgetOverride(user.id, c.categoryId, yearMonth, null);
                    await refreshData();
                  }}
                  style={styles.resetBtn}
                >
                  <Text style={styles.resetTxt}>Auto</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  secTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  sub: { fontSize: 12, color: COLORS.muted },
  row2: { flexDirection: "row", gap: 10 },
  flex1: { flex: 1 },
  label: { fontSize: 12, fontWeight: "700", color: COLORS.text, marginBottom: 4 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.text,
  },
  seg: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: "hidden",
    minHeight: 46,
  },
  segBtn: { flex: 1, alignItems: "center", justifyContent: "center" },
  segActive: { backgroundColor: COLORS.primary },
  segTxt: { fontWeight: "700", color: COLORS.muted },
  segTxtAct: { fontWeight: "700", color: "#fff" },
  modeBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  modeActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  modeTxt: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  catRow: {
    paddingTop: 14,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    gap: 6,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  catName: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  overrideRow: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 4 },
  applyBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    justifyContent: "center",
  },
  applyTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },
  resetBtn: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    justifyContent: "center",
  },
  resetTxt: { color: COLORS.muted, fontWeight: "700", fontSize: 12 },
});
