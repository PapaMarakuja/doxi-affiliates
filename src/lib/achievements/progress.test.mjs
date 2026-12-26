import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const code = readFileSync(new URL("./progress.ts", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const js = ts.transpileModule(code, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { getCycleStart, getLastMonth, getProgress, getNextGoal, hideSecrets } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);

const monthly = { id: "m", metric: "cycle_conversions", goal: 3, reset_period: "monthly", reset_day: 1, is_repeatable: true, reward_type: "bonus_cash" };
const lifetime = { id: "v", metric: "total_conversions", goal: 10, reset_period: "never", reset_day: null, is_repeatable: false, reward_type: "coupon" };
const now = new Date("2026-12-24T15:00:00Z");
const sale = (created_at, commission = 10) => ({ created_at, commission });

test("ciclo vira à meia-noite de Brasília", () => {
  assert.equal(getCycleStart("monthly", 1, now).toISOString(), "2026-12-01T03:00:00.000Z");
  // 1º de janeiro 01h UTC ainda é 31 de dezembro no Brasil
  assert.equal(getCycleStart("monthly", 1, new Date("2027-01-01T01:00:00Z")).toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(getCycleStart("monthly", 28, now).toISOString(), "2026-11-28T03:00:00.000Z");
  assert.equal(getCycleStart("weekly", 1, now).toISOString(), "2026-12-21T03:00:00.000Z");
});

test("venda de outro mês não conta pra meta do mês", () => {
  const sales = [sale("2026-05-10T12:00:00Z"), sale("2026-10-10T12:00:00Z"), sale("2026-12-02T12:00:00Z")];
  const progress = getProgress(monthly, sales, [], now);
  assert.equal(progress.value, 1);
  assert.equal(progress.unlocked, false);
  assert.equal(getProgress(lifetime, sales, [], now).value, 3);
});

test("mensal volta no mês seguinte; vitalícia sai uma vez só", () => {
  const sales = Array.from({ length: 10 }, () => sale("2026-12-02T12:00:00Z"));
  const claim = (achievement_id, unlocked_at) => [{ achievement_id, unlocked_at }];
  assert.equal(getProgress(monthly, sales, claim("m", "2026-11-20T12:00:00Z"), now).claimed, false);
  assert.equal(getProgress(monthly, sales, claim("m", "2026-12-20T12:00:00Z"), now).claimed, true);
  assert.equal(getProgress(lifetime, sales, claim("v", "2026-05-20T12:00:00Z"), now).claimed, true);
});

test("comissão soma sem erro de centavo", () => {
  const commission = { ...lifetime, id: "c", metric: "total_commission", goal: 0.3 };
  const progress = getProgress(commission, [sale("2026-12-02T12:00:00Z", 0.1), sale("2026-12-03T12:00:00Z", 0.2)], [], now);
  assert.equal(progress.value, 0.3);
  assert.equal(progress.unlocked, true);
});

test("mês passado: conta só as vendas dele e o resgate atrasado não gasta o do mês atual", () => {
  const january = new Date("2027-01-10T15:00:00Z");
  const sales = [
    ...Array.from({ length: 3 }, () => sale("2026-12-05T12:00:00Z")),
    // 31/12 às 23h no Brasil já é janeiro em UTC, mas a venda é de dezembro
    sale("2027-01-01T02:00:00Z"),
    ...Array.from({ length: 5 }, () => sale("2027-01-02T12:00:00Z")),
  ];
  const last = getLastMonth(monthly, sales, [], january);
  assert.equal(last.progress.value, 4);
  assert.equal(last.progress.unlocked, true);
  assert.equal(last.progress.claimed, false);
  assert.equal(last.endedAt.toISOString(), "2027-01-01T02:59:59.999Z");

  const lateClaim = [{ achievement_id: "m", unlocked_at: last.endedAt.toISOString() }];
  assert.equal(getLastMonth(monthly, sales, lateClaim, january).progress.claimed, true);
  assert.equal(getProgress(monthly, sales, lateClaim, january).claimed, false);

  // Quem resgatou só o de janeiro ainda pode pegar o de dezembro
  const current = [{ achievement_id: "m", unlocked_at: "2027-01-05T12:00:00Z" }];
  assert.equal(getLastMonth(monthly, sales, current, january).progress.claimed, false);
});

test("mês passado: não vale antes da virada dos saques, pra vitalícia nem depois de expirar", () => {
  const november = Array.from({ length: 5 }, () => sale("2026-11-05T12:00:00Z"));
  assert.equal(getLastMonth(monthly, november, [], now), null);
  assert.equal(getLastMonth(lifetime, november, [], new Date("2027-01-10T15:00:00Z")), null);
  const december = Array.from({ length: 5 }, () => sale("2026-12-05T12:00:00Z"));
  assert.equal(getLastMonth(monthly, december, [], new Date("2027-02-01T03:00:00Z")).progress.unlocked, false);
});

test("secreta não entrega nome nem valor e se revela com 15% da meta", () => {
  const big = { ...lifetime, id: "s", goal: 100, title: "Força de Hábito", description: "texto", reward_value: 150, reward_type: "bonus_cash" };
  const sales = (n) => Array.from({ length: n }, () => sale("2026-10-02T12:00:00Z"));
  const far = getProgress(big, sales(14), [], now);
  assert.equal(far.secret, true);
  const [hidden] = hideSecrets([big], [far]);
  assert.doesNotMatch(JSON.stringify(hidden), /Força|texto|150/);
  assert.equal(hidden.reward_type, "bonus_cash");
  assert.equal(getNextGoal([big], [far]), null);

  const near = getProgress(big, sales(15), [], now);
  assert.equal(near.secret, false);
  assert.deepEqual(hideSecrets([big], [near]), [big]);
  assert.equal(getProgress(lifetime, [], [], now).secret, false);
});

test("medalha mensal acumula por mês batido e vitalícia vale uma", () => {
  const sales = [
    ...Array.from({ length: 3 }, () => sale("2026-09-10T12:00:00Z")),
    ...Array.from({ length: 2 }, () => sale("2026-10-10T12:00:00Z")),
    // 31/10 às 23h30 no Brasil: completa outubro, não novembro
    sale("2026-11-01T02:30:00Z"),
    ...Array.from({ length: 9 }, () => sale("2026-12-10T12:00:00Z")),
  ];
  // Fora de ordem de propósito: a lista sai da mais nova pra mais antiga
  assert.deepEqual(getProgress(monthly, sales.toReversed(), [], now).medals, [
    "2026-12-10T12:00:00Z",
    "2026-11-01T02:30:00Z",
    "2026-09-10T12:00:00Z",
  ]);
  assert.deepEqual(getProgress(lifetime, sales, [], now).medals, ["2026-12-10T12:00:00Z"]);
  assert.deepEqual(getProgress(lifetime, sales.slice(0, 9), [], now).medals, []);
});

test("conquista que só dá medalha não pede resgate", () => {
  const badge = { ...monthly, id: "b", goal: 1, reward_type: "badge" };
  const progress = getProgress(badge, [sale("2026-12-10T12:00:00Z")], [], now);
  assert.equal(progress.claimed, true);
  assert.equal(getProgress(badge, [], [], now).claimed, false);
});

test("próxima meta é a mais perto que paga alguma coisa", () => {
  const badge = { ...lifetime, id: "b", goal: 9, reward_type: "badge" };
  const sales = Array.from({ length: 8 }, () => sale("2026-10-02T12:00:00Z"));
  const defs = [monthly, lifetime, badge];
  const progress = defs.map((d) => getProgress(d, sales, [], now));
  assert.equal(getNextGoal(defs, progress).definition.id, "v");
  assert.equal(getNextGoal([badge], progress).definition.id, "b");
  assert.equal(getNextGoal([], []), null);
});
