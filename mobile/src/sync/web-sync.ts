import {
  loadLocalFinancialDataset,
  replaceLocalDatasetFromCloud,
  secureDelete,
  secureGet,
  secureSet,
  upsertSyncedLocalUser,
  type MobileUser,
  type MobileUserRole,
} from "../db/local-db";

const SERVER_URL_KEY = "cfp_web_server_url";
const ACCESS_TOKEN_KEY = "cfp_web_access_token";
const CONNECTED_EMAIL_KEY = "cfp_web_email";

export interface WebConnectionState {
  serverUrl: string;
  connectedEmail: string | null;
  isConnected: boolean;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: MobileUserRole;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  createdAt: string;
  approvedAt: string | null;
}

export interface AdminUsersResponse {
  users: AdminUserItem[];
  counts: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
}

export class OnlineAuthError extends Error {
  code?: string;
  httpStatus?: number;
  constructor(message: string, code?: string, httpStatus?: number) {
    super(message);
    this.name = "OnlineAuthError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export const DEFAULT_WEB_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || "https://controle-financeiro-pro-iota.vercel.app";

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

async function getActiveBaseUrl(): Promise<string> {
  const saved = await secureGet(SERVER_URL_KEY);
  return normalizeBaseUrl(saved || DEFAULT_WEB_URL);
}

export async function getWebConnectionState(): Promise<WebConnectionState> {
  const [url, token, email] = await Promise.all([
    secureGet(SERVER_URL_KEY),
    secureGet(ACCESS_TOKEN_KEY),
    secureGet(CONNECTED_EMAIL_KEY),
  ]);
  return {
    serverUrl: url || DEFAULT_WEB_URL,
    connectedEmail: email,
    isConnected: Boolean((url || DEFAULT_WEB_URL) && token),
  };
}

export async function disconnectWebServer(): Promise<void> {
  await Promise.all([secureDelete(ACCESS_TOKEN_KEY), secureDelete(CONNECTED_EMAIL_KEY)]);
}

/**
 * Login principal do App Mobile conectado ao servidor (valida aprovação do SuperAdmin).
 * Após autenticar, cria/atualiza o usuário no SQLite local com o mesmo ID e baixa
 * exclusivamente os dados financeiros daquela conta.
 */
export async function loginOnlineUser(params: {
  email: string;
  password: string;
  serverUrl?: string;
}): Promise<MobileUser> {
  const baseUrl = normalizeBaseUrl(params.serverUrl || (await getActiveBaseUrl()));
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: params.email.trim().toLowerCase(),
        password: params.password,
      }),
    });
  } catch {
    throw new OnlineAuthError(
      "Sem conexão com o servidor. Verifique sua internet para entrar na sua conta.",
      "NETWORK_ERROR"
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.accessToken || !data.user) {
    throw new OnlineAuthError(
      data.error || `Falha ao autenticar (${res.status})`,
      data.code,
      res.status
    );
  }

  await Promise.all([
    secureSet(SERVER_URL_KEY, baseUrl),
    secureSet(ACCESS_TOKEN_KEY, data.accessToken),
    secureSet(CONNECTED_EMAIL_KEY, data.user.email),
  ]);

  const role: MobileUserRole = data.user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER";
  const localUser = await upsertSyncedLocalUser({
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    role,
  });

  // Baixa os dados isolados desta conta imediatamente
  await pullFromWebToMobile(localUser.id);

  return localUser;
}

/**
 * Solicitação de cadastro pelo App Mobile.
 * - Primeiro usuário do sistema vira SuperAdmin e entra aprovado imediatamente.
 * - Demais usuários recebem pendingApproval = true e NÃO recebem acesso até o SuperAdmin aprovar.
 */
export async function registerOnlineUser(params: {
  name: string;
  email: string;
  password: string;
  loadDemo: boolean;
  serverUrl?: string;
}): Promise<
  | { pendingApproval: true; message: string; name: string; email: string }
  | { pendingApproval: false; user: MobileUser }
