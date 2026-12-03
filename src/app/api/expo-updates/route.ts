import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface StoredOtaAsset {
  hash: string;
  key: string;
  contentType: string;
  fileExtension?: string;
  relativePath: string;
}

interface StoredOtaManifest {
  id: string;
  createdAt: string;
  runtimeVersion: string;
  platform: string;
  releaseMessage?: string;
  launchAsset: StoredOtaAsset;
  assets: StoredOtaAsset[];
  metadata?: Record<string, string>;
  extra?: Record<string, unknown>;
}

function sanitizeRuntimeVersion(raw: string): string | null {
  const cleaned = raw.trim();
  if (!/^[a-zA-Z0-9._-]{1,40}$/.test(cleaned)) return null;
  return cleaned;
}

function resolveOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) {
    return `${proto}://${host}`;
  }
  return "https://controle-financeiro-pro-iota.vercel.app";
}

function buildExpoUpdatesMultipart(manifestJson: string): { body: string; boundary: string } {
  const boundary = "expo-updates-cfp-boundary-2026";
  const extensionsJson = JSON.stringify({ assetRequestHeaders: {} });

  const body =
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="manifest"\r\n` +
    `Content-Type: application/json; charset=utf-8\r\n` +
    `\r\n` +
    `${manifestJson}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="extensions"\r\n` +
    `Content-Type: application/json; charset=utf-8\r\n` +
    `\r\n` +
    `${extensionsJson}\r\n` +
    `--${boundary}--\r\n`;

  return { body, boundary };
}

/**
 * Servidor auto-hospedado de Expo Updates (Protocolo v1) na Vercel.
 * Permite que apps Android já instalados baixem e apliquem atualizações JS/UI/assets
 * automaticamente sem precisar reinstalar APK.
 */
export async function GET(req: NextRequest) {
  const platform = (
    req.headers.get("expo-platform") ||
    req.nextUrl.searchParams.get("platform") ||
    "android"
  ).toLowerCase();

  const runtimeRaw =
    req.headers.get("expo-runtime-version") ||
    req.nextUrl.searchParams.get("runtime-version") ||
    "1.0.0";

  const runtimeVersion = sanitizeRuntimeVersion(runtimeRaw);
  if (!runtimeVersion || (platform !== "android" && platform !== "ios")) {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "expo-protocol-version": "1",
        "expo-sfv-version": "0",
        "cache-control": "private, max-age=0",
      },
    });
  }

  const manifestPath = path.join(
    process.cwd(),
    "public",
    "ota",
    runtimeVersion,
    platform,
    "manifest.json"
  );

  let stored: StoredOtaManifest;
  try {
    const raw = await fs.readFile(manifestPath, "utf8");
    stored = JSON.parse(raw) as StoredOtaManifest;
  } catch {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "expo-protocol-version": "1",
        "expo-sfv-version": "0",
        "cache-control": "private, max-age=0",
      },
    });
  }

  const currentUpdateId = req.headers.get("expo-current-update-id")?.trim();
  const forceFormat = req.nextUrl.searchParams.get("format");

  // Se o celular já está rodando exatamente esta atualização OTA, retorna 204 (sem download extra)
  if (currentUpdateId && currentUpdateId.toLowerCase() === stored.id.toLowerCase() && forceFormat !== "json") {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "expo-protocol-version": "1",
        "expo-sfv-version": "0",
        "cache-control": "private, max-age=0",
      },
    });
  }

  const origin = resolveOrigin(req);
  const toAbsoluteUrl = (relativePath: string) => {
    const clean = relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
    return `${origin}${clean}`;
  };

  const expoManifest = {
    id: stored.id,
    createdAt: stored.createdAt,
    runtimeVersion: stored.runtimeVersion,
    launchAsset: {
      hash: stored.launchAsset.hash,
      key: stored.launchAsset.key,
      contentType: stored.launchAsset.contentType,
      url: toAbsoluteUrl(stored.launchAsset.relativePath),
    },
    assets: stored.assets.map((asset) => ({
      hash: asset.hash,
      key: asset.key,
      contentType: asset.contentType,
      fileExtension: asset.fileExtension || ".bin",
      url: toAbsoluteUrl(asset.relativePath),
    })),
    metadata: stored.metadata ?? {},
    extra: stored.extra ?? {},
  };

  if (forceFormat === "json") {
    return NextResponse.json(expoManifest, {
      headers: {
        "expo-protocol-version": "1",
        "expo-sfv-version": "0",
        "cache-control": "private, max-age=0",
      },
    });
  }

  const manifestJson = JSON.stringify(expoManifest);
  const { body, boundary } = buildExpoUpdatesMultipart(manifestJson);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "expo-protocol-version": "1",
      "expo-sfv-version": "0",
      "cache-control": "private, max-age=0",
      "content-type": `multipart/mixed; boundary=${boundary}`,
    },
  });
}
