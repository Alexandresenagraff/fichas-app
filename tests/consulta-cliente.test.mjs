import test from "node:test";
import assert from "node:assert/strict";
import { combinarResultadosCliente } from "../app/lib/consultaCliente.ts";

test("aguarda os dois tipos de código antes de exibir resultados", () => {
  assert.equal(combinarResultadosCliente([[{ id: "a" }], null]), null);
  assert.deepEqual(combinarResultadosCliente([[{ id: "a" }], []]), [{ id: "a" }]);
});

test("reúne pedidos, evita duplicatas e mantém ordem estável pelo identificador", () => {
  assert.deepEqual(combinarResultadosCliente([[{ id: "b", status: "novo" }], [{ id: "a" }, { id: "b", status: "atualizado" }]]), [{ id: "a" }, { id: "b", status: "atualizado" }]);
});

test("reflete atualizações, inclusões e remoções das consultas", () => {
  assert.deepEqual(combinarResultadosCliente([[{ id: "a", etapa: "prensa" }], []]), [{ id: "a", etapa: "prensa" }]);
  assert.deepEqual(combinarResultadosCliente([[{ id: "a", etapa: "corte" }, { id: "b" }], []]), [{ id: "a", etapa: "corte" }, { id: "b" }]);
  assert.deepEqual(combinarResultadosCliente([[], []]), []);
});
