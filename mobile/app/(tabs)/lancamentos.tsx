import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { deleteLocalTransaction, saveLocalTransaction } from "../../src/db/local-db";
import { useFinance } from "../../src/context/FinanceContext";
import {
  BottomSheetModal,
  COLORS,
  PrimaryButton,
  ScreenContainer,
  TypeBadge,
} from "../../src/components/ui";
import { formatDateBR, formatYearMonthSlash, toIsoDateString } from "../../src/lib/date";
import { calculateCreditCardCompetence } from "../../src/lib/finance-engine";
import { formatBRL } from "../../src/lib/money";
import type { CategoryType } from "../../src/lib/types";

interface EnrichedTx {
  id: string;
  description: string;
  amount: number;
  transactionDate: string;
  competenceYearMonth: number;
  notes: string | null;
  categoryId: string;
  categoryName: string;
  categoryType: CategoryType;
  paymentMethodId: string;
  paymentMethodName: string;
}

const TransactionRow = React.memo(function TransactionRow({
  item,
  onEdit,
  onDelete,
}: {
  item: EnrichedTx;
  onEdit: (item: EnrichedTx) => void;
  onDelete: (id: string) => void;
}) {
  const amtColor =
    item.categoryType === "INCOME"
      ? COLORS.income
      : item.categoryType === "EXPENSE"
        ? COLORS.expense
        : COLORS.primary;

  return (
    <Pressable
      onPress={() => onEdit(item)}
      style={({ pressed }) => [styles.txCard, pressed ? { opacity: 0.85 } : null]}
    >
      <View style={styles.txLeft}>
        <View style={styles.txTitleRow}>
          <Text style={styles.txDesc} numberOfLines={1}>
            {item.description}
          </Text>
          <TypeBadge type={item.categoryType} />
        </View>
        <Text style={styles.txMeta}>
          {formatDateBR(item.transactionDate)} • {item.categoryName} • {item.paymentMethodName} (
          {formatYearMonthSlash(item.competenceYearMonth)})
        </Text>
      </View>

      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color: amtColor }]}>{formatBRL(item.amount)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Excluir lançamento"
          onPress={() => onDelete(item.id)}
          style={styles.deleteHit}
        >
          <Ionicons name="trash-outline" size={18} color={COLORS.muted} />
        </Pressable>
      </View>
    </Pressable>
  );
});

