import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { ArrowUp, Check, ChevronRight, CircleAlert, FileText, Film, LoaderCircle, LogIn, Paperclip, ShieldQuestion, Square, X } from "lucide-react";
import { api, avisar, midia, NOME_AGENTE, tentar, useEstado, type Aberto, type Agente, type Mensagem, type Opcao, type Parte } from "./api";
import { Botao, relogio, useAgora } from "./ui";

type Passo = Extract<Parte, { t: "passo" }>;
const Icone = ({ p }: { p: Passo }) => p.estado === "fazendo" ? <LoaderCircle size={16} className="mt-0.5 shrink-0 animate-spin text-azul" aria-label="Fazendo" />
  : p.estado === "feito" ? <Check size={16} className="mt-0.5 shrink-0 text-verde" aria-label="Feito" /> : <X size={16} className="mt-0.5 shrink-0 text-vermelho" aria-label="Não deu certo" />;

function Passos({ itens }: { itens: Passo[] }) {
  const vivo = itens.find((p) => p.estado === "fazendo"), atual = vivo ?? itens[itens.length - 1];
  if (itens.length === 1 && !atual.detalhe) return <p className="flex gap-2 text-sm text-grafite"><Icone p={atual} />{atual.nome}</p>;
  return <details className="group text-sm text-grafite">
    <summary className="flex min-h-8 list-none items-start gap-2 py-1 hover:text-tinta [&::-webkit-details-marker]:hidden"><Icone p={atual} />
      <span className="min-w-0 flex-1">{vivo || itens.length === 1 ? atual.nome : `${itens.length} etapas feitas`}</span>
      <ChevronRight size={16} aria-hidden className="mt-0.5 shrink-0 transition-transform group-open:rotate-90" /></summary>
    <ul className="mt-1 ml-2 grid gap-2 border-l-2 border-linha pl-4">{itens.map((p) => <li key={p.id}><span className="flex gap-2"><Icone p={p} />{p.nome}</span>
      {p.detalhe && <code className="mt-1 ml-6 block max-h-28 overflow-auto text-xs whitespace-pre-wrap">{p.detalhe}</code>}</li>)}</ul>
  </details>;
}

function Pedido({ p, projeto, de }: { p: Extract<Parte, { t: "pedido" }>; projeto: string; de: string }) {
  const [enviando, set] = useState(false);
  const responder = async (resposta: string) => { set(true); await tentar(() => api("POST", `/api/projetos/${projeto}/permissao`, { pedido: p.id, resposta })); set(false); };
  if (p.resposta) {
    const nao = p.resposta === "nao", I = nao ? X : Check;
    return <p className="flex gap-2 text-sm text-grafite"><I size={16} className={`mt-0.5 shrink-0 ${nao ? "text-vermelho" : "text-verde"}`} aria-hidden />{nao ? "Não autorizado" : p.resposta === "sempre" ? "Autorizado sempre neste projeto" : "Autorizado"}: {["Bash", "PowerShell"].includes(p.ferramenta) ? "comando no computador" : p.titulo.toLowerCase()}</p>;
  }
  return <div role="group" aria-label="Pedido de autorização" className="rounded-m bg-ambar-claro p-4">
    <p className="flex gap-2 font-semibold"><ShieldQuestion size={20} className="mt-0.5 shrink-0 text-ambar" aria-hidden />{de} pede sua autorização</p>
    <p className="mt-1 text-sm">{p.ferramenta === "Bash" || p.ferramenta === "PowerShell" ? "Quer rodar este comando no seu computador:" : p.titulo}</p>
    <code className="mt-2 block max-h-40 overflow-auto rounded-p bg-folha p-2.5 text-xs whitespace-pre-wrap">{p.detalhe}</code>
    <div className="mt-3 flex flex-wrap gap-2">
      <Botao tom="principal" disabled={enviando} onClick={() => responder("sim")}>Autorizar</Botao>
      {p.sempre && <Botao disabled={enviando} onClick={() => responder("sempre")}>Sempre neste projeto</Botao>}
      <Botao tom="leve" disabled={enviando} onClick={() => responder("nao")}>Não autorizar</Botao></div>
  </div>;
}

