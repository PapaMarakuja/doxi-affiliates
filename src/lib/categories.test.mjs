import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Compila sozinho, sem os imports (as funções testadas não usam nenhum)
const code = readFileSync(new URL("./utils.ts", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const js = ts.transpileModule(code, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { slugify, categoryTrail, resolveCategoryPath, categoryBranch, categoryProblem, matchesSearch, storeCategoryPath } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);

const tree = [
  { id: "dachs", parent_id: null, name: "Para Dachs" },
  { id: "humanos", parent_id: null, name: "Para Humanos" },
  { id: "camisa", parent_id: "dachs", name: "Camisa" },
  { id: "longa", parent_id: "camisa", name: "Manga Longa" },
];

test("endereço da pasta vai e volta", () => {
  assert.equal(slugify("Coleções & Cia"), "colecoes-cia");
  const slugs = categoryTrail(tree, "longa").map((c) => slugify(c.name));
  assert.deepEqual(slugs, ["para-dachs", "camisa", "manga-longa"]);
  assert.equal(resolveCategoryPath(tree, slugs).at(-1).id, "longa");
  assert.deepEqual(resolveCategoryPath(tree, []), []);
  assert.equal(resolveCategoryPath(tree, ["para-humanos", "camisa"]), null);
});

test("busca ignora acento, maiúscula e ordem das palavras", () => {
  assert.ok(matchesSearch("Roupa de Veludo Cotelê", "cotele VELUDO"));
  assert.ok(matchesSearch("Regata UV 50+", "reg uv"));
  assert.ok(!matchesSearch("Regata Suede", "regata uv"));
  assert.ok(matchesSearch("Regata Suede", "  "));
});

test("pasta não entra nela mesma nem repete nome no mesmo lugar", () => {
  assert.deepEqual([...categoryBranch(tree, "dachs")], ["dachs", "camisa", "longa"]);
  assert.match(categoryProblem(tree, { ...tree[0], parent_id: "longa" }), /dentro dela mesma/);
  assert.match(categoryProblem(tree, { id: "x", parent_id: "dachs", name: "CAMISA" }), /Já existe/);
  assert.match(categoryProblem(tree, { id: "x", parent_id: null, name: "!!!" }), /nome/);
  assert.match(categoryProblem(tree, { id: "x", parent_id: "sumiu", name: "Nova" }), /não existe/);
  assert.equal(categoryProblem(tree, { id: "x", parent_id: "humanos", name: "Camisa" }), null);
  assert.equal(categoryProblem(tree, tree[2]), null);
});

test("produto da loja cai na subcategoria de tipo antes da coleção", () => {
  const store = [
    { id: 1, name: "Novidades", parent: 0 },
    { id: 2, name: "Para Dachs", parent: 0 },
    { id: 3, name: "Sleeveless", parent: 2 },
    { id: 4, name: "Coleções", parent: 0 },
    { id: 5, name: "Verão 26", parent: 4 },
  ];
  assert.deepEqual(storeCategoryPath([1, 4, 5, 2, 3], store), ["Para Dachs", "Sleeveless"]);
  assert.deepEqual(storeCategoryPath([4, 5], store), ["Coleções", "Verão 26"]);
  assert.deepEqual(storeCategoryPath([1], store), ["Novidades"]);
  assert.deepEqual(storeCategoryPath([99], store), []);
});
