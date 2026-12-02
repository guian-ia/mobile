import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  clearDemoDataMobile,
  saveLocalCategory,
  saveLocalPaymentMethod,
  seedDemoDataMobile,
} from "../src/db/local-db";
import { useFinance } from "../src/context/FinanceContext";
import {
  BottomSheetModal,
  Card,
  COLORS,
  PrimaryButton,
  ScreenContainer,
  TypeBadge,
} from "../src/components/ui";
import type { CategoryType, ExpenseNature } from "../src/lib/types";
import { EXPENSE_NATURE_LABELS } from "../src/lib/types";

export default function CadastrosMobileScreen() {
  const { user, categories, paymentMethods, refreshData } = useFinance();

  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<CategoryType>("EXPENSE");
  const [catNature, setCatNature] = useState<ExpenseNature>("VARIABLE");
  const [catWeight, setCatWeight] = useState("5");

  const [pmOpen, setPmOpen] = useState(false);
  const [pmName, setPmName] = useState("");

  if (!user) return null;

  const cashMethods = paymentMethods.filter((p) => !p.isCreditCard);

  return (
    <ScreenContainer>
      <View style={styles.row2}>
        <View style={styles.flex1}>
          <PrimaryButton label="+ Categoria" onPress={() => setCatOpen(true)} />
        </View>
        <View style={styles.flex1}>
          <PrimaryButton
            label="+ Meio à Vista"
            variant="outline"
            onPress={() => setPmOpen(true)}
          />
        </View>
      </View>

      {/* Categories */}
      <Card>
        <Text style={styles.secTitle}>Categorias Financeiras (RF01)</Text>
        {categories.map((c) => (
          <View key={c.id} style={[styles.itemRow, !c.active ? { opacity: 0.5 } : null]}>
            <View style={styles.flex1}>
              <View style={styles.topLine}>
                <View style={[styles.dot, { backgroundColor: c.color }]} />
                <Text style={styles.name}>{c.name}</Text>
                <TypeBadge type={c.type} />
              </View>
              <Text style={styles.sub}>
                {c.expenseNature ? EXPENSE_NATURE_LABELS[c.expenseNature] : "Reserva"}
                {c.type === "EXPENSE" ? ` • Peso ${c.defaultWeightPct}%` : ""}
              </Text>
            </View>
            <Pressable
              onPress={async () => {
                await saveLocalCategory(user.id, {
                  id: c.id,
                  name: c.name,
                  type: c.type,
                  expenseNature: c.expenseNature,
                  defaultWeightPct: Number(c.defaultWeightPct),
                  color: c.color,
                  active: !c.active,
                });
                await refreshData();
              }}
              style={styles.hit}
            >
              <Ionicons
                name={c.active ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={c.active ? COLORS.primary : COLORS.muted}
              />
            </Pressable>
          </View>
        ))}
      </Card>

      {/* Non-card Payment Methods */}
      <Card>
        <Text style={styles.secTitle}>Meios à Vista / Bancários (RF02.1)</Text>
        {cashMethods.map((p) => (
          <View key={p.id} style={[styles.itemRow, !p.active ? { opacity: 0.5 } : null]}>
            <Text style={styles.name}>{p.name}</Text>
            <Pressable
              onPress={async () => {
                await saveLocalPaymentMethod(user.id, {
                  id: p.id,
                  name: p.name,
                  isCreditCard: false,
                  closingDay: null,
                  dueDay: null,
                  active: !p.active,
                });
                await refreshData();
              }}
              style={styles.hit}
            >
              <Ionicons
                name={p.active ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={p.active ? COLORS.primary : COLORS.muted}
              />
            </Pressable>
          </View>
        ))}
      </Card>

      {/* Demo Data RN03 */}
      <Card>
        <Text style={styles.secTitle}>Dados de Demonstração (RN03)</Text>
        <View style={[styles.row2, { marginTop: 8 }]}>
          <View style={styles.flex1}>
            <PrimaryButton
              label="Carregar Exemplos"
              variant="outline"
              onPress={async () => {
                await seedDemoDataMobile(user.id);
                await refreshData();
                Alert.alert("Pronto", "Dados de demonstração carregados.");
              }}
            />
          </View>
          <View style={styles.flex1}>
            <PrimaryButton
              label="Limpar Exemplos"
              variant="danger"
              onPress={async () => {
                await clearDemoDataMobile(user.id, true);
                await refreshData();
                Alert.alert("Pronto", "Exemplos removidos.");
              }}
            />
          </View>
        </View>
      </Card>

      {/* Modal Nova Categoria */}
      <BottomSheetModal
        visible={catOpen}
        title="Nova Categoria"
        onClose={() => setCatOpen(false)}
      >
        <Text style={styles.label}>Nome *</Text>
        <TextInput value={catName} onChangeText={setCatName} style={styles.input} />

        <Text style={styles.label}>Tipo *</Text>
        <View style={styles.rowWrap}>
          {(["EXPENSE", "INCOME", "SAVE", "WITHDRAW"] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setCatType(t)}
              style={[styles.pill, catType === t ? styles.pillAct : null]}
            >
              <Text style={catType === t ? styles.pillTxtAct : styles.pillTxt}>
                {t === "EXPENSE"
                  ? "Despesa"
                  : t === "INCOME"
                    ? "Receita"
                    : t === "SAVE"
                      ? "Guardar"
                      : "Retirar"}
              </Text>
            </Pressable>
          ))}
        </View>

        {catType === "EXPENSE" || catType === "INCOME" ? (
          <>
            <Text style={styles.label}>Previsibilidade *</Text>
            <View style={styles.row2}>
              <Pressable
                onPress={() => setCatNature("FIXED")}
                style={[styles.pill, styles.flex1, catNature === "FIXED" ? styles.pillAct : null]}
              >
                <Text style={catNature === "FIXED" ? styles.pillTxtAct : styles.pillTxt}>Fixa</Text>
              </Pressable>
              <Pressable
                onPress={() => setCatNature("VARIABLE")}
                style={[
                  styles.pill,
                  styles.flex1,
                  catNature === "VARIABLE" ? styles.pillAct : null,
                ]}
              >
                <Text style={catNature === "VARIABLE" ? styles.pillTxtAct : styles.pillTxt}>
                  Variável
                </Text>
              </Pressable>
            </View>
          </>
        ) : null}

        {catType === "EXPENSE" ? (
          <>
            <Text style={styles.label}>Peso sugerido (%)</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={catWeight}
              onChangeText={setCatWeight}
              style={styles.input}
            />
          </>
        ) : null}

        <PrimaryButton
          label="Salvar Categoria"
          onPress={async () => {
            if (!catName.trim()) return;
            await saveLocalCategory(user.id, {
              name: catName,
              type: catType,
              expenseNature: catType === "INCOME" || catType === "EXPENSE" ? catNature : null,
              defaultWeightPct: Number(catWeight) || 0,
              color: "#0f766e",
            });
            setCatName("");
            setCatOpen(false);
            await refreshData();
          }}
        />
      </BottomSheetModal>

      {/* Modal Novo Meio */}
      <BottomSheetModal
        visible={pmOpen}
        title="Novo Meio de Pagamento"
        onClose={() => setPmOpen(false)}
      >
        <Text style={styles.label}>Nome *</Text>
        <TextInput
          value={pmName}
          onChangeText={setPmName}
          placeholder="Ex: Vale Refeição"
          style={styles.input}
        />
        <PrimaryButton
          label="Salvar"
          onPress={async () => {
            if (!pmName.trim()) return;
            await saveLocalPaymentMethod(user.id, {
              name: pmName,
              isCreditCard: false,
              closingDay: null,
              dueDay: null,
            });
            setPmName("");
            setPmOpen(false);
            await refreshData();
          }}
        />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row2: { flexDirection: "row", gap: 10 },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  flex1: { flex: 1 },
  secTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 6 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  topLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  hit: { minWidth: 42, minHeight: 42, alignItems: "center", justifyContent: "center" },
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
  pill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  pillAct: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillTxt: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  pillTxtAct: { fontSize: 13, fontWeight: "700", color: "#fff" },
});
