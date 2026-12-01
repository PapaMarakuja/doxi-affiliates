import { protectAdminRoute } from "@/src/lib/auth/protect";

export default async function ExpedicaoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await protectAdminRoute();

  return <>{children}</>;
}
