import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";
import { addMonths, currentYearMonth, fromYearMonth } from "../lib/date";
import { calculateCreditCardCompetence } from "../lib/finance-engine";
import { roundMoney } from "../lib/money";
import type {
  BudgetMode,
  CategoryInput,
  CategoryType,
  ExpenseNature,
  InstallmentContractInput,
  MonthlyBudgetOverrideInput,
  OriginType,
  PaymentMethodInput,
  RecurringRuleInput,
  SavingsGoalType,
  TransactionInput,
  UserSettingsInput,
} from "../lib/types";

const ACTIVE_USER_KEY = "cfp_mobile_active_user_id";

export async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
    } catch {}
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(key);
    } catch {}
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync("controle_financeiro_pro_v1.db");
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'USER',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_settings (
          user_id TEXT PRIMARY KEY NOT NULL,
          monthly_income_estimate TEXT NOT NULL DEFAULT '0.00',
          monthly_savings_goal TEXT NOT NULL DEFAULT '10.00',
          savings_goal_type TEXT NOT NULL DEFAULT 'PERCENT',
          budget_mode TEXT NOT NULL DEFAULT 'BILLS_FIRST',
          initial_emergency_fund TEXT NOT NULL DEFAULT '0.00',
          emergency_fund_months INTEGER NOT NULL DEFAULT 3,
          warning_threshold_pct TEXT NOT NULL DEFAULT '0.85',
          onboarding_completed INTEGER NOT NULL DEFAULT 0,
          has_real_data INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          type TEXT NOT NULL,
          expense_nature TEXT,
          default_weight_pct TEXT NOT NULL DEFAULT '0.00',
          color TEXT NOT NULL DEFAULT '#0f766e',
          active INTEGER NOT NULL DEFAULT 1,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS payment_methods (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          is_credit_card INTEGER NOT NULL DEFAULT 0,
          closing_day INTEGER,
          due_day INTEGER,
          active INTEGER NOT NULL DEFAULT 1,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS monthly_budgets (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT NOT NULL,
          category_id TEXT NOT NULL,
          year_month INTEGER NOT NULL,
          target_amount TEXT NOT NULL,
          UNIQUE(user_id, category_id, year_month),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS transactions (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT NOT NULL,
          category_id TEXT NOT NULL,
          payment_method_id TEXT NOT NULL,
          description TEXT NOT NULL,
          amount TEXT NOT NULL,
          transaction_date TEXT NOT NULL,
          competence_year_month INTEGER NOT NULL,
          notes TEXT,
          origin_type TEXT NOT NULL DEFAULT 'MANUAL',
          origin_id TEXT,
          is_demo INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS recurring_rules (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT NOT NULL,
          category_id TEXT NOT NULL,
          payment_method_id TEXT NOT NULL,
          description TEXT NOT NULL,
          amount TEXT NOT NULL,
          day_of_month INTEGER NOT NULL,
          start_year_month INTEGER NOT NULL,
          end_year_month INTEGER,
          active INTEGER NOT NULL DEFAULT 1,
          is_demo INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS installment_contracts (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT NOT NULL,
          category_id TEXT NOT NULL,
          payment_method_id TEXT NOT NULL,
          contract_name TEXT NOT NULL,
          installment_amount TEXT NOT NULL,
          total_installments INTEGER NOT NULL,
          paid_installments_initial INTEGER NOT NULL DEFAULT 0,
          reference_date TEXT NOT NULL,
          first_competence_year_month INTEGER NOT NULL,
          is_demo INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_tx_user_comp ON transactions(user_id, competence_year_month);
        CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, transaction_date);
      `);
      const userCols = await db.getAllAsync<{ name: string }>("PRAGMA table_info(users)");
      if (!userCols.some((c) => c.name === "role")) {
        await db.execAsync("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'USER'");
      }
      return db;
    })();
  }
  return dbPromise;
}

export function generateId(prefix = "m"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Pure JS FNV-1a + multi-round digest for offline local password verification on Hermes
 * without native crypto module dependencies.
 */
function hashPasswordLocal(email: string, password: string): string {
  const input = `cfp_salt_v1:${email.toLowerCase().trim()}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let round = 0; round < 2000; round++) {
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i) ^ (round & 0xff);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + (h1 & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export const DEFAULT_CATEGORIES = [
  { name: "Moradia", type: "EXPENSE", expenseNature: "FIXED", defaultWeightPct: 30, color: "#0f766e" },
  { name: "Alimentação", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 18, color: "#ea580c" },
  { name: "Transporte", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 12, color: "#0284c7" },
  { name: "Saúde", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 10, color: "#dc2626" },
  { name: "Lazer", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 8, color: "#9333ea" },
  { name: "Educação", type: "EXPENSE", expenseNature: "FIXED", defaultWeightPct: 7, color: "#2563eb" },
  { name: "Outros", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 5, color: "#64748b" },
  { name: "Salário", type: "INCOME", expenseNature: "FIXED", defaultWeightPct: 0, color: "#16a34a" },
  { name: "Freelance", type: "INCOME", expenseNature: "VARIABLE", defaultWeightPct: 0, color: "#059669" },
  { name: "Outras receitas", type: "INCOME", expenseNature: "VARIABLE", defaultWeightPct: 0, color: "#10b981" },
  { name: "Reserva de emergência", type: "SAVE", expenseNature: null, defaultWeightPct: 0, color: "#0d9488" },
  { name: "Retirada da reserva", type: "WITHDRAW", expenseNature: null, defaultWeightPct: 0, color: "#d97706" },
] as const;

export const DEFAULT_PAYMENT_METHODS = [
  { name: "Pix", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Débito", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Dinheiro", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Boleto", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Transferência", isCreditCard: false, closingDay: null, dueDay: null },
] as const;

export type MobileUserRole = "USER" | "SUPER_ADMIN";

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  role: MobileUserRole;
}

function normalizeRole(role?: string | null): MobileUserRole {
  return role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER";
}

export async function getActiveLocalUser(): Promise<MobileUser | null> {
  const userId = await secureGet(ACTIVE_USER_KEY);
  if (!userId) return null;
  const db = await getDb();
  const row = await db.getFirstAsync<{
    id: string;
    name: string;
    email: string;
    role: string | null;
  }>("SELECT id, name, email, role FROM users WHERE id = ?", [userId]);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: normalizeRole(row.role),
  };
}

export async function logoutLocalUser(): Promise<void> {
  await secureDelete(ACTIVE_USER_KEY);
}

/**
 * Garante que o usuário autenticado no servidor exista no SQLite local com o MESMO id
 * para isolamento estrito por conta e sincronização limpa.
 */
export async function upsertSyncedLocalUser(params: {
  id: string;
  name: string;
  email: string;
  role: MobileUserRole;
}): Promise<MobileUser> {
  const db = await getDb();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim();
  const role = normalizeRole(params.role);

  const byId = await db.getFirstAsync<{ id: string }>("SELECT id FROM users WHERE id = ?", [
    params.id,
  ]);

  if (byId) {
    await db.runAsync("UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?", [
      cleanName,
      cleanEmail,
      role,
      params.id,
    ]);
  } else {
    // Se havia conta antiga offline com o mesmo e-mail e id diferente, substitui para manter id canônico do servidor
    const byEmail = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM users WHERE email = ?",
      [cleanEmail]
    );
    if (byEmail && byEmail.id !== params.id) {
      await db.runAsync("DELETE FROM users WHERE id = ?", [byEmail.id]);
    }

    await db.runAsync(
      "INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [params.id, cleanName, cleanEmail, "cloud_auth", role, new Date().toISOString()]
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO user_settings (
        user_id, monthly_income_estimate, monthly_savings_goal, savings_goal_type,
        budget_mode, initial_emergency_fund, emergency_fund_months, warning_threshold_pct,
        onboarding_completed, has_real_data
      ) VALUES (?, '0.00', '15.00', 'PERCENT', 'BILLS_FIRST', '0.00', 6, '0.85', 1, 0)`,
      [params.id]
    );
  }

  await secureSet(ACTIVE_USER_KEY, params.id);
  return { id: params.id, name: cleanName, email: cleanEmail, role };
}

export async function updateLocalUserRole(userId: string, role: MobileUserRole): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE users SET role = ? WHERE id = ?", [normalizeRole(role), userId]);
}

export async function registerLocalUser(params: {
  name: string;
  email: string;
  password: string;
  loadDemo: boolean;
}): Promise<MobileUser> {
  const db = await getDb();
  const cleanEmail = params.email.trim().toLowerCase();
  const existing = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM users WHERE email = ?",
    [cleanEmail]
  );
  if (existing) {
    throw new Error("Já existe uma conta neste aparelho com este e-mail.");
  }

  const userId = generateId("usr");
  const hash = hashPasswordLocal(cleanEmail, params.password);
  const now = new Date().toISOString();

  await db.runAsync(
    "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    [userId, params.name.trim(), cleanEmail, hash, now]
  );

  await db.runAsync(
    `INSERT INTO user_settings (
      user_id, monthly_income_estimate, monthly_savings_goal, savings_goal_type,
      budget_mode, initial_emergency_fund, emergency_fund_months, warning_threshold_pct,
      onboarding_completed, has_real_data
    ) VALUES (?, '0.00', '15.00', 'PERCENT', 'BILLS_FIRST', '0.00', 6, '0.85', 0, 0)`,
    [userId]
  );

  for (const c of DEFAULT_CATEGORIES) {
    await db.runAsync(
      `INSERT INTO categories (id, user_id, name, type, expense_nature, default_weight_pct, color, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        generateId("cat"),
        userId,
        c.name,
        c.type,
        c.expenseNature,
        c.defaultWeightPct.toFixed(2),
        c.color,
      ]
    );
  }

  for (const pm of DEFAULT_PAYMENT_METHODS) {
    await db.runAsync(
      `INSERT INTO payment_methods (id, user_id, name, is_credit_card, closing_day, due_day, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [generateId("pm"), userId, pm.name, pm.isCreditCard ? 1 : 0, pm.closingDay, pm.dueDay]
    );
  }

  if (params.loadDemo) {
    await seedDemoDataMobile(userId);
  }

  await secureSet(ACTIVE_USER_KEY, userId);
  return { id: userId, name: params.name.trim(), email: cleanEmail, role: "USER" };
}

export async function loginLocalUser(email: string, password: string): Promise<MobileUser> {
  const db = await getDb();
  const cleanEmail = email.trim().toLowerCase();
  const row = await db.getFirstAsync<{
    id: string;
    name: string;
    email: string;
    password_hash: string;
    role: string | null;
  }>("SELECT id, name, email, password_hash, role FROM users WHERE email = ?", [cleanEmail]);

  if (!row || row.password_hash !== hashPasswordLocal(cleanEmail, password)) {
    throw new Error("E-mail ou senha incorretos.");
  }

  await secureSet(ACTIVE_USER_KEY, row.id);
  return { id: row.id, name: row.name, email: row.email, role: normalizeRole(row.role) };
}

export async function seedDemoDataMobile(userId: string): Promise<void> {
  const db = await getDb();
  await clearDemoDataMobile(userId, false);

  const cats = await db.getAllAsync<{ id: string; name: string }>(
    "SELECT id, name FROM categories WHERE user_id = ?",
    [userId]
  );
  const pms = await db.getAllAsync<{
    id: string;
    name: string;
    is_credit_card: number;
    closing_day: number | null;
    due_day: number | null;
  }>("SELECT id, name, is_credit_card, closing_day, due_day FROM payment_methods WHERE user_id = ?", [
    userId,
  ]);

  const findCat = (n: string) => cats.find((c) => c.name === n)?.id;
  const findPm = (n: string) => pms.find((p) => p.name === n)?.id;

  let card = pms.find((p) => p.is_credit_card === 1);
  if (!card) {
    const cardId = generateId("pm");
    await db.runAsync(
      `INSERT INTO payment_methods (id, user_id, name, is_credit_card, closing_day, due_day, active)
       VALUES (?, ?, 'Cartão Principal (Demo)', 1, 25, 5, 1)`,
      [cardId, userId]
    );
    card = { id: cardId, name: "Cartão Principal (Demo)", is_credit_card: 1, closing_day: 25, due_day: 5 };
  }

  const nowYM = currentYearMonth();
  const start3Ago = addMonths(nowYM, -3);

  await db.runAsync(
    `UPDATE user_settings
     SET monthly_income_estimate = '7500.00',
         monthly_savings_goal = '15.00',
         savings_goal_type = 'PERCENT',
         budget_mode = 'BILLS_FIRST',
         initial_emergency_fund = '6500.00',
         emergency_fund_months = 6,
         onboarding_completed = 1,
         has_real_data = 0
     WHERE user_id = ?`,
    [userId]
  );

  const salarioId = findCat("Salário");
  const moradiaId = findCat("Moradia");
  const alimId = findCat("Alimentação");
  const transpId = findCat("Transporte");
  const lazerId = findCat("Lazer");
  const saudeId = findCat("Saúde");
  const outrosId = findCat("Outros");
  const reservaId = findCat("Reserva de emergência");
  const pixId = findPm("Pix") ?? pms[0]?.id;
  const boletoId = findPm("Boleto") ?? pixId;

  if (!salarioId || !moradiaId || !alimId || !pixId) return;

  await db.runAsync(
    `INSERT INTO recurring_rules (id, user_id, category_id, payment_method_id, description, amount, day_of_month, start_year_month, end_year_month, active, is_demo)
     VALUES (?, ?, ?, ?, 'Salário Mensal', '7500.00', 5, ?, NULL, 1, 1)`,
    [generateId("rec"), userId, salarioId, pixId, start3Ago]
  );

  await db.runAsync(
    `INSERT INTO recurring_rules (id, user_id, category_id, payment_method_id, description, amount, day_of_month, start_year_month, end_year_month, active, is_demo)
     VALUES (?, ?, ?, ?, 'Aluguel + Condomínio', '2100.00', 10, ?, NULL, 1, 1)`,
    [generateId("rec"), userId, moradiaId, boletoId!, start3Ago]
  );

  if (outrosId) {
    const ref2 = fromYearMonth(addMonths(nowYM, -2));
    const refIso = `${ref2.year}-${String(ref2.month).padStart(2, "0")}-14`;
    const firstComp = calculateCreditCardCompetence(refIso, {
      isCreditCard: true,
      closingDay: card.closing_day,
      dueDay: card.due_day,
    });
    await db.runAsync(
      `INSERT INTO installment_contracts (id, user_id, category_id, payment_method_id, contract_name, installment_amount, total_installments, paid_installments_initial, reference_date, first_competence_year_month, is_demo)
       VALUES (?, ?, ?, ?, 'Smartphone 12x', '329.90', 12, 0, ?, ?, 1)`,
      [generateId("inst"), userId, outrosId, card.id, refIso, firstComp]
    );
  }

  for (let offset = -3; offset <= 0; offset++) {
    const ym = addMonths(nowYM, offset);
    const { year, month } = fromYearMonth(ym);
    const mkDate = (d: number) =>
      `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

    const insertDemoTx = async (
      catId: string | undefined,
      pmId: string,
      isCard: boolean,
      desc: string,
      amt: number,
      day: number
    ) => {
      if (!catId) return;
      const dt = mkDate(day);
      const comp = calculateCreditCardCompetence(dt, {
        isCreditCard: isCard,
        closingDay: isCard ? card!.closing_day : null,
        dueDay: isCard ? card!.due_day : null,
      });
      await db.runAsync(
        `INSERT INTO transactions (id, user_id, category_id, payment_method_id, description, amount, transaction_date, competence_year_month, notes, origin_type, origin_id, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'MANUAL', NULL, 1, ?)`,
        [generateId("tx"), userId, catId, pmId, desc, amt.toFixed(2), dt, comp, new Date().toISOString()]
      );
    };

    await insertDemoTx(alimId, pixId, false, "Supermercado Mensal", 860 + offset * 20, 8);
    await insertDemoTx(alimId, card.id, true, "Restaurantes e Delivery", 320, 15);
    await insertDemoTx(transpId, pixId, false, "Combustível / App", 430, 12);
    await insertDemoTx(lazerId, card.id, true, "Cinema e Lazer", 210, 19);
    await insertDemoTx(saudeId, pixId, false, "Farmácia", 135, 21);
    await insertDemoTx(reservaId, pixId, false, "Aporte Tesouro Selic", 950, 6);
  }
}

export async function clearDemoDataMobile(userId: string, markReal = true): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM transactions WHERE user_id = ? AND is_demo = 1", [userId]);
  await db.runAsync("DELETE FROM recurring_rules WHERE user_id = ? AND is_demo = 1", [userId]);
  await db.runAsync("DELETE FROM installment_contracts WHERE user_id = ? AND is_demo = 1", [userId]);
  if (markReal) {
    await db.runAsync("UPDATE user_settings SET has_real_data = 1 WHERE user_id = ?", [userId]);
  }
}

export async function markRealDataMobile(userId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE user_settings SET has_real_data = 1 WHERE user_id = ?", [userId]);
}

export async function loadLocalFinancialDataset(userId: string): Promise<{
  settings: UserSettingsInput;
  categories: CategoryInput[];
  paymentMethods: PaymentMethodInput[];
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentContractInput[];
  overrides: MonthlyBudgetOverrideInput[];
}> {
  const db = await getDb();

  const rawSettings = await db.getFirstAsync<{
    monthly_income_estimate: string;
    monthly_savings_goal: string;
    savings_goal_type: string;
    budget_mode: string;
    initial_emergency_fund: string;
    emergency_fund_months: number;
    warning_threshold_pct: string;
    onboarding_completed: number;
    has_real_data: number;
  }>("SELECT * FROM user_settings WHERE user_id = ?", [userId]);

  const rawCats = await db.getAllAsync<{
    id: string;
    name: string;
    type: string;
    expense_nature: string | null;
    default_weight_pct: string;
    color: string;
    active: number;
  }>("SELECT * FROM categories WHERE user_id = ? ORDER BY type ASC, name ASC", [userId]);

  const rawPms = await db.getAllAsync<{
    id: string;
    name: string;
    is_credit_card: number;
    closing_day: number | null;
    due_day: number | null;
    active: number;
  }>("SELECT * FROM payment_methods WHERE user_id = ? ORDER BY is_credit_card ASC, name ASC", [
    userId,
  ]);

  const rawTxs = await db.getAllAsync<{
    id: string;
    category_id: string;
    payment_method_id: string;
    description: string;
    amount: string;
    transaction_date: string;
    competence_year_month: number;
    notes: string | null;
    origin_type: string;
    origin_id: string | null;
    is_demo: number;
  }>(
    "SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC, created_at DESC",
    [userId]
  );

  const rawRecs = await db.getAllAsync<{
    id: string;
    category_id: string;
    payment_method_id: string;
    description: string;
    amount: string;
    day_of_month: number;
    start_year_month: number;
    end_year_month: number | null;
    active: number;
    is_demo: number;
  }>("SELECT * FROM recurring_rules WHERE user_id = ? ORDER BY active DESC, day_of_month ASC", [
    userId,
  ]);

  const rawInsts = await db.getAllAsync<{
    id: string;
    category_id: string;
    payment_method_id: string;
    contract_name: string;
    installment_amount: string;
    total_installments: number;
    paid_installments_initial: number;
    reference_date: string;
    first_competence_year_month: number;
    is_demo: number;
  }>(
    "SELECT * FROM installment_contracts WHERE user_id = ? ORDER BY first_competence_year_month DESC",
    [userId]
  );

  const rawOverrides = await db.getAllAsync<{
    category_id: string;
    year_month: number;
    target_amount: string;
  }>("SELECT category_id, year_month, target_amount FROM monthly_budgets WHERE user_id = ?", [
    userId,
  ]);

  return {
    settings: rawSettings
      ? {
          monthlyIncomeEstimate: rawSettings.monthly_income_estimate,
          monthlySavingsGoal: rawSettings.monthly_savings_goal,
          savingsGoalType: rawSettings.savings_goal_type as SavingsGoalType,
          budgetMode: rawSettings.budget_mode as BudgetMode,
          initialEmergencyFund: rawSettings.initial_emergency_fund,
          emergencyFundMonths: rawSettings.emergency_fund_months,
          warningThresholdPct: rawSettings.warning_threshold_pct,
          onboardingCompleted: rawSettings.onboarding_completed === 1,
          hasRealData: rawSettings.has_real_data === 1,
        }
      : {
          monthlyIncomeEstimate: "0",
          monthlySavingsGoal: "15",
          savingsGoalType: "PERCENT",
          budgetMode: "BILLS_FIRST",
          initialEmergencyFund: "0",
          emergencyFundMonths: 3,
          warningThresholdPct: "0.85",
          onboardingCompleted: false,
          hasRealData: false,
        },
    categories: rawCats.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type as CategoryType,
      expenseNature: c.expense_nature as ExpenseNature | null,
      defaultWeightPct: c.default_weight_pct,
      color: c.color,
      active: c.active === 1,
    })),
    paymentMethods: rawPms.map((p) => ({
      id: p.id,
      name: p.name,
      isCreditCard: p.is_credit_card === 1,
      closingDay: p.closing_day,
      dueDay: p.due_day,
      active: p.active === 1,
    })),
    transactions: rawTxs.map((t) => ({
      id: t.id,
      categoryId: t.category_id,
      paymentMethodId: t.payment_method_id,
      description: t.description,
      amount: t.amount,
      transactionDate: t.transaction_date,
      competenceYearMonth: t.competence_year_month,
      notes: t.notes,
      originType: t.origin_type as OriginType,
      originId: t.origin_id,
      isDemo: t.is_demo === 1,
    })),
    recurringRules: rawRecs.map((r) => ({
      id: r.id,
      categoryId: r.category_id,
      paymentMethodId: r.payment_method_id,
      description: r.description,
      amount: r.amount,
      dayOfMonth: r.day_of_month,
      startYearMonth: r.start_year_month,
      endYearMonth: r.end_year_month,
      active: r.active === 1,
      isDemo: r.is_demo === 1,
    })),
    installmentContracts: rawInsts.map((c) => ({
      id: c.id,
      categoryId: c.category_id,
      paymentMethodId: c.payment_method_id,
      contractName: c.contract_name,
      installmentAmount: c.installment_amount,
      totalInstallments: c.total_installments,
      paidInstallmentsInitial: c.paid_installments_initial,
      referenceDate: c.reference_date,
      firstCompetenceYearMonth: c.first_competence_year_month,
      isDemo: c.is_demo === 1,
    })),
    overrides: rawOverrides.map((o) => ({
      categoryId: o.category_id,
      yearMonth: o.year_month,
      targetAmount: o.target_amount,
    })),
  };
}

