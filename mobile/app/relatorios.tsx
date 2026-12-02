import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFinance } from "../src/context/FinanceContext";
import { Card, COLORS, ScreenContainer, TypeBadge } from "../src/components/ui";
import { formatBRL, formatPctBR } from "../src/lib/money";

export default function RelatoriosMobileScreen() {
  const { getAnnualReport } = useFinance();
  const [year, setYear] = useState<number>(() => new Date().getFullYear());

  const report = useMemo(() => getAnnualReport(year), [getAnnualReport, year]);
  if (!report) return null;

  return (
    <ScreenContainer>
      {/* Year Selector */}
      <View style={styles.yearBar}>
        <Pressable onPress={() => setYear((y) => y - 1)} style={styles.hit}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text} />
        </Pressable>
        <Text style={styles.yearTitle}>Ano Fiscal {year}</Text>
        <Pressable onPress={() => setYear((y) => y + 1)} style={styles.hit}>
          <Ionicons name="chevron-forward" size={20} color={COLORS.text} />
        </Pressable>
      </View>

      {/* Totals */}
      <View style={styles.grid2}>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Receitas {year}</Text>
          <Text style={[styles.val, { color: COLORS.income }]}>
            {formatBRL(report.totals.income)}
          </Text>
        </Card>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Despesas {year}</Text>
          <Text style={[styles.val, { color: COLORS.expense }]}>
            {formatBRL(report.totals.expense)}
          </Text>
        </Card>
      </View>

      <View style={styles.grid2}>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>% Poupado no Ano</Text>
          <Text style={[styles.val, { color: COLORS.primary }]}>
            {formatPctBR(report.totals.savingsRatePct)}
          </Text>
        </Card>
        <Card style={styles.flex1}>
          <Text style={styles.lbl}>Reserva em Dez/{year}</Text>
          <Text style={[styles.val, { color: COLORS.info }]}>
            {formatBRL(report.totals.endingEmergencyFundBalance)}
          </Text>
        </Card>
      </View>

      {/* 12-Month Horizontal Matrix */}
      <Card>
        <Text style={styles.secTitle}>Evolução Mensal (Jan–Dez)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View>
            <View style={[styles.tRow, styles.tHead]}>
              <Text style={[styles.cellMonth, styles.headTxt]}>Mês</Text>
              <Text style={[styles.cellNum, styles.headTxt]}>Receitas</Text>
              <Text style={[styles.cellNum, styles.headTxt]}>Despesas</Text>
              <Text style={[styles.cellNum, styles.headTxt]}>Saldo</Text>
              <Text style={[styles.cellPct, styles.headTxt]}>% Poup.</Text>
              <Text style={[styles.cellNum, styles.headTxt]}>Reserva</Text>
            </View>
            {report.months.map((m) => (
              <View key={m.month} style={styles.tRow}>
                <Text style={[styles.cellMonth, styles.bold]}>{m.label}</Text>
                <Text style={[styles.cellNum, { color: COLORS.income }]}>
                  {formatBRL(m.income)}
                </Text>
                <Text style={[styles.cellNum, { color: COLORS.expense }]}>
                  {formatBRL(m.expense)}
                </Text>
                <Text style={styles.cellNum}>{formatBRL(m.balanceBeforeReserve)}</Text>
                <Text style={styles.cellPct}>{formatPctBR(m.savingsRatePct)}</Text>
                <Text style={[styles.cellNum, { color: COLORS.info }]}>
                  {formatBRL(m.emergencyFundBalance)}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </Card>

      {/* Category Annual Totals */}
      <Card>
        <Text style={styles.secTitle}>Total Anual por Categoria</Text>
        {report.byCategory.map((c) => (
          <View key={c.categoryId} style={styles.catRow}>
            <View style={styles.flex1}>
              <View style={styles.catTop}>
                <View style={[styles.dot, { backgroundColor: c.color }]} />
                <Text style={styles.catName}>{c.categoryName}</Text>
                <TypeBadge type={c.type} />
              </View>
              <Text style={styles.lbl}>Média mensal: {formatBRL(c.average)}</Text>
            </View>
            <Text style={styles.catTotal}>{formatBRL(c.total)}</Text>
          </View>
        ))}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  yearBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
  },
  hit: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  yearTitle: { fontSize: 16, fontWeight: "800", color: COLORS.text },
  grid2: { flexDirection: "row", gap: 12 },
  flex1: { flex: 1 },
  lbl: { fontSize: 11, color: COLORS.muted, fontWeight: "600" },
  val: { fontSize: 16, fontWeight: "800", marginTop: 3 },
  secTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 10 },
  tRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  tHead: { backgroundColor: "#f8fafc" },
  headTxt: { fontWeight: "700", color: COLORS.muted, fontSize: 11 },
  bold: { fontWeight: "700", color: COLORS.text },
  cellMonth: { width: 52, fontSize: 12, paddingLeft: 6 },
  cellNum: { width: 105, fontSize: 12, textAlign: "right", color: COLORS.text },
  cellPct: { width: 72, fontSize: 12, textAlign: "right", color: COLORS.primary },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  catTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  catName: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  catTotal: { fontSize: 14, fontWeight: "800", color: COLORS.text },
});
