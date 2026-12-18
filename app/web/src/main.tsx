import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CircleAlert, CircleCheck, LoaderCircle, Menu, Plus, RefreshCw, Settings } from "lucide-react";
import "./estilo.css";
import { acharEstilo, api, capa, carregar, conectar, midia, tentar, useEstado } from "./api";
import { Botao, Janela, Pinos, useTela } from "./ui";
import { Novo } from "./Novo";
import { Projeto } from "./Projeto";

const rota = () => /^#\/p\/([a-z0-9-]+)$/.exec(location.hash)?.[1];

function Lista({ atual, ajustes }: { atual?: string; ajustes: () => void }) {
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
    <Botao tom="leve" icone={Settings} className="mt-3 w-full justify-start" onClick={ajustes}>Motores e licenças</Botao></>;
}

function Ajustes({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const { motores, codex } = useEstado(), [r, setR] = useState(""), [indo, setIndo] = useState(false);
  const ir = async (u: string) => { setIndo(true); const x = await tentar(() => api<{ ok: boolean; texto: string }>("POST", u)); if (x) setR(x.texto); setIndo(false); };
  return <Janela aberta={aberta} fechar={fechar} titulo="Motores e licenças" descricao="O estúdio usa estes dois projetos como vieram. Por isso dá para atualizar quando os autores lançarem novidades.">
    <ul className="grid gap-3">{motores.map((m) => <li key={m.id} className="border-b border-linha pb-3"><p className="font-semibold">{m.nome}</p><p className="text-sm text-grafite"><a className="text-azul underline" href={"https://github.com/" + m.repositorio} target="_blank" rel="noreferrer">{m.repositorio}</a>, licença {m.licenca}</p></li>)}</ul>
    <div className="mt-3 flex flex-wrap gap-2"><Botao icone={indo ? LoaderCircle : RefreshCw} girando={indo} disabled={indo} onClick={() => ir("/api/motores/verificar")}>Procurar atualizações</Botao>
      {/novidades/.test(r) && <Botao tom="principal" disabled={indo} onClick={() => ir("/api/motores/atualizar")}>Atualizar os motores</Botao>}</div>
    {r && <pre role="status" className="mt-3 max-h-40 overflow-auto rounded-p bg-mesa p-3 font-sans text-xs whitespace-pre-wrap">{r.replace(/\n?→ para aplicar:.*/g, "")}</pre>}
    <h3 className="mt-5 font-semibold">Antes de publicar</h3>
    <ul className="mt-1 grid list-disc gap-1.5 pl-5 text-sm text-grafite"><li>As músicas do acervo do Boneco palito exigem crédito ao autor. O texto pronto sai junto com o vídeo. As da Curta 3D e da Maquete 3D não exigem.</li><li>A Curta 3D e a Maquete 3D usam o Remotion: grátis para uma pessoa ou empresa de até 3 pessoas. Empresas maiores precisam da licença paga.</li></ul>
    <h3 className="mt-5 font-semibold">Agentes</h3>
    <p className="mt-1 text-sm text-grafite">O Claude Code usa o login deste computador. O Codex está {codex ? "conectado" : "desconectado: entre pela conversa de um projeto"}.</p>
  </Janela>;
}

function App() {
  const e = useEstado(), largo = useTela("(min-width: 1024px)"), [id, setId] = useState(rota), [menu, setMenu] = useState(false), [aj, setAj] = useState(false);
  useEffect(() => { const f = () => { setId(rota()); setMenu(false); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { const p = e.projetos.find((x) => x.id === id); document.title = p ? `${p.titulo} | Estúdio de animação` : "Estúdio de animação"; }, [id, e.projetos]);
  const marca = <a href="#/" aria-label="Estúdio, página inicial" className="flex min-h-11 items-center gap-2.5 rounded-p"><Pinos className="h-2.5 w-13 text-azul" /><span className="titulo text-lg">Estúdio</span></a>;
  const ajustes = () => { setMenu(false); setAj(true); };
  return <div className="flex h-dvh flex-col lg:flex-row">
    {largo ? <div className="flex w-60 shrink-0 flex-col border-r border-linha bg-folha p-3"><div className="mb-3 px-1">{marca}</div><Lista atual={id} ajustes={ajustes} /></div>
      : <div className="flex shrink-0 items-center justify-between border-b border-linha bg-folha pr-1 pl-4">{marca}<Botao tom="leve" icone={Menu} soIcone="Abrir projetos" onClick={() => setMenu(true)} /></div>}
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
      {e.carregando ? <div role="status" className="grid h-full place-items-center text-grafite"><span className="flex items-center gap-2"><LoaderCircle size={20} className="animate-spin" aria-hidden />Abrindo o estúdio</span></div>
        : e.erro ? <div className="mx-auto max-w-md p-8"><h1 className="titulo text-xl">O estúdio não respondeu</h1><p className="mt-2 text-grafite">{e.erro}</p><Botao tom="principal" className="mt-4" onClick={() => void carregar()}>Tentar de novo</Botao></div>
          : id ? <Projeto key={id} id={id} /> : <Novo />}
    </div>
    <Janela aberta={menu && !largo} fechar={() => setMenu(false)} titulo="Projetos" lado="esquerda"><Lista atual={id} ajustes={ajustes} /></Janela>
    <Ajustes aberta={aj} fechar={() => setAj(false)} />
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
      {!e.ligado && !e.carregando ? <p className="flex items-center gap-2 rounded-m bg-tinta px-4 py-3 text-sm text-white"><LoaderCircle size={18} className="animate-spin" aria-hidden />O estúdio fechou. Tentando ligar de novo</p>
        : e.aviso && <p key={e.aviso.n} className="flex max-w-lg animate-sobe items-start gap-2 rounded-m bg-tinta px-4 py-3 text-sm text-white">{e.aviso.erro ? <CircleAlert size={18} className="mt-0.5 shrink-0 text-[#ff9d8e]" aria-hidden /> : <CircleCheck size={18} className="mt-0.5 shrink-0 text-[#7fd9ae]" aria-hidden />}{e.aviso.texto}</p>}</div>
  </div>;
}
void carregar(); conectar();
createRoot(document.getElementById("app")!).render(<StrictMode><App /></StrictMode>);
