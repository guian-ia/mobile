# Guia de Publicação Online (Web na Vercel + App Android APK)

Tudo já foi preparado no projeto para publicar **100% gratuitamente** e liberar para outras pessoas testarem no celular e no computador.

---

## Parte 1 — Subir o Projeto para o GitHub (2 minutos)

1. Crie um repositório vazio em [github.com/new](https://github.com/new) (ex.: `controle-financeiro-pro`). **Não** marque README/.gitignore lá.
2. No terminal dentro da pasta `c:\Users\DEV\Downloads\financas`, conecte e envie:

```bash
git remote add origin https://github.com/SEU_USUARIO/controle-financeiro-pro.git
git branch -M main
git push -u origin main
```

---

## Parte 2 — Colocar a Versão Web Online na Vercel + Supabase (PostgreSQL Gratuito)

1. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório `guian-ia/mobile` (mantenha o **Root Directory** em `.`).
2. Conecte o **Supabase** (escolha **uma** das duas formas abaixo):
   - **Forma A — Mais rápida (1 clique direto na Vercel)**:
     1. No projeto da Vercel, abra **Storage → Create Database → Supabase** (plano gratuito).
     2. A integração injeta automaticamente `POSTGRES_PRISMA_URL` e `POSTGRES_URL_NON_POOLING` (nosso script já reconhece automaticamente!).
   - **Forma B — Usando um projeto já criado em [supabase.com](https://supabase.com)**:
     1. No painel do Supabase, clique em **Connect** (topo da tela) → aba **ORMs → Prisma** (ou **Connection String**).
     2. Em **Vercel → Settings → Environment Variables**, adicione:
        - `DATABASE_URL` = URL do **Transaction pooler** (porta `6543`, terminando com `?pgbouncer=true`)
        - `DIRECT_URL` = URL do **Session pooler** (porta `5432`)
3. Em **Settings → Environment Variables** na Vercel, adicione também as 2 chaves de autenticação (qualquer texto aleatório com 32+ caracteres):
   - `JWT_SECRET` = `gere-uma-chave-secreta-aleatoria-com-32-caracteres`
   - `JWT_REFRESH_SECRET` = `gere-outra-chave-secreta-aleatoria-com-32-caracteres`
4. Clique em **Deploy** (ou **Redeploy**).
   - O script `scripts/vercel-build.mjs` detecta o Supabase PostgreSQL automaticamente, gera o Prisma Client, cria todas as tabelas no banco (`prisma db push`) e publica o site!
5. Teste se o Supabase conectou acessando:
   - `https://SEU-APP.vercel.app/api/health` → deve responder `{"status":"ok","database":"connected"}`.
6. **Pronto!** Envie `https://SEU-APP.vercel.app` para as pessoas testarem:
   - Cada pessoa cria sua própria conta isolada (com opção de carregar dados de exemplo para testar em 1 clique).
   - No celular (Android ou iPhone), elas podem tocar em **"Adicionar à tela inicial"** e usar como aplicativo (PWA).

---

## Parte 3 — Gerar o Instalador `.APK` do App Mobile Android na Nuvem (Expo EAS)

Assim qualquer pessoa com Android pode instalar o app nativo sem precisar do Expo Go nem do seu computador ligado:

1. (Opcional) Se quiser que o botão **Sincronizar com a Plataforma Web** já venha apontando para o seu link da Vercel, troque `"https://seu-app.vercel.app"` pelo seu link real em `mobile/eas.json`.
2. Crie uma conta gratuita em [expo.dev](https://expo.dev) e execute no terminal:

```bash
cd mobile
npx eas-cli login
npx eas-cli build -p android --profile preview
```

3. Quando a compilação na nuvem terminar (cerca de 5–10 minutos), a Expo gera um **link público + QR Code de download do arquivo `.APK`**.
4. Basta mandar esse link no WhatsApp para as pessoas instalarem no Android!

> **Dica rápida para testar o app mobile sem gerar APK ainda:** você também pode rodar `npx eas-cli update --branch preview --message "Versao de teste"` dentro de `mobile/` para publicar um link/QR Code público na nuvem do Expo Go.
