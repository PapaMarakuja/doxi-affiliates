import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Compila sozinho, sem os imports (só tipos)
const load = (file) => {
  const code = readFileSync(new URL(file, import.meta.url), "utf8").replace(/^import .*$/gm, "");
  const js = ts.transpileModule(code, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const { sumPaidCommissions, getAffiliateBalance } = await load("./affiliateBalance.ts");

test("comissão paga: pagamento antigo só cobre comissão de antes da virada", () => {
  const earned = new Map([
    ["a", { total: 100, beforeCutover: 100 }],
    ["b", { total: 70, beforeCutover: 50 }],
  ]);
  const legacy = [
    { affiliate_id: "a", amount: "15.50" },
    { affiliate_id: "b", amount: 80 }, // 30 a mais: não come os 20 novos de "b" nem o que se deve a "a"
    { affiliate_id: null, amount: 10 },
  ];
  assert.equal(sumPaidCommissions(earned, { legacy, withdrawals: [] }), 65.5);
  assert.equal(sumPaidCommissions(earned, { legacy, withdrawals: [{ affiliate_id: "b", amount: 20 }] }), 85.5);
});

const overview = { liberated: 0, toRelease: 0, bonusCash: 0, legacyDeducted: 0, withdrawn: 0, available: 0 };
const someone = { id: "1", name: "A" };

test("saldo: ganho = pago + pendente, com bônus, saque pago e saque pedido", () => {
  const balance = getAffiliateBalance(
    someone,
    { ...overview, liberated: 100, toRelease: 10, bonusCash: 20, legacyDeducted: 30, withdrawn: 40, available: 50 },
    { paid: 55, rewardCoupons: 25 }
  );
  assert.equal(balance.requested, 15);
  assert.equal(balance.pending, 75);
  assert.equal(balance.commission + balance.bonus, balance.paid + balance.pending);
  assert.equal(balance.overpaid, 0);
});

test("saldo: mostra o que foi pago a mais, e saldo negativo não vira pendente", () => {
  const legacy = getAffiliateBalance(someone, { ...overview, liberated: 156.75, legacyDeducted: 184.04 }, { paid: 184.04, rewardCoupons: 0 });
  assert.equal(legacy.overpaid, 27.29);
  assert.equal(legacy.pending, 0);
  const refunded = getAffiliateBalance(someone, { ...overview, liberated: 30, withdrawn: 50, available: -20 }, { paid: 50, rewardCoupons: 0 });
  assert.equal(refunded.overpaid, 20);
  assert.equal(refunded.pending, 0);
});
