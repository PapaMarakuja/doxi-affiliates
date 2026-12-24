import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Compila sozinho, sem os imports (as funções testadas não usam nenhum)
const load = (file) => {
  const code = readFileSync(new URL(file, import.meta.url), "utf8").replace(/^import .*$/gm, "");
  const js = ts.transpileModule(code, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const { summarizeCashback } = await load("./cashback.ts");
const { calculateOrderCommission } = await load("./utils.ts");

test("compra de 100 com 10 de cupom e 10 de cashback: comissão sobre os 80 pagos", () => {
  const order = { total_amount: 100 - 10 - 10 + 20, shipping_cost: 20 }; // o total da loja já vem sem os descontos
  assert.equal(calculateOrderCommission(order, 5), 4);
  assert.equal(calculateOrderCommission(order, 10), 8);
});

test("resumo do cashback por pedido", () => {
  const map = summarizeCashback(
    [
      { order_id: 1, kind: "uso", amount: -10 },
      { order_id: 1, kind: "compra", amount: 1.6 },
      { order_id: 1, kind: "avaliacao", amount: 4.8 },
      { order_id: 2, kind: "uso", amount: -5 },
      { order_id: 2, kind: "estorno", amount: 5 },
      { order_id: 2, kind: "compra", amount: 2 },
      { order_id: 2, kind: "desfeito", amount: -2 },
    ],
    [{ order_id: 1, photos: ["a.jpg"] }, { order_id: 1, photos: [] }]
  );
  assert.deepEqual(map.get("1"), { used: 10, earned: 6.4, reviews: 2, photos: 1 });
  assert.deepEqual(map.get("2"), { used: 0, earned: 0, reviews: 0, photos: 0 });
});
