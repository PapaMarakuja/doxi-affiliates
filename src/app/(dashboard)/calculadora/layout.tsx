import { protectAdminRoute } from "@/src/lib/auth/protect";
import { Calculadora } from "./Calculadora";

export default async function CalculadoraLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await protectAdminRoute();

  // A tela mora no layout: ele continua montado quando a URL muda, então os rascunhos não se perdem
  return (
    <>
      <Calculadora />
      {children}
    </>
  );
}
