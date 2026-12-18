import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CircleAlert, CircleCheck, LoaderCircle, Menu, Plus, Settings } from "lucide-react";
import "./estilo.css";
import { acharEstilo, capa, carregar, conectar, midia, useEstado } from "./api";
import { Botao, Janela, Pinos, useTela } from "./ui";
import { Novo } from "./Novo";
import { Projeto } from "./Projeto";
import { Configuracoes } from "./Configuracoes";

const rota = () => /^#\/p\/([a-z0-9-]+)$/.exec(location.hash)?.[1] ?? (location.hash === "#/configuracoes" ? "@configuracoes" : undefined);

function Lista({ atual }: { atual?: string }) {
  const e = useEstado();
  return <>
    <a href="#/" aria-current={atual ? undefined : "page"} className={`flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-m px-4 text-sm font-semibold ${atual ? "bg-azul text-white hover:bg-azul-forte" : "bg-azul-claro text-azul-forte"}`}><Plus size={18} aria-hidden />Novo vídeo</a>
    <nav aria-label="Projetos" className="mt-5 min-h-0 flex-1 overflow-y-auto">
      {e.projetos.length ? <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">{e.projetos.map((p) => {
        const gerando = e.tarefas.some((t) => t.projeto === p.id && t.estado === "fazendo");
        return <li key={p.id}><a href={"#/p/" + p.id} aria-current={p.id === atual ? "page" : undefined} className={`flex items-center gap-3 rounded-m p-1.5 ${p.id === atual ? "bg-azul-claro" : "hover:bg-mesa"}`}>
          <img src={p.quadro ? midia(p.id, p.quadro) : capa(p.motor, p.estilo)} alt="" className="size-11 shrink-0 rounded-p bg-palco object-cover" />
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.titulo}</span>
            <span className="flex items-center gap-1.5 text-xs text-grafite">{(p.ocupado || gerando) && <LoaderCircle size={13} className="shrink-0 animate-spin text-azul" aria-hidden />}<span className="truncate">{gerando ? "Gerando vídeo" : p.ocupado ? "Agente trabalhando" : acharEstilo(e, p.motor, p.estilo)?.nome}</span></span></span></a></li>;
      })}</ul> : <p className="px-1 text-sm text-grafite">Seus vídeos ficam guardados aqui.</p>}
    </nav>
    <a href="#/configuracoes" aria-current={atual === "@configuracoes" ? "page" : undefined} className={`mt-3 flex min-h-11 items-center gap-2 rounded-m px-4 text-sm font-semibold ${atual === "@configuracoes" ? "bg-azul-claro text-azul-forte" : "text-grafite hover:bg-azul-claro hover:text-azul-forte"}`}><Settings size={18} aria-hidden />Configurações</a></>;
}

function App() {
  const e = useEstado(), largo = useTela("(min-width: 1024px)"), [id, setId] = useState(rota), [menu, setMenu] = useState(false);
  useEffect(() => { const f = () => { setId(rota()); setMenu(false); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { const p = e.projetos.find((x) => x.id === id); document.title = p ? `${p.titulo} | Estúdio de animação` : id === "@configuracoes" ? "Configurações | Estúdio de animação" : "Estúdio de animação"; }, [id, e.projetos]);
  const marca = <a href="#/" aria-label="Estúdio, página inicial" className="flex min-h-11 items-center gap-2.5 rounded-p"><Pinos className="h-2.5 w-13 text-azul" /><span className="titulo text-lg">Estúdio</span></a>;
  return <div className="flex h-dvh flex-col lg:flex-row">
    {largo ? <div className="flex w-60 shrink-0 flex-col border-r border-linha bg-folha p-3"><div className="mb-3 px-1">{marca}</div><Lista atual={id} /></div>
      : <div className="flex shrink-0 items-center justify-between border-b border-linha bg-folha pr-1 pl-4">{marca}<Botao tom="leve" icone={Menu} soIcone="Abrir projetos" onClick={() => setMenu(true)} /></div>}
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
      {e.carregando ? <div role="status" className="grid h-full place-items-center text-grafite"><span className="flex items-center gap-2"><LoaderCircle size={20} className="animate-spin" aria-hidden />Abrindo o estúdio</span></div>
        : e.erro ? <div className="mx-auto max-w-md p-8"><h1 className="titulo text-xl">O estúdio não respondeu</h1><p className="mt-2 text-grafite">{e.erro}</p><Botao tom="principal" className="mt-4" onClick={() => void carregar()}>Tentar de novo</Botao></div>
          : id === "@configuracoes" ? <Configuracoes /> : id ? <Projeto key={id} id={id} /> : <Novo />}
    </div>
    <Janela aberta={menu && !largo} fechar={() => setMenu(false)} titulo="Projetos" lado="esquerda"><Lista atual={id} /></Janela>
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
      {!e.ligado && !e.carregando ? <p className="flex items-center gap-2 rounded-m bg-tinta px-4 py-3 text-sm text-white"><LoaderCircle size={18} className="animate-spin" aria-hidden />O estúdio fechou. Tentando ligar de novo</p>
        : e.aviso && <p key={e.aviso.n} className="flex max-w-lg animate-sobe items-start gap-2 rounded-m bg-tinta px-4 py-3 text-sm text-white">{e.aviso.erro ? <CircleAlert size={18} className="mt-0.5 shrink-0 text-[#ff9d8e]" aria-hidden /> : <CircleCheck size={18} className="mt-0.5 shrink-0 text-[#7fd9ae]" aria-hidden />}{e.aviso.texto}</p>}</div>
  </div>;
}
void carregar(); conectar();
createRoot(document.getElementById("app")!).render(<StrictMode><App /></StrictMode>);
