import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFinance } from "../src/context/FinanceContext";
import {
  deleteAdminUser,
  fetchAdminUsers,
  updateAdminUserStatus,
  type AdminUserItem,
} from "../src/sync/web-sync";
import { Card, COLORS, ScreenContainer } from "../src/components/ui";

type FilterKey = "ALL" | "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";

const STATUS_STYLE: Record<
  AdminUserItem["status"],
  { label: string; bg: string; fg: string }
> = {
  PENDING: { label: "Pendente", bg: "#fef3c7", fg: "#b45309" },
  APPROVED: { label: "Aprovado", bg: "#dcfce7", fg: "#15803d" },
  SUSPENDED: { label: "Suspenso", bg: "#ffedd5", fg: "#c2410c" },
  REJECTED: { label: "Recusado", bg: "#ffe4e6", fg: "#be123c" },
};

export default function AdminScreen() {
  const { user, syncWithCloud } = useFinance();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    suspended: 0,
  });
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers();
      setUsers(data.users);
      setCounts(data.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar usuários.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === "ALL") return users;
    return users.filter((u) => u.status === filter);
  }, [users, filter]);

  async function handleStatus(
    target: AdminUserItem,
    nextStatus: AdminUserItem["status"],
    verb: string
  ) {
    setBusyId(target.id);
    try {
      await updateAdminUserStatus(target.id, nextStatus);
      await load();
      syncWithCloud().catch(() => {});
      Alert.alert("Atualizado", `Usuário ${target.name} foi ${verb}.`);
    } catch (err) {
      Alert.alert("Erro", err instanceof Error ? err.message : "Falha ao atualizar status.");
    } finally {
      setBusyId(null);
    }
  }

  function confirmDelete(target: AdminUserItem) {
    Alert.alert(
      "Excluir conta",
      `Deseja excluir permanentemente a conta de ${target.name} (${target.email})?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            setBusyId(target.id);
            try {
              await deleteAdminUser(target.id);
              await load();
            } catch (err) {
              Alert.alert("Erro", err instanceof Error ? err.message : "Falha ao excluir.");
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  }

  if (user?.role !== "SUPER_ADMIN") {
    return (
      <ScreenContainer>
        <Card>
          <Text style={styles.emptyTitle}>Acesso restrito ao SuperAdmin</Text>
          <Text style={styles.emptySub}>
            Apenas o administrador principal pode aprovar novos usuários do sistema.
          </Text>
        </Card>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {/* Hero Banner */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Ionicons name="shield-checkmark" size={13} color="#fde68a" />
            <Text style={styles.heroBadgeText}>PAINEL DO SUPERADMIN</Text>
          </View>
          <Pressable
            onPress={load}
            style={({ pressed }) => [styles.refreshBtn, pressed ? { opacity: 0.7 } : null]}
          >
            <Ionicons name="refresh" size={18} color="#ffffff" />
          </Pressable>
        </View>
        <Text style={styles.heroTitle}>Aprovações de Acesso</Text>
        <Text style={styles.heroSub}>
          Cada usuário enxerga apenas suas próprias finanças. Aqui você gerencia somente a
          liberação de cadastros.
        </Text>

        <View style={styles.kpiRow}>
          <View style={styles.kpiPill}>
            <Text style={styles.kpiNum}>{counts.pending}</Text>
            <Text style={styles.kpiLbl}>Pendentes</Text>
          </View>
          <View style={styles.kpiPill}>
            <Text style={styles.kpiNum}>{counts.approved}</Text>
            <Text style={styles.kpiLbl}>Aprovados</Text>
          </View>
          <View style={styles.kpiPill}>
            <Text style={styles.kpiNum}>{counts.total}</Text>
            <Text style={styles.kpiLbl}>Total</Text>
          </View>
        </View>
      </View>

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {(
          [
            { key: "ALL", label: `Todos (${counts.total})` },
            { key: "PENDING", label: `Pendentes (${counts.pending})` },
            { key: "APPROVED", label: `Aprovados (${counts.approved})` },
            { key: "SUSPENDED", label: `Suspensos (${counts.suspended})` },
            { key: "REJECTED", label: `Recusados (${counts.rejected})` },
          ] as Array<{ key: FilterKey; label: string }>
        ).map((item) => {
          const active = filter === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setFilter(item.key)}
              style={[styles.chip, active ? styles.chipActive : null]}
            >
              <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? (
        <Card style={{ backgroundColor: COLORS.expenseBg, borderColor: "#fecdd3" }}>
          <Text style={{ color: COLORS.expense, fontWeight: "700", fontSize: 13 }}>{error}</Text>
        </Card>
      ) : null}

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>Nenhum usuário neste filtro</Text>
          <Text style={styles.emptySub}>
            Novas solicitações de cadastro aparecerão automaticamente nesta lista.
          </Text>
        </Card>
      ) : (
        filtered.map((u) => {
          const st = STATUS_STYLE[u.status];
          const isSelf = u.id === user.id;
          const isBusy = busyId === u.id;

          return (
            <Card
              key={u.id}
              style={
                u.status === "PENDING"
                  ? { borderColor: "#fcd34d", backgroundColor: "#fffbeb" }
                  : undefined
              }
            >
              <View style={styles.userHead}>
                <View
                  style={[
                    styles.avatar,
                    u.role === "SUPER_ADMIN"
                      ? { backgroundColor: "#d97706" }
                      : { backgroundColor: COLORS.primary },
                  ]}
                >
                  <Text style={styles.avatarText}>{u.name.slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={styles.userInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.userName} numberOfLines={1}>
                      {u.name}
                    </Text>
                    {u.role === "SUPER_ADMIN" ? (
                      <View style={styles.adminTag}>
                        <Text style={styles.adminTagText}>ADMIN</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {u.email}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                  <Text style={[styles.statusText, { color: st.fg }]}>{st.label}</Text>
                </View>
              </View>

              {!isSelf ? (
                <View style={styles.actionsRow}>
                  {u.status === "PENDING" ? (
                    <>
                      <Pressable
                        disabled={isBusy}
                        onPress={() => handleStatus(u, "APPROVED", "aprovado")}
                        style={[styles.actionBtn, styles.approveBtn]}
                      >
                        <Ionicons name="checkmark-circle" size={16} color="#ffffff" />
                        <Text style={styles.approveText}>Aprovar</Text>
                      </Pressable>
                      <Pressable
                        disabled={isBusy}
                        onPress={() => handleStatus(u, "REJECTED", "recusado")}
                        style={[styles.actionBtn, styles.rejectBtn]}
                      >
                        <Ionicons name="close-circle" size={16} color={COLORS.expense} />
                        <Text style={styles.rejectText}>Recusar</Text>
                      </Pressable>
                    </>
                  ) : null}

                  {u.status === "APPROVED" ? (
                    <Pressable
                      disabled={isBusy}
                      onPress={() => handleStatus(u, "SUSPENDED", "suspenso")}
                      style={[styles.actionBtn, styles.suspendBtn]}
                    >
                      <Ionicons name="lock-closed" size={15} color="#c2410c" />
                      <Text style={styles.suspendText}>Suspender</Text>
                    </Pressable>
                  ) : null}

                  {u.status === "SUSPENDED" || u.status === "REJECTED" ? (
                    <Pressable
                      disabled={isBusy}
                      onPress={() => handleStatus(u, "APPROVED", "reativado")}
                      style={[styles.actionBtn, styles.approveBtn]}
                    >
                      <Ionicons name="checkmark-circle" size={16} color="#ffffff" />
                      <Text style={styles.approveText}>Reativar</Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    disabled={isBusy}
                    onPress={() => confirmDelete(u)}
                    style={styles.deleteBtn}
                    accessibilityLabel="Excluir usuário"
                  >
                    <Ionicons name="trash-outline" size={17} color={COLORS.expense} />
                  </Pressable>
                </View>
              ) : null}
            </Card>
          );
        })
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: "#042F2E",
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(251,191,36,0.18)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#fde68a",
    letterSpacing: 0.6,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#ffffff",
  },
  heroSub: {
    fontSize: 12,
    color: "rgba(209,250,229,0.82)",
    lineHeight: 17,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  kpiPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
  },
  kpiNum: {
    fontSize: 20,
    fontWeight: "800",
    color: "#ffffff",
  },
  kpiLbl: {
    fontSize: 11,
    fontWeight: "600",
    color: "#a7f3d0",
  },
  chips: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
  },
  chipTextActive: {
    color: "#ffffff",
  },
  loader: {
    paddingVertical: 32,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
  },
  emptySub: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.muted,
    lineHeight: 17,
  },
  userHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 14,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  userName: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
    flexShrink: 1,
  },
  adminTag: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminTagText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#92400e",
  },
  userEmail: {
    fontSize: 12,
    color: COLORS.muted,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  actionBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  approveBtn: {
    backgroundColor: "#059669",
  },
  approveText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13,
  },
  rejectBtn: {
    backgroundColor: COLORS.expenseBg,
    borderWidth: 1,
    borderColor: "#fecdd3",
  },
  rejectText: {
    color: COLORS.expense,
    fontWeight: "700",
    fontSize: 13,
  },
  suspendBtn: {
    backgroundColor: "#ffedd5",
    borderWidth: 1,
    borderColor: "#fed7aa",
  },
  suspendText: {
    color: "#c2410c",
    fontWeight: "700",
    fontSize: 13,
  },
  deleteBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecdd3",
    backgroundColor: "#fff1f2",
    alignItems: "center",
    justifyContent: "center",
  },
});
