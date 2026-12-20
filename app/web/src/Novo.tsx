import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, LoaderCircle, RectangleHorizontal, RectangleVertical, Sparkles } from "lucide-react";
import { acharEstilo, api, avisar, capa, dinheiro, duracao, NOME_AGENTE, tentar, useEstado, type Agente, type Estilo, type Modo, type Projeto } from "./api";
import { Botao, Janela, Opcoes, Ouvir, useTela } from "./ui";

const GRUPOS: { modo: Modo; titulo: string; texto: string }[] = [
  { modo: "local", titulo: "Saem prontos daqui", texto: "Do roteiro ao vídeo final, tudo no seu computador." },
  { modo: "imagem", titulo: "Desenhados por IA", texto: "O Codex desenha as cenas com o seu login do ChatGPT e a animação sai daqui, tudo no automático. Se preferir, anexe desenhos seus no chat." },
  { modo: "video", titulo: "Precisam de um gerador de vídeo", texto: "Você recebe roteiro e pedidos prontos para usar no Google Flow ou parecido. Depois anexa os clipes e o filme é montado aqui." },
];
/** vozes gratis (Microsoft), agrupadas por idioma e pais (o sotaque vem da voz) */
const VOZES: { id: string; nome: string; idioma: string }[] = [
  ["pt-BR-AntonioNeural", "Antônio", "Português do Brasil"], ["pt-BR-FranciscaNeural", "Francisca", "Português do Brasil"], ["pt-BR-ThalitaMultilingualNeural", "Thalita", "Português do Brasil"],
  ["pt-PT-DuarteNeural", "Duarte", "Português de Portugal"], ["pt-PT-RaquelNeural", "Raquel", "Português de Portugal"],
  ["en-US-AndrewMultilingualNeural", "Andrew", "Inglês dos Estados Unidos"], ["en-US-AvaMultilingualNeural", "Ava", "Inglês dos Estados Unidos"], ["en-US-BrianMultilingualNeural", "Brian", "Inglês dos Estados Unidos"],
  ["en-GB-OliverNeural", "Oliver", "Inglês do Reino Unido"], ["en-GB-HollieNeural", "Hollie", "Inglês do Reino Unido"],
  ["en-AU-WilliamMultilingualNeural", "William", "Inglês da Austrália"], ["en-AU-NatashaNeural", "Natasha", "Inglês da Austrália"],
  ["en-IE-ConnorNeural", "Connor", "Inglês da Irlanda"], ["en-IE-EmilyNeural", "Emily", "Inglês da Irlanda"],
  ["en-IN-PrabhatNeural", "Prabhat", "Inglês da Índia"], ["en-IN-NeerjaExpressiveNeural", "Neerja", "Inglês da Índia"],
  ["es-MX-JorgeNeural", "Jorge", "Espanhol do México"], ["es-ES-ElviraNeural", "Elvira", "Espanhol da Espanha"],
  ["es-AR-TomasNeural", "Tomás", "Espanhol da Argentina"], ["es-AR-ElenaNeural", "Elena", "Espanhol da Argentina"],
  ["es-CO-GonzaloNeural", "Gonzalo", "Espanhol da Colômbia"], ["es-CO-SalomeNeural", "Salomé", "Espanhol da Colômbia"],
  ["es-CL-LorenzoNeural", "Lorenzo", "Espanhol do Chile"], ["es-CL-CatalinaNeural", "Catalina", "Espanhol do Chile"],
  ["es-PE-AlexNeural", "Alex", "Espanhol do Peru"], ["es-PE-CamilaNeural", "Camila", "Espanhol do Peru"],
  ["es-US-AlonsoNeural", "Alonso", "Espanhol dos Estados Unidos"], ["es-US-PalomaNeural", "Paloma", "Espanhol dos Estados Unidos"],
  ["fr-FR-YvesNeural", "Yves", "Francês da França"], ["fr-FR-YvetteNeural", "Yvette", "Francês da França"],
  ["fr-CA-AntoineNeural", "Antoine", "Francês do Canadá"], ["fr-CA-SylvieNeural", "Sylvie", "Francês do Canadá"],
  ["fr-BE-GerardNeural", "Gérard", "Francês da Bélgica"], ["fr-BE-CharlineNeural", "Charline", "Francês da Bélgica"],
  ["fr-CH-FabriceNeural", "Fabrice", "Francês da Suíça"], ["fr-CH-ArianeNeural", "Ariane", "Francês da Suíça"],
  ["de-DE-ChristophNeural", "Christoph", "Alemão da Alemanha"], ["de-DE-TanjaNeural", "Tanja", "Alemão da Alemanha"],
  ["de-AT-JonasNeural", "Jonas", "Alemão da Áustria"], ["de-AT-IngridNeural", "Ingrid", "Alemão da Áustria"],
  ["de-CH-JanNeural", "Jan", "Alemão da Suíça"], ["de-CH-LeniNeural", "Leni", "Alemão da Suíça"],
  ["it-IT-DiegoNeural", "Diego", "Italiano"], ["it-IT-IsabellaNeural", "Isabella", "Italiano"],
].map(([id, nome, idioma]) => ({ id, nome, idioma }));
const DURACOES: [string, number[]][] = [["Curto: Shorts, Reels e TikTok", [10, 15, 20, 30, 45, 60]], ["Médio", [90, 120, 180, 240, 300]], ["Longo: YouTube", [420, 600, 900]]];
const dicaDuracao = (s: number) => s <= 60 ? "Bom para Shorts, Reels e TikTok." : s <= 300 ? "Vídeo médio: o roteiro fica mais completo." : "Vídeo longo: leva bem mais tempo para gerar.";
const porIdioma = <T extends { idioma: string }>(l: T[]) => Object.entries(l.reduce<Record<string, T[]>>((g, v) => { const k = v.idioma ? v.idioma[0].toUpperCase() + v.idioma.slice(1) : "Outros"; (g[k] ??= []).push(v); return g; }, {}));

