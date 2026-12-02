import {
  loadLocalFinancialDataset,
  replaceLocalDatasetFromCloud,
  secureDelete,
  secureGet,
  secureSet,
} from "../db/local-db";

const SERVER_URL_KEY = "cfp_web_server_url";
const ACCESS_TOKEN_KEY = "cfp_web_access_token";
const CONNECTED_EMAIL_KEY = "cfp_web_email";

export interface WebConnectionState {
  serverUrl: string;
  connectedEmail: string | null;
  isConnected: boolean;
}

const DEFAULT_WEB_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || "https://controle-financeiro-pro-iota.vercel.app";

export async function getWebConnectionState(): Promise<WebConnectionState> {
  const [url, token, email] = await Promise.all([
    secureGet(SERVER_URL_KEY),
    secureGet(ACCESS_TOKEN_KEY),
    secureGet(CONNECTED_EMAIL_KEY),
  ]);
  return {
    serverUrl: url || DEFAULT_WEB_URL,
    connectedEmail: email,
    isConnected: Boolean(url && token),
  };
}

export async function disconnectWebServer(): Promise<void> {
  await Promise.all([secureDelete(ACCESS_TOKEN_KEY), secureDelete(CONNECTED_EMAIL_KEY)]);
}

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export async function connectToWebServer(params: {
  serverUrl: string;
  email: string;
  password: string;
  name?: string;
  mode: "login" | "register";
}): Promise<{ email: string }> {
  const baseUrl = normalizeBaseUrl(params.serverUrl);
  if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
    throw new Error("A URL do servidor deve começar com http:// ou https://");
  }

  const endpoint =
    params.mode === "register" ? `${baseUrl}/api/auth/register` : `${baseUrl}/api/auth/login`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: params.email.trim().toLowerCase(),
      password: params.password,
      ...(params.mode === "register" ? { name: params.name || "Usuário Mobile", loadDemo: false } : {}),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.accessToken) {
    throw new Error(data.error || `Falha ao autenticar no servidor (${res.status})`);
  }

  await Promise.all([
    secureSet(SERVER_URL_KEY, baseUrl),
    secureSet(ACCESS_TOKEN_KEY, data.accessToken),
    secureSet(CONNECTED_EMAIL_KEY, data.user?.email ?? params.email),
  ]);

  return { email: data.user?.email ?? params.email };
}

export async function pullFromWebToMobile(localUserId: string): Promise<void> {
  const [baseUrl, token] = await Promise.all([
    secureGet(SERVER_URL_KEY),
    secureGet(ACCESS_TOKEN_KEY),
  ]);
  if (!baseUrl || !token) {
    throw new Error("Conecte-se primeiro à sua conta na API Web.");
  }

  const res = await fetch(`${baseUrl}/api/mobile-sync`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro ao baixar dados da Web (${res.status})`);
  }

  await replaceLocalDatasetFromCloud(localUserId, data);
}

export async function pushFromMobileToWeb(localUserId: string): Promise<{ syncedTransactions: number }> {
  const [baseUrl, token] = await Promise.all([
    secureGet(SERVER_URL_KEY),
    secureGet(ACCESS_TOKEN_KEY),
  ]);
  if (!baseUrl || !token) {
    throw new Error("Conecte-se primeiro à sua conta na API Web.");
  }

  const localDataset = await loadLocalFinancialDataset(localUserId);

  const res = await fetch(`${baseUrl}/api/mobile-sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(localDataset),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro ao enviar dados para a Web (${res.status})`);
  }

  return { syncedTransactions: data.syncedTransactions ?? 0 };
}
