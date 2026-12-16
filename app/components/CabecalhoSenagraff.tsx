export default function CabecalhoSenagraff({ subtitulo = "DISTRIBUIÇÃO E ACOMPANHAMENTO DE PEDIDOS", compacto = false, fundoClaro = false, visualBlack = true, espacoSuperiorExtra = false }: { subtitulo?: string; compacto?: boolean; fundoClaro?: boolean; visualBlack?: boolean; espacoSuperiorExtra?: boolean }) {
  return (
    <header className={`relative px-4 text-white ${compacto ? "pb-3 pt-9 sm:pt-10" : espacoSuperiorExtra ? "pb-4 pt-14 sm:pt-16" : "pb-4 pt-10 sm:pt-12"}`}>
      <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 -bottom-20 top-0 bg-gradient-to-b ${visualBlack ? "from-[#17243a] from-30% via-zinc-900 via-65% to-[#101114]" : `from-blue-700 from-40% via-blue-800 via-65% ${fundoClaro ? "to-white" : "to-slate-800"}`}`} />
      <p className="relative text-center text-4xl font-bold tracking-tight sm:text-[2.6rem]">SENAGRAFF</p>
      <p className={`relative ${compacto ? "mt-0.5" : "mt-2"} text-center text-[10px] font-bold tracking-[0.12em] ${visualBlack ? "text-zinc-400" : "text-blue-100"} sm:text-xs`}>{subtitulo}</p>
    </header>
  );
}
