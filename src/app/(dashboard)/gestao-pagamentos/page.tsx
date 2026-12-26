"use client";

import React, { useState } from "react";
import { faInbox, faClockRotateLeft, faUsers } from "@fortawesome/free-solid-svg-icons";
import { SegmentedControl } from "@/src/components/ui/SegmentedControl";
import { AffiliateBalances } from "./AffiliateBalances";
import { PayoutsManagement } from "./PayoutsManagement";
import { WithdrawalsQueue } from "./WithdrawalsQueue";

type Tab = "requests" | "affiliates" | "legacy";

export default function GestaoPagamentosPage() {
  const [tab, setTab] = useState<Tab>("requests");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="page-title">Gestão de Pagamentos</h2>
          <p className="page-subtitle">Saques solicitados pelos afiliados. Prazo: 2 dias úteis.</p>
        </div>
        <div className="w-full sm:w-[480px]">
          <SegmentedControl<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: "requests", label: "Solicitações", icon: faInbox },
              { value: "affiliates", label: "Por afiliado", icon: faUsers },
              { value: "legacy", label: "Histórico", icon: faClockRotateLeft },
            ]}
          />
        </div>
      </div>

      <div key={tab} className="view-enter">
        {tab === "requests" && <WithdrawalsQueue />}
        {tab === "affiliates" && <AffiliateBalances />}
        {tab === "legacy" && <PayoutsManagement />}
      </div>
    </div>
  );
}
