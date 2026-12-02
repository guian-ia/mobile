import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { seedDemoDataMobile, updateLocalSettings } from "../db/local-db";
import { useFinance } from "../context/FinanceContext";
import { BottomSheetModal, COLORS, PrimaryButton } from "./ui";
import type { BudgetMode, SavingsGoalType } from "../lib/types";

export function OnboardingSheet() {
  const { user, settings, refreshData } = useFinance();
  const [income, setIncome] = useState("6000");
  const [savingsGoal, setSavingsGoal] = useState("15");
  const [goalType, setGoalType] = useState<SavingsGoalType>("PERCENT");
  const [budgetMode, setBudgetMode] = useState<BudgetMode>("BILLS_FIRST");
  const [initialReserve, setInitialReserve] = useState("0");
  const [busy, setBusy] = useState(false);

  const visible = Boolean(user && settings && !settings.onboardingCompleted);
  if (!visible || !user) return null;

  async function handleSave() {
    if (!user) return;
    setBusy(true);
    try {
      await updateLocalSettings(user.id, {
        monthlyIncomeEstimate: Number(income.replace(",", ".")) || 0,
        monthlySavingsGoal: Number(savingsGoal.replace(",", ".")) || 0,
        savingsGoalType: goalType,
        budgetMode,
        initialEmergencyFund: Number(initialReserve.replace(",", ".")) || 0,
        onboardingCompleted: true,
      });
      await refreshData();
    } catch (err) {
      Alert.alert("Erro", err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo() {
    if (!user) return;
    setBusy(true);
    try {
      await seedDemoDataMobile(user.id);
      await refreshData();
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheetModal
      visible={visible}
      title="Configuração Inicial (3 Passos)"
      onClose={handleSave}
    >
      <Text style={styles.subtitle}>
        Defina os 3 parâmetros base para calcular suas metas por categoria e sua reserva de
        emergência.
      </Text>

      <View style={styles.field}>
        <Text style={styles.label}>1. Renda mensal estimada (R$)</Text>
        <TextInput
          keyboardType="decimal-pad"
          value={income}
          onChangeText={setIncome}
          style={styles.input}
          placeholder="Ex: 6000"
        />
      </View>

      <View style={styles.row}>
        <View style={styles.col}>
          <Text style={styles.label}>2. Meta de economia</Text>
          <TextInput
            keyboardType="decimal-pad"
            value={savingsGoal}
            onChangeText={setSavingsGoal}
            style={styles.input}
          />
        </View>
        <View style={styles.col}>
          <Text style={styles.label}>Formato</Text>
          <View style={styles.segment}>
            <Pressable
              onPress={() => setGoalType("PERCENT")}
              style={[styles.segBtn, goalType === "PERCENT" ? styles.segActive : null]}
            >
              <Text style={[styles.segText, goalType === "PERCENT" ? styles.segTextActive : null]}>
                %
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setGoalType("FIXED")}
              style={[styles.segBtn, goalType === "FIXED" ? styles.segActive : null]}
            >
              <Text style={[styles.segText, goalType === "FIXED" ? styles.segTextActive : null]}>
                R$
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>3. Saldo inicial já guardado na reserva (R$)</Text>
        <TextInput
          keyboardType="decimal-pad"
          value={initialReserve}
          onChangeText={setInitialReserve}
          style={styles.input}
          placeholder="0"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Modo de cálculo orçamentário</Text>
        <View style={styles.modeGrid}>
          <Pressable
            onPress={() => setBudgetMode("BILLS_FIRST")}
            style={[styles.modeCard, budgetMode === "BILLS_FIRST" ? styles.modeCardActive : null]}
          >
            <Text style={styles.modeTitle}>Contas primeiro</Text>
            <Text style={styles.modeDesc}>Prioriza limites de gastos e destina a sobra.</Text>
          </Pressable>
          <Pressable
            onPress={() => setBudgetMode("SAVINGS_FIRST")}
            style={[
              styles.modeCard,
              budgetMode === "SAVINGS_FIRST" ? styles.modeCardActive : null,
            ]}
          >
            <Text style={styles.modeTitle}>Reserva primeiro</Text>
            <Text style={styles.modeDesc}>Subtrai a economia antes de dividir gastos.</Text>
          </Pressable>
        </View>
      </View>

      <PrimaryButton
        label={busy ? "Salvando..." : "Salvar e Começar"}
        onPress={handleSave}
        disabled={busy}
      />
      <PrimaryButton
        label="Explorar com dados de exemplo"
        variant="outline"
        onPress={handleDemo}
        disabled={busy}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 19,
  },
  field: {
    gap: 6,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: "#fff",
  },
  segment: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: "hidden",
    minHeight: 48,
  },
  segBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  segActive: {
    backgroundColor: COLORS.primary,
  },
  segText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.muted,
  },
  segTextActive: {
    color: "#fff",
  },
  modeGrid: {
    gap: 8,
  },
  modeCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#fff",
  },
  modeCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  modeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  modeDesc: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
});