function Ajuda({ id, children }: { id?: string; children: React.ReactNode }) { return <p id={id} className="mt-1 text-xs text-grafite">{children}</p>; }

function EscolhaVoz({ voz, setVoz }: { voz: string; setVoz: (v: string) => void }) {
  const { fish: f } = useEstado().ajustes, tipo = voz.startsWith("fish:") ? "fish" : "gratis";
  const vozesFish = f.vozes.map((v) => ({ ...v, id: "fish:" + v.id })), lista = tipo === "fish" ? vozesFish : VOZES, atual = lista.find((v) => v.id === voz);
  useEffect(() => { if (tipo === "fish" && f.conectada && !atual && vozesFish.length) setVoz(vozesFish[0].id); });
  const trocarTipo = (t: string) => { const l = t === "fish" ? vozesFish : VOZES; if (t === "fish" && !l.length) return setVoz("fish:"); setVoz(l[0].id); };
  return <div className="grid gap-2">
    <p className="text-sm font-semibold">Voz da narração</p>
    <Opcoes nome="tipo-voz" valor={tipo} mudar={trocarTipo} opcoes={[{ v: "gratis", texto: "Grátis" }, { v: "fish", texto: "Fish Audio", icone: Sparkles }]} />
    {tipo === "fish" && !f.conectada ? <div className="rounded-m bg-azul-claro p-3 text-sm"><p>As vozes do Fish Audio são mais naturais, mas precisam da sua chave.</p>
      <a href="#/configuracoes" className="mt-2 inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul-forte underline">Conectar em Configurações<ArrowRight size={16} aria-hidden /></a></div>
      : tipo === "fish" && !vozesFish.length ? <div className="rounded-m bg-azul-claro p-3 text-sm"><p>Você ainda não escolheu nenhuma voz do Fish Audio.</p>
        <a href="#/configuracoes" className="mt-2 inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul-forte underline">Escolher vozes em Configurações<ArrowRight size={16} aria-hidden /></a></div>
      : <><div className="flex gap-2"><label htmlFor="voz" className="sr-only">Voz</label>
          <select id="voz" className="campo min-w-0" value={atual?.id ?? ""} onChange={(e) => setVoz(e.target.value)} aria-describedby="ajuda-voz">
            {porIdioma(lista).map(([idioma, vs]) => <optgroup key={idioma} label={idioma}>{vs.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</optgroup>)}</select>
          {atual && <Ouvir key={atual.id} voz={atual.id} nome={atual.nome} />}</div>
        <Ajuda id="ajuda-voz">{tipo === "fish" ? <>Pago: usa o saldo do seu Fish Audio{f.saldo ? ` (agora ${dinheiro(f.saldo.valor)})` : ""}. Mais vozes em <a href="#/configuracoes" className="text-azul underline">Configurações</a>.</> : "Grátis e sem cadastro. O roteiro sai no idioma e no sotaque do país da voz."}</Ajuda></>}
  </div>;
}

function Formulario({ estilo }: { estilo: Estilo }) {
  const { codex, ajustes } = useEstado();
  const [ideia, setIdeia] = useState(""), [titulo, setTitulo] = useState(""), [formato, setFormato] = useState("9:16"), [segundos, setSegundos] = useState(() => Number(localStorage.getItem("segundos")) || 30), [agente, setAgente] = useState<Agente>(() => (localStorage.getItem("agente") as Agente) || "claude");
  const [voz, setVozBruta] = useState(() => localStorage.getItem("voz") || VOZES[0].id), setVoz = (v: string) => { setVozBruta(v); if (v !== "fish:") localStorage.setItem("voz", v); };
  const [erro, setErro] = useState(""), [criando, setCriando] = useState(false); const area = useRef<HTMLTextAreaElement>(null);
  const f = estilo.formatos.includes(formato) ? formato : estilo.formatos[0];
  // a voz guardada pode ter saido da lista (ou o Fish ter sido desconectado): volta para uma que existe
  const vozOk = estilo.semVoz || VOZES.some((v) => v.id === voz) || (ajustes.fish.conectada && ajustes.fish.vozes.some((v) => "fish:" + v.id === voz));
  const vozFinal = vozOk ? voz : VOZES[0].id;
  const criar = async (e: React.FormEvent) => {
    e.preventDefault(); if (!ideia.trim()) { setErro("Conte em uma frase sobre o que é o vídeo."); area.current?.focus(); return; }
    if (!estilo.semVoz && voz.startsWith("fish:") && !vozOk) { setErro(""); avisar("Escolha uma voz do Fish Audio ou troque para as vozes grátis.", true); return; }
    setCriando(true); localStorage.setItem("segundos", String(segundos)); localStorage.setItem("agente", agente);
    const nome = titulo.trim() || ideia.trim().split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?]+$/, "");
    const p = await tentar(() => api<Projeto>("POST", "/api/projetos", { motor: estilo.motor, estilo: estilo.id, formato: f, titulo: nome, ideia, voz: vozFinal, segundos, agente }));
    if (p) {
      const g = (k: string) => localStorage.getItem(k) ?? "auto";
      await tentar(() => api("POST", `/api/projetos/${p.id}/mensagem`, { agente, modo: g("autorizacao"), modelo: g("modelo:" + agente), esforco: g("esforco:" + agente), texto: `${ideia.trim()}\n\nMonte o roteiro para eu aprovar antes de produzir.` }));
      location.hash = "#/p/" + p.id;
    }
    setCriando(false);
  };
  return <form onSubmit={criar} noValidate className="grid gap-5">
    <div><label htmlFor="ideia" className="mb-1 block text-sm font-semibold">Sobre o que é o vídeo?</label>
      <textarea id="ideia" ref={area} rows={4} className="campo resize-y" value={ideia} onChange={(e) => { setIdeia(e.target.value); setErro(""); }} aria-invalid={!!erro} aria-describedby={erro ? "erro-ideia" : "ajuda-ideia"} placeholder="Ex.: por que os gatos amassam pãozinho" />
      {erro ? <p id="erro-ideia" role="alert" className="mt-1 text-sm text-vermelho">{erro}</p> : <Ajuda id="ajuda-ideia">Uma frase basta. O agente escreve o roteiro e espera o seu ok antes de produzir.</Ajuda>}</div>
    <div><label htmlFor="titulo" className="mb-1 block text-sm font-semibold">Nome do projeto <span className="font-normal text-grafite">(opcional)</span></label><input id="titulo" className="campo" maxLength={90} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Se ficar vazio, uso o começo da ideia" /></div>
    <div><p className="mb-1 text-sm font-semibold">Formato</p><Opcoes nome={"formato-" + estilo.id} valor={f} mudar={setFormato} opcoes={[{ v: "9:16", texto: "Em pé", icone: RectangleVertical, travado: !estilo.formatos.includes("9:16") }, { v: "16:9", texto: "Deitado", icone: RectangleHorizontal, travado: !estilo.formatos.includes("16:9") }]} />
      <Ajuda>{estilo.formatos.length === 1 ? `Este estilo só existe ${estilo.formatos[0] === "9:16" ? "em pé" : "deitado"}.` : f === "9:16" ? "Em pé: para Shorts, Reels e TikTok." : "Deitado: para YouTube e telas grandes."}</Ajuda></div>
    <div><label htmlFor="dur" className="mb-1 block text-sm font-semibold">Duração</label>
      <select id="dur" className="campo" value={segundos} onChange={(e) => setSegundos(+e.target.value)} aria-describedby="ajuda-dur">{DURACOES.map(([g, l]) => <optgroup key={g} label={g}>{l.map((s) => <option key={s} value={s}>{duracao(s)}</option>)}</optgroup>)}</select>
      <Ajuda id="ajuda-dur">{dicaDuracao(segundos)}</Ajuda></div>
    {estilo.semVoz ? <p className="rounded-m bg-mesa p-3 text-sm text-grafite">Este estilo não tem narração: a história é contada só com imagens e som.</p> : <EscolhaVoz voz={vozOk ? voz : voz.startsWith("fish:") ? voz : vozFinal} setVoz={setVoz} />}
    <div><p className="mb-1 text-sm font-semibold">Quem vai produzir</p><Opcoes nome={"agente-" + estilo.id} valor={agente} mudar={setAgente} opcoes={[{ v: "claude", texto: NOME_AGENTE.claude }, { v: "codex", texto: NOME_AGENTE.codex }]} />
      <Ajuda>{agente === "codex" && !codex ? "O Codex ainda não está conectado. Você pode conectar na próxima tela." : "Dá para trocar a qualquer momento da conversa."}</Ajuda></div>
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
