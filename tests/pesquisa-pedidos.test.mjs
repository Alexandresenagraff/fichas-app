import test from "node:test";
import assert from "node:assert/strict";
import { correspondePesquisa, listaDurantePesquisa } from "../app/lib/pesquisaPedidos.ts";

test("busca por nome parcial ignora acentos e diferenças de maiúsculas", () => {
  assert.equal(correspondePesquisa("quixa", "QUIXADÁ FC"), true);
  assert.equal(correspondePesquisa("QUIXADÁ", "Quixada FC"), true);
  assert.equal(correspondePesquisa("outro", "QUIXADÁ FC"), false);
});

test("busca pelo número sem confundir com outro pedido", () => {
  assert.equal(correspondePesquisa("123456789", "Quixadá", "123456789"), true);
  assert.equal(correspondePesquisa("123456789", "Quixadá", "987654321"), false);
  assert.equal(correspondePesquisa("123", "Pedido antigo", undefined), false);
});

test("pesquisa ignora o filtro selecionado, que volta ao limpar", () => {
  const correspondentes = ["produção", "a criar"];
  const selecionados = ["a criar"];
  assert.deepEqual(listaDurantePesquisa("QUIX", correspondentes, selecionados), correspondentes);
  assert.deepEqual(listaDurantePesquisa("  ", correspondentes, selecionados), selecionados);
});
