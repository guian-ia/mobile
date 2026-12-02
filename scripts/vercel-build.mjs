import { execSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL || "";
const isPostgres = dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

if (isPostgres) {
  console.log("Detectado banco PostgreSQL (produção/Vercel). Configurando Prisma PostgreSQL...");
  run("npx prisma generate --schema=prisma/schema.postgresql.prisma");
  run("npx prisma db push --schema=prisma/schema.postgresql.prisma --skip-generate");
} else {
  console.log("Detectado banco SQLite local. Configurando Prisma SQLite...");
  run("npx prisma generate --schema=prisma/schema.prisma");
  if (dbUrl.startsWith("file:")) {
    run("npx prisma db push --schema=prisma/schema.prisma --skip-generate");
  }
}

run("npx next build");
