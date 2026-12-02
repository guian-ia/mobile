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

## Parte 2 — Colocar a Versão Web Online na Vercel + Banco PostgreSQL Gratuito (3 minutos)

1. Acesse [vercel.com](https://vercel.com) e entre com sua conta do **GitHub**.
2. Clique em **Add New → Project** e selecione o repositório `controle-financeiro-pro`.
   - Deixe o **Root Directory** na raiz (`.`) — a Vercel já detecta automaticamente o `vercel.json` e o `scripts/vercel-build.mjs`.
3. Antes (ou logo após) o deploy, conecte um banco **PostgreSQL gratuito** (sem cartão de crédito):
   - Na Vercel, abra a aba **Storage → Create Database → Neon (Serverless Postgres)** (ou crie grátis em [neon.tech](https://neon.tech) / [supabase.com](https://supabase.com) e copie a Connection String).
   - Ao criar pela aba Storage da Vercel, a variável `DATABASE_URL` é preenchida automaticamente!
4. Em **Settings → Environment Variables**, adicione as 2 chaves de segurança (pode usar qualquer texto aleatório com 32+ caracteres):
   - `JWT_SECRET` = `gere-uma-chave-secreta-aleatoria-com-32-caracteres`
   - `JWT_REFRESH_SECRET` = `gere-outra-chave-secreta-aleatoria-com-32-caracteres`
   - *(Se não usou a integração automática Neon na Vercel, adicione também `DATABASE_URL` com a URL `postgresql://...` do Neon ou Supabase).*
5. Clique em **Deploy** (ou **Redeploy**).
   - O script `scripts/vercel-build.mjs` detecta automaticamente `postgresql://`, gera o Prisma Client para PostgreSQL, cria todas as tabelas no banco (`prisma db push`) e publica o site!
6. Teste se o banco conectou acessando:
   - `https://SEU-APP.vercel.app/api/health` → deve responder `{"status":"ok","database":"connected"}`.
7. **Pronto!** Envie `https://SEU-APP.vercel.app` para as pessoas testarem:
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
