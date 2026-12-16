import test from "node:test";
import assert from "node:assert/strict";
import { erroConclusaoEntrega, erroConclusaoConferencia } from "../app/lib/validarConclusao.ts";

test("envio e retirada exigem conferência e não alteram pedido já finalizado", () => {
  assert.equal(erroConclusaoEntrega(true, false), null);
  assert.match(erroConclusaoEntrega(false, false), /não está conferido/);
  assert.match(erroConclusaoEntrega(true, true), /já foi finalizado/);
  assert.match(erroConclusaoEntrega(false, true), /já foi finalizado/);
});

test("conferência só pode ser registrada uma vez e quando o pedido estiver pronto", () => {
  assert.equal(erroConclusaoConferencia(false, false, true), null);
  assert.match(erroConclusaoConferencia(false, false, false), /recolhimento/);
  assert.match(erroConclusaoConferencia(true, false, true), /já foi conferido/);
  assert.match(erroConclusaoConferencia(false, true, true), /finalizado/);
});
