import type { Ficha } from "../lib/helpers";

export default function NumeroPedido({ ficha }: { ficha: Ficha }) {
  if (!ficha.numeroPedido) return null;
  return <p className="mt-1 text-xs font-semibold text-zinc-400">Pedido nº {ficha.numeroPedido}</p>;
}
