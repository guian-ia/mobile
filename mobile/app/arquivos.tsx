import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { saveLocalTransaction } from "../src/db/local-db";
import { useFinance } from "../src/context/FinanceContext";
import { Card, COLORS, PrimaryButton, ScreenContainer } from "../src/components/ui";
import {
  buildAnnualCSV,
  buildTransactionsCSV,
  parseCSVTransactions,
  parseOFX,
  type ImportedRowPreview,
} from "../src/lib/csv-ofx";
import { formatDateBR, formatYearMonthSlash } from "../src/lib/date";
import { formatBRL } from "../src/lib/money";

export default function ArquivosMobileScreen() {
  const { user, yearMonth, dashboard, getAnnualReport, categories, paymentMethods, refreshData } =
    useFinance();

  const [preview, setPreview] = useState<ImportedRowPreview[]>([]);
  const [selectedPmId, setSelectedPmId] = useState(() => paymentMethods[0]?.id ?? "");
  const [busy, setBusy] = useState(false);

  async function shareCsvFile(fileName: string, csvContent: string) {
    try {
      const file = new File(Paths.cache, fileName);
      file.create({ overwrite: true });
      file.write(csvContent);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, { mimeType: "text/csv" });
      } else {
        Alert.alert("Arquivo gerado", `Salvo em: ${file.uri}`);
      }
    } catch (err) {
      Alert.alert("Erro ao exportar", err instanceof Error ? err.message : "Falha inesperada.");
    }
  }

  async function handlePickDocument() {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["text/*", "application/octet-stream", "*/*"],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;

      const asset = res.assets[0];
      const text = await new File(asset.uri).text();

      const isOfx =
        asset.name.toLowerCase().endsWith(".ofx") ||
        text.includes("<OFX>") ||
        text.includes("<STMTTRN>");
      const rows = isOfx ? parseOFX(text) : parseCSVTransactions(text);

      if (rows.length === 0) {
        Alert.alert(
          "Nenhum item encontrado",
          "Verifique se o arquivo é um extrato OFX ou CSV com colunas Data, Descrição e Valor."
        );
        return;
      }
      setPreview(rows);
    } catch (err) {
      Alert.alert("Erro na leitura", err instanceof Error ? err.message : "Falha ao abrir arquivo.");
    }
  }

  async function handleConfirmImport() {
    if (!user || preview.length === 0) return;
    const pmId = selectedPmId || paymentMethods[0]?.id;
    if (!pmId) return;

    const expCat =
      categories.find((c) => c.name === "Outros" && c.type === "EXPENSE") ??
      categories.find((c) => c.type === "EXPENSE");
    const incCat = categories.find((c) => c.type === "INCOME") ?? expCat;
    if (!expCat || !incCat) return;

    setBusy(true);
    try {
      for (const row of preview) {
        await saveLocalTransaction(user.id, {
          categoryId: row.suggestedDirection === "INCOME" ? incCat.id : expCat.id,
          paymentMethodId: pmId,
          description: row.description,
          amount: row.amount,
          transactionDate: row.date,
          notes: "Importado no celular",
        });
      }
      const count = preview.length;
      setPreview([]);
      await refreshData();
      Alert.alert("Importação concluída", `${count} lançamento(s) adicionados com sucesso!`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      {/* Export */}
      <Card>
        <Text style={styles.secTitle}>Exportar Planilhas CSV (RNF05)</Text>
        <Text style={styles.sub}>
          Gere arquivos compatíveis com Excel / Google Sheets e envie via WhatsApp, E-mail ou
          Arquivos.
        </Text>
        <View style={styles.btnStack}>
          <PrimaryButton
            label={`Compartilhar Lançamentos (${formatYearMonthSlash(yearMonth)})`}
            onPress={() => {
              if (!dashboard) return;
              const csv = buildTransactionsCSV(dashboard.entries);
              shareCsvFile(`lancamentos-${yearMonth}.csv`, csv);
            }}
          />
          <PrimaryButton
            label={`Compartilhar Relatório Anual (${new Date().getFullYear()})`}
            variant="outline"
            onPress={() => {
              const rep = getAnnualReport(new Date().getFullYear());
              if (!rep) return;
              const csv = buildAnnualCSV(rep);
              shareCsvFile(`relatorio-anual-${rep.year}.csv`, csv);
            }}
          />
        </View>
      </Card>

      {/* Import */}
      <Card>
        <Text style={styles.secTitle}>Importar Extrato / Fatura (.OFX ou .CSV)</Text>
        <Text style={styles.sub}>
          Selecione a forma de pagamento destino (para aplicar a regra de fechamento RN01) e escolha
          o arquivo no celular.
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {paymentMethods
            .filter((p) => p.active)
            .map((p) => (
              <Pressable
                key={p.id}
                onPress={() => setSelectedPmId(p.id)}
                style={[styles.pill, selectedPmId === p.id ? styles.pillAct : null]}
              >
                <Text style={selectedPmId === p.id ? styles.pillTxtAct : styles.pillTxt}>
                  {p.name}
                </Text>
              </Pressable>
            ))}
        </ScrollView>

        <PrimaryButton label="Selecionar Arquivo OFX ou CSV" onPress={handlePickDocument} />

        {preview.length > 0 ? (
          <View style={styles.previewBox}>
            <Text style={styles.previewHeader}>
              {preview.length} item(ns) prontos para importar
            </Text>
            {preview.slice(0, 15).map((r, i) => (
              <View key={`${r.date}_${i}`} style={styles.previewRow}>
                <View style={styles.flex1}>
                  <Text style={styles.previewDesc} numberOfLines={1}>
                    {r.description}
                  </Text>
                  <Text style={styles.sub}>{formatDateBR(r.date)}</Text>
                </View>
                <Text style={styles.previewAmt}>{formatBRL(r.amount)}</Text>
              </View>
            ))}
            <PrimaryButton
              label={busy ? "Importando..." : `Confirmar Importação (${preview.length})`}
              onPress={handleConfirmImport}
              disabled={busy}
            />
          </View>
        ) : null}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  secTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 4 },
  sub: { fontSize: 12, color: COLORS.muted, lineHeight: 18 },
  btnStack: { marginTop: 12, gap: 10 },
  pills: { gap: 8, paddingVertical: 12 },
  pill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
  },
  pillAct: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillTxt: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  pillTxtAct: { fontSize: 13, fontWeight: "700", color: "#fff" },
  previewBox: { marginTop: 14, gap: 10 },
  previewHeader: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  previewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  flex1: { flex: 1 },
  previewDesc: { fontSize: 13, fontWeight: "600", color: COLORS.text },
  previewAmt: { fontSize: 13, fontWeight: "700", color: COLORS.text },
});
