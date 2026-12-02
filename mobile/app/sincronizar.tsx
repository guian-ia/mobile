import React, { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useFinance } from "../src/context/FinanceContext";
import { Card, COLORS, PrimaryButton, ScreenContainer } from "../src/components/ui";
import {
  connectToWebServer,
  disconnectWebServer,
  getWebConnectionState,
  pullFromWebToMobile,
  pushFromMobileToWeb,
} from "../src/sync/web-sync";

export default function SincronizarMobileScreen() {
  const { user, refreshData } = useFinance();

  const [serverUrl, setServerUrl] = useState("http://192.168.0.10:3000");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getWebConnectionState().then((st) => {
      setServerUrl(st.serverUrl);
      setConnectedEmail(st.connectedEmail);
      setIsConnected(st.isConnected);
      if (!email && user?.email) setEmail(user.email);
    });
  }, [user, email]);

  async function handleConnect() {
    setBusy(true);
    try {
      const res = await connectToWebServer({
        serverUrl,
        email,
        password,
        name: user?.name,
        mode: authMode,
      });
      setConnectedEmail(res.email);
      setIsConnected(true);
      setPassword("");
      Alert.alert("Conectado!", `Autenticado na Web como ${res.email}.`);
    } catch (err) {
      Alert.alert("Falha na conexão", err instanceof Error ? err.message : "Erro ao conectar.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePull() {
    if (!user) return;
    setBusy(true);
    try {
      await pullFromWebToMobile(user.id);
      await refreshData();
      Alert.alert("Sincronizado!", "Os dados da Web foram baixados para o celular.");
    } catch (err) {
      Alert.alert("Erro ao baixar", err instanceof Error ? err.message : "Falha inesperada.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePush() {
    if (!user) return;
    setBusy(true);
    try {
      const res = await pushFromMobileToWeb(user.id);
      Alert.alert(
        "Enviado para a Web!",
        `Sincronização concluída (${res.syncedTransactions} novo(s) lançamento(s) enviados).`
      );
    } catch (err) {
      Alert.alert("Erro ao enviar", err instanceof Error ? err.message : "Falha inesperada.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.secTitle}>Como funciona o Modo Híbrido</Text>
        <Text style={styles.sub}>
          O aplicativo salva tudo no banco SQLite interno do seu celular para funcionar offline sem
          depender de internet. Quando desejar sincronizar com a versão Web Next.js na sua rede Wi-Fi
          (ou servidor em nuvem), informe o endereço abaixo.
        </Text>
      </Card>

      {isConnected ? (
        <Card style={styles.connectedCard}>
          <Text style={styles.connBadge}>Conectado à API Web</Text>
          <Text style={styles.connSub}>
            Servidor: {serverUrl} • Conta: {connectedEmail}
          </Text>

          <View style={styles.actions}>
            <PrimaryButton
              label={busy ? "Sincronizando..." : "Enviar dados do Celular → Web"}
              onPress={handlePush}
              disabled={busy}
            />
            <PrimaryButton
              label={busy ? "Baixando..." : "Baixar dados da Web → Celular"}
              variant="outline"
              onPress={handlePull}
              disabled={busy}
            />
            <PrimaryButton
              label="Desconectar Servidor Web"
              variant="danger"
              onPress={async () => {
                await disconnectWebServer();
                setIsConnected(false);
                setConnectedEmail(null);
              }}
              disabled={busy}
            />
          </View>
        </Card>
      ) : (
        <Card>
          <Text style={styles.secTitle}>Conectar ao Servidor Next.js</Text>

          <View style={styles.tabs}>
            <Pressable
              onPress={() => setAuthMode("login")}
              style={[styles.tab, authMode === "login" ? styles.tabAct : null]}
            >
              <Text style={authMode === "login" ? styles.tabTxtAct : styles.tabTxt}>
                Login Existente
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setAuthMode("register")}
              style={[styles.tab, authMode === "register" ? styles.tabAct : null]}
            >
              <Text style={authMode === "register" ? styles.tabTxtAct : styles.tabTxt}>
                Criar na Web
              </Text>
            </Pressable>
          </View>

          <Text style={styles.label}>URL do Servidor Web (IP local ou domínio HTTPS)</Text>
          <TextInput
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            placeholder="http://192.168.0.10:3000"
            style={styles.input}
          />

          <Text style={styles.label}>E-mail da conta Web</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          <Text style={styles.label}>Senha da conta Web</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            style={styles.input}
          />

          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              label={busy ? "Conectando..." : "Autenticar com Token Seguro"}
              onPress={handleConnect}
              disabled={busy}
            />
          </View>
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  secTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 6 },
  sub: { fontSize: 12, color: COLORS.muted, lineHeight: 18 },
  connectedCard: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  connBadge: { fontSize: 15, fontWeight: "800", color: COLORS.primaryDark },
  connSub: { fontSize: 12, color: COLORS.muted, marginTop: 3 },
  actions: { marginTop: 14, gap: 10 },
  tabs: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
  },
  tab: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9 },
  tabAct: { backgroundColor: "#fff" },
  tabTxt: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  tabTxtAct: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  label: { fontSize: 12, fontWeight: "700", color: COLORS.text, marginTop: 8, marginBottom: 4 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: "#fff",
  },
});
