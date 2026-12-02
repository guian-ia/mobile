# Controle Financeiro Pro

Plataforma web/mobile responsiva para gestão financeira pessoal, construída a partir do Documento de Engenharia de Requisitos (SRS / PRD).

## Funcionalidades Implementadas

- **Autenticação e Isolamento por Usuário (RNF03)**: Cadastro, login, JWT Access + Refresh Token rotacionado em cookies `HttpOnly`, senhas com `bcryptjs` e isolamento estrito por `userId`.
- **Cadastros Base (RF01 e RF02)**: Categorias padrão pré-configuradas (`Receita`, `Despesa`, `Guardar`, `Retirar`, com natureza `Fixa`/`Variável` e pesos percentuais), formas de pagamento à vista e múltiplos cartões de crédito com ciclo de fechamento e vencimento.
- **Regra de Competência de Cartão (RN01)**: Alocação automática de compras avulsas, recorrências e parcelamentos na fatura correta por `closingDay` e `dueDay`.
- **Motor de Metas e Orçamento (RF03 e RN04)**: Assistente inicial (onboarding), modos *Contas primeiro* e *Reserva primeiro*, precedência automática de receitas fixas sobre estimativa, sobrescrita manual mês a mês e alertas configuráveis (padrão 85% / 100%).
- **Lançamentos Diários, Fixos e Parcelamentos (RF04, RF05, RF06)**: Lançamentos avulsos com filtros e totalizadores, projeção automática de recorrências e controle completo de parcelamentos (saldo devedor, parcelas restantes, próxima parcela `X/N`, previsão de quitação).
- **Visão Geral Mensal, Reserva de Emergência e Relatórios Anuais (RF07, RF08, RF09)**: Dashboard com gráficos interativos, separação contábil estrita da reserva (RN02), cálculo dinâmico da meta de reserva pela média dos últimos 3 meses e matriz anual de 12 meses.
- **Portabilidade de Dados (RNF05)**: Exportação de lançamentos e relatório anual em CSV/XLSX e importação de extratos/faturas em CSV e OFX.
- **Precisão Numérica (RNF01)**: Todos os cálculos financeiros utilizam `decimal.js` e colunas `Decimal` no Prisma.

## Como Executar Localmente (Web)

```bash
npm install
npx prisma db push
npm run dev
```

Acesse `http://localhost:3000`.

## Aplicativo Mobile (Android & iOS — React Native + Expo)

O aplicativo nativo está na pasta `mobile/`, equipado com banco `expo-sqlite` local (funciona 100% offline no celular) e sincronização bidirecional opcional com a API Web (`/api/mobile-sync`).

```bash
cd mobile
npm install --legacy-peer-deps
npm start
```

Escaneie o QR Code no aplicativo **Expo Go** (Android/iOS) ou gere um `.APK` instalável com `npx eas-cli build -p android --profile preview`. Veja detalhes em `mobile/README.md`.

## Testes

```bash
npm test
npm run build
```

## Migração para PostgreSQL em Produção

1. Em `prisma/schema.prisma`, altere `provider = "sqlite"` para `provider = "postgresql"`.
2. Defina `DATABASE_URL`, `JWT_SECRET` e `JWT_REFRESH_SECRET` no `.env` (use `.env.example` como referência).
3. Execute `npx prisma migrate deploy` ou `npx prisma db push`.
