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
const { sumCommissions, getAffiliateBalance } = await load("./commission.ts");

test("soma: só venda paga, e a garantia termina na data de liberação", () => {
  const row = (financial_status, commission, releases_at) => ({ financial_status, commission, releases_at });
  const rows = [
    row("paid", 6.5, "2026-12-10T12:00:00Z"),
    row("paid", 10, "2026-12-20T12:00:00Z"),
    row("refunded", 50, "2026-12-10T12:00:00Z"),
    row("processing", 50, "2026-12-30T12:00:00Z"),
  ];
  assert.deepEqual(sumCommissions(rows, new Date("2026-12-15T12:00:00Z")), { total: 16.5, pending: 10 });
  assert.deepEqual(sumCommissions(rows, new Date("2026-12-20T12:00:00Z")), { total: 16.5, pending: 0 });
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
