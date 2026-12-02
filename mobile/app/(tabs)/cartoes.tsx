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

const CARD_THEMES = ["#0F172A", "#064E3B", "#1E1B4B", "#3B0764"];

export default function CartoesMobileScreen() {
  const {
    user,
    yearMonth,
    setYearMonth,
    paymentMethods,
    dashboard,
    refreshData,
    hideValues,
  } = useFinance();

  const money = (value: number) => (hideValues ? "R$ •••••" : formatBRL(value));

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
        <View>
          <Text style={styles.screenTitle}>Cartões e Faturas</Text>
          <Text style={styles.screenSub}>Ciclo automático por fechamento</Text>
        </View>
        <Pressable
          onPress={openNew}
          style={({ pressed }) => [styles.addBtn, pressed ? { opacity: 0.8 } : null]}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>Cartão</Text>
        </Pressable>
      </View>

      <MonthSelectorBar yearMonth={yearMonth} onChange={setYearMonth} />

      <View style={styles.banner}>
        <View style={styles.bannerTop}>
          <Text style={styles.bannerLabel}>
            Total em Faturas • {formatYearMonthSlash(yearMonth)}
          </Text>
          <Ionicons name="card" size={20} color="#6ee7b7" />
        </View>
        <Text style={styles.bannerVal}>{money(totalInvoices)}</Text>
      </View>

      {cards.length === 0 ? (
        <Card>
          <Text style={styles.empty}>
            Cadastre seus cartões informando dia de fechamento e vencimento para cálculo automático
            de cada fatura.
          </Text>
        </Card>
      ) : (
        cards.map((card, idx) => {
          const inv = invoices.find((i) => i.paymentMethodId === card.id);
          const cardBg = CARD_THEMES[idx % CARD_THEMES.length];

          return (
            <View key={card.id} style={styles.cardBlock}>
              {/* Stylized Virtual Card Face */}
              <View style={[styles.virtualCard, { backgroundColor: cardBg }]}>
                <View style={styles.cardTopRow}>
                  <View style={styles.chipBox}>
                    <View style={styles.chipInner} />
                  </View>
                  <View style={styles.cardTopActions}>
                    <Ionicons name="wifi" size={16} color="rgba(255,255,255,0.65)" />
                    <Pressable onPress={() => openEdit(card)} style={styles.editHit}>
                      <Ionicons name="create-outline" size={18} color="#ffffff" />
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.virtualName}>{card.name}</Text>

                <View style={styles.virtualBottom}>
                  <View>
                    <Text style={styles.virtualMetaLabel}>
                      {card.closingDay && card.dueDay
                        ? `Fecha dia ${card.closingDay} • Vence dia ${card.dueDay}`
                        : "Sem fechamento configurado"}
                    </Text>
                    <Text style={styles.virtualDue}>
                      {inv
                        ? `Fatura ${formatYearMonthSlash(yearMonth)} • venc. ${formatDateBR(inv.dueDate)}`
                        : `Fatura ${formatYearMonthSlash(yearMonth)}`}
                    </Text>
                  </View>
                  <Text style={styles.virtualAmount}>{money(inv?.totalAmount ?? 0)}</Text>
                </View>
              </View>

              {/* Invoice Items */}
              <Card style={styles.itemsCard}>
                {inv && inv.items.length > 0 ? (
                  <View style={styles.itemsList}>
                    {inv.items.map((it, i) => (
                      <View
                        key={it.id}
                        style={[styles.itemRow, i === 0 ? { borderTopWidth: 0, paddingTop: 0 } : null]}
                      >
                        <View style={styles.flex1}>
                          <Text style={styles.itemDesc}>{it.description}</Text>
                          <Text style={styles.itemSub}>
                            {formatDateBR(it.transactionDate)} • {it.categoryName}
                          </Text>
                        </View>
                        <Text style={styles.itemVal}>{money(it.amount)}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.noItems}>Sem lançamentos nesta fatura.</Text>
                )}
              </Card>
            </View>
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
          Compras no dia do fechamento ou após entram no próximo ciclo. Se vencimento ≤ fechamento,
          o vencimento ocorre no mês seguinte.
        </Text>

        <PrimaryButton label="Salvar Cartão" onPress={handleSave} />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  screenTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  screenSub: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  banner: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 22,
    padding: 18,
  },
  bannerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  bannerLabel: { fontSize: 12, color: "#a7f3d0", fontWeight: "700" },
  bannerVal: { fontSize: 30, fontWeight: "800", color: "#fff", marginTop: 6 },
  empty: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  cardBlock: { gap: 8 },
  virtualCard: {
    borderRadius: 22,
    padding: 18,
    gap: 14,
    shadowColor: "#0F172A",
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  chipBox: {
    width: 36,
    height: 26,
    borderRadius: 6,
    backgroundColor: "#FCD34D",
    padding: 4,
    justifyContent: "center",
  },
  chipInner: {
    flex: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "rgba(120,53,15,0.45)",
  },
  cardTopActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  editHit: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  virtualName: { fontSize: 18, fontWeight: "800", color: "#ffffff", letterSpacing: 0.2 },
  virtualBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
  },
  virtualMetaLabel: { fontSize: 11, color: "rgba(255,255,255,0.75)", fontWeight: "600" },
  virtualDue: { fontSize: 11, color: "#a7f3d0", marginTop: 2, fontWeight: "700" },
  virtualAmount: { fontSize: 21, fontWeight: "800", color: "#ffffff" },
  itemsCard: { paddingVertical: 12 },
  flex1: { flex: 1 },
  itemsList: { gap: 8 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  itemDesc: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  itemSub: { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  itemVal: { fontSize: 13, fontWeight: "800", color: COLORS.text },
  noItems: { fontSize: 12, color: COLORS.muted, textAlign: "center", paddingVertical: 4 },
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
