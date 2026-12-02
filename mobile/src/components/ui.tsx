import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { addMonths, currentYearMonth, formatYearMonthLong } from "../lib/date";
import type { BudgetStatus, CategoryType } from "../lib/types";
import { CATEGORY_TYPE_LABELS } from "../lib/types";

export const COLORS = {
  bg: "#f8fafc",
  card: "#ffffff",
  border: "#e2e8f0",
  text: "#0f172a",
  muted: "#64748b",
  primary: "#0f766e",
  primaryDark: "#115e59",
  primaryLight: "#f0fdfa",
  income: "#15803d",
  incomeBg: "#dcfce7",
  expense: "#be123c",
  expenseBg: "#ffe4e6",
  warning: "#b45309",
  warningBg: "#fef3c7",
  info: "#0369a1",
  infoBg: "#e0f2fe",
};

export function ScreenContainer({
  children,
  scroll = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
}) {
  if (!scroll) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.flex}>{children}</View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function MonthSelectorBar({
  yearMonth,
  onChange,
}: {
  yearMonth: number;
  onChange: (ym: number) => void;
}) {
  const nowYM = currentYearMonth();

  return (
    <View style={styles.monthBar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mês anterior"
        onPress={() => onChange(addMonths(yearMonth, -1))}
        style={({ pressed }) => [styles.iconHitBox, pressed ? styles.pressed : null]}
      >
        <Ionicons name="chevron-back" size={20} color={COLORS.text} />
      </Pressable>

      <View style={styles.monthCenter}>
        <Ionicons name="calendar-outline" size={16} color={COLORS.primary} />
        <Text style={styles.monthTitle}>{formatYearMonthLong(yearMonth)}</Text>
      </View>

      <View style={styles.monthRight}>
        {yearMonth !== nowYM ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange(nowYM)}
            style={({ pressed }) => [styles.todayChip, pressed ? styles.pressed : null]}
          >
            <Text style={styles.todayChipText}>Hoje</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          onPress={() => onChange(addMonths(yearMonth, 1))}
          style={({ pressed }) => [styles.iconHitBox, pressed ? styles.pressed : null]}
        >
          <Ionicons name="chevron-forward" size={20} color={COLORS.text} />
        </Pressable>
      </View>
    </View>
  );
}

export function StatusBadge({ status }: { status: BudgetStatus }) {
  const bg =
    status === "ESTOUROU"
      ? COLORS.expenseBg
      : status === "ATENCAO"
        ? COLORS.warningBg
        : COLORS.incomeBg;
  const fg =
    status === "ESTOUROU"
      ? COLORS.expense
      : status === "ATENCAO"
        ? COLORS.warning
        : COLORS.income;
  const label =
    status === "ESTOUROU" ? "Estourou" : status === "ATENCAO" ? "Atenção" : "Dentro";

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function TypeBadge({ type }: { type: CategoryType }) {
  const bg =
    type === "INCOME"
      ? COLORS.incomeBg
      : type === "EXPENSE"
        ? COLORS.expenseBg
        : type === "SAVE"
          ? COLORS.primaryLight
          : COLORS.warningBg;
  const fg =
    type === "INCOME"
      ? COLORS.income
      : type === "EXPENSE"
        ? COLORS.expense
        : type === "SAVE"
          ? COLORS.primary
          : COLORS.warning;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{CATEGORY_TYPE_LABELS[type]}</Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "outline" | "danger";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btnBase,
        variant === "primary"
          ? styles.btnPrimary
          : variant === "danger"
            ? styles.btnDanger
            : styles.btnOutline,
        disabled ? styles.disabled : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text
        style={[
          styles.btnText,
          variant === "outline"
            ? { color: COLORS.text }
            : variant === "danger"
              ? { color: COLORS.expense }
              : { color: "#ffffff" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function BottomSheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              onPress={onClose}
              style={styles.iconHitBox}
            >
              <Ionicons name="close" size={22} color={COLORS.muted} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.sheetBody}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  monthBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  monthCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  monthRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  iconHitBox: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  todayChip: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  todayChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  btnBase: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimary: {
    backgroundColor: COLORS.primary,
  },
  btnOutline: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnDanger: {
    backgroundColor: COLORS.expenseBg,
  },
  btnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.5,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.5)",
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  sheetBody: {
    padding: 18,
    paddingBottom: 36,
    gap: 14,
  },
});
