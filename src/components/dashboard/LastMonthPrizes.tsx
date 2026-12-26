"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGift } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { LastMonthPrizesModal } from "@/src/components/ui/LastMonthPrizesModal";
import type { AchievementProgress, AffiliateAchievementsData } from "@/src/types/achievements";

const SEEN_KEY = "doxi_last_month_prizes_seen";

const currentMonth = () => new Date().toISOString().slice(0, 7);

// Sem armazenamento (servidor ou navegador bloqueado) a janela só abre de novo na próxima visita
function wasSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === currentMonth();
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, currentMonth());
  } catch {}
}

interface LastMonthPrizesProps {
  data: Pick<AffiliateAchievementsData, "definitions" | "lastMonth">;
  /** Recebe o que ainda falta pegar. */
  onChange: (remaining: AchievementProgress[]) => void;
}

/** Prêmios do mês que acabou e ninguém pegou. A janela abre sozinha uma vez por mês; o cartão fica até pegar. */
export function LastMonthPrizes({ data, onChange }: LastMonthPrizesProps) {
  const count = data.lastMonth.length;
  const [open, setOpen] = useState(() => !wasSeen());
  const isOpen = open && count > 0;

  useEffect(() => {
    if (isOpen) markSeen();
  }, [isOpen]);

  return (
    <>
      {count > 0 && (
        <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6">
          <div className="icon-tile icon-tile--sm"><FontAwesomeIcon icon={faGift} /></div>
          <div className="min-w-0 flex-1">
            <h3 className="section-title">
              {count === 1 ? "Ficou 1 prêmio do mês passado" : `Ficaram ${count} prêmios do mês passado`}
            </h3>
            <p className="section-desc">Dá pra pegar até o fim deste mês. Depois disso, expira.</p>
          </div>
          <Button type="button" className="sm:w-auto sm:px-6" onClick={() => setOpen(true)}>Ver e pegar</Button>
        </Card>
      )}
      <LastMonthPrizesModal isOpen={isOpen} onClose={() => setOpen(false)} data={data} onChange={onChange} />
    </>
  );
}
