import { protectAdminRoute } from "@/src/lib/auth/protect";

export default async function CalculadoraLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await protectAdminRoute();

  return <>{children}</>;
}
