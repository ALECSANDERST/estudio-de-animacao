import { useRef, useState } from "react";
import { Check, LoaderCircle, RectangleHorizontal, RectangleVertical, Volume2, Square } from "lucide-react";
import { acharEstilo, api, capa, duracao, NOME_AGENTE, tentar, useEstado, type Agente, type Estilo, type Modo, type Projeto } from "./api";
import { Botao, Janela, Opcoes, useTela } from "./ui";

const GRUPOS: { modo: Modo; titulo: string; texto: string }[] = [
  { modo: "local", titulo: "Saem prontos daqui", texto: "Do roteiro ao vídeo final, tudo no seu computador." },
  { modo: "imagem", titulo: "Precisam de desenhos", texto: "O agente escreve os pedidos, você gera as imagens numa IA e anexa no chat. A animação sai daqui." },
  { modo: "video", titulo: "Precisam de um gerador de vídeo", texto: "Você recebe roteiro e pedidos prontos para usar no Google Flow ou parecido. Depois anexa os clipes e o filme é montado aqui." },
];
export const VOZES: [string, string][] = [
  ["pt-BR-AntonioNeural", "Antônio, português"], ["pt-BR-FranciscaNeural", "Francisca, português"], ["pt-BR-ThalitaMultilingualNeural", "Thalita, português"],
  ["en-US-AndrewMultilingualNeural", "Andrew, inglês"], ["en-US-AvaMultilingualNeural", "Ava, inglês"], ["en-US-BrianMultilingualNeural", "Brian, inglês"],
  ["es-MX-JorgeNeural", "Jorge, espanhol do México"], ["es-ES-ElviraNeural", "Elvira, espanhol da Espanha"], ["fr-FR-YvesNeural", "Yves, francês"], ["fr-FR-YvetteNeural", "Yvette, francês"], ["de-DE-ChristophNeural", "Christoph, alemão"], ["de-DE-TanjaNeural", "Tanja, alemão"],
];

function Ouvir({ voz }: { voz: string }) {
  const som = useRef<HTMLAudioElement | null>(null); const [s, set] = useState<"" | "carregando" | "tocando">("");
  const clicar = async () => {
    if (s) { som.current?.pause(); return set(""); }
    set("carregando"); const a = (som.current = new Audio("/amostra/" + voz)); a.onended = () => set("");
    await tentar(async () => { try { await a.play(); set("tocando"); } catch (e) { set(""); if ((e as Error).name !== "AbortError") throw new Error("Não consegui tocar a amostra. Confira a internet e tente de novo."); } });
  };
  return <Botao icone={s === "tocando" ? Square : s ? LoaderCircle : Volume2} girando={s === "carregando"} soIcone={s ? "Parar amostra" : "Ouvir esta voz"} onClick={clicar} />;
}

function Formulario({ estilo }: { estilo: Estilo }) {
  const { codex } = useEstado();
  const [ideia, setIdeia] = useState(""), [titulo, setTitulo] = useState(""), [formato, setFormato] = useState("9:16"), [segundos, setSegundos] = useState(30), [voz, setVoz] = useState(VOZES[0][0]), [agente, setAgente] = useState<Agente>("claude");
  const [erro, setErro] = useState(""), [criando, setCriando] = useState(false); const area = useRef<HTMLTextAreaElement>(null);
  const f = estilo.formatos.includes(formato) ? formato : estilo.formatos[0];
  const criar = async (e: React.FormEvent) => {
    e.preventDefault(); if (!ideia.trim()) { setErro("Conte em uma frase sobre o que é o vídeo."); area.current?.focus(); return; }
    setCriando(true);
    const nome = titulo.trim() || ideia.trim().split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?]+$/, "");
    const p = await tentar(() => api<Projeto>("POST", "/api/projetos", { motor: estilo.motor, estilo: estilo.id, formato: f, titulo: nome, ideia, voz, segundos, agente }));
    if (p) { await tentar(() => api("POST", `/api/projetos/${p.id}/mensagem`, { agente, modo: "perguntar", texto: `${ideia.trim()}\n\nMonte o roteiro para eu aprovar antes de produzir.` })); location.hash = "#/p/" + p.id; }
    setCriando(false);
  };
  return <form onSubmit={criar} noValidate className="grid gap-4">
    <div><label htmlFor="ideia" className="mb-1 block text-sm font-semibold">Sobre o que é o vídeo?</label>
      <textarea id="ideia" ref={area} rows={4} className="campo resize-y" value={ideia} onChange={(e) => { setIdeia(e.target.value); setErro(""); }} aria-invalid={!!erro} aria-describedby={erro ? "erro-ideia" : undefined} placeholder="Por que os gatos amassam pãozinho" />
      {erro && <p id="erro-ideia" role="alert" className="mt-1 text-sm text-vermelho">{erro}</p>}</div>
    <div><label htmlFor="titulo" className="mb-1 block text-sm font-semibold">Nome do projeto <span className="font-normal text-grafite">(opcional)</span></label><input id="titulo" className="campo" maxLength={90} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></div>
    <div><p className="mb-1 text-sm font-semibold">Formato</p><Opcoes nome={"formato-" + estilo.id} valor={f} mudar={setFormato} opcoes={[{ v: "9:16", texto: "Em pé", icone: RectangleVertical, travado: !estilo.formatos.includes("9:16") }, { v: "16:9", texto: "Deitado", icone: RectangleHorizontal, travado: !estilo.formatos.includes("16:9") }]} />
      {estilo.formatos.length === 1 && <p className="mt-1 text-xs text-grafite">Este estilo só existe {estilo.formatos[0] === "9:16" ? "em pé" : "deitado"}.</p>}</div>
    <>
      <div><label htmlFor="dur" className="mb-1 block text-sm font-semibold">Duração</label><select id="dur" className="campo" value={segundos} onChange={(e) => setSegundos(+e.target.value)}>{[15, 20, 30, 45, 60, 90, 120, 180, 300].map((s) => <option key={s} value={s}>{duracao(s)}</option>)}</select></div>
      {estilo.semVoz ? <p className="text-sm text-grafite">Este estilo não tem narração.</p>
        : <div className="min-w-0"><label htmlFor="voz" className="mb-1 block text-sm font-semibold">Voz</label><div className="flex gap-2"><select id="voz" className="campo min-w-0" value={voz} onChange={(e) => setVoz(e.target.value)}>{VOZES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select><Ouvir key={voz} voz={voz} /></div></div>}
    </>
    <div><p className="mb-1 text-sm font-semibold">Quem vai produzir</p><Opcoes nome={"agente-" + estilo.id} valor={agente} mudar={setAgente} opcoes={[{ v: "claude", texto: NOME_AGENTE.claude }, { v: "codex", texto: NOME_AGENTE.codex }]} />
      <p className="mt-1 text-xs text-grafite">{agente === "codex" && !codex ? "O Codex ainda não está conectado. Você pode conectar na próxima tela." : "Dá para trocar a qualquer momento da conversa."}</p></div>
    <Botao type="submit" tom="principal" disabled={criando} icone={criando ? LoaderCircle : undefined} girando className="w-full">{criando ? "Criando o projeto" : "Criar e pedir o roteiro"}</Botao>
  </form>;
}

