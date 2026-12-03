import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import { DEFAULT_WEB_URL } from "../sync/web-sync";
import { COLORS } from "./ui";

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export interface ManualUpdateResult {
  status: "updated" | "up_to_date" | "native_required" | "unavailable";
  message: string;
  downloadUrl?: string;
}

export async function checkForUpdatesManually(): Promise<ManualUpdateResult> {
  // 1. Checa atualização OTA via expo-updates
  if (!__DEV__ && Platform.OS !== "web" && Updates.isEnabled) {
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        const fetched = await Updates.fetchUpdateAsync();
        if (fetched.isNew) {
          return {
            status: "updated",
            message: "Nova atualização baixada com sucesso! Deseja reiniciar o app agora para aplicar?",
          };
        }
      }
    } catch {
      // Continua para checar versão nativa
    }
  }

  // 2. Checa se há novo APK nativo publicado no servidor
  try {
    const res = await fetch(`${DEFAULT_WEB_URL}/api/app-version`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        latestNativeVersion?: string;
        downloadUrl?: string;
        releaseNotes?: string;
      };
      const installed = Constants.expoConfig?.version || "1.0.0";
      if (data.latestNativeVersion && compareSemver(data.latestNativeVersion, installed) > 0) {
        return {
          status: "native_required",
          message: `Nova versão nativa v${data.latestNativeVersion} disponível. ${data.releaseNotes || ""}`.trim(),
          downloadUrl: data.downloadUrl,
        };
      }
    }
  } catch {
    return {
      status: "unavailable",
      message: "Não foi possível consultar o servidor. Verifique sua conexão com a internet.",
    };
  }

  return {
    status: "up_to_date",
    message: "Seu aplicativo já está na versão mais recente!",
  };
}

export function UpdateBanner() {
  const insets = useSafeAreaInsets();
  const [otaReady, setOtaReady] = useState(false);
  const [nativeUpdate, setNativeUpdate] = useState<{
    version: string;
    downloadUrl: string;
  } | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const checkingRef = useRef(false);

  const runSilentCheck = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;

    try {
      // 1. Verifica e baixa atualização OTA silenciosamente em segundo plano
      if (!__DEV__ && Platform.OS !== "web" && Updates.isEnabled) {
        try {
          const result = await Updates.checkForUpdateAsync();
          if (result.isAvailable) {
            const fetched = await Updates.fetchUpdateAsync();
            if (fetched.isNew) {
              setOtaReady(true);
              setDismissed(false);
              return;
            }
          }
        } catch {
          // Falha silenciosa se offline
        }
      }

      // 2. Verifica se existe versão nativa mais nova (APK)
      try {
        const res = await fetch(`${DEFAULT_WEB_URL}/api/app-version`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          latestNativeVersion?: string;
          downloadUrl?: string;
        };
        const installed = Constants.expoConfig?.version || "1.0.0";
        if (
          data.latestNativeVersion &&
          data.downloadUrl &&
          compareSemver(data.latestNativeVersion, installed) > 0
        ) {
          setNativeUpdate({
            version: data.latestNativeVersion,
            downloadUrl: data.downloadUrl,
          });
          setDismissed(false);
        }
      } catch {
        // Offline
      }
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    runSilentCheck();
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        runSilentCheck();
      }
    });
    return () => sub.remove();
  }, [runSilentCheck]);

  if (dismissed || (!otaReady && !nativeUpdate)) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { top: Math.max(insets.top + 8, 16) }]}
    >
      {otaReady ? (
        <View style={styles.otaCard}>
          <View style={styles.iconWrap}>
            <Ionicons name="sparkles" size={18} color="#042F2E" />
          </View>
          <View style={styles.copy}>
            <Text style={styles.title}>Nova atualização pronta!</Text>
            <Text style={styles.sub}>Baixada automaticamente. Toque para aplicar agora.</Text>
          </View>
          <Pressable
            onPress={() => Updates.reloadAsync().catch(() => {})}
            style={({ pressed }) => [styles.applyBtn, pressed ? { opacity: 0.8 } : null]}
          >
            <Text style={styles.applyText}>Atualizar</Text>
          </Pressable>
          <Pressable
            onPress={() => setDismissed(true)}
            hitSlop={10}
            accessibilityLabel="Fechar aviso"
          >
            <Ionicons name="close" size={18} color="#a7f3d0" />
          </Pressable>
        </View>
      ) : nativeUpdate ? (
        <View style={styles.nativeCard}>
          <View style={styles.nativeIcon}>
            <Ionicons name="download-outline" size={18} color="#92400E" />
          </View>
          <View style={styles.copy}>
            <Text style={styles.nativeTitle}>Nova versão v{nativeUpdate.version}</Text>
            <Text style={styles.nativeSub}>Baixe o novo APK para receber novidades nativas.</Text>
          </View>
          <Pressable
            onPress={() => Linking.openURL(nativeUpdate.downloadUrl).catch(() => {})}
            style={({ pressed }) => [styles.nativeBtn, pressed ? { opacity: 0.8 } : null]}
          >
            <Text style={styles.nativeBtnText}>Baixar</Text>
          </Pressable>
          <Pressable onPress={() => setDismissed(true)} hitSlop={10}>
            <Ionicons name="close" size={18} color="#92400E" />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 14,
    right: 14,
    zIndex: 999,
  },
  otaCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(110,231,183,0.35)",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#6ee7b7",
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
  },
  title: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  sub: {
    color: "#d1fae5",
    fontSize: 11,
    marginTop: 1,
  },
  applyBtn: {
    backgroundColor: "#10b981",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  applyText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  nativeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FEF3C7",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#F59E0B",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  nativeIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#FDE68A",
    alignItems: "center",
    justifyContent: "center",
  },
  nativeTitle: {
    color: "#78350F",
    fontSize: 13,
    fontWeight: "800",
  },
  nativeSub: {
    color: "#92400E",
    fontSize: 11,
    marginTop: 1,
  },
  nativeBtn: {
    backgroundColor: "#D97706",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  nativeBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
});