export async function updateLocalSettings(
  userId: string,
  patch: Partial<{
    monthlyIncomeEstimate: number;
    monthlySavingsGoal: number;
    savingsGoalType: SavingsGoalType;
    budgetMode: BudgetMode;
    initialEmergencyFund: number;
    emergencyFundMonths: number;
    warningThresholdPct: number;
    onboardingCompleted: boolean;
  }>
): Promise<void> {
  const db = await getDb();
  const cur = await loadLocalFinancialDataset(userId);
  const s = cur.settings;

  await db.runAsync(
    `UPDATE user_settings
     SET monthly_income_estimate = ?,
         monthly_savings_goal = ?,
         savings_goal_type = ?,
         budget_mode = ?,
         initial_emergency_fund = ?,
         emergency_fund_months = ?,
         warning_threshold_pct = ?,
         onboarding_completed = ?
     WHERE user_id = ?`,
    [
      roundMoney(patch.monthlyIncomeEstimate ?? s.monthlyIncomeEstimate).toFixed(2),
      roundMoney(patch.monthlySavingsGoal ?? s.monthlySavingsGoal).toFixed(2),
      patch.savingsGoalType ?? s.savingsGoalType,
      patch.budgetMode ?? s.budgetMode,
      roundMoney(patch.initialEmergencyFund ?? s.initialEmergencyFund).toFixed(2),
      patch.emergencyFundMonths ?? s.emergencyFundMonths,
      (patch.warningThresholdPct ?? Number(s.warningThresholdPct)).toFixed(2),
      (patch.onboardingCompleted ?? s.onboardingCompleted) ? 1 : 0,
      userId,
    ]
  );
}

