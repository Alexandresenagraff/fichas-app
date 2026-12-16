type Indicador = { titulo: string; valor: string | number; destaque?: boolean };

export default function ResumoFinanceiro({ indicadores }: { indicadores: Indicador[] }) {
  const indicadoresSimples = indicadores.filter((indicador) => !indicador.destaque).length;
  return <dl className="grid grid-cols-2 gap-2">
    {indicadores.map(({ titulo, valor, destaque }) => <div key={titulo} className={`min-w-0 rounded-xl px-3 py-2.5 ${destaque || indicadoresSimples === 1 ? "col-span-2 " : ""}${destaque ? "bg-sky-950/60" : "bg-zinc-800/70"}`}>
      <dt className={`text-[11px] font-semibold ${destaque ? "text-sky-200" : "text-zinc-400"}`}>{titulo}</dt>
      <dd className={`mt-1 break-words font-bold tabular-nums text-white ${destaque ? "text-lg" : "text-sm"}`}>{valor}</dd>
    </div>)}
  </dl>;
}
