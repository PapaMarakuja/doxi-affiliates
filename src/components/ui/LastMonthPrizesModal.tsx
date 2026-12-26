"use client";

import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faGift } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Modal } from "@/src/components/ui/Modal";
import { useToast } from "@/src/contexts/ToastContext";
import { getClaimMessage, getPrizeLabel } from "@/src/lib/achievements/achievementMappings";
import { getAchievementIcon } from "@/src/lib/achievements/iconMap";
import { formatCurrency } from "@/src/lib/utils";
import type { AchievementDefinition, AchievementProgress, AffiliateAchievementsData } from "@/src/types/achievements";

interface LastMonthPrizesModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: Pick<AffiliateAchievementsData, "definitions" | "lastMonth">;
  onChange: (remaining: AchievementProgress[]) => void;
}

async function claimLastMonth(achievementId: string): Promise<boolean> {
  try {
    const res = await fetch("/api/achievements/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ achievement_id: achievementId, last_month: true }),
    });
    return res.ok;
  } catch (err) {
    console.error(err);
    return false;
  }
}

/** Um aviso por tipo de prêmio, com o dinheiro somado. */
function claimMessages(claimed: AchievementDefinition[]): string[] {
  const cash = claimed.filter((d) => d.reward_type === "bonus_cash").reduce((sum, d) => sum + d.reward_value, 0);
  const others = claimed.filter((d) => d.reward_type === "coupon");
  return [
    ...(cash > 0 ? [getClaimMessage("bonus_cash", cash)] : []),
    ...others.map((d) => getClaimMessage("coupon", d.reward_value)),
  ];
}

export function LastMonthPrizesModal({ isOpen, onClose, data, onChange }: LastMonthPrizesModalProps) {
  const { addToast } = useToast();
  const [claiming, setClaiming] = useState(false);

  const today = new Date();
  const month = new Date(today.getFullYear(), today.getMonth() - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  const prizes = data.lastMonth.flatMap((progress) => {
    const definition = data.definitions.find((d) => d.id === progress.achievement_id);
    return definition ? [{ definition, progress }] : [];
  });

  const handleClaimAll = async () => {
    setClaiming(true);
    const claimed: AchievementDefinition[] = [];
    // Um de cada vez: se um falhar, os outros já ficaram garantidos
    for (const { definition } of prizes) {
      if (await claimLastMonth(definition.id)) claimed.push(definition);
    }
    setClaiming(false);

    claimMessages(claimed).forEach((message) => addToast({ message, type: "success" }));

    const remaining = data.lastMonth.filter((p) => !claimed.some((d) => d.id === p.achievement_id));
    if (remaining.length > 0) {
      addToast({ message: "Nem tudo deu certo. Tente pegar o resto de novo.", type: "error" });
    } else {
      onClose();
    }
    onChange(remaining);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Você esqueceu prêmios de ${month}!`} size="md" id="last-month-prizes-modal">
      <div className="flex flex-col gap-5">
        <p className="text-sm text-muted">
          O mês virou e a contagem recomeçou, mas o que você ganhou em {month} ainda é seu. Dá pra pegar até o fim deste mês.
        </p>
        <ul className="flex flex-col gap-3">
          {prizes.map(({ definition, progress }) => (
            <li key={definition.id} className="soft-panel flex items-center gap-3">
              <div className="icon-tile icon-tile--sm"><FontAwesomeIcon icon={getAchievementIcon(definition.icon_key)} /></div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-main">{definition.title}</p>
                <p className="text-sm font-bold text-success first-letter:uppercase">{getPrizeLabel(definition)}</p>
                <p className="text-xs text-muted">
                  {definition.metric === "total_commission"
                    ? `${formatCurrency(progress.value)} em comissões`
                    : progress.value === 1 ? "Você fez 1 venda" : `Você fez ${progress.value} vendas`}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <Button type="button" onClick={handleClaimAll} loading={claiming} disabled={claiming || prizes.length === 0}>
          <FontAwesomeIcon icon={faGift} /> {prizes.length > 1 ? "Pegar tudo" : "Pegar meu prêmio"}
        </Button>
      </div>
    </Modal>
  );
}