> {
  const baseUrl = normalizeBaseUrl(params.serverUrl || (await getActiveBaseUrl()));
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: params.name.trim(),
        email: params.email.trim().toLowerCase(),
        password: params.password,
        loadDemo: params.loadDemo,
      }),
    });
  } catch {
    throw new OnlineAuthError(
      "Sem conexão com o servidor. É necessário estar online para solicitar cadastro.",
      "NETWORK_ERROR"
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new OnlineAuthError(
      data.error || `Erro ao enviar solicitação (${res.status})`,
      data.code,
      res.status
    );
  }

  if (data.pendingApproval || !data.accessToken) {
    return {
      pendingApproval: true,
      message:
        data.message ||
        "Solicitação enviada! Aguarde a aprovação do SuperAdmin para acessar o sistema.",
      name: data.user?.name || params.name.trim(),
      email: data.user?.email || params.email.trim().toLowerCase(),
    };
  }

  await Promise.all([
    secureSet(SERVER_URL_KEY, baseUrl),
    secureSet(ACCESS_TOKEN_KEY, data.accessToken),
    secureSet(CONNECTED_EMAIL_KEY, data.user.email),
  ]);

  const role: MobileUserRole = data.user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER";
  const localUser = await upsertSyncedLocalUser({
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    role,
  });

  await pullFromWebToMobile(localUser.id);
  return { pendingApproval: false, user: localUser };
}

/**
 * Valida se o token salvo continua aprovado pelo servidor.
 * Se o SuperAdmin suspender ou recusar o usuário, retorna { status: "revoked" }.
 */
export async function verifyOnlineSession(): Promise<
  | { status: "ok"; role: MobileUserRole; name: string; email: string; pendingUsersCount: number }
  | { status: "revoked" }
  | { status: "offline" }
> {
  const [baseUrl, token] = await Promise.all([getActiveBaseUrl(), secureGet(ACCESS_TOKEN_KEY)]);
  if (!token) return { status: "revoked" };

  try {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 401 || res.status === 403) {
      return { status: "revoked" };
    }
    if (!res.ok) {
      return { status: "offline" };
    }
    const data = await res.json().catch(() => ({}));
    if (!data.user) return { status: "revoked" };
    return {
      status: "ok",
      role: data.user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER",
      name: data.user.name,
      email: data.user.email,
      pendingUsersCount: Number(data.pendingUsersCount ?? 0),
    };
  } catch {
    return { status: "offline" };
  }
}

export async function connectToWebServer(params: {
  serverUrl: string;
  email: string;
  password: string;
  name?: string;
  mode: "login" | "register";
}): Promise<{ email: string; pendingApproval?: boolean; message?: string }> {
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
  if (!res.ok) {
    throw new Error(data.error || `Falha ao autenticar no servidor (${res.status})`);
  }

  if (data.pendingApproval || !data.accessToken) {
    return {
      email: data.user?.email ?? params.email,
      pendingApproval: true,
      message: data.message || "Aguardando aprovação do SuperAdmin.",
    };
  }

  await Promise.all([
    secureSet(SERVER_URL_KEY, baseUrl),
    secureSet(ACCESS_TOKEN_KEY, data.accessToken),
    secureSet(CONNECTED_EMAIL_KEY, data.user?.email ?? params.email),
  ]);

  return { email: data.user?.email ?? params.email };
}

export async function pullFromWebToMobile(localUserId: string): Promise<void> {
  const [baseUrl, token] = await Promise.all([getActiveBaseUrl(), secureGet(ACCESS_TOKEN_KEY)]);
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
  const [baseUrl, token] = await Promise.all([getActiveBaseUrl(), secureGet(ACCESS_TOKEN_KEY)]);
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

export async function fetchAdminUsers(): Promise<AdminUsersResponse> {
  const [baseUrl, token] = await Promise.all([getActiveBaseUrl(), secureGet(ACCESS_TOKEN_KEY)]);
  if (!token) {
    throw new Error("Sessão não encontrada. Faça login novamente.");
  }

  const res = await fetch(`${baseUrl}/api/admin/users`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Não foi possível carregar usuários.");
  }
  return data as AdminUsersResponse;
}

export async function updateAdminUserStatus(
  userId: string,
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED"
): Promise<AdminUserItem> {
  const [baseUrl, token] = await Promise.all([getActiveBaseUrl(), secureGet(ACCESS_TOKEN_KEY)]);
  if (!token) {
    throw new Error("Sessão não encontrada.");
  }

  const res = await fetch(`${baseUrl}/api/admin/users/${userId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Erro ao atualizar status do usuário.");
  }
  return data.user as AdminUserItem;
}

export async function deleteAdminUser(userId: string): Promise<void> {
  const [baseUrl, token] = await Promise.all([getActiveBaseUrl(), secureGet(ACCESS_TOKEN_KEY)]);
  if (!token) {
    throw new Error("Sessão não encontrada.");
  }

  const res = await fetch(`${baseUrl}/api/admin/users/${userId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Erro ao excluir usuário.");
  }
}
