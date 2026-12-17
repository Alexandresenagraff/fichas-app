import test from "node:test";
import assert from "node:assert/strict";
import { formatarNumeroPedido, periodoDoPedido } from "../app/lib/numeroPedido.ts";

test("sequência e mês/ano seguem a data escolhida para o pedido", () => {
  const periodo = periodoDoPedido("2026-12-17");
  assert.deepEqual(periodo, { contador: "202612", sufixo: "1226" });
  assert.equal(formatarNumeroPedido(1, periodo.sufixo), "0011226");
  assert.equal(formatarNumeroPedido(2, periodo.sufixo), "0021226");
});

test("novo mês tem outro contador e sequências acima de 999 não são truncadas", () => {
  const janeiro = periodoDoPedido("2027-01-01");
  assert.deepEqual(janeiro, { contador: "202701", sufixo: "0127" });
  assert.equal(formatarNumeroPedido(1, janeiro.sufixo), "0010127");
  assert.equal(formatarNumeroPedido(1000, janeiro.sufixo), "10000127");
});

test("não aceita mês ou sequência inválidos", () => {
  assert.throws(() => periodoDoPedido("2026-13-01"));
  assert.throws(() => formatarNumeroPedido(0, "1226"));
});