function Anexo({ nome, projeto, tirar }: { nome: string; projeto: string; tirar?: () => void }) {
  const img = /\.(jpe?g|png|webp|gif)$/i.test(nome), I = /\.(mp4|mov|webm)$/i.test(nome) ? Film : FileText;
  return <span className="inline-flex max-w-full items-center gap-2 rounded-p border border-linha bg-folha py-1 pr-2 pl-1 text-xs">
    {img ? <img src={midia(projeto, "anexos/" + nome)} alt="" className="size-8 rounded-[4px] object-cover" /> : <I size={18} className="m-1.5" aria-hidden />}
    <span className="truncate">{nome}</span>
    {tirar && <button type="button" onClick={tirar} aria-label={`Tirar ${nome}`} className="grid size-7 place-items-center rounded-p hover:bg-mesa"><X size={15} aria-hidden /></button>}</span>;
}

function Balao({ m, projeto }: { m: Mensagem; projeto: string }) {
  const agora = useAgora(m.estado === "fazendo");
  if (m.de === "voce") return <li className="ml-8 justify-self-end rounded-m bg-azul-claro px-4 py-2.5 whitespace-pre-wrap">{m.partes.map((p) => (p.t === "texto" ? p.texto : ""))}
    {!!m.anexos?.length && <span className="mt-2 flex flex-wrap gap-2">{m.anexos.map((a) => <Anexo key={a} nome={a} projeto={projeto} />)}</span>}</li>;
  const de = NOME_AGENTE[m.de], grupos: (Parte | Passo[])[] = [];
  for (const p of m.partes) { const u = grupos[grupos.length - 1]; if (p.t !== "passo") grupos.push(p); else if (Array.isArray(u)) u.push(p); else grupos.push([p]); }
  const ult = m.partes[m.partes.length - 1], espera = ult?.t === "pedido" && !ult.resposta, rodando = ult?.t === "passo" && ult.estado === "fazendo";
  return <li className="grid min-w-0 gap-2.5"><p className="text-sm font-semibold text-grafite">{de}</p>
    {grupos.map((g, i) => {
      if (Array.isArray(g)) return <Passos key={i} itens={g} />;
      if (g.t === "texto") return <div key={i} className="prosa min-w-0"><Markdown remarkPlugins={[gfm]} components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>, img: ({ alt }) => <span>{alt}</span> }}>{g.texto}</Markdown></div>;
      if (g.t === "pedido") return <Pedido key={g.id} p={g} projeto={projeto} de={de} />;
      if (g.t === "erro") return <p key={i} role="alert" className="flex gap-2 rounded-m bg-vermelho-claro p-3 text-sm"><CircleAlert size={18} className="mt-0.5 shrink-0 text-vermelho" aria-hidden />{g.texto}</p>;
      return null;
    })}
    {m.estado === "fazendo" && <p className="flex items-center gap-2 text-sm text-grafite">{!espera && !rodando && <LoaderCircle size={16} className="animate-spin text-azul" aria-hidden />}
      {espera ? "Esperando sua resposta" : rodando ? "Trabalhando" : "Pensando"} <span className="tabular-nums">{relogio(agora - m.em)}</span></p>}
    {m.estado === "parado" && !m.partes.some((p) => p.t === "erro") && <p className="text-sm text-grafite">Parado antes de terminar.</p>}
  </li>;
}

