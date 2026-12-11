"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, House, ListTodo, Menu, Plus, UserRound } from "lucide-react";
import Sidebar from "./Sidebar";
import AlertaUrgenciaExtrema from "./AlertaUrgenciaExtrema";

const primaryItems = [
  { label: "Início", href: "/inicio", Icon: House },
  { label: "Pedidos", href: "/fichas", Icon: ClipboardList },
  { label: "Pendências", href: "/pendencias", Icon: ListTodo },
  { label: "Acesso VIP", href: "/", Icon: UserRound },
];

export default function AdminNavigation({ onNovoPedido }: { onNovoPedido?: () => void } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuAberto, setMenuAberto] = useState(false);

  function itemNavegacao({ label, href, Icon }: (typeof primaryItems)[number]) {
    const ativo = pathname === href;
    return <button key={href} onClick={() => {
      if (href === "/" && window.location.hostname.toLowerCase() === "senagraff-empresa.vercel.app") {
        window.open("https://senagraff-cliente-vip.vercel.app/", "_blank", "noopener,noreferrer");
      } else {
        router.push(href);
      }
    }} className={`flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-0 text-[9px] font-semibold transition-all active:scale-95 sm:min-h-14 sm:gap-1 sm:text-[10px] ${ativo ? "text-blue-400" : "text-slate-400 hover:text-white"}`} aria-current={ativo ? "page" : undefined}>
      <Icon size={19} strokeWidth={ativo ? 2.5 : 2} />
      <span className="whitespace-nowrap">{label}</span>
    </button>;
  }

  return (
    <>
      <Suspense fallback={null}><AlertaUrgenciaExtrema /></Suspense>
      <nav
        aria-label="Navegação administrativa principal"
        className="fixed inset-x-0 bottom-0 z-40 px-2 pt-4 [padding-bottom:max(0.4rem,env(safe-area-inset-bottom))] sm:px-4"
      >
        <div className="relative mx-auto grid max-w-2xl grid-cols-2 items-center rounded-[26px] bg-slate-950/95 px-1 py-1 shadow-[0_8px_28px_rgba(0,0,0,0.3)] backdrop-blur-xl">
          <div className="grid min-w-0 grid-cols-2 pl-6 pr-6 sm:pl-8 sm:pr-8">{primaryItems.slice(0, 2).map(itemNavegacao)}</div>
          <button type="button" onClick={() => onNovoPedido ? onNovoPedido() : router.push("/comercial?novo=1")} aria-label="Criar novo pedido" title="Novo pedido" className="absolute left-1/2 -top-3 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg transition hover:bg-blue-500 active:scale-95 sm:h-12 sm:w-12"><Plus size={25} aria-hidden="true" /></button>
          <div className="grid min-w-0 grid-cols-3 pl-6 pr-1 sm:pl-8">
          {primaryItems.slice(2).map(itemNavegacao)}
          <button
            onClick={() => setMenuAberto(true)}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold text-slate-400 transition-all hover:text-white active:scale-95 sm:min-h-14 sm:gap-1"
            aria-label="Abrir menu de setores"
          >
            <Menu size={20} />
            <span>Menu</span>
          </button>
          </div>
        </div>
      </nav>

      <Sidebar isOpen={menuAberto} onClose={() => setMenuAberto(false)} />
    </>
  );
}
