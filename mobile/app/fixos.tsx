import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { deleteLocalRecurring, saveLocalRecurring } from "../src/db/local-db";
import { useFinance } from "../src/context/FinanceContext";
import {
  BottomSheetModal,
  Card,
  COLORS,
  PrimaryButton,
  ScreenContainer,
  TypeBadge,
} from "../src/components/ui";
import { currentYearMonth, formatYearMonthSlash } from "../src/lib/date";
import { formatBRL } from "../src/lib/money";

export default function FixosMobileScreen() {
  const { user, categories, paymentMethods, recurringRules, refreshData } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dayOfMonth, setDayOfMonth] = useState("10");
  const [startYM, setStartYM] = useState(() => String(currentYearMonth()));
  const [endYM, setEndYM] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const pmMap = new Map(paymentMethods.map((p) => [p.id, p]));

  function openNew() {
    setEditingId(null);
    setDescription("");
    setAmount("");
    setDayOfMonth("10");
    setStartYM(String(currentYearMonth()));
    setEndYM("");
    setCategoryId(categories.find((c) => c.active)?.id ?? "");
    setPaymentMethodId(paymentMethods.find((p) => p.active)?.id ?? "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSave() {
    if (!user) return;
    const amt = Number(amount.replace(",", "."));
    const day = Number(dayOfMonth);
    const sYM = Number(startYM.replace(/[^0-9]/g, ""));
    const eYM = endYM.trim() ? Number(endYM.replace(/[^0-9]/g, "")) : null;

    if (!description.trim() || !categoryId || !paymentMethodId || amt <= 0) {
      setError("Preencha descrição, valor, categoria e pagamento.");
      return;
    }
    if (sYM < 197001 || sYM > 210012) {
      setError("Informe o início no formato AAAAMM (ex: 202601).");
      return;
    }

    await saveLocalRecurring(user.id, {
      id: editingId ?? undefined,
      categoryId,
      paymentMethodId,
      description,
      amount: amt,
      dayOfMonth: Math.max(1, Math.min(31, day || 10)),
      startYearMonth: sYM,
      endYearMonth: eYM,
    });
    setModalOpen(false);
    await refreshData();
  }

  return (
    <ScreenContainer>
      <PrimaryButton label="+ Nova Recorrência Mensal" onPress={openNew} />

      {recurringRules.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>
            Nenhuma receita ou despesa fixa cadastrada. Receitas fixas prevalecem automaticamente
            sobre a renda estimada do onboarding (RF03.4).
          </Text>
        </Card>
      ) : (
        recurringRules.map((r) => {
          const cat = catMap.get(r.categoryId);
          const pm = pmMap.get(r.paymentMethodId);
          return (
            <Card key={r.id}>
              <View style={styles.rowBetween}>
                <View style={styles.flex1}>
                  <Text style={styles.title}>{r.description}</Text>
                  <Text style={styles.sub}>
                    Dia {r.dayOfMonth} • {cat?.name ?? "—"} • {pm?.name ?? "—"}
                  </Text>
                  <Text style={styles.sub}>
                    {formatYearMonthSlash(r.startYearMonth)} →{" "}
                    {r.endYearMonth ? formatYearMonthSlash(r.endYearMonth) : "Indefinido"}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  {cat ? <TypeBadge type={cat.type} /> : null}
                  <Text style={styles.amount}>{formatBRL(r.amount)}</Text>
                  <Pressable
                    onPress={() => {
                      if (!user) return;
                      Alert.alert("Excluir recorrência", "Deseja remover esta regra fixa?", [
                        { text: "Cancelar", style: "cancel" },
                        {
                          text: "Excluir",
                          style: "destructive",
                          onPress: async () => {
                            await deleteLocalRecurring(user.id, r.id);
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
              </View>
            </Card>
          );
        })
      )}

      <BottomSheetModal
        visible={modalOpen}
        title="Recorrência Mensal (Fixo)"
        onClose={() => setModalOpen(false)}
      >
        {error ? <Text style={styles.err}>{error}</Text> : null}
        <Text style={styles.label}>Descrição *</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Ex: Salário, Aluguel, Internet"
          style={styles.input}
        />

        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Valor mensal (R$) *</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Dia (1–31) *</Text>
            <TextInput
              keyboardType="number-pad"
              value={dayOfMonth}
              onChangeText={setDayOfMonth}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Início (AAAAMM) *</Text>
            <TextInput
              keyboardType="number-pad"
              value={startYM}
              onChangeText={setStartYM}
              placeholder="202601"
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Término (opcional)</Text>
            <TextInput
              keyboardType="number-pad"
              value={endYM}
              onChangeText={setEndYM}
              placeholder="Vazio = indefinido"
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.label}>Categoria *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {categories
            .filter((c) => c.active)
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

        <PrimaryButton label="Salvar Recorrência" onPress={handleSave} />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  emptyText: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  flex1: { flex: 1, gap: 4 },
  rightCol: { alignItems: "flex-end", gap: 4 },
  title: { fontSize: 15, fontWeight: "700", color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.muted },
  amount: { fontSize: 16, fontWeight: "800", color: COLORS.text },
  hit: { minWidth: 38, minHeight: 38, alignItems: "center", justifyContent: "center" },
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
