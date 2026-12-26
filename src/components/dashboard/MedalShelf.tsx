"use client";

import React, { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMedal } from "@fortawesome/free-solid-svg-icons";
import { MedalBadge } from "@/src/components/dashboard/MedalBadge";
import { Card } from "@/src/components/ui/Card";
import { getAchievementIcon } from "@/src/lib/achievements/iconMap";
import { cn, formatCurrency, formatNumber } from "@/src/lib/utils";
import type { AchievementDefinition, AffiliateAchievementsData } from "@/src/types/achievements";

const HEADER_HEIGHT = 72;
const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

/** As medalhas do próprio afiliado. As mensais acumulam: uma por mês em que a meta foi batida. */
export function MedalShelf({ definitions, progress }: Pick<AffiliateAchievementsData, "definitions" | "progress">) {
  const shelfRef = useRef<HTMLDivElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const medals = definitions.flatMap((definition) => {
    const wins = progress.find((p) => p.achievement_id === definition.id)?.medals ?? [];
    return wins.length > 0 ? [{ definition, wins }] : [];
  });
  const total = medals.reduce((sum, medal) => sum + medal.wins.length, 0);

  // No toque não existe "sair com o mouse": fecha ao tocar fora
  useEffect(() => {
    if (!openId) return;
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target as Element).closest(`[data-medal="${openId}"]`)) setOpenId(null);
    };
    const closeOnEsc = (event: KeyboardEvent) => event.key === "Escape" && setOpenId(null);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEsc);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEsc);
    };
  }, [openId]);

  /** Abre o balão centralizado na medalha, sem passar das bordas da estante nem do menu fixo no topo. */
  const show = (id: string, target: Element) => {
    const item = target.closest("li");
    const tip = item?.querySelector<HTMLElement>(".medal-tip");
    const shelf = shelfRef.current?.getBoundingClientRect();
    if (!item || !tip || !shelf) return;
    const medal = item.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    const center = medal.left + medal.width / 2;
    // Direto no elemento: a posição continua valendo enquanto o balão some, sem pular
    tip.style.setProperty("--tip-shift", `${Math.max(shelf.left + half, Math.min(center, shelf.right - half)) - center}px`);
    tip.classList.toggle("medal-tip--below", medal.top - tip.offsetHeight < HEADER_HEIGHT);
    setOpenId(id);
  };
  const hide = (id: string) => setOpenId((current) => (current === id ? null : current));

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="icon-tile icon-tile--sm"><FontAwesomeIcon icon={faMedal} /></div>
        <div>
          <h3 className="section-title">Minhas medalhas{total > 0 && ` (${total})`}</h3>
          <p className="section-desc">Cada uma é um pedaço do seu esforço com a Doxi. Só você vê.</p>
        </div>
      </div>

      {total === 0 ? (
        <p className="text-sm text-muted">Sua estante está vazia por enquanto. A primeira medalha sai com 1 venda no mês!</p>
      ) : (
        <div ref={shelfRef} className="medal-shelf">
          <ul className="medal-strip">
            {medals.map(({ definition, wins }) => {
              const { id } = definition;
              const isOpen = openId === id;
              return (
                <li
                  key={id}
                  data-medal={id}
                  className={cn("medal", isOpen && "is-open")}
                  style={{ "--medal-color": definition.color_hex || "var(--pink-dark)" } as React.CSSProperties}
                  onPointerEnter={(e) => e.pointerType === "mouse" && show(id, e.currentTarget)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && hide(id)}
                >
                  <button
                    type="button"
                    className="medal-button"
                    aria-labelledby={`medal-${id}`}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && show(id, e.currentTarget)}
                    onBlur={() => hide(id)}
                    onPointerUp={(e) => e.pointerType !== "mouse" && (isOpen ? hide(id) : show(id, e.currentTarget))}
                  >
                    <MedalBadge icon={getAchievementIcon(definition.icon_key)} />
                    {wins.length > 1 && <span className="medal-count">{wins.length}</span>}
                  </button>
                  <MedalTip definition={definition} wins={wins} />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** Cartão do hover: a insígnia grande, o que a pessoa fez pra ganhar e quantas vezes. */
function MedalTip({ definition, wins }: { definition: AchievementDefinition; wins: string[] }) {
  const { metric, goal, reset_period } = definition;
  const amount =
    metric === "total_commission" ? `${formatCurrency(goal)} em comissões` : `${formatNumber(goal)} ${goal === 1 ? "venda" : "vendas"}`;
  const period = { never: metric === "total_commission" ? "" : " no total", monthly: " no mês", weekly: " na semana" }[reset_period];

  return (
    <div role="tooltip" id={`medal-${definition.id}`} className="medal-tip">
      <MedalBadge icon={getAchievementIcon(definition.icon_key)} className="medal-art--big" />
      <p className="mt-3 text-[13px] text-muted">{amount}{period}</p>
      <p className="medal-name">{definition.title}</p>
      <p className="text-[13px] text-main">
        {wins.length > 1 ? `${wins.length} vezes, a última em ${monthFormat.format(new Date(wins[0]))}` : `Conquistada em ${monthFormat.format(new Date(wins[0]))}`}
      </p>
    </div>
  );
}