export async function saveLocalTransaction(
  userId: string,
  input: {
    id?: string;
    categoryId: string;
    paymentMethodId: string;
    description: string;
    amount: number;
    transactionDate: string;
    notes?: string | null;
  }
): Promise<void> {
  const db = await getDb();
  const pm = await db.getFirstAsync<{
    is_credit_card: number;
    closing_day: number | null;
    due_day: number | null;
  }>("SELECT is_credit_card, closing_day, due_day FROM payment_methods WHERE id = ? AND user_id = ?", [
    input.paymentMethodId,
    userId,
  ]);
  if (!pm) throw new Error("Forma de pagamento inválida.");

  const competence = calculateCreditCardCompetence(input.transactionDate, {
    isCreditCard: pm.is_credit_card === 1,
    closingDay: pm.closing_day,
    dueDay: pm.due_day,
  });

  if (input.id) {
    await db.runAsync(
      `UPDATE transactions
       SET category_id = ?, payment_method_id = ?, description = ?, amount = ?,
           transaction_date = ?, competence_year_month = ?, notes = ?
       WHERE id = ? AND user_id = ?`,
      [
        input.categoryId,
        input.paymentMethodId,
        input.description.trim(),
        roundMoney(input.amount).toFixed(2),
        input.transactionDate,
        competence,
        input.notes?.trim() || null,
        input.id,
        userId,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO transactions (
        id, user_id, category_id, payment_method_id, description, amount,
        transaction_date, competence_year_month, notes, origin_type, origin_id, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'MANUAL', NULL, 0, ?)`,
      [
        generateId("tx"),
        userId,
        input.categoryId,
        input.paymentMethodId,
        input.description.trim(),
        roundMoney(input.amount).toFixed(2),
        input.transactionDate,
        competence,
        input.notes?.trim() || null,
        new Date().toISOString(),
      ]
    );
  }
  await markRealDataMobile(userId);
}

export async function deleteLocalTransaction(userId: string, id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM transactions WHERE id = ? AND user_id = ?", [id, userId]);
}

export async function saveLocalRecurring(
  userId: string,
  input: {
    id?: string;
    categoryId: string;
    paymentMethodId: string;
    description: string;
    amount: number;
    dayOfMonth: number;
    startYearMonth: number;
    endYearMonth: number | null;
    active?: boolean;
  }
): Promise<void> {
  const db = await getDb();
  if (input.id) {
    await db.runAsync(
      `UPDATE recurring_rules
       SET category_id = ?, payment_method_id = ?, description = ?, amount = ?,
           day_of_month = ?, start_year_month = ?, end_year_month = ?, active = ?
       WHERE id = ? AND user_id = ?`,
      [
        input.categoryId,
        input.paymentMethodId,
        input.description.trim(),
        roundMoney(input.amount).toFixed(2),
        input.dayOfMonth,
        input.startYearMonth,
        input.endYearMonth,
        input.active === false ? 0 : 1,
        input.id,
        userId,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO recurring_rules (
        id, user_id, category_id, payment_method_id, description, amount,
        day_of_month, start_year_month, end_year_month, active, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)`,
      [
        generateId("rec"),
        userId,
        input.categoryId,
        input.paymentMethodId,
        input.description.trim(),
        roundMoney(input.amount).toFixed(2),
        input.dayOfMonth,
        input.startYearMonth,
        input.endYearMonth,
      ]
    );
  }
  await markRealDataMobile(userId);
}

export async function deleteLocalRecurring(userId: string, id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM recurring_rules WHERE id = ? AND user_id = ?", [id, userId]);
}

export async function saveLocalInstallment(
  userId: string,
  input: {
    id?: string;
    contractName: string;
    categoryId: string;
    paymentMethodId: string;
    installmentAmount: number;
    totalInstallments: number;
    paidInstallmentsInitial: number;
    referenceDate: string;
  }
): Promise<void> {
  const db = await getDb();
  const pm = await db.getFirstAsync<{
    is_credit_card: number;
    closing_day: number | null;
    due_day: number | null;
  }>("SELECT is_credit_card, closing_day, due_day FROM payment_methods WHERE id = ? AND user_id = ?", [
    input.paymentMethodId,
    userId,
  ]);
  if (!pm) throw new Error("Forma de pagamento inválida.");

  const firstComp = calculateCreditCardCompetence(input.referenceDate, {
    isCreditCard: pm.is_credit_card === 1,
    closingDay: pm.closing_day,
    dueDay: pm.due_day,
  });

  if (input.id) {
    await db.runAsync(
      `UPDATE installment_contracts
       SET contract_name = ?, category_id = ?, payment_method_id = ?, installment_amount = ?,
           total_installments = ?, paid_installments_initial = ?, reference_date = ?, first_competence_year_month = ?
       WHERE id = ? AND user_id = ?`,
      [
        input.contractName.trim(),
        input.categoryId,
        input.paymentMethodId,
        roundMoney(input.installmentAmount).toFixed(2),
        input.totalInstallments,
        input.paidInstallmentsInitial,
        input.referenceDate,
        firstComp,
        input.id,
        userId,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO installment_contracts (
        id, user_id, category_id, payment_method_id, contract_name, installment_amount,
        total_installments, paid_installments_initial, reference_date, first_competence_year_month, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        generateId("inst"),
        userId,
        input.categoryId,
        input.paymentMethodId,
        input.contractName.trim(),
        roundMoney(input.installmentAmount).toFixed(2),
        input.totalInstallments,
        input.paidInstallmentsInitial,
        input.referenceDate,
        firstComp,
      ]
    );
  }
  await markRealDataMobile(userId);
}

export async function deleteLocalInstallment(userId: string, id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM installment_contracts WHERE id = ? AND user_id = ?", [
    id,
    userId,
  ]);
}