export function Novo() {
  const estado = useEstado(); const largo = useTela("(min-width: 1100px)");
  const [esc, setEsc] = useState<{ motor: string; id: string } | null>(null);
  const sel = esc ?? (largo ? { motor: "cartoon3d", id: "C3D" } : null); const estilo = sel && acharEstilo(estado, sel.motor, sel.id);
  const todos = estado.motores.flatMap((m) => m.estilos);
  return <div className="mx-auto flex max-w-[1500px] gap-8 px-4 py-6 sm:px-6 lg:py-8">
    <main className="min-w-0 flex-1">
      <h1 className="titulo text-xl">Escolha o traço do vídeo</h1>
      {GRUPOS.map((g) => <section key={g.modo} aria-labelledby={"g-" + g.modo} className="mt-7">
        <h2 id={"g-" + g.modo} className="text-lg font-semibold">{g.titulo}</h2><p className="max-w-[68ch] text-sm text-grafite">{g.texto}</p>
        <ul className={`mt-3 grid gap-x-4 gap-y-5 ${g.modo === "local" ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : g.modo === "imagem" ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" : "grid-cols-2 sm:grid-cols-5"}`}>
          {todos.filter((e) => e.modo === g.modo).map((e) => { const on = estilo?.id === e.id; return <li key={e.motor + e.id}>
            <button type="button" aria-pressed={on} onClick={() => setEsc({ motor: e.motor, id: e.id })} className="group block w-full rounded-m text-left">
              <span className={`relative block overflow-hidden rounded-m bg-palco outline-azul transition-[outline] ${on ? "outline-4 outline-offset-2" : "outline-0 group-hover:outline-2 group-hover:outline-offset-2"}`}>
                <img src={capa(e.motor, e.id)} alt="" loading="lazy" className={`w-full object-cover ${g.modo === "local" ? "aspect-[4/5]" : "aspect-square"}`} />
                {on && <span className="absolute right-2 bottom-2 grid size-7 place-items-center rounded-full bg-azul text-white"><Check size={18} strokeWidth={3} aria-hidden /></span>}</span>
              <span className="mt-2 block font-semibold leading-tight">{e.nome}</span><span className="mt-0.5 block text-xs text-grafite">{e.descricao}</span>
            </button></li>; })}
        </ul></section>)}
    </main>
    {largo && estilo && <aside className="sticky top-8 h-fit max-h-[calc(100dvh-4rem)] w-[350px] shrink-0 overflow-y-auto rounded-g bg-folha p-5">
      <div className="mb-4 flex items-center gap-3"><img src={capa(estilo.motor, estilo.id)} alt="" className="size-14 rounded-p object-cover" /><div><h2 className="titulo text-lg">{estilo.nome}</h2><p className="text-xs text-grafite">{GRUPOS.find((g) => g.modo === estilo.modo)!.titulo}</p></div></div>
      <Formulario estilo={estilo} /></aside>}
    {!largo && <Janela aberta={!!estilo} fechar={() => setEsc(null)} titulo={estilo?.nome ?? ""} descricao={estilo?.descricao}>{estilo && <Formulario estilo={estilo} />}</Janela>}
  </div>;
}