/** caixa de escolha pequena, com o nome sempre visivel ao lado */
function Escolha({ id, rotulo, valor, opcoes, mudou, desligado }: { id: string; rotulo: string; valor: string; opcoes: Opcao[]; mudou: (v: string) => void; desligado?: boolean }) {
  return <span className="flex min-w-0 items-center"><label htmlFor={id} className="shrink-0">{rotulo}</label>
    <select id={id} value={valor} disabled={desligado} onChange={(e) => mudou(e.target.value)} className="min-h-9 min-w-0 max-w-44 truncate rounded-p bg-transparent px-1 font-semibold text-tinta hover:bg-mesa disabled:opacity-60">
      {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></span>;
}
export const AUTORIZACAO: Opcao[] = [{ id: "auto", nome: "Tudo no automático" }, { id: "direto", nome: "Programas de vídeo livres" }, { id: "perguntar", nome: "Perguntar antes" }];
export const guardado = (k: string, padrao: string) => localStorage.getItem(k) ?? padrao;

const SUGESTOES = ["Monte o roteiro para eu aprovar antes de produzir.", "Me dê três ideias de história para este estilo."];
export function Chat({ aberto, ocupado }: { aberto: Aberto; ocupado: boolean }) {
  const { codex, modelos } = useEstado(); const { projeto, mensagens } = aberto, chave = "rascunho:" + projeto.id;
  const [texto, setTexto] = useState(() => sessionStorage.getItem(chave) ?? ""), [anexos, setAnexos] = useState<string[]>([]);
  const [agente, setAgente] = useState<Agente>(projeto.agente), [modo, setModo] = useState(() => guardado("autorizacao", "auto"));
  const [escolhas, setEscolhas] = useState(() => ({ claude: { modelo: guardado("modelo:claude", "auto"), esforco: guardado("esforco:claude", "auto") }, codex: { modelo: guardado("modelo:codex", "auto"), esforco: guardado("esforco:codex", "auto") } }));
  const lista = modelos[agente] ?? [], mod = lista.find((m) => m.id === escolhas[agente].modelo) ?? lista[0];
  const esf = mod?.esforcos.find((e) => e.id === escolhas[agente].esforco) ?? mod?.esforcos[0];
  const escolher = (o: { modelo?: string; esforco?: string }) => setEscolhas((x) => {
    const n = { ...x[agente], ...o }; if (o.modelo && !lista.find((m) => m.id === o.modelo)?.esforcos.some((e) => e.id === n.esforco)) n.esforco = "auto";
    localStorage.setItem("modelo:" + agente, n.modelo); localStorage.setItem("esforco:" + agente, n.esforco); return { ...x, [agente]: n };
  });
  const [enviando, setEnviando] = useState(false), [subindo, setSubindo] = useState(0), [entrando, setEntrando] = useState(false), [solta, setSolta] = useState(false);
  const rolo = useRef<HTMLDivElement>(null), colado = useRef(true), area = useRef<HTMLTextAreaElement>(null), arq = useRef<HTMLInputElement>(null);
  useEffect(() => { sessionStorage.setItem(chave, texto); }, [texto, chave]);
  useLayoutEffect(() => { const r = rolo.current; if (r && colado.current) r.scrollTop = r.scrollHeight; }, [mensagens]);
  useLayoutEffect(() => { const a = area.current; if (a) { a.style.height = "auto"; a.style.height = Math.min(a.scrollHeight, 200) + "px"; } }, [texto]);
  const semCodex = agente === "codex" && !codex;
  const enviar = async (t = texto) => {
    if (ocupado || enviando || subindo || semCodex || (!t.trim() && !anexos.length)) return;
    setEnviando(true); colado.current = true;
    const ok = await tentar(() => api("POST", `/api/projetos/${projeto.id}/mensagem`, { texto: t, agente, modo, anexos, modelo: mod?.id, esforco: esf?.id }));
    if (ok) { setTexto(""); setAnexos([]); } setEnviando(false);
  };
  const subir = async (fs: FileList | File[]) => {
    for (const f of [...fs]) {
      setSubindo((n) => n + 1);
      const r = await tentar(() => api<{ nome: string }>("PUT", `/api/projetos/${projeto.id}/anexos/${encodeURIComponent(f.name)}`, f));
      if (r) setAnexos((a) => [...a, r.nome]); setSubindo((n) => n - 1);
    }
  };
  const entrar = async () => { setEntrando(true); avisar("Abri a página de login da OpenAI no navegador. Entre por lá e volte aqui."); await tentar(() => api("POST", "/api/codex/entrar"), "Codex conectado"); setEntrando(false); };
  return <section aria-label="Conversa" className="flex h-full min-h-0 flex-col bg-folha" onDragOver={(e) => { e.preventDefault(); setSolta(true); }}
    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSolta(false); }} onDrop={(e) => { e.preventDefault(); setSolta(false); void subir(e.dataTransfer.files); }}>
    <div ref={rolo} tabIndex={0} role="log" aria-label="Mensagens" onScroll={(e) => { const r = e.currentTarget; colado.current = r.scrollHeight - r.scrollTop - r.clientHeight < 80; }} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5">
      {mensagens.length ? <ol className="grid gap-6">{mensagens.map((m) => <Balao key={m.id} m={m} projeto={projeto.id} />)}</ol>
        : <div><h2 className="titulo text-lg">Comece pelo roteiro</h2><p className="mt-1 text-sm text-grafite">Escreva o que você quer no vídeo, ou use um destes pedidos.</p>
          <div className="mt-4 grid justify-items-start gap-2">{SUGESTOES.map((t) => <Botao key={t} className="h-auto py-2 text-left" disabled={semCodex} onClick={() => enviar(t)}>{t}</Botao>)}</div></div>}
    </div>
    <div className="border-t border-linha p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      {semCodex && <div className="mb-3 rounded-m bg-azul-claro p-4"><p className="font-semibold">Conecte o Codex</p><p className="text-sm">O login é feito na página da OpenAI, com a sua conta ChatGPT. O estúdio não vê sua senha.</p>
        <Botao tom="principal" className="mt-3" icone={entrando ? LoaderCircle : LogIn} girando={entrando} disabled={entrando} onClick={entrar}>{entrando ? "Esperando o login" : "Entrar no Codex"}</Botao></div>}
      <form onSubmit={(e) => { e.preventDefault(); void enviar(); }} className={`rounded-m border focus-within:border-azul focus-within:ring-1 focus-within:ring-azul ${solta ? "border-azul bg-azul-claro" : "border-[#93a1ae] bg-folha"}`}>
        {(!!anexos.length || !!subindo) && <div className="flex flex-wrap items-center gap-2 px-3 pt-3">{anexos.map((a) => <Anexo key={a} nome={a} projeto={projeto.id} tirar={() => setAnexos((x) => x.filter((y) => y !== a))} />)}
          {!!subindo && <span className="flex items-center gap-2 text-xs text-grafite"><LoaderCircle size={15} className="animate-spin" aria-hidden />Enviando arquivo</span>}</div>}
        <label htmlFor="msg" className="sr-only">Mensagem para o agente</label>
        <textarea id="msg" ref={area} rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void subir(e.clipboardData.files); } }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar(); } }}
          placeholder={solta ? "Solte os arquivos aqui" : "Peça uma mudança ou aprove o roteiro"} className="block w-full resize-none bg-transparent px-3.5 pt-3 pb-1 outline-none placeholder:text-grafite" />
        <div className="flex items-center gap-1 p-1.5">
          <input ref={arq} type="file" multiple hidden accept="image/*,video/mp4,video/quicktime,video/webm,audio/*,.txt,.md,.json,.pdf" onChange={(e) => { if (e.target.files) void subir([...e.target.files]); e.target.value = ""; }} />
          <Botao tom="leve" icone={Paperclip} soIcone="Anexar arquivo" onClick={() => arq.current?.click()} />
          <label className="sr-only" htmlFor="agente">Agente</label>
          <select id="agente" value={agente} disabled={ocupado} onChange={(e) => setAgente(e.target.value as Agente)} className="min-h-11 min-w-0 rounded-p bg-transparent px-1.5 text-sm font-semibold hover:bg-mesa"><option value="claude">Claude Code</option><option value="codex">Codex</option></select>
          <span className="flex-1" />
          {ocupado ? <Botao tom="parar" icone={Square} onClick={() => tentar(() => api("POST", `/api/projetos/${projeto.id}/parar`))}>Parar</Botao>
            : <Botao type="submit" tom="principal" icone={enviando ? LoaderCircle : ArrowUp} girando={enviando} soIcone="Enviar" disabled={enviando || !!subindo || semCodex || (!texto.trim() && !anexos.length)} />}
        </div>
      </form>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-grafite">
        {mod && <Escolha id="modelo" rotulo="Modelo" valor={mod.id} opcoes={lista} desligado={ocupado} mudou={(v) => escolher({ modelo: v })} />}
        {esf && <Escolha id="esforco" rotulo="Esforço" valor={esf.id} opcoes={mod!.esforcos} desligado={ocupado} mudou={(v) => escolher({ esforco: v })} />}
        {agente === "claude" && <Escolha id="autorizacao" rotulo="Autorização" valor={modo} opcoes={AUTORIZACAO} desligado={ocupado} mudou={(v) => { setModo(v); localStorage.setItem("autorizacao", v); }} />}
      </div>
      <p className="mt-0.5 text-xs text-grafite">{agente === "codex" ? "O Codex trabalha sem perguntar, numa área que só deixa gravar neste projeto."
        : modo === "auto" ? "Depois que você aprova o roteiro, ele faz o vídeo inteiro sem pedir autorização. Só não mexe fora da pasta deste vídeo."
        : modo === "direto" ? "Roda programas de vídeo e pesquisa sem perguntar. O resto pede autorização." : "Pede autorização antes de rodar programas."}</p>
    </div>
  </section>;
}
