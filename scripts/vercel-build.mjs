import { execSync } from "node:child_process";

// Suporta tanto configuração manual (DATABASE_URL / DIRECT_URL)
// quanto a integração nativa Supabase na Vercel (POSTGRES_PRISMA_URL / POSTGRES_URL_NON_POOLING)
const resolvedDbUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  "";

const resolvedDirectUrl =
  process.env.DIRECT_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  resolvedDbUrl;

const env = {
  ...process.env,
  DATABASE_URL: resolvedDbUrl,
  DIRECT_URL: resolvedDirectUrl,
};

const isPostgres =
  resolvedDbUrl.startsWith("postgres://") || resolvedDbUrl.startsWith("postgresql://");

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: "inherit", env });
}

if (isPostgres) {
  console.log("Detectado PostgreSQL (Supabase / produção). Preparando Prisma PostgreSQL...");
  run("npx prisma generate --schema=prisma/schema.postgresql.prisma");
  if (process.env.SKIP_DB_PUSH !== "true") {
    run("npx prisma db push --schema=prisma/schema.postgresql.prisma --skip-generate");
  } else {
    console.log("SKIP_DB_PUSH=true: pulando prisma db push (tabelas já aplicadas no Supabase).");
  }
} else {
  console.log("Detectado banco SQLite local. Preparando Prisma SQLite...");
  run("npx prisma generate --schema=prisma/schema.prisma");
  if (resolvedDbUrl.startsWith("file:")) {
    run("npx prisma db push --schema=prisma/schema.prisma --skip-generate");
  }
}

run("npx next build");
