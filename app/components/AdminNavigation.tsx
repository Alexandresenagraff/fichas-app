"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, House, Search, Menu, UserRound } from "lucide-react";
import Sidebar from "./Sidebar";
import AlertaUrgenciaExtrema from "./AlertaUrgenciaExtrema";

const primaryItems = [
  { label: "Início", href: "/inicio", Icon: House },
  { label: "Pedidos", href: "/fichas", Icon: ClipboardList },
  { label: "Pesquisar cliente ou pedido", href: "/pesquisa", Icon: Search },
  { label: "Acesso VIP", href: "/", Icon: UserRound },
];

const setoresComFundoNaBarra = new Set(["/arte", "/comercial", "/impressao", "/prensa", "/corte", "/costura", "/patch", "/conferencia", "/envio", "/envio-costura", "/apoio-producao"]);

export default function AdminNavigation() {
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
      <Icon size={href === "/pesquisa" ? 31 : 23} strokeWidth={ativo ? 2.5 : 2} className={href === "/pesquisa" ? "-translate-y-1" : undefined} />
      <span className={href === "/pesquisa" ? "sr-only" : "whitespace-nowrap"}>{label}</span>
    </button>;
  }

  return (
    <>
      <Suspense fallback={null}><AlertaUrgenciaExtrema /></Suspense>
      <nav
        aria-label="Navegação administrativa principal"
        className={`barra-navegacao-brilho fixed inset-x-0 bottom-0 z-40 pt-1 [padding-bottom:calc(5px+env(safe-area-inset-bottom))] ${setoresComFundoNaBarra.has(pathname) ? "bg-zinc-950/60 backdrop-blur-md" : ""}`}
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 items-center px-1">
          {primaryItems.map(itemNavegacao)}
          <button
            onClick={() => setMenuAberto(true)}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold text-slate-400 transition-all hover:text-white active:scale-95 sm:min-h-14 sm:gap-1"
            aria-label="Abrir menu de setores"
          >
            <Menu size={23} />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      <Sidebar isOpen={menuAberto} onClose={() => setMenuAberto(false)} />
    </>
  );
}
