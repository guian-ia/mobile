import { execSync } from "child_process";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const MOBILE_DIR = path.join(ROOT_DIR, "mobile");
const DIST_DIR = path.join(MOBILE_DIR, "dist");

const MIME_MAP = {
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  xml: "application/xml",
  json: "application/json",
  js: "application/javascript",
  hbc: "application/javascript",
};

function getMime(ext) {
  const clean = ext.replace(/^\./, "").toLowerCase();
  return MIME_MAP[clean] || "application/octet-stream";
}

function sha256Base64Url(buf) {
  return crypto.createHash("sha256").update(buf).digest("base64url");
}

function md5Hex(buf) {
  return crypto.createHash("md5").update(buf).digest("hex");
}

/**
 * Converte um hash SHA-256 em UUID v4 válido (exigido por UUID.fromString no expo-updates).
 */
function deterministicUuidFromString(seed) {
  const hex = crypto.createHash("sha256").update(seed).digest("hex").slice(0, 32).split("");
  hex[12] = "4"; // versão 4
  hex[16] = ["8", "9", "a", "b"][parseInt(hex[16], 16) % 4]; // variante RFC 4122
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

async function main() {
  const releaseMessage =
    process.argv.slice(2).join(" ").trim() || "Atualização automática Controle Financeiro Pro";

  const appJsonRaw = await fs.readFile(path.join(MOBILE_DIR, "app.json"), "utf8");
  const appJson = JSON.parse(appJsonRaw);
  const expoConfig = appJson.expo || {};
  const runtimeVersion = String(expoConfig.runtimeVersion || expoConfig.version || "1.0.0");

  console.log(`\n=== Publicando pacote OTA Android (runtimeVersion: ${runtimeVersion}) ===`);

  await fs.rm(DIST_DIR, { recursive: true, force: true });

  const env = {
    ...process.env,
    EXPO_NO_METRO_WORKSPACE_ROOT: "1",
    EXPO_NO_TELEMETRY: "1",
    EXPO_PUBLIC_API_URL:
      process.env.EXPO_PUBLIC_API_URL || "https://controle-financeiro-pro-iota.vercel.app",
  };

  execSync("npx expo export --platform android --output-dir dist --clear", {
    cwd: MOBILE_DIR,
    stdio: "inherit",
    env,
  });

  const metadataRaw = await fs.readFile(path.join(DIST_DIR, "metadata.json"), "utf8");
  const metadata = JSON.parse(metadataRaw);
  const androidMeta = metadata?.fileMetadata?.android;

  if (!androidMeta?.bundle) {
    throw new Error("Bundle Android não encontrado em mobile/dist/metadata.json");
  }

  const outBaseDir = path.join(ROOT_DIR, "public", "ota", runtimeVersion, "android");
  const outAssetsDir = path.join(outBaseDir, "assets");

  await fs.rm(outBaseDir, { recursive: true, force: true });
  await fs.mkdir(outAssetsDir, { recursive: true });

  // 1. Launch asset (.hbc bundle)
  const bundleSrc = path.join(DIST_DIR, androidMeta.bundle);
  const bundleBuf = await fs.readFile(bundleSrc);
  const bundleHash = sha256Base64Url(bundleBuf);
  const bundleKey = md5Hex(bundleBuf);
  const bundleFileName = `bundle-${bundleKey.slice(0, 12)}.hbc`;
  await fs.writeFile(path.join(outBaseDir, bundleFileName), bundleBuf);

  const launchAsset = {
    hash: bundleHash,
    key: bundleKey,
    contentType: "application/javascript",
    relativePath: `/ota/${runtimeVersion}/android/${bundleFileName}`,
  };

  // 2. Static assets (fonts, icons, images)
  const assets = [];
  const seenKeys = new Set();

  for (const item of androidMeta.assets || []) {
    const assetSrc = path.join(DIST_DIR, item.path);
    const assetBuf = await fs.readFile(assetSrc);
    const assetHash = sha256Base64Url(assetBuf);
    const assetKey = md5Hex(assetBuf);
    const extClean = String(item.ext || "bin").replace(/^\./, "").toLowerCase();
    const dedupeKey = `${assetKey}.${extClean}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const destFileName = `${assetKey}.${extClean}`;
    await fs.writeFile(path.join(outAssetsDir, destFileName), assetBuf);

    assets.push({
      hash: assetHash,
      key: assetKey,
      contentType: getMime(extClean),
      fileExtension: `.${extClean}`,
      relativePath: `/ota/${runtimeVersion}/android/assets/${destFileName}`,
    });
  }

  const updateId = deterministicUuidFromString(
    `${runtimeVersion}|${bundleHash}|${assets.map((a) => a.hash).join(",")}`
  );

  const manifest = {
    id: updateId,
    createdAt: new Date().toISOString(),
    runtimeVersion,
    platform: "android",
    releaseMessage,
    launchAsset,
    assets,
    metadata: {},
    extra: {
      expoClient: expoConfig,
    },
  };

  await fs.writeFile(
    path.join(outBaseDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );

  // Limpa pasta temporária mobile/dist
  await fs.rm(DIST_DIR, { recursive: true, force: true });

  console.log(`\n✓ Pacote OTA pronto em public/ota/${runtimeVersion}/android/`);
  console.log(`  Update ID : ${updateId}`);
  console.log(`  Bundle    : ${bundleFileName} (${(bundleBuf.length / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`  Assets    : ${assets.length} arquivos`);
  console.log(`  Próximo   : git add public/ota && git commit && git push (Vercel publica automaticamente!)\n`);
}

main().catch((err) => {
  console.error("Erro ao publicar OTA:", err);
  process.exit(1);
});
