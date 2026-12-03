import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as getExpoUpdates } from "@/app/api/expo-updates/route";
import { GET as getAppVersion } from "@/app/api/app-version/route";

describe("Servidor OTA Expo Updates v1 e App Version", () => {
  it("retorna manifesto Expo Updates v1 multipart válido com UUID e hashes base64url", async () => {
    const req = new NextRequest("https://controle-financeiro-pro-iota.vercel.app/api/expo-updates", {
      headers: {
        "expo-platform": "android",
        "expo-runtime-version": "1.0.0",
        "expo-protocol-version": "1",
      },
    });

    const res = await getExpoUpdates(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("expo-protocol-version")).toBe("1");
    expect(res.headers.get("expo-sfv-version")).toBe("0");
    expect(res.headers.get("content-type")).toContain("multipart/mixed");

    const body = await res.text();
    expect(body).toContain('name="manifest"');
    expect(body).toContain('name="extensions"');

    // Testa também formato JSON para validar campos do manifesto
    const jsonReq = new NextRequest(
      "https://controle-financeiro-pro-iota.vercel.app/api/expo-updates?format=json",
      {
        headers: {
          "expo-platform": "android",
          "expo-runtime-version": "1.0.0",
        },
      }
    );
    const jsonRes = await getExpoUpdates(jsonReq);
    expect(jsonRes.status).toBe(200);
    const manifest = await jsonRes.json();

    // UUID v4 válido exigido pelo ExpoUpdatesUpdate.kt
    expect(manifest.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(manifest.runtimeVersion).toBe("1.0.0");
    expect(manifest.launchAsset.hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(manifest.launchAsset.url).toContain("/ota/1.0.0/android/");
    expect(manifest.launchAsset.key).not.toContain("/");
    expect(Array.isArray(manifest.assets)).toBe(true);
    expect(manifest.assets.length).toBeGreaterThan(0);

    // Se o celular já está nessa mesma atualização, retorna 204 No Content
    const sameReq = new NextRequest(
      "https://controle-financeiro-pro-iota.vercel.app/api/expo-updates",
      {
        headers: {
          "expo-platform": "android",
          "expo-runtime-version": "1.0.0",
          "expo-current-update-id": manifest.id,
        },
      }
    );
    const sameRes = await getExpoUpdates(sameReq);
    expect(sameRes.status).toBe(204);
    expect(sameRes.headers.get("expo-protocol-version")).toBe("1");
  });

  it("retorna 204 para runtimeVersion inexistente e retorna /api/app-version corretamente", async () => {
    const unknownReq = new NextRequest(
      "https://controle-financeiro-pro-iota.vercel.app/api/expo-updates",
      {
        headers: {
          "expo-platform": "android",
          "expo-runtime-version": "9.9.9",
        },
      }
    );
    const unknownRes = await getExpoUpdates(unknownReq);
    expect(unknownRes.status).toBe(204);

    const verRes = await getAppVersion();
    expect(verRes.status).toBe(200);
    const verData = await verRes.json();
    expect(verData.latestNativeVersion).toBe("1.0.0");
    expect(verData.otaUpdateId).toBeTruthy();
  });
});
