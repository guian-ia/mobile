import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { deleteLocalInstallment, saveLocalInstallment } from "../src/db/local-db";
import { useFinance } from "../src/context/FinanceContext";
import {
  BottomSheetModal,
  Card,
  COLORS,
  PrimaryButton,
  ScreenContainer,
} from "../src/components/ui";
import { formatDateBR, formatYearMonthSlash, toIsoDateString } from "../src/lib/date";
import { formatBRL } from "../src/lib/money";

export default function ParcelamentosMobileScreen() {
  const { user, categories, paymentMethods, installmentContracts, refreshData } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [contractName, setContractName] = useState("");
  const [installmentAmount, setInstallmentAmount] = useState("");
  const [totalInstallments, setTotalInstallments] = useState("10");
  const [paidInitial, setPaidInitial] = useState("0");
  const [referenceDate, setReferenceDate] = useState(() => toIsoDateString(new Date()));
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const totalDebt = installmentContracts.reduce((acc, c) => acc + c.remainingBalance, 0);

  function openNew() {
    setContractName("");
    setInstallmentAmount("");
    setTotalInstallments("10");
    setPaidInitial("0");
    setReferenceDate(toIsoDateString(new Date()));
    setCategoryId(categories.find((c) => c.type === "EXPENSE" && c.active)?.id ?? "");
    setPaymentMethodId(
      paymentMethods.find((p) => p.isCreditCard && p.active)?.id ??
        paymentMethods.find((p) => p.active)?.id ??
        ""
    );
    setError(null);
    setModalOpen(true);
  }

  async function handleSave() {
    if (!user) return;
    const amt = Number(installmentAmount.replace(",", "."));
    const total = Number(totalInstallments);
    const paid = Number(paidInitial) || 0;

    if (!contractName.trim() || !categoryId || !paymentMethodId || amt <= 0 || total < 2) {
      setError("Preencha nome, valor da parcela, mínimo 2 parcelas e forma de pagamento.");
      return;
    }

    await saveLocalInstallment(user.id, {
      contractName,
      categoryId,
      paymentMethodId,
      installmentAmount: amt,
      totalInstallments: total,
      paidInstallmentsInitial: Math.min(total, Math.max(0, paid)),
      referenceDate,
    });
    setModalOpen(false);
    await refreshData();
  }

  return (
    <ScreenContainer>
      <Card style={styles.debtCard}>
        <Text style={styles.debtLabel}>Saldo Devedor Total</Text>
        <Text style={styles.debtVal}>{formatBRL(totalDebt)}</Text>
      </Card>

      <PrimaryButton label="+ Novo Parcelamento / Financiamento" onPress={openNew} />

      {installmentContracts.map((c) => {
        const pct = Math.round((c.paidCount / c.totalInstallments) * 100);
        return (
          <Card key={c.id}>
            <View style={styles.topRow}>
              <View style={styles.flex1}>
                <Text style={styles.name}>{c.contractName}</Text>
                <Text style={styles.meta}>
                  {c.categoryName} • {c.paymentMethodName} • 1ª em{" "}
                  {formatYearMonthSlash(c.firstCompetenceYearMonth)}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  if (!user) return;
                  Alert.alert("Excluir parcelamento", "Deseja remover este contrato?", [
                    { text: "Cancelar", style: "cancel" },
                    {
                      text: "Excluir",
                      style: "destructive",
                      onPress: async () => {
                        await deleteLocalInstallment(user.id, c.id);
                        await refreshData();
                      },
                    },
                  ]);
                }}
                style={styles.hit}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.muted} />
              </Pressable>
            </View>

            <View style={styles.progressWrap}>
              <View style={styles.rowBetween}>
                <Text style={styles.meta}>
                  Pagas: {c.paidCount}/{c.totalInstallments} (restam {c.remainingCount})
                </Text>
                <Text style={styles.pct}>{pct}%</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>
            </View>

            <View style={styles.statsGrid}>
              <View>
                <Text style={styles.statLbl}>Parcela</Text>
                <Text style={styles.statVal}>{formatBRL(c.installmentAmount)}</Text>
              </View>
              <View>
                <Text style={styles.statLbl}>Saldo Devedor</Text>
                <Text style={[styles.statVal, { color: COLORS.expense }]}>
                  {formatBRL(c.remainingBalance)}
                </Text>
              </View>
              <View>
                <Text style={styles.statLbl}>Próxima</Text>
                <Text style={styles.statVal}>{c.nextInstallmentLabel ?? "Quitado"}</Text>
              </View>
              <View>
                <Text style={styles.statLbl}>Quitação</Text>
                <Text style={styles.statVal}>{formatDateBR(c.payoffDate)}</Text>
              </View>
            </View>
          </Card>
        );
      })}

      <BottomSheetModal
        visible={modalOpen}
        title="Novo Parcelamento"
        onClose={() => setModalOpen(false)}
      >
        {error ? <Text style={styles.err}>{error}</Text> : null}
        <Text style={styles.label}>Nome da compra / contrato *</Text>
        <TextInput
          value={contractName}
          onChangeText={setContractName}
          placeholder="Ex: Notebook, Geladeira..."
          style={styles.input}
        />

        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Parcela (R$) *</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={installmentAmount}
              onChangeText={setInstallmentAmount}
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Nº Parcelas *</Text>
            <TextInput
              keyboardType="number-pad"
              value={totalInstallments}
              onChangeText={setTotalInstallments}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Já pagas</Text>
            <TextInput
              keyboardType="number-pad"
              value={paidInitial}
              onChangeText={setPaidInitial}
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Data compra / 1º venc.</Text>
            <TextInput value={referenceDate} onChangeText={setReferenceDate} style={styles.input} />
          </View>
        </View>

        <Text style={styles.label}>Categoria *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {categories
            .filter((c) => c.type === "EXPENSE" && c.active)
            .map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setCategoryId(c.id)}
                style={[styles.pill, categoryId === c.id ? styles.pillActive : null]}
              >
                <Text style={[styles.pillText, categoryId === c.id ? styles.pillTextActive : null]}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
        </ScrollView>

        <Text style={styles.label}>Forma de Pagamento *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {paymentMethods
            .filter((p) => p.active)
            .map((p) => (
              <Pressable
                key={p.id}
                onPress={() => setPaymentMethodId(p.id)}
                style={[styles.pill, paymentMethodId === p.id ? styles.pillActive : null]}
              >
                <Text
                  style={[
                    styles.pillText,
                    paymentMethodId === p.id ? styles.pillTextActive : null,
                  ]}
                >
                  {p.name}
                </Text>
              </Pressable>
            ))}
        </ScrollView>

        <PrimaryButton label="Salvar Contrato" onPress={handleSave} />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  debtCard: { backgroundColor: "#fff1f2", borderColor: "#fecdd3" },
  debtLabel: { fontSize: 12, color: COLORS.expense, fontWeight: "600" },
  debtVal: { fontSize: 26, fontWeight: "800", color: COLORS.expense, marginTop: 2 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  flex1: { flex: 1 },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  hit: { minWidth: 38, minHeight: 38, alignItems: "center", justifyContent: "center" },
  progressWrap: { marginTop: 12, gap: 5 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  pct: { fontSize: 12, fontWeight: "700", color: COLORS.primary },
  track: { height: 8, backgroundColor: "#e2e8f0", borderRadius: 999, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: COLORS.primary, borderRadius: 999 },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    gap: 10,
  },
  statLbl: { fontSize: 11, color: COLORS.muted },
  statVal: { fontSize: 13, fontWeight: "700", color: COLORS.text, marginTop: 2 },
  err: { color: COLORS.expense, fontSize: 13, fontWeight: "600" },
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
  row2: { flexDirection: "row", gap: 10 },
  pills: { gap: 8, paddingVertical: 2 },
  pill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  pillTextActive: { color: "#fff" },
});
