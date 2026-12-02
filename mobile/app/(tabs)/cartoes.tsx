import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { saveLocalPaymentMethod } from "../../src/db/local-db";
import { useFinance } from "../../src/context/FinanceContext";
import {
  BottomSheetModal,
  Card,
  COLORS,
  MonthSelectorBar,
  PrimaryButton,
  ScreenContainer,
} from "../../src/components/ui";
import { formatDateBR, formatYearMonthSlash } from "../../src/lib/date";
import { formatBRL } from "../../src/lib/money";

export default function CartoesMobileScreen() {
  const { user, yearMonth, setYearMonth, paymentMethods, dashboard, refreshData } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [closingDay, setClosingDay] = useState("25");
  const [dueDay, setDueDay] = useState("5");
  const [error, setError] = useState<string | null>(null);

  const cards = paymentMethods.filter((p) => p.isCreditCard);
  const invoices = dashboard?.creditCardInvoices ?? [];
  const totalInvoices = invoices.reduce((acc, i) => acc + i.totalAmount, 0);

  function openNew() {
    setEditId(null);
    setName("");
    setClosingDay("25");
    setDueDay("5");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(c: (typeof cards)[number]) {
    setEditId(c.id);
    setName(c.name);
    setClosingDay(c.closingDay ? String(c.closingDay) : "");
    setDueDay(c.dueDay ? String(c.dueDay) : "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSave() {
    if (!user) return;
    if (!name.trim()) {
      setError("Informe o nome do cartão.");
      return;
    }
    const cDay = closingDay.trim() ? Math.max(1, Math.min(31, Number(closingDay))) : null;
    const dDay = dueDay.trim() ? Math.max(1, Math.min(31, Number(dueDay))) : null;

    await saveLocalPaymentMethod(user.id, {
      id: editId ?? undefined,
      name,
      isCreditCard: true,
      closingDay: cDay,
      dueDay: dDay,
      active: true,
    });
    setModalOpen(false);
    await refreshData();
  }

  return (
    <ScreenContainer>
      <View style={styles.topRow}>
        <Text style={styles.screenTitle}>Cartões e Faturas</Text>
        <Pressable onPress={openNew} style={styles.addBtn}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>Cartão</Text>
        </Pressable>
      </View>

      <MonthSelectorBar yearMonth={yearMonth} onChange={setYearMonth} />

      <View style={styles.banner}>
        <Text style={styles.bannerLabel}>
          Total Faturas em {formatYearMonthSlash(yearMonth)}
        </Text>
        <Text style={styles.bannerVal}>{formatBRL(totalInvoices)}</Text>
      </View>

      {cards.length === 0 ? (
        <Card>
          <Text style={styles.empty}>
            Cadastre seus cartões informando dia de fechamento e vencimento para cálculo automático
            de cada fatura (RN01).
          </Text>
        </Card>
      ) : (
        cards.map((card) => {
          const inv = invoices.find((i) => i.paymentMethodId === card.id);
          return (
            <Card key={card.id}>
              <View style={styles.cardHeader}>
                <View style={styles.flex1}>
                  <Text style={styles.cardName}>{card.name}</Text>
                  <Text style={styles.cardSub}>
                    {card.closingDay && card.dueDay
                      ? `Fecha dia ${card.closingDay} • Vence dia ${card.dueDay}`
                      : "Sem fechamento configurado"}
                  </Text>
                </View>
                <Pressable onPress={() => openEdit(card)} style={styles.editHit}>
                  <Ionicons name="create-outline" size={20} color={COLORS.muted} />
                </Pressable>
              </View>

              <View style={styles.invBox}>
                <Text style={styles.invLabel}>
                  Fatura {formatYearMonthSlash(yearMonth)}
                  {inv ? ` (venc. ${formatDateBR(inv.dueDate)})` : ""}
                </Text>
                <Text style={styles.invAmount}>{formatBRL(inv?.totalAmount ?? 0)}</Text>
              </View>

              {inv && inv.items.length > 0 ? (
                <View style={styles.itemsList}>
                  {inv.items.map((it) => (
                    <View key={it.id} style={styles.itemRow}>
                      <View style={styles.flex1}>
                        <Text style={styles.itemDesc}>{it.description}</Text>
                        <Text style={styles.itemSub}>
                          {formatDateBR(it.transactionDate)} • {it.categoryName}
                        </Text>
                      </View>
                      <Text style={styles.itemVal}>{formatBRL(it.amount)}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.noItems}>Sem lançamentos nesta fatura.</Text>
              )}
            </Card>
          );
        })
      )}

      <BottomSheetModal
        visible={modalOpen}
        title={editId ? "Editar Cartão" : "Novo Cartão de Crédito"}
        onClose={() => setModalOpen(false)}
      >
        {error ? <Text style={styles.err}>{error}</Text> : null}
        <Text style={styles.label}>Nome do Cartão *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ex: Nubank, Itaú Visa..."
          style={styles.input}
        />

        <View style={styles.row2}>
          <View style={styles.flex1}>
            <Text style={styles.label}>Dia Fechamento (1–31)</Text>
            <TextInput
              keyboardType="number-pad"
              value={closingDay}
              onChangeText={setClosingDay}
              style={styles.input}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.label}>Dia Vencimento (1–31)</Text>
            <TextInput
              keyboardType="number-pad"
              value={dueDay}
              onChangeText={setDueDay}
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.rnNote}>
          RN01: Compras no dia do fechamento ou após entram no próximo ciclo. Se vencimento ≤
          fechamento, o vencimento ocorre no mês seguinte.
        </Text>

        <PrimaryButton label="Salvar Cartão" onPress={handleSave} />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  screenTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  addBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  banner: {
    backgroundColor: "#0f172a",
    borderRadius: 18,
    padding: 18,
  },
  bannerLabel: { fontSize: 12, color: "#94a3b8", fontWeight: "600" },
  bannerVal: { fontSize: 28, fontWeight: "800", color: "#fff", marginTop: 4 },
  empty: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  flex1: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: "800", color: COLORS.text },
  cardSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  editHit: { minWidth: 42, minHeight: 42, alignItems: "center", justifyContent: "center" },
  invBox: {
    marginTop: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  invLabel: { fontSize: 12, color: COLORS.muted, fontWeight: "600" },
  invAmount: { fontSize: 17, fontWeight: "800", color: COLORS.text },
  itemsList: { marginTop: 10, gap: 8 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  itemDesc: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  itemSub: { fontSize: 11, color: COLORS.muted },
  itemVal: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  noItems: { fontSize: 12, color: COLORS.muted, marginTop: 10 },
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
  rnNote: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
});
