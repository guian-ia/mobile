import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const LATEST_NATIVE_VERSION = "1.0.0";
const MIN_NATIVE_VERSION = "1.0.0";
const APK_DOWNLOAD_URL =
  process.env.APK_DOWNLOAD_URL || "https://github.com/guian-ia/mobile/releases/latest";

/**
 * Informa ao app mobile a versão nativa mais recente (para upgrades de APK quando houver
 * mudança nativa) e os metadados da última atualização OTA publicada.
 */
export async function GET() {
  let otaUpdateId: string | null = null;
  let otaPublishedAt: string | null = null;
  let releaseNotes = "Controle Financeiro Pro atualizado.";

  try {
    const manifestPath = path.join(
      process.cwd(),
      "public",
      "ota",
      LATEST_NATIVE_VERSION,
      "android",
      "manifest.json"
    );
    const raw = await fs.readFile(manifestPath, "utf8");
    const parsed = JSON.parse(raw) as {
      id?: string;
      createdAt?: string;
      releaseMessage?: string;
    };
    otaUpdateId = parsed.id ?? null;
    otaPublishedAt = parsed.createdAt ?? null;
    if (parsed.releaseMessage) {
      releaseNotes = parsed.releaseMessage;
    }
  } catch {
    // Ainda sem pacote OTA publicado
  }

  return NextResponse.json(
    {
      latestNativeVersion: LATEST_NATIVE_VERSION,
      minNativeVersion: MIN_NATIVE_VERSION,
      downloadUrl: APK_DOWNLOAD_URL,
      releaseNotes,
      otaUpdateId,
      otaPublishedAt,
    },
    {
      headers: {
        "cache-control": "no-store",
      },
    }
  );
}
