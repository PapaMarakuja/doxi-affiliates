/** O Next remonta o template a cada troca de página, então a animação de entrada toca de novo. */
export default function PageTemplate({ children }: { children: React.ReactNode }) {
  return <div className="view-enter">{children}</div>;
}
