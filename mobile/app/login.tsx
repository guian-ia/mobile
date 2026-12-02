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
import { Ionicons } from "@expo/vector-icons";
import { loginLocalUser, registerLocalUser } from "../src/db/local-db";
import { useFinance } from "../src/context/FinanceContext";
import { COLORS, PrimaryButton } from "../src/components/ui";

export default function LoginScreen() {
  const { setUser } = useFinance();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadDemo, setLoadDemo] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Preencha e-mail e senha.");
      return;
    }
    if (mode === "register" && name.trim().length < 2) {
      setError("Informe seu nome.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "register") {
        const u = await registerLocalUser({
          name: name.trim(),
          email: email.trim(),
          password,
          loadDemo,
        });
        setUser(u);
      } else {
        const u = await loginLocalUser(email.trim(), password);
        setUser(u);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao autenticar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandBox}>
            <View style={styles.logoCircle}>
              <Ionicons name="wallet" size={30} color="#fff" />
            </View>
            <Text style={styles.brandTitle}>Controle Financeiro Pro</Text>
            <Text style={styles.brandSub}>
              Funciona 100% offline no celular com SQLite local + sincronização opcional com a Web
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.tabs}>
              <Pressable
                onPress={() => {
                  setMode("register");
                  setError(null);
                }}
                style={[styles.tabBtn, mode === "register" ? styles.tabActive : null]}
              >
                <Text style={[styles.tabText, mode === "register" ? styles.tabTextActive : null]}>
                  Criar Conta
                </Text>
              </Pressable>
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
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {mode === "register" ? (
              <View style={styles.field}>
                <Text style={styles.label}>Nome</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Seu nome"
                  style={styles.input}
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>E-mail</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="voce@exemplo.com"
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Senha</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Mínimo 6 caracteres"
                style={styles.input}
              />
            </View>

            {mode === "register" ? (
              <View style={styles.demoRow}>
                <View style={styles.demoInfo}>
                  <Text style={styles.demoTitle}>Carregar dados de exemplo</Text>
                  <Text style={styles.demoSub}>
                    Explore gráficos e metas na hora. Ao registrar gastos reais, os exemplos saem
                    automaticamente (RN03).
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
                  ? "Entrando..."
                  : mode === "register"
                    ? "Criar Conta no Aparelho"
                    : "Acessar Conta"
              }
              onPress={handleSubmit}
              disabled={busy}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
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
    gap: 8,
  },
  logoCircle: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#ffffff",
    textAlign: "center",
  },
  brandSub: {
    fontSize: 13,
    color: "rgba(240,253,250,0.85)",
    textAlign: "center",
    lineHeight: 19,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 20,
    gap: 14,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: "#ffffff",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.muted,
  },
  tabTextActive: {
    color: COLORS.text,
  },
  errorBox: {
    backgroundColor: COLORS.expenseBg,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: COLORS.expense,
    fontSize: 13,
    fontWeight: "600",
  },
  field: {
    gap: 6,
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
  demoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 12,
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
});
