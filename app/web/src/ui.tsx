import { Dialog } from "radix-ui";
import { LoaderCircle, Square, Volume2, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { amostraDe, tentar } from "./api";

const TOM = {
  principal: "bg-azul text-white hover:bg-azul-forte disabled:bg-[#93a1ae]",
  comum: "bg-folha text-tinta border border-[#93a1ae] hover:border-azul hover:text-azul disabled:text-grafite disabled:border-linha disabled:hover:text-grafite",
  leve: "text-grafite hover:bg-azul-claro hover:text-azul-forte disabled:opacity-50",
  parar: "bg-folha text-vermelho border border-vermelho hover:bg-vermelho-claro",
  palco: "text-giz hover:bg-palco-2 hover:text-white disabled:opacity-50",
};
type B = ButtonHTMLAttributes<HTMLButtonElement> & { tom?: keyof typeof TOM; icone?: LucideIcon; soIcone?: string; girando?: boolean };
export function Botao({ tom = "comum", icone: I, soIcone, girando, className = "", children, ...r }: B) {
  return <button type="button" aria-label={soIcone} title={soIcone} {...r} className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-m text-sm font-semibold transition-colors ${soIcone ? "w-11" : "px-4"} ${TOM[tom]} ${className}`}>
    {I && <I size={18} strokeWidth={2} aria-hidden className={girando ? "shrink-0 animate-spin" : "shrink-0"} />}{children}</button>;
}
/** barra de pinos, a regua que segura o papel do animador: marca do estudio */
export const Pinos = ({ className = "" }: { className?: string }) => <svg viewBox="0 0 64 12" aria-hidden className={className} fill="currentColor"><rect y="2" width="16" height="8" rx="2.5" /><circle cx="32" cy="6" r="5" /><rect x="48" y="2" width="16" height="8" rx="2.5" /></svg>;

/** progresso em 24 quadros: um segundo de animacao sendo preenchido */
export function Quadros24({ valor, rotulo }: { valor: number; rotulo: string }) {
  return <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valor * 100)} className="flex h-4 w-full gap-[3px]">
    {Array.from({ length: 24 }, (_, i) => { const c = Math.max(0, Math.min(1, valor * 24 - i)); return <span key={i} className="relative flex-1 overflow-hidden rounded-[2px] bg-palco-2"><span className="absolute inset-0 origin-bottom bg-[#8db8f7] transition-transform duration-200" style={{ transform: `scaleY(${c})` }} /></span>; })}
  </div>;
}
export function Opcoes<T extends string>({ nome, valor, mudar, opcoes }: { nome: string; valor: T; mudar: (v: T) => void; opcoes: { v: T; texto: string; icone?: LucideIcon; travado?: boolean }[] }) {
  return <div role="radiogroup" aria-label={nome} className="flex gap-1 rounded-m bg-mesa p-1">
    {opcoes.map(({ v, texto, icone: I, travado }) => <label key={v} className={`relative flex min-h-10 flex-1 items-center justify-center gap-2 rounded-p px-3 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-azul ${valor === v ? "bg-folha text-azul-forte ring-1 ring-[#93a1ae]" : travado ? "text-grafite opacity-60" : "text-grafite hover:text-tinta"}`}>
      <input type="radio" name={nome} className="sr-only" checked={valor === v} disabled={travado} onChange={() => mudar(v)} />{I && <I size={17} aria-hidden />}{texto}</label>)}
  </div>;
}
export function Janela({ aberta, fechar, titulo, descricao, lado = "centro", children }: { aberta: boolean; fechar: () => void; titulo: string; descricao?: string; lado?: "centro" | "esquerda"; children: ReactNode }) {
  return <Dialog.Root open={aberta} onOpenChange={(o) => !o && fechar()}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-40 animate-aparece bg-[#16212c]/55" />
    <Dialog.Content {...(descricao ? {} : { "aria-describedby": undefined })} className={lado === "esquerda" ? "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[86vw] animate-entra flex-col overflow-y-auto bg-folha p-4"
      : "fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] animate-sobe overflow-y-auto rounded-t-g bg-folha p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:inset-0 sm:m-auto sm:h-fit sm:max-w-lg sm:rounded-g sm:p-6"}>
      <div className="mb-4 flex items-start justify-between gap-3"><div><Dialog.Title className="titulo text-lg">{titulo}</Dialog.Title>{descricao && <Dialog.Description className="mt-1 text-sm text-grafite">{descricao}</Dialog.Description>}</div>
        <Dialog.Close asChild><Botao tom="leve" icone={X} soIcone="Fechar" className="-mt-2 -mr-2" /></Dialog.Close></div>
      {children}
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
export function useTela(q: string) { const [v, s] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => s(m.matches); m.addEventListener("change", f); f(); return () => m.removeEventListener("change", f); }, [q]); return v; }
export function useAgora(ativo: boolean) { const [n, s] = useState(Date.now()); useEffect(() => { if (!ativo) return; const i = setInterval(() => s(Date.now()), 1000); return () => clearInterval(i); }, [ativo]); return n; }
export const relogio = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** botao que toca uma amostra curta da voz (gratis ou do Fish Audio) */
export function Ouvir({ voz, nome }: { voz: string; nome?: string }) {
  const som = useRef<HTMLAudioElement | null>(null); const [s, set] = useState<"" | "carregando" | "tocando">("");
  useEffect(() => () => som.current?.pause(), []);
  const clicar = async () => {
    if (s) { som.current?.pause(); return set(""); }
    set("carregando"); const a = (som.current = new Audio(amostraDe(voz))); a.onended = () => set("");
    await tentar(async () => { try { await a.play(); set("tocando"); } catch (e) { set(""); if ((e as Error).name !== "AbortError") throw new Error("Não consegui tocar a amostra. Confira a internet e tente de novo."); } });
  };
  return <Botao icone={s === "tocando" ? Square : s ? LoaderCircle : Volume2} girando={s === "carregando"} soIcone={s ? "Parar amostra" : `Ouvir ${nome ?? "esta voz"}`} onClick={clicar} />;
}
