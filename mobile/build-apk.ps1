$ErrorActionPreference = "Stop"

Write-Host "=== Controle Financeiro Pro — Build Local de APK Android ===" -ForegroundColor Cyan

# 1. Localiza JAVA_HOME (prefere Android Studio JBR)
$javaCandidates = @(
  "C:\Program Files\Android\Android Studio\jbr",
  $env:JAVA_HOME,
  [Environment]::GetEnvironmentVariable("JAVA_HOME", "User"),
  [Environment]::GetEnvironmentVariable("JAVA_HOME", "Machine")
)
$resolvedJava = $null
foreach ($c in $javaCandidates) {
  if ($c -and (Test-Path (Join-Path $c "bin\java.exe"))) {
    $resolvedJava = $c.TrimEnd("\")
    break
  }
}
if (-not $resolvedJava) {
  Write-Error "JDK nao encontrado."
  exit 1
}
$env:JAVA_HOME = $resolvedJava
$env:PATH = "$resolvedJava\bin;$env:PATH"
Write-Host "JAVA_HOME: $env:JAVA_HOME" -ForegroundColor Green

# 2. Localiza ANDROID_HOME
$sdkCandidates = @(
  $env:ANDROID_HOME,
  $env:ANDROID_SDK_ROOT,
  "$env:LOCALAPPDATA\Android\Sdk",
  "C:\Android\Sdk"
)
$resolvedSdk = $null
foreach ($s in $sdkCandidates) {
  if ($s -and (Test-Path $s)) {
    $resolvedSdk = $s.TrimEnd("\")
    break
  }
}
if (-not $resolvedSdk) {
  Write-Error "Android SDK nao encontrado."
  exit 1
}
$env:ANDROID_HOME = $resolvedSdk
$env:ANDROID_SDK_ROOT = $resolvedSdk
$env:PATH = "$resolvedSdk\platform-tools;$env:PATH"
Write-Host "ANDROID_HOME: $env:ANDROID_HOME" -ForegroundColor Green

$env:EXPO_NO_METRO_WORKSPACE_ROOT = "1"
$env:EXPO_PUBLIC_API_URL = "https://controle-financeiro-pro-iota.vercel.app"

$escapedSdk = $resolvedSdk.Replace("\", "\\").Replace(":", "\:")
Set-Content -Path "android\local.properties" -Value "sdk.dir=$escapedSdk" -Encoding ASCII

Write-Host "`nCompilando APK Release via Gradle (usando C:\b para evitar limite de 260 caracteres)..." -ForegroundColor Yellow
Push-Location "android"
try {
  & .\gradlew.bat assembleRelease --no-daemon
  if ($LASTEXITCODE -ne 0) { throw "Gradle falhou com codigo $LASTEXITCODE." }
} finally {
  Pop-Location
}

$apkSource = "android\app\build\outputs\apk\release\app-release.apk"
$apkTarget = "ControleFinanceiroPro.apk"
if (-not (Test-Path $apkSource)) { throw "APK nao encontrado em $apkSource" }

Copy-Item $apkSource $apkTarget -Force
$sizeMb = [Math]::Round((Get-Item $apkTarget).Length / 1MB, 2)
Write-Host "`nAPK gerado com sucesso: $((Resolve-Path $apkTarget).Path) ($sizeMb MB)" -ForegroundColor Green
