"use client";

import { Fragment, Suspense, useState } from "react";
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

  return (
    <>
      <Suspense fallback={null}><AlertaUrgenciaExtrema /></Suspense>
      <nav
        aria-label="Navegação administrativa principal"
        className="fixed inset-x-0 bottom-0 z-40 px-2 pt-4 [padding-bottom:max(0.4rem,env(safe-area-inset-bottom))] sm:px-4"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-6 items-center gap-0 rounded-[26px] border border-slate-700/80 bg-slate-950/95 px-1 py-1 shadow-[0_8px_28px_rgba(0,0,0,0.4)] backdrop-blur-xl">
          {primaryItems.map(({ label, href, Icon }, index) => {
            const ativo = pathname === href;
            return (
              <Fragment key={href}>
              {index === 2 && <div className="relative flex h-12 items-center justify-center sm:h-14"><button type="button" onClick={() => onNovoPedido ? onNovoPedido() : router.push("/comercial?novo=1")} aria-label="Criar novo pedido" title="Novo pedido" className="absolute -top-4 flex h-12 w-12 items-center justify-center rounded-full border-4 border-slate-950 bg-blue-600 text-white shadow-lg transition hover:bg-blue-500 active:scale-95 sm:h-14 sm:w-14"><Plus size={25} aria-hidden="true" /></button></div>}
              <button
                key={href}
                onClick={() => {
                  if (href === "/" && window.location.hostname.toLowerCase() === "senagraff-empresa.vercel.app") {
                    window.open("https://senagraff-cliente-vip.vercel.app/", "_blank", "noopener,noreferrer");
                  } else {
                    router.push(href);
                  }
                }}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold transition-all active:scale-95 sm:min-h-14 sm:gap-1 ${
                  ativo ? "text-blue-400" : "text-slate-400 hover:text-white"
                }`}
                aria-current={ativo ? "page" : undefined}
              >
                <Icon size={19} strokeWidth={ativo ? 2.5 : 2} />
                <span>{label}</span>
              </button>
              </Fragment>
            );
          })}

          <button
            onClick={() => setMenuAberto(true)}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold text-slate-400 transition-all hover:text-white active:scale-95 sm:min-h-14 sm:gap-1"
            aria-label="Abrir menu de setores"
          >
            <Menu size={20} />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      <Sidebar isOpen={menuAberto} onClose={() => setMenuAberto(false)} />
    </>
  );
}
