import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const [settings, pendingUsersCount] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId: user.userId },
      select: { onboardingCompleted: true },
    }),
    user.role === "SUPER_ADMIN"
      ? prisma.user.count({ where: { status: "PENDING" } })
      : Promise.resolve(0),
  ]);

  return (
    <AppShell
      user={{ name: user.name, email: user.email, role: user.role }}
      pendingUsersCount={pendingUsersCount}
      onboardingCompleted={settings?.onboardingCompleted ?? true}
    >
      {children}
    </AppShell>
  );
}
