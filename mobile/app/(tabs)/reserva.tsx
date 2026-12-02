import React, { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { saveLocalTransaction, updateLocalSettings } from "../../src/db/local-db";
import { useFinance } from "../../src/context/FinanceContext";
import {
  BottomSheetModal,
  Card,
  COLORS,
  MonthSelectorBar,
  PrimaryButton,
  ScreenContainer,
  TypeBadge,
} from "../../src/components/ui";
import {
  formatDateBR,
  formatYearMonthLong,
  formatYearMonthSlash,
  toIsoDateString,
} from "../../src/lib/date";
import { formatBRL, formatPctBR } from "../../src/lib/money";

export default function ReservaMobileScreen() {
  const {
    user,
    yearMonth,
    setYearMonth,
    emergencyFund,
    categories,
    paymentMethods,
    refreshData,
    hideValues,
  } = useFinance();

  const money = (value: number) => (hideValues ? "R$ •••••" : formatBRL(value));

  const [moveType, setMoveType] = useState<"SAVE" | "WITHDRAW" | null>(null);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [date, setDate] = useState(() => toIsoDateString(new Date()));

  const [configOpen, setConfigOpen] = useState(false);
  const [initBalance, setInitBalance] = useState("0");
  const [monthsTarget, setMonthsTarget] = useState("6");

  if (!emergencyFund || !user) {
    return (
      <ScreenContainer>
        <Text style={styles.muted}>Carregando reserva...</Text>
      </ScreenContainer>
    );
  }

  function openMove(kind: "SAVE" | "WITHDRAW") {
    setMoveType(kind);
    setAmount("");
    setDesc(kind === "SAVE" ? "Aporte na Reserva" : "Resgate da Reserva");
    setDate(toIsoDateString(new Date()));
  }

  async function handleConfirmMove() {
    if (!user || !moveType) return;
    const num = Number(amount.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) return;

    const cat = categories.find((c) => c.type === moveType && c.active);
    const pm = paymentMethods.find((p) => !p.isCreditCard && p.active) ?? paymentMethods[0];
    if (!cat || !pm) return;

    await saveLocalTransaction(user.id, {
      categoryId: cat.id,
      paymentMethodId: pm.id,
      description: desc.trim() || "Reserva de Emergência",
      amount: num,
      transactionDate: date,
    });
    setMoveType(null);
    await refreshData();
  }

  async function handleSaveConfig() {
    if (!user) return;
    await updateLocalSettings(user.id, {
      initialEmergencyFund: Number(initBalance.replace(",", ".")) || 0,
      emergencyFundMonths: Math.max(1, Number(monthsTarget) || 3),
    });
    setConfigOpen(false);
    await refreshData();
  }

  const pct = Math.min(100, Math.max(0, emergencyFund.achievedPct));

  return (
    <ScreenContainer>
      <View>
        <Text style={styles.screenTitle}>Reserva de Emergência</Text>
        <Text style={styles.screenSub}>Segurança financeira baseada nos últimos 3 meses</Text>
      </View>

      <MonthSelectorBar yearMonth={yearMonth} onChange={setYearMonth} />

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroSub}>
            Saldo Acumulado • {formatYearMonthSlash(yearMonth)}
          </Text>
          <Ionicons name="shield-checkmark" size={20} color="#6ee7b7" />
        </View>
        <Text style={styles.heroBal}>{money(emergencyFund.currentBalance)}</Text>
        <Text style={styles.heroFormula}>
          Inicial {money(emergencyFund.initialBalance)} + Aportes{" "}
          {money(emergencyFund.totalSaved)} − Resgates {money(emergencyFund.totalWithdrawn)}
        </Text>

        <View style={styles.progressSection}>
          <View style={styles.rowBetween}>
            <Text style={styles.progressText}>Meta: {money(emergencyFund.idealTarget)}</Text>
            <Text style={styles.progressText}>{formatPctBR(emergencyFund.achievedPct)}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <View style={styles.flex1}>
          <PrimaryButton label="+ Guardar" onPress={() => openMove("SAVE")} />
        </View>
        <View style={styles.flex1}>
          <PrimaryButton
            label="− Retirar"
            variant="outline"
            onPress={() => openMove("WITHDRAW")}
          />
        </View>
      </View>

      {/* Metrics */}
      <View style={styles.grid2}>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Despesa Média (3m)</Text>
          <Text style={styles.val}>{money(emergencyFund.avgMonthlyExpenseLast3)}</Text>
        </Card>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Cobertura Atual</Text>
          <Text style={styles.val}>
            {emergencyFund.monthsCovered.toFixed(1).replace(".", ",")} meses
          </Text>
        </Card>
      </View>

      <View style={styles.grid2}>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Valor Faltante</Text>
          <Text style={[styles.val, { color: COLORS.expense }]}>
            {money(emergencyFund.missingAmount)}
          </Text>
        </Card>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Previsão Conclusão</Text>
          <Text style={styles.val}>
            {emergencyFund.estimatedMonthsToComplete === 0
              ? "Concluída!"
              : emergencyFund.estimatedCompletionYearMonth
                ? formatYearMonthLong(emergencyFund.estimatedCompletionYearMonth)
                : "Defina meta"}
          </Text>
        </Card>
      </View>

      <PrimaryButton
        label={`Ajustar Saldo Inicial e Cobertura (${emergencyFund.coverageMonthsTarget} meses)`}
        variant="outline"
        onPress={() => {
          setInitBalance(String(emergencyFund.initialBalance));
          setMonthsTarget(String(emergencyFund.coverageMonthsTarget));
          setConfigOpen(true);
        }}
      />

      {/* Movements */}
      <Card>
        <Text style={styles.secTitle}>Movimentações da Reserva</Text>
        {emergencyFund.movements.length === 0 ? (
          <Text style={styles.muted}>Nenhum aporte ou resgate registrado ainda.</Text>
        ) : (
          emergencyFund.movements.map((m) => (
            <View key={m.id} style={styles.movRow}>
              <View style={styles.flex1}>
                <View style={styles.movTop}>
                  <TypeBadge type={m.categoryType} />
                  <Text style={styles.movDesc}>{m.description}</Text>
                </View>
                <Text style={styles.muted}>{formatDateBR(m.transactionDate)}</Text>
              </View>
              <Text
                style={[
                  styles.movAmt,
                  { color: m.categoryType === "SAVE" ? COLORS.primary : COLORS.warning },
                ]}
              >
                {m.categoryType === "SAVE" ? "+" : "-"}
                {money(m.amount)}
              </Text>
            </View>
          ))
        )}
      </Card>

      {/* Move Modal */}
      <BottomSheetModal
        visible={moveType !== null}
        title={moveType === "SAVE" ? "Guardar na Reserva" : "Retirar da Reserva"}
        onClose={() => setMoveType(null)}
      >
        <Text style={styles.label}>Valor (R$) *</Text>
        <TextInput
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          placeholder="0,00"
          style={styles.input}
        />
        <Text style={styles.label}>Data (AAAA-MM-DD) *</Text>
        <TextInput value={date} onChangeText={setDate} style={styles.input} />
        <Text style={styles.label}>Descrição</Text>
        <TextInput value={desc} onChangeText={setDesc} style={styles.input} />
        <PrimaryButton label="Confirmar" onPress={handleConfirmMove} />
      </BottomSheetModal>

      {/* Config Modal */}
      <BottomSheetModal
        visible={configOpen}
        title="Parâmetros da Reserva"
        onClose={() => setConfigOpen(false)}
      >
        <Text style={styles.label}>Saldo inicial já acumulado (R$)</Text>
        <TextInput
          keyboardType="decimal-pad"
          value={initBalance}
          onChangeText={setInitBalance}
          style={styles.input}
        />
        <Text style={styles.label}>Meses de cobertura desejados</Text>
        <TextInput
          keyboardType="number-pad"
          value={monthsTarget}
          onChangeText={setMonthsTarget}
          style={styles.input}
        />
        <PrimaryButton label="Salvar Parâmetros" onPress={handleSaveConfig} />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  screenSub: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  hero: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 24,
    padding: 20,
    shadowColor: "#042F2E",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroSub: { fontSize: 12, color: "#a7f3d0", fontWeight: "700" },
  heroBal: { fontSize: 34, fontWeight: "800", color: "#fff", marginTop: 6 },
  heroFormula: { fontSize: 11, color: "#ccfbf1", marginTop: 4 },
  progressSection: { marginTop: 16, gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  progressText: { fontSize: 12, fontWeight: "700", color: "#fff" },
  track: {
    height: 10,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: { height: "100%", backgroundColor: "#34d399", borderRadius: 999 },
  actionRow: { flexDirection: "row", gap: 10 },
  grid2: { flexDirection: "row", gap: 12 },
  flex1: { flex: 1 },
  lbl: { fontSize: 11, color: COLORS.muted, fontWeight: "700" },
  val: { fontSize: 17, fontWeight: "800", color: COLORS.text, marginTop: 3 },
  secTitle: { fontSize: 16, fontWeight: "800", color: COLORS.text, marginBottom: 8 },
  muted: { fontSize: 12, color: COLORS.muted },
  movRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  movTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  movDesc: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  movAmt: { fontSize: 15, fontWeight: "800" },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.text,
  },
});
