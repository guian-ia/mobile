# Controle Financeiro Pro — Aplicativo Mobile (Android & iOS)

Versão nativa em **React Native + Expo Router + TypeScript**, projetada com arquitetura **Offline-First** (banco SQLite local no próprio celular via `expo-sqlite`) e sincronização bidirecional opcional com a versão Web Next.js.

## Como Testar Agora no Celular (Expo Go)

1. Instale o aplicativo **Expo Go** na Play Store (Android) ou App Store (iOS).
2. No computador, execute:

```bash
cd mobile
npm start
```

3. Escaneie o QR Code exibido no terminal com o celular (ambos na mesma rede Wi-Fi, ou use `npx expo start --tunnel`).

## Como Gerar um Instalador `.APK` para Android

O arquivo `eas.json` já está configurado para gerar `.apk` direto no perfil `preview`:

```bash
cd mobile
npx eas-cli build -p android --profile preview
```

## Sincronização com a Plataforma Web

1. Com o servidor Next.js rodando na raiz (`npm run dev`), descubra o IP local do seu computador (ex.: `http://192.168.0.10:3000`).
2. No aplicativo mobile, abra a aba **Mais → Sincronizar com a Plataforma Web**.
3. Informe a URL, autentique com seu e-mail/senha (o token JWT é salvo com criptografia nativa via `expo-secure-store`) e use os botões de **Enviar dados do Celular → Web** ou **Baixar dados da Web → Celular**.