export default function LancamentosMobileScreen() {
  const { user, categories, paymentMethods, transactions, refreshData } = useFinance();

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"" | CategoryType>("");

  // Modal Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [txDate, setTxDate] = useState(() => toIsoDateString(new Date()));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeCategories = useMemo(() => categories.filter((c) => c.active), [categories]);
  const activePms = useMemo(() => paymentMethods.filter((p) => p.active), [paymentMethods]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const pmMap = useMemo(() => new Map(paymentMethods.map((p) => [p.id, p])), [paymentMethods]);

  const enriched = useMemo<EnrichedTx[]>(() => {
    const q = search.trim().toLowerCase();
    const list: EnrichedTx[] = [];
    for (const t of transactions) {
      const cat = catMap.get(t.categoryId);
      const pm = pmMap.get(t.paymentMethodId);
      if (!cat || !pm) continue;
      if (filterType && cat.type !== filterType) continue;
      if (
        q &&
        !t.description.toLowerCase().includes(q) &&
        !cat.name.toLowerCase().includes(q)
      ) {
        continue;
      }
      list.push({
        id: t.id,
        description: t.description,
        amount: Number(t.amount),
        transactionDate: String(t.transactionDate),
        competenceYearMonth: t.competenceYearMonth,
        notes: t.notes,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryType: cat.type,
        paymentMethodId: pm.id,
        paymentMethodName: pm.name,
      });
    }
    return list;
  }, [transactions, catMap, pmMap, filterType, search]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const i of enriched) {
      if (i.categoryType === "INCOME") inc += i.amount;
      if (i.categoryType === "EXPENSE") exp += i.amount;
    }
    return { inc, exp, count: enriched.length };
  }, [enriched]);

  const openNew = useCallback(() => {
    setEditingId(null);
    setTxDate(toIsoDateString(new Date()));
    setDescription("");
    setAmount("");
    setCategoryId(activeCategories.find((c) => c.type === "EXPENSE")?.id ?? "");
    setPaymentMethodId(activePms[0]?.id ?? "");
    setNotes("");
    setFormError(null);
    setModalOpen(true);
  }, [activeCategories, activePms]);

  const openEdit = useCallback((item: EnrichedTx) => {
    setEditingId(item.id);
    setTxDate(item.transactionDate);
    setDescription(item.description);
    setAmount(String(item.amount));
    setCategoryId(item.categoryId);
    setPaymentMethodId(item.paymentMethodId);
    setNotes(item.notes ?? "");
    setFormError(null);
    setModalOpen(true);
  }, []);

  const handleDelete = useCallback(
    (id: string) => {
      if (!user) return;
      Alert.alert("Excluir lançamento", "Deseja apagar este registro?", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            await deleteLocalTransaction(user.id, id);
            await refreshData();
          },
        },
      ]);
    },
    [user, refreshData]
  );

  const renderItem = useCallback(
    ({ item }: { item: EnrichedTx }) => (
      <TransactionRow item={item} onEdit={openEdit} onDelete={handleDelete} />
    ),
    [openEdit, handleDelete]
  );

  const keyExtractor = useCallback((item: EnrichedTx) => item.id, []);

  const selectedCat = catMap.get(categoryId);
  const selectedPm = pmMap.get(paymentMethodId);
  const competencePreview = useMemo(() => {
    if (!txDate || !selectedPm) return null;
    try {
      return calculateCreditCardCompetence(txDate, selectedPm);
    } catch {
      return null;
    }
  }, [txDate, selectedPm]);

  async function handleSave() {
    if (!user) return;
    const numAmt = Number(amount.replace(",", "."));
    if (!txDate || !/^\d{4}-\d{2}-\d{2}$/.test(txDate)) {
      setFormError("Informe a data no formato AAAA-MM-DD.");
      return;
    }
    if (!description.trim()) {
      setFormError("Informe uma descrição.");
      return;
    }
    if (!categoryId) {
      setFormError("Selecione uma categoria.");
      return;
    }
    if (!paymentMethodId) {
      setFormError("Selecione uma forma de pagamento.");
      return;
    }
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setFormError("Informe um valor válido maior que zero.");
      return;
    }

    setSaving(true);
    try {
      await saveLocalTransaction(user.id, {
        id: editingId ?? undefined,
        categoryId,
        paymentMethodId,
        description,
        amount: numAmt,
        transactionDate: txDate,
        notes,
      });
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.topSection}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Lançamentos Diários</Text>
          <Pressable onPress={openNew} style={styles.newBtn}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.newBtnText}>Novo</Text>
          </Pressable>
        </View>

        {/* Totals Strip */}
        <View style={styles.totalsRow}>
          <View style={styles.totalChip}>
            <Text style={styles.totalLabel}>Receitas</Text>
            <Text style={[styles.totalVal, { color: COLORS.income }]}>
              {formatBRL(totals.inc)}
            </Text>
          </View>
          <View style={styles.totalChip}>
            <Text style={styles.totalLabel}>Despesas</Text>
            <Text style={[styles.totalVal, { color: COLORS.expense }]}>
              {formatBRL(totals.exp)}
            </Text>
          </View>
          <View style={styles.totalChip}>
            <Text style={styles.totalLabel}>Itens</Text>
            <Text style={styles.totalVal}>{totals.count}</Text>
          </View>
        </View>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por descrição ou categoria..."
          style={styles.searchInput}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {(
            [
              { key: "", label: "Todos" },
              { key: "EXPENSE", label: "Despesas" },
              { key: "INCOME", label: "Receitas" },
              { key: "SAVE", label: "Guardar" },
              { key: "WITHDRAW", label: "Retirar" },
            ] as const
          ).map((f) => (
            <Pressable
              key={f.key || "ALL"}
              onPress={() => setFilterType(f.key)}
              style={[
                styles.filterChip,
                filterType === f.key ? styles.filterChipActive : null,
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  filterType === f.key ? styles.filterChipTextActive : null,
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={enriched}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Nenhum lançamento avulso</Text>
            <Text style={styles.emptySub}>
              Toque em &quot;+ Novo&quot; para registrar uma despesa, receita ou aporte.
            </Text>
          </View>
        }
      />

      <BottomSheetModal
        visible={modalOpen}
        title={editingId ? "Editar Lançamento" : "Novo Lançamento"}
        onClose={() => setModalOpen(false)}
      >
        {formError ? (
          <View style={styles.errBox}>
            <Text style={styles.errText}>{formError}</Text>
          </View>
        ) : null}

        <View style={styles.row2}>
          <View style={styles.col}>
            <Text style={styles.label}>Valor (R$) *</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              placeholder="0,00"
              style={styles.input}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Data (AAAA-MM-DD) *</Text>
            <TextInput
              value={txDate}
              onChangeText={setTxDate}
              placeholder="2026-12-01"
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Descrição *</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Ex: Mercado, Almoço, Uber..."
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <View style={styles.catLabelRow}>
            <Text style={styles.label}>Categoria *</Text>
            {selectedCat ? <TypeBadge type={selectedCat.type} /> : null}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
            {activeCategories.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setCategoryId(c.id)}
                style={[styles.pill, categoryId === c.id ? styles.pillActive : null]}
              >
                <Text
                  style={[
                    styles.pillText,
                    categoryId === c.id ? styles.pillTextActive : null,
                  ]}
                >
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Forma de Pagamento *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
            {activePms.map((p) => (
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
        </View>

        {competencePreview ? (
          <View style={styles.compBox}>
            <Text style={styles.compText}>
              Competência / Fatura: {formatYearMonthSlash(competencePreview)}
            </Text>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={styles.label}>Observação (opcional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Detalhes..."
            style={styles.input}
          />
        </View>

        <PrimaryButton
          label={saving ? "Salvando..." : editingId ? "Salvar Alterações" : "Registrar"}
          onPress={handleSave}
          disabled={saving}
        />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
    backgroundColor: COLORS.bg,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
  },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  newBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
  },
  totalsRow: {
    flexDirection: "row",
    gap: 8,
  },
  totalChip: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  totalLabel: {
    fontSize: 11,
    color: COLORS.muted,
  },
  totalVal: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    marginTop: 2,
  },
  searchInput: {
    minHeight: 44,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    minHeight: 38,
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
  },
  filterChipTextActive: {
    color: "#fff",
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  txCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  txLeft: {
    flex: 1,
    gap: 4,
  },
  txTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  txDesc: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    flexShrink: 1,
  },
  txMeta: {
    fontSize: 11,
    color: COLORS.muted,
  },
  txRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: "800",
  },
  deleteHit: {
    minWidth: 36,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
  },
  errBox: {
    backgroundColor: COLORS.expenseBg,
    padding: 12,
    borderRadius: 10,
  },
  errText: {
    color: COLORS.expense,
    fontSize: 13,
    fontWeight: "600",
  },
  row2: {
    flexDirection: "row",
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 6,
  },
  field: {
    gap: 6,
  },
  catLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  },
  pills: {
    gap: 8,
    paddingVertical: 2,
  },
  pill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  pillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  pillTextActive: {
    color: "#fff",
  },
  compBox: {
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: 10,
  },
  compText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primaryDark,
  },
});
