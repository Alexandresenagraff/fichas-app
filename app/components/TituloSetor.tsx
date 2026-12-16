export default function TituloSetor({ nome }: { nome: string }) {
  return <p className="px-3 pt-5 text-center text-xs font-bold uppercase tracking-[0.18em] text-slate-300 motion-safe:animate-[pedidoSalvo_0.6s_ease-out]">{nome}</p>;
}
