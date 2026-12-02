import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  loginOnlineUser,
  OnlineAuthError,
  registerOnlineUser,
} from "../src/sync/web-sync";
import { useFinance } from "../src/context/FinanceContext";
import { COLORS, PrimaryButton } from "../src/components/ui";

type ErrorTone = "error" | "pending" | "suspended";

export default function LoginScreen() {
  const { setUser } = useFinance();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadDemo, setLoadDemo] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorTone, setErrorTone] = useState<ErrorTone>("error");
  const [busy, setBusy] = useState(false);
  const [pendingInfo, setPendingInfo] = useState<{
    name: string;
    email: string;
    message: string;
  } | null>(null);

  async function handleSubmit() {
    setError(null);
    setErrorTone("error");

    if (!email.trim() || !password) {
      setError("Preencha seu e-mail e senha.");
      return;
    }
    if (mode === "register" && name.trim().length < 2) {
      setError("Informe seu nome completo (mínimo 2 caracteres).");
      return;
    }
    if (mode === "register" && password.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "register") {
        const result = await registerOnlineUser({
          name: name.trim(),
          email: email.trim(),
          password,
          loadDemo,
        });
        if (result.pendingApproval) {
          setPendingInfo({
            name: result.name,
            email: result.email,
            message: result.message,
          });
          setPassword("");
          return;
        }
        setUser(result.user);
      } else {
        const u = await loginOnlineUser({
          email: email.trim(),
          password,
        });
        setUser(u);
      }
    } catch (err) {
      if (err instanceof OnlineAuthError) {
        if (err.code === "ACCOUNT_PENDING") {
          setErrorTone("pending");
        } else if (err.code === "ACCOUNT_SUSPENDED" || err.code === "ACCOUNT_REJECTED") {
          setErrorTone("suspended");
        }
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Erro ao autenticar.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Fintech Dark Emerald Header */}
          <View style={styles.brandBox}>
            <View style={styles.logoCircle}>
              <Ionicons name="wallet" size={30} color="#6ee7b7" />
            </View>
            <Text style={styles.brandTitle}>Controle Financeiro Pro</Text>
            <View style={styles.lockPill}>
              <Ionicons name="shield-checkmark" size={13} color="#a7f3d0" />
              <Text style={styles.lockPillText}>Privado • Aprovação pelo SuperAdmin</Text>
            </View>
          </View>

          {/* Elevated Card */}
          <View style={styles.card}>
            {pendingInfo ? (
              <View style={styles.pendingBox}>
                <View style={styles.pendingIconWrap}>
                  <Ionicons name="time-outline" size={34} color={COLORS.warning} />
                </View>
                <Text style={styles.pendingTitle}>Solicitação Enviada!</Text>
                <Text style={styles.pendingMsg}>{pendingInfo.message}</Text>

                <View style={styles.pendingMeta}>
                  <Text style={styles.pendingMetaName}>{pendingInfo.name}</Text>
                  <Text style={styles.pendingMetaEmail}>{pendingInfo.email}</Text>
                  <View style={styles.pendingBadge}>
                    <Ionicons name="hourglass-outline" size={12} color={COLORS.warning} />
                    <Text style={styles.pendingBadgeText}>Aguardando aprovação do SuperAdmin</Text>
                  </View>
                </View>

                <PrimaryButton
                  label="Voltar para o Login"
                  onPress={() => {
                    setPendingInfo(null);
                    setMode("login");
                    setError(null);
                  }}
                />
              </View>
            ) : (
              <>
                <View style={styles.tabs}>
                  <Pressable
                    onPress={() => {
                      setMode("login");
                      setError(null);
                    }}
                    style={[styles.tabBtn, mode === "login" ? styles.tabActive : null]}
                  >
                    <Text style={[styles.tabText, mode === "login" ? styles.tabTextActive : null]}>
                      Entrar
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setMode("register");
                      setError(null);
                    }}
                    style={[styles.tabBtn, mode === "register" ? styles.tabActive : null]}
                  >
                    <Text
                      style={[styles.tabText, mode === "register" ? styles.tabTextActive : null]}
                    >
                      Solicitar Cadastro
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.headerCopy}>
                  <Text style={styles.cardTitle}>
                    {mode === "login" ? "Bem-vindo de volta" : "Solicite seu acesso"}
                  </Text>
                  <Text style={styles.cardSub}>
                    {mode === "login"
                      ? "Cada usuário visualiza somente suas próprias finanças."
                      : "Após o envio, o SuperAdmin precisa aprovar sua conta para liberar a entrada."}
                  </Text>
                </View>

                {error ? (
                  <View
                    style={[
                      styles.alertBox,
                      errorTone === "pending"
                        ? styles.alertPending
                        : errorTone === "suspended"
                          ? styles.alertSuspended
                          : styles.alertError,
                    ]}
                  >
                    <Ionicons
                      name={errorTone === "pending" ? "time" : "alert-circle"}
                      size={18}
                      color={
                        errorTone === "pending"
                          ? COLORS.warning
                          : errorTone === "suspended"
                            ? "#c2410c"
                            : COLORS.expense
                      }
                    />
                    <Text
                      style={[
                        styles.alertText,
                        errorTone === "pending"
                          ? { color: "#92400e" }
                          : errorTone === "suspended"
                            ? { color: "#9a3412" }
                            : { color: COLORS.expense },
                      ]}
                    >
                      {error}
                    </Text>
                  </View>
                ) : null}

                {mode === "register" ? (
                  <View style={styles.field}>
                    <Text style={styles.label}>NOME COMPLETO</Text>
                    <View style={styles.inputRow}>
                      <Ionicons name="person-outline" size={18} color={COLORS.muted} />
                      <TextInput
                        value={name}
                        onChangeText={setName}
                        placeholder="Seu nome"
                        placeholderTextColor="#94a3b8"
                        style={styles.input}
                      />
                    </View>
                  </View>
                ) : null}

                <View style={styles.field}>
                  <Text style={styles.label}>E-MAIL</Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="mail-outline" size={18} color={COLORS.muted} />
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="voce@exemplo.com"
                      placeholderTextColor="#94a3b8"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>SENHA</Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      placeholder="Mínimo 6 caracteres"
                      placeholderTextColor="#94a3b8"
                      style={styles.input}
                    />
                    <Pressable
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={10}
                      accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={19}
                        color={COLORS.muted}
                      />
                    </Pressable>
                  </View>
                </View>

                {mode === "register" ? (
                  <View style={styles.demoRow}>
                    <View style={styles.demoInfo}>
                      <Text style={styles.demoTitle}>Iniciar com dados de exemplo</Text>
                      <Text style={styles.demoSub}>
                        Substituídos automaticamente quando você registrar seus primeiros gastos.
                      </Text>
                    </View>
                    <Switch
                      value={loadDemo}
                      onValueChange={setLoadDemo}
                      trackColor={{ true: COLORS.primary, false: "#cbd5e1" }}
                    />
                  </View>
                ) : null}

                <PrimaryButton
                  label={
                    busy
                      ? "Conectando..."
                      : mode === "login"
                        ? "Entrar na Minha Conta"
                        : "Enviar Solicitação"
                  }
                  onPress={handleSubmit}
                  disabled={busy}
                />

                {mode === "register" ? (
                  <View style={styles.infoNote}>
                    <Ionicons name="information-circle-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.infoNoteText}>
                      A primeira conta criada no sistema torna-se automaticamente SuperAdmin.
                    </Text>
                  </View>
                ) : null}
              </>
            )}
          </View>

          <Text style={styles.footerText}>
            Dados financeiros 100% isolados por conta • Sincronização segura com a nuvem
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#042F2E",
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    gap: 20,
  },
  brandBox: {
    alignItems: "center",
    gap: 10,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(110,231,183,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  lockPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(16,185,129,0.16)",
    borderWidth: 1,
    borderColor: "rgba(110,231,183,0.25)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  lockPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#d1fae5",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 26,
    padding: 22,
    gap: 14,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 14,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  tabActive: {
    backgroundColor: "#ffffff",
    shadowColor: "#0f172a",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
  },
  tabTextActive: {
    color: COLORS.text,
  },
  headerCopy: {
    gap: 3,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
  },
  cardSub: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 18,
  },
  alertBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  alertError: {
    backgroundColor: COLORS.expenseBg,
    borderColor: "#fecdd3",
  },
  alertPending: {
    backgroundColor: COLORS.warningBg,
    borderColor: "#fde68a",
  },
  alertSuspended: {
    backgroundColor: "#ffedd5",
    borderColor: "#fed7aa",
  },
  alertText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.muted,
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 10,
  },
  demoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ccfbf1",
  },
  demoInfo: {
    flex: 1,
    gap: 2,
  },
  demoTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primaryDark,
  },
  demoSub: {
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 15,
  },
  infoNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 10,
  },
  infoNoteText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 16,
  },
  pendingBox: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  pendingIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: COLORS.warningBg,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: COLORS.text,
  },
  pendingMsg: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 19,
  },
  pendingMeta: {
    width: "100%",
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pendingMetaName: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
  },
  pendingMetaEmail: {
    fontSize: 13,
    color: COLORS.muted,
  },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: COLORS.warningBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 6,
  },
  pendingBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.warning,
  },
  footerText: {
    fontSize: 11,
    color: "rgba(209,250,229,0.7)",
    textAlign: "center",
  },
});
