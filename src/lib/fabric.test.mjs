import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Compila sozinho, sem os imports (as funções testadas não usam nenhum)
const code = readFileSync(new URL("./utils.ts", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const js = ts.transpileModule(code, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { DOG_SIZES, estimateFabric } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, `${actual} ≠ ${expected}`);
const M = DOG_SIZES.filter((s) => s.size === "M");

test("tamanho M com manga, rolo de 1,50 m e 10% de sobra", () => {
  const e = estimateFabric(M, true, 1.5, 10);
  // costas 30×45 + peito 21×30,3 + gola 32×7 + 2 mangas 21×9,3 = 2600,9 cm²
  near(e.total, 2600.9 * 1.1);
  near(e.meters, (2600.9 * 1.1) / 10000 / 1.5);
  near(e.parts.reduce((sum, p) => sum + p.used + p.scrap, 0), e.total);
  near(e.scrapPct, (e.scrap / e.total) * 100);
});

test("sem manga gasta menos, tamanho maior gasta mais e a média fica no meio", () => {
  const meters = (sizes, sleeves = true) => estimateFabric(sizes, sleeves, 1.5, 10).meters;
  assert.ok(meters(M, false) < meters(M));
  const each = DOG_SIZES.map((s) => meters([s]));
  assert.deepEqual(each, [...each].sort((a, b) => a - b));
  near(meters(DOG_SIZES), each.reduce((a, b) => a + b, 0) / each.length);
});

test("sem largura não inventa metragem", () => {
  assert.equal(estimateFabric(M, true, 0, 10).meters, 0);
  assert.equal(estimateFabric(M, true, NaN, NaN).meters, 0);
});

// drafts.ts junto do utils.ts, sem os imports (os ícones não entram na conta)
const drafts = readFileSync(new URL("../app/(dashboard)/calculadora/drafts.ts", import.meta.url), "utf8").replace(/^import [^;]*;$/gm, "");
const icons = "const faBuilding = 0, faPercent = 0, faShirt = 0, faTags = 0, faTruckFast = 0;";
const both = ts.transpileModule(code + icons + drafts, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { newPiece, pricePiece, toBody } = await import("data:text/javascript;base64," + Buffer.from(both).toString("base64"));

const FABRICS = [
  { id: "dior", name: "Malha Dior", paid: 125.96, meters: 4.5, width: 0 },
  { id: "boho", name: "Tricot Boho", paid: 343, meters: 10, width: 0 },
];

test("um tecido em duas roupas; tecido sem gasto fica fora da média", () => {
  const pijama = { ...newPiece(), links: [{ fabricId: "dior", meters: "0,2" }, { fabricId: "boho", meters: "0,2" }] };
  const regata = { ...newPiece(pijama), links: [{ fabricId: "dior", meters: "0,1" }, { fabricId: "boho", meters: "" }] };
  const a = pricePiece(pijama, FABRICS);
  const b = pricePiece(regata, FABRICS);
  near(a.average.fabricPaid, ((125.96 / 4.5) * 0.2 + 34.3 * 0.2) / 2);
  near(b.average.fabricPaid, (125.96 / 4.5) * 0.1);
  assert.deepEqual([a.pending, b.pending], [0, 1]);
  assert.deepEqual(toBody(regata).fabrics, [{ fabric_id: "dior", meters_per_piece: 0.1 }, { fabric_id: "boho", meters_per_piece: 0 }]);
});
