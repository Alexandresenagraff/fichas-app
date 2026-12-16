import { UserRound } from "lucide-react";

type SetorPessoa = "designer" | "comercial" | "impressao" | "costura" | "apoio";

const fotos: Record<SetorPessoa, Record<string, { arquivo: string; posicao?: string }>> = {
  designer: { alexandre: { arquivo: "alexandre", posicao: "50% 24%" }, lazaro: { arquivo: "lazaro", posicao: "50% 25%" }, edivan: { arquivo: "edivan", posicao: "45% 25%" }, paulao: { arquivo: "paulao", posicao: "50% 28%" } },
  comercial: { paloma: { arquivo: "paloma", posicao: "50% 24%" }, cesar: { arquivo: "cesar", posicao: "45% 22%" }, mikelly: { arquivo: "mikelly", posicao: "65% 25%" }, kelly: { arquivo: "kelly", posicao: "50% 25%" }, graca: { arquivo: "graca", posicao: "55% 25%" }, larissa: { arquivo: "larissa", posicao: "50% 23%" } },
  impressao: { icaro: { arquivo: "icaro", posicao: "50% 25%" }, cesar: { arquivo: "cesar", posicao: "45% 22%" } },
  costura: {},
  apoio: { denis: { arquivo: "denis", posicao: "48% 25%" } },
};

export default function AvatarPessoa({ nome, setor }: { nome: string; setor: SetorPessoa }) {
  const chave = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const foto = fotos[setor][chave];
  return <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-800 bg-cover text-zinc-400 ring-2 ring-white/20" style={foto ? { backgroundImage: `url('/perfil-${foto.arquivo}.png')`, backgroundPosition: foto.posicao || "center" } : undefined}>
    {!foto && <UserRound size={27} />}
  </span>;
}