export async function saveLocalPaymentMethod(
  userId: string,
  input: {
    id?: string;
    name: string;
    isCreditCard: boolean;
    closingDay: number | null;
    dueDay: number | null;
    active?: boolean;
  }
): Promise<void> {
  const db = await getDb();
  if (input.id) {
    await db.runAsync(
      `UPDATE payment_methods
       SET name = ?, is_credit_card = ?, closing_day = ?, due_day = ?, active = ?
       WHERE id = ? AND user_id = ?`,
      [
        input.name.trim(),
        input.isCreditCard ? 1 : 0,
        input.isCreditCard ? input.closingDay : null,
        input.isCreditCard ? input.dueDay : null,
        input.active === false ? 0 : 1,
        input.id,
        userId,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO payment_methods (id, user_id, name, is_credit_card, closing_day, due_day, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        generateId("pm"),
        userId,
        input.name.trim(),
        input.isCreditCard ? 1 : 0,
        input.isCreditCard ? input.closingDay : null,
        input.isCreditCard ? input.dueDay : null,
      ]
    );
  }
}

export async function saveLocalCategory(
  userId: string,
  input: {
    id?: string;
    name: string;
    type: CategoryType;
    expenseNature: ExpenseNature | null;
    defaultWeightPct: number;
    color: string;
    active?: boolean;
  }
): Promise<void> {
  const db = await getDb();
  const nature = input.type === "INCOME" || input.type === "EXPENSE" ? input.expenseNature : null;
  const weight = input.type === "EXPENSE" ? roundMoney(input.defaultWeightPct).toFixed(2) : "0.00";

  if (input.id) {
    await db.runAsync(
      `UPDATE categories
       SET name = ?, type = ?, expense_nature = ?, default_weight_pct = ?, color = ?, active = ?
       WHERE id = ? AND user_id = ?`,
      [
        input.name.trim(),
        input.type,
        nature,
        weight,
        input.color,
        input.active === false ? 0 : 1,
        input.id,
        userId,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO categories (id, user_id, name, type, expense_nature, default_weight_pct, color, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [generateId("cat"), userId, input.name.trim(), input.type, nature, weight, input.color]
    );
  }
}

export async function upsertLocalBudgetOverride(
  userId: string,
  categoryId: string,
  yearMonth: number,
  targetAmount: number | null
): Promise<void> {
  const db = await getDb();
  if (targetAmount === null) {
    await db.runAsync(
      "DELETE FROM monthly_budgets WHERE user_id = ? AND category_id = ? AND year_month = ?",
      [userId, categoryId, yearMonth]
    );
    return;
  }
  await db.runAsync(
    `INSERT INTO monthly_budgets (id, user_id, category_id, year_month, target_amount)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, category_id, year_month) DO UPDATE SET target_amount = excluded.target_amount`,
    [generateId("mb"), userId, categoryId, yearMonth, roundMoney(targetAmount).toFixed(2)]
  );
}

/**
 * Substitui os dados locais do usuário por um snapshot completo baixado da API Web.
 */
export async function replaceLocalDatasetFromCloud(
  userId: string,
  cloud: {
    settings: UserSettingsInput;
    categories: CategoryInput[];
    paymentMethods: PaymentMethodInput[];
    overrides: MonthlyBudgetOverrideInput[];
    transactions: TransactionInput[];
    recurringRules: RecurringRuleInput[];
    installmentContracts: InstallmentContractInput[];
  }
): Promise<void> {
  const db = await getDb();

  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM transactions WHERE user_id = ?", [userId]);
    await db.runAsync("DELETE FROM recurring_rules WHERE user_id = ?", [userId]);
    await db.runAsync("DELETE FROM installment_contracts WHERE user_id = ?", [userId]);
    await db.runAsync("DELETE FROM monthly_budgets WHERE user_id = ?", [userId]);
    await db.runAsync("DELETE FROM categories WHERE user_id = ?", [userId]);
    await db.runAsync("DELETE FROM payment_methods WHERE user_id = ?", [userId]);

    await db.runAsync(
      `UPDATE user_settings
       SET monthly_income_estimate = ?, monthly_savings_goal = ?, savings_goal_type = ?,
           budget_mode = ?, initial_emergency_fund = ?, emergency_fund_months = ?,
           warning_threshold_pct = ?, onboarding_completed = ?, has_real_data = ?
       WHERE user_id = ?`,
      [
        roundMoney(cloud.settings.monthlyIncomeEstimate).toFixed(2),
        roundMoney(cloud.settings.monthlySavingsGoal).toFixed(2),
        cloud.settings.savingsGoalType,
        cloud.settings.budgetMode,
        roundMoney(cloud.settings.initialEmergencyFund).toFixed(2),
        cloud.settings.emergencyFundMonths,
        Number(cloud.settings.warningThresholdPct).toFixed(2),
        cloud.settings.onboardingCompleted ? 1 : 0,
        cloud.settings.hasRealData ? 1 : 0,
        userId,
      ]
    );

    for (const c of cloud.categories) {
      await db.runAsync(
        `INSERT INTO categories (id, user_id, name, type, expense_nature, default_weight_pct, color, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          userId,
          c.name,
          c.type,
          c.expenseNature,
          roundMoney(c.defaultWeightPct).toFixed(2),
          c.color,
          c.active ? 1 : 0,
        ]
      );
    }

    for (const pm of cloud.paymentMethods) {
      await db.runAsync(
        `INSERT INTO payment_methods (id, user_id, name, is_credit_card, closing_day, due_day, active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [pm.id, userId, pm.name, pm.isCreditCard ? 1 : 0, pm.closingDay, pm.dueDay, pm.active ? 1 : 0]
      );
    }

    for (const o of cloud.overrides) {
      await db.runAsync(
        `INSERT INTO monthly_budgets (id, user_id, category_id, year_month, target_amount)
         VALUES (?, ?, ?, ?, ?)`,
        [generateId("mb"), userId, o.categoryId, o.yearMonth, roundMoney(o.targetAmount).toFixed(2)]
      );
    }

    for (const t of cloud.transactions) {
      await db.runAsync(
        `INSERT INTO transactions (
          id, user_id, category_id, payment_method_id, description, amount,
          transaction_date, competence_year_month, notes, origin_type, origin_id, is_demo, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          t.id,
          userId,
          t.categoryId,
          t.paymentMethodId,
          t.description,
          roundMoney(t.amount).toFixed(2),
          String(t.transactionDate).slice(0, 10),
          t.competenceYearMonth,
          t.notes,
          t.originType,
          t.originId,
          t.isDemo ? 1 : 0,
          new Date().toISOString(),
        ]
      );
    }

    for (const r of cloud.recurringRules) {
      await db.runAsync(
        `INSERT INTO recurring_rules (
          id, user_id, category_id, payment_method_id, description, amount,
          day_of_month, start_year_month, end_year_month, active, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          userId,
          r.categoryId,
          r.paymentMethodId,
          r.description,
          roundMoney(r.amount).toFixed(2),
          r.dayOfMonth,
          r.startYearMonth,
          r.endYearMonth,
          r.active ? 1 : 0,
          r.isDemo ? 1 : 0,
        ]
      );
    }

    for (const c of cloud.installmentContracts) {
      await db.runAsync(
        `INSERT INTO installment_contracts (
          id, user_id, category_id, payment_method_id, contract_name, installment_amount,
          total_installments, paid_installments_initial, reference_date, first_competence_year_month, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          userId,
          c.categoryId,
          c.paymentMethodId,
          c.contractName,
          roundMoney(c.installmentAmount).toFixed(2),
          c.totalInstallments,
          c.paidInstallmentsInitial,
          String(c.referenceDate).slice(0, 10),
          c.firstCompetenceYearMonth,
          c.isDemo ? 1 : 0,
        ]
      );
    }
  });
}
