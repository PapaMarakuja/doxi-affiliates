"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircle, faCircleCheck, faGift, faListCheck } from "@fortawesome/free-solid-svg-icons";
import { LastMonthPrizes } from "@/src/components/dashboard/LastMonthPrizes";
import { MedalShelf } from "@/src/components/dashboard/MedalShelf";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useNavigation } from "@/src/contexts/NavigationContext";
import { useUser } from "@/src/contexts/UserContext";
import { getPrizeLabel } from "@/src/lib/achievements/achievementMappings";
import { getAchievementIcon } from "@/src/lib/achievements/iconMap";
import { getNextGoal } from "@/src/lib/achievements/progress";
import { formatCurrency } from "@/src/lib/utils";
import type { AffiliateAchievementsData } from "@/src/types/achievements";

/** Lista do primeiro acesso. Some sozinha quando tudo está feito. */
export function FirstSteps({ hasSales }: { hasSales: boolean }) {
  const { affiliate, openProfile } = useUser();
  const { navigate } = useNavigation();
  if (!affiliate) return null;

  const editProfile = () => openProfile(true);
  const steps = [
    { label: "Cadastre seu e-mail", done: !!affiliate.contact_email, action: editProfile },
    { label: "Cadastre seu telefone", done: !!affiliate.contact_phone, action: editProfile },
    { label: "Diga como quer receber (Pix ou cupom)", done: !!affiliate.pix_key || affiliate.payout_method === "cupom", action: editProfile },
    { label: "Divulgue um produto e faça a primeira venda", done: hasSales, action: () => navigate("/divulgar") },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  if (doneCount === steps.length) return null;

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="icon-tile icon-tile--sm"><FontAwesomeIcon icon={faListCheck} /></div>
        <div>
          <h3 className="section-title">Primeiros passos</h3>
          <p className="section-desc">{doneCount} de {steps.length} prontos</p>
        </div>
      </div>
      <ul className="flex flex-col gap-1">
        {steps.map((step) => (
          <li key={step.label} className="flex min-h-11 items-center gap-3">
            <FontAwesomeIcon icon={step.done ? faCircleCheck : faCircle} className={step.done ? "text-success" : "text-line"} />
            <span className={`min-w-0 flex-1 text-sm ${step.done ? "text-muted line-through" : "text-main"}`}>
              {step.label}
              {step.done && <span className="sr-only"> (feito)</span>}
            </span>
            {!step.done && (
              <Button type="button" size="sm" outline className="w-auto" onClick={step.action} aria-label={`Fazer: ${step.label}`}>Fazer</Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Conquistas no painel: o que ficou do mês passado, a próxima meta e as medalhas. */
export function AchievementsHome() {
  const [data, setData] = useState<AffiliateAchievementsData | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/achievements");
        if (!res.ok) throw new Error(`GET /api/achievements ${res.status}`);
        setData((await res.json()).data);
      } catch (err) {
        console.error(err); // sem o cartão o painel continua útil
      }
    }
    load();
  }, []);

  if (!data) return null;

  return (
    <>
      <LastMonthPrizes data={data} onChange={(lastMonth) => setData({ ...data, lastMonth })} />
      <NextGoalCard data={data} />
      <MedalShelf definitions={data.definitions} progress={data.progress} />
    </>
  );
}

/** O prêmio mais perto de sair, ou o aviso de que já tem um esperando. */
function NextGoalCard({ data }: { data: AffiliateAchievementsData }) {
  const { navigate } = useNavigation();
  const waiting = data.progress.filter((p) => p.unlocked && !p.claimed).length;
  const goal = getNextGoal(data.definitions, data.progress);
  if (!waiting && !goal) return null;

  if (waiting) {
    return (
      <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6">
        <div className="icon-tile icon-tile--sm"><FontAwesomeIcon icon={faGift} /></div>
        <div className="min-w-0 flex-1">
          <h3 className="section-title">{waiting === 1 ? "Você tem um prêmio pra resgatar!" : `Você tem ${waiting} prêmios pra resgatar!`}</h3>
          <p className="section-desc">Você bateu a meta. Agora é só pegar.</p>
        </div>
        <Button type="button" className="sm:w-auto sm:px-6" onClick={() => navigate("/brindes")}>Resgatar</Button>
      </Card>
    );
  }

  if (!goal) return null;
  const { definition, progress } = goal;
  const missing = definition.goal - progress.value;
  const missingLabel =
    definition.metric === "total_commission"
      ? `Faltam ${formatCurrency(missing)} em comissões`
      : missing === 1 ? "Falta 1 venda" : `Faltam ${missing} vendas`;

  return (
    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6">
      <div className="icon-tile icon-tile--sm"><FontAwesomeIcon icon={getAchievementIcon(definition.icon_key)} /></div>
      <div className="min-w-0 flex-1">
        <p className="section-desc">Próxima meta: {definition.title}</p>
        <h3 className="section-title">{missingLabel} para ganhar {getPrizeLabel(definition)}</h3>
        <div className="progress-track mt-3">
          <div className="progress-fill progress-fill--brand" style={{ width: `${(progress.value / definition.goal) * 100}%` }} />
        </div>
        {definition.reset_period === "monthly" && <p className="mt-2 text-xs text-muted">Vale até o fim do mês e recomeça no próximo.</p>}
      </div>
      <Button type="button" outline className="sm:w-auto sm:px-6" onClick={() => navigate("/brindes")}>Ver conquistas</Button>
    </Card>
  );
}
