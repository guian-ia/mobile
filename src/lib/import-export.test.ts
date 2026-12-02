import { describe, expect, it } from "vitest";
import {
  buildTransactionsCSV,
  buildTransactionsXLSX,
  parseCSVTransactions,
  parseOFX,
} from "./import-export";

describe("RNF05 — Importação CSV/OFX e Exportação CSV/XLSX", () => {
  it("faz parsing de arquivo OFX brasileiro", () => {
    const sampleOfx = `
<OFX>
  <BANKMSGSRSV1>
    <STMTTRNRS>
      <STMTRS>
        <BANKTRANLIST>
          <STMTTRN>
            <TRNTYPE>DEBIT
            <DTPOSTED>20260412120000[-3:BRT]
            <TRNAMT>-149.90
            <MEMO>SUPERMERCADO CENTRAL
          </STMTTRN>
          <STMTTRN>
            <TRNTYPE>CREDIT
            <DTPOSTED>20260405120000[-3:BRT]
            <TRNAMT>5200.00
            <MEMO>PAGAMENTO SALARIO
          </STMTTRN>
        </BANKTRANLIST>
      </STMTRS>
    </STMTTRNRS>
  </BANKMSGSRSV1>
</OFX>
`;
    const rows = parseOFX(sampleOfx);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      date: "2026-04-12",
      description: "SUPERMERCADO CENTRAL",
      amount: 149.9,
      suggestedDirection: "EXPENSE",
    });
    expect(rows[1]).toEqual({
      date: "2026-04-05",
      description: "PAGAMENTO SALARIO",
      amount: 5200,
      suggestedDirection: "INCOME",
    });
  });

  it("faz parsing de CSV com delimitador ponto-e-vírgula e moeda pt-BR", () => {
    const sampleCsv = `Data;Descrição;Valor;Tipo
10/04/2026;Padaria Pão Quente;R$ 32,50;Despesa
15/04/2026;Consultoria;1.200,00;Receita`;

    const rows = parseCSVTransactions(sampleCsv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      date: "2026-04-10",
      description: "Padaria Pão Quente",
      amount: 32.5,
      suggestedDirection: "EXPENSE",
    });
    expect(rows[1]).toMatchObject({
      date: "2026-04-15",
      description: "Consultoria",
      amount: 1200,
      suggestedDirection: "INCOME",
    });
  });

  it("gera CSV e XLSX válidos para exportação", async () => {
    const entries = [
      {
        id: "1",
        originType: "MANUAL" as const,
        originId: "1",
        description: "Supermercado",
        categoryId: "c1",
        categoryName: "Alimentação",
        categoryType: "EXPENSE" as const,
        expenseNature: "VARIABLE" as const,
        paymentMethodId: "p1",
        paymentMethodName: "Pix",
        isCreditCard: false,
        amount: 245.67,
        transactionDate: "2026-04-10",
        competenceYearMonth: 202604,
        notes: "Compras",
      },
    ];

    const csv = buildTransactionsCSV(entries);
    expect(csv).toContain("Supermercado");
    expect(csv).toContain("245,67");

    const xlsxBuf = await buildTransactionsXLSX(entries);
    expect(xlsxBuf.byteLength).toBeGreaterThan(1000);
  });
});
