import { useState, type ReactNode } from "react";
import { Check, CircleCheck, Eye, EyeOff, KeyRound, LoaderCircle, Plus, RefreshCw, Search, Trash2, Unplug } from "lucide-react";
import { api, avisar, dinheiro, NOME_AGENTE, tentar, useEstado, type Agente, type Ajustes, type VozFish } from "./api";
import { AUTORIZACAO, guardado } from "./Chat";
import { Botao, Opcoes, Ouvir } from "./ui";

const IDIOMAS: [string, string][] = [["", "Todos os idiomas"], ["pt", "Português"], ["en", "Inglês"], ["es", "Espanhol"], ["fr", "Francês"], ["de", "Alemão"], ["it", "Italiano"]];
const SUGESTOES = ["narrador", "documentário", "história", "infantil"];

function Secao({ id, titulo, texto, children }: { id: string; titulo: string; texto?: ReactNode; children: ReactNode }) {
  return <section aria-labelledby={id} className="border-t border-linha pt-6 first:border-0 first:pt-0">
    <h2 id={id} className="titulo text-lg">{titulo}</h2>{texto && <p className="mt-1 max-w-[68ch] text-sm text-grafite">{texto}</p>}
    <div className="mt-4">{children}</div></section>;
}

// ------------------------------------------------------------------ chave
function Chave({ f }: { f: Ajustes["fish"] }) {
  const [chave, setChave] = useState(""), [ver, setVer] = useState(false), [indo, setIndo] = useState(""), [erro, setErro] = useState(""), [trocar, setTrocar] = useState(false);
  const conectar = async (corpo: object, qual: string) => {
    setIndo(qual); setErro("");
    try { await api("POST", "/api/ajustes/fish/chave", corpo); setChave(""); setTrocar(false); avisar("Fish Audio conectado"); } catch (e) { setErro((e as Error).message); }
    setIndo("");
  };
  const saldo = async () => { setIndo("saldo"); await tentar(() => api("GET", "/api/ajustes/fish/saldo")); setIndo(""); };
  const sair = async () => { if (!confirm("Desconectar o Fish Audio? Os vídeos novos vão usar as vozes grátis até você cadastrar a chave de novo.")) return; await tentar(() => api("DELETE", "/api/ajustes/fish/chave"), "Fish Audio desconectado"); };

  if (f.conectada && !trocar) return <div className="rounded-m bg-verde-claro p-4">
    <p className="flex items-center gap-2 font-semibold"><CircleCheck size={20} className="shrink-0 text-verde" aria-hidden />Fish Audio conectado</p>
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt className="text-grafite">Chave</dt><dd>termina em <span className="font-semibold tabular-nums">{f.final}</span></dd>
      <dt className="text-grafite">Saldo</dt><dd className="font-semibold tabular-nums">{f.saldo ? dinheiro(f.saldo.valor) : "não consultado"}</dd></dl>
    {f.saldo && f.saldo.valor < 0.5 && <p role="alert" className="mt-2 text-sm text-vermelho">Saldo baixo. Coloque crédito em fish.audio para a narração não parar no meio.</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <Botao icone={indo === "saldo" ? LoaderCircle : RefreshCw} girando={indo === "saldo"} disabled={!!indo} onClick={saldo}>Atualizar saldo</Botao>
      {!f.doSistema && <><Botao icone={KeyRound} onClick={() => setTrocar(true)}>Trocar chave</Botao><Botao tom="leve" icone={Unplug} onClick={sair}>Desconectar</Botao></>}</div>
    {f.doSistema && <p className="mt-2 text-xs text-grafite">Esta chave vem da variável FISH_API_KEY do sistema. Para trocar, mude a variável.</p>}
  </div>;

  return <div className="grid gap-4">
    {f.chaveNoPc && <div className="rounded-m bg-azul-claro p-4">
      <p className="font-semibold">Achei uma chave do Fish Audio neste computador</p>
      <p className="mt-0.5 text-sm text-grafite">É a mesma que suas outras ferramentas já usam. Ela é testada antes de ser guardada.</p>
      <Botao tom="principal" className="mt-3" icone={indo === "pc" ? LoaderCircle : Check} girando={indo === "pc"} disabled={!!indo} onClick={() => conectar({ doComputador: true }, "pc")}>Usar esta chave</Botao></div>}
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (!chave.trim()) return setErro("Cole a chave antes de conectar."); void conectar({ chave }, "form"); }}>
      <label htmlFor="chave-fish" className="mb-1 block text-sm font-semibold">{f.chaveNoPc ? "Ou cole outra chave" : "Chave da API do Fish Audio"}</label>
      <div className="flex gap-2"><input id="chave-fish" type={ver ? "text" : "password"} autoComplete="off" spellCheck={false} className="campo min-w-0 flex-1 font-mono" value={chave}
        onChange={(e) => { setChave(e.target.value); setErro(""); }} aria-invalid={!!erro} aria-describedby="ajuda-chave" placeholder="Cole aqui a chave" />
        <Botao icone={ver ? EyeOff : Eye} soIcone={ver ? "Esconder a chave" : "Mostrar a chave"} onClick={() => setVer(!ver)} /></div>
      <p id="ajuda-chave" className={`mt-1 text-sm ${erro ? "text-vermelho" : "text-grafite"}`} role={erro ? "alert" : undefined}>
        {erro || <>Pegue a chave no site do Fish Audio, em <a className="text-azul underline" href="https://fish.audio/app/api-keys/" target="_blank" rel="noreferrer">API Keys</a>. Ela fica só neste computador.</>}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Botao type="submit" tom={f.chaveNoPc ? "comum" : "principal"} icone={indo === "form" ? LoaderCircle : undefined} girando disabled={!!indo}>{indo === "form" ? "Testando a chave" : "Conectar"}</Botao>
        {trocar && <Botao tom="leve" onClick={() => { setTrocar(false); setErro(""); }}>Cancelar</Botao>}</div>
    </form>
  </div>;
}

// ------------------------------------------------------------------ vozes
function LinhaVoz({ v, children }: { v: VozFish; children: ReactNode }) {
  return <li className="flex items-center gap-3 py-2.5">
    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{v.nome}</span>
      <span className="block truncate text-xs text-grafite">{[v.idiomas?.join(", ") || v.idioma, v.usos ? `${v.usos.toLocaleString("pt-BR")} usos` : "", v.descricao].filter(Boolean).join(". ")}</span></span>
    {v.amostra !== false && <Ouvir voz={"fish:" + v.id} nome={v.nome} />}{children}</li>;
}

function Vozes({ f }: { f: Ajustes["fish"] }) {
  const [q, setQ] = useState(""), [idioma, setIdioma] = useState("pt"), [achadas, setAchadas] = useState<VozFish[] | null>(null), [buscando, setBuscando] = useState(false), [link, setLink] = useState(""), [erroLink, setErroLink] = useState("");
  const minhas = new Set(f.vozes.map((v) => v.id));
  const buscar = async (termo = q) => { if (!termo.trim()) return; setQ(termo); setBuscando(true); const r = await tentar(() => api<{ vozes: VozFish[] }>("GET", `/api/fish/buscar?q=${encodeURIComponent(termo)}&idioma=${idioma}`)); setAchadas(r?.vozes ?? null); setBuscando(false); };
  const adicionar = (voz: string, nome: string) => tentar(() => api("POST", "/api/ajustes/fish/vozes", { voz }), `${nome} entrou nas suas vozes`);
  const colar = async (e: React.FormEvent) => { e.preventDefault(); setErroLink(""); try { await api("POST", "/api/ajustes/fish/vozes", { voz: link }); setLink(""); avisar("Voz adicionada"); } catch (x) { setErroLink((x as Error).message); } };
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
    <div><h3 className="font-semibold">Suas vozes <span className="font-normal text-grafite">({f.vozes.length})</span></h3>
      <p className="text-sm text-grafite">São estas que aparecem na hora de criar um vídeo.</p>
      {f.vozes.length ? <ul className="mt-1 divide-y divide-linha">{f.vozes.map((v) => <LinhaVoz key={v.id} v={v}>
        <Botao tom="leve" icone={Trash2} soIcone={`Tirar ${v.nome} da lista`} onClick={() => tentar(() => api("DELETE", "/api/ajustes/fish/vozes/" + v.id), `${v.nome} saiu da lista`)} /></LinhaVoz>)}</ul>
        : <p className="mt-2 rounded-m bg-mesa p-3 text-sm text-grafite">Nenhuma voz ainda. Procure abaixo ou cole o link de uma voz.</p>}</div>

    <div><h3 className="font-semibold">Procurar vozes no Fish Audio</h3>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void buscar(); }} className="mt-2 flex flex-wrap gap-2">
        <label htmlFor="busca-voz" className="sr-only">O que você procura</label>
        <input id="busca-voz" className="campo min-w-0 flex-[2_1_12rem]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: narrador, documentário" />
        <label htmlFor="idioma-voz" className="sr-only">Idioma</label>
        <select id="idioma-voz" className="campo w-auto flex-[1_1_9rem]" value={idioma} onChange={(e) => setIdioma(e.target.value)}>{IDIOMAS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
        <Botao type="submit" tom="principal" icone={buscando ? LoaderCircle : Search} girando={buscando} disabled={buscando}>Procurar</Botao></form>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-grafite">Ideias:{SUGESTOES.map((s) => <button key={s} type="button" onClick={() => void buscar(s)} className="min-h-9 rounded-full bg-mesa px-3 text-tinta hover:bg-azul-claro">{s}</button>)}</p>
      {achadas && (achadas.length ? <ul className="mt-2 divide-y divide-linha" aria-label="Vozes encontradas">{achadas.map((v) => <LinhaVoz key={v.id} v={v}>
        {minhas.has(v.id) ? <span className="flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-verde"><Check size={16} aria-hidden />Na lista</span>
          : <Botao icone={Plus} onClick={() => adicionar(v.id, v.nome)}>Adicionar</Botao>}</LinhaVoz>)}</ul>
        : <p className="mt-2 text-sm text-grafite">Nenhuma voz com esse nome. Tente outra palavra ou mude o idioma.</p>)}
      <p className="mt-3 text-xs text-grafite">Não use voz que imita pessoa real (políticos, artistas) sem autorização dela.</p></div>

    <form noValidate onSubmit={colar}><label htmlFor="link-voz" className="mb-1 block font-semibold">Já tem uma voz? Cole o link dela</label>
      <div className="flex gap-2"><input id="link-voz" className="campo min-w-0 flex-1" value={link} onChange={(e) => { setLink(e.target.value); setErroLink(""); }} aria-invalid={!!erroLink} aria-describedby="ajuda-link" placeholder="https://fish.audio/m/..." />
        <Botao type="submit" icone={Plus} disabled={!link.trim()}>Adicionar</Botao></div>
      <p id="ajuda-link" role={erroLink ? "alert" : undefined} className={`mt-1 text-sm ${erroLink ? "text-vermelho" : "text-grafite"}`}>{erroLink || "Vale o link da página da voz ou só o código dela."}</p></form>
  </div>;
}

// ------------------------------------------------------------------ chat
function PadroesChat() {
  const { modelos } = useEstado(), [, render] = useState(0);
  const gravar = (k: string, v: string) => { localStorage.setItem(k, v); render((n) => n + 1); };
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
    {(["claude", "codex"] as Agente[]).map((a) => {
      const lista = modelos[a] ?? [], mod = lista.find((m) => m.id === guardado("modelo:" + a, "auto")) ?? lista[0], esf = mod?.esforcos.find((e) => e.id === guardado("esforco:" + a, "auto")) ?? mod?.esforcos[0];
      return <fieldset key={a} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-m border border-linha p-4"><legend className="px-1 font-semibold">{NOME_AGENTE[a]}</legend>
        {mod && <div><label htmlFor={"mod-" + a} className="mb-1 block text-sm font-semibold">Modelo</label><select id={"mod-" + a} className="campo" value={mod.id} onChange={(e) => { gravar("modelo:" + a, e.target.value); if (!lista.find((m) => m.id === e.target.value)?.esforcos.some((x) => x.id === esf?.id)) gravar("esforco:" + a, "auto"); }}>{lista.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></div>}
        {esf && <div><label htmlFor={"esf-" + a} className="mb-1 block text-sm font-semibold">Esforço</label><select id={"esf-" + a} className="campo" value={esf.id} onChange={(e) => gravar("esforco:" + a, e.target.value)}>{mod!.esforcos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          <p className="mt-1 text-xs text-grafite">Mais esforço pensa melhor, mas demora e gasta mais.</p></div>}
      </fieldset>;
    })}
    <div className="sm:col-span-2"><p className="mb-1 text-sm font-semibold">Autorização do Claude Code</p>
      <div className="[&>div]:flex-col sm:[&>div]:flex-row"><Opcoes nome="autorizacao-padrao" valor={guardado("autorizacao", "auto")} mudar={(v) => gravar("autorizacao", v)} opcoes={AUTORIZACAO.map((o) => ({ v: o.id, texto: o.nome.replace("Programas de vídeo livres", "Só programas de vídeo") }))} /></div>
      <p className="mt-1 text-xs text-grafite">{guardado("autorizacao", "auto") === "auto" ? "Depois que você aprova o roteiro, ele faz o vídeo inteiro sem pedir autorização. Só não mexe fora da pasta do vídeo." : guardado("autorizacao", "auto") === "direto" ? "Roda programas de vídeo sem perguntar. O resto pede autorização." : "Pede autorização antes de rodar qualquer programa."}</p></div>
  </div>;
}

// ------------------------------------------------------------------ motores
function Motores() {
  const { motores, codex } = useEstado(), [r, setR] = useState(""), [indo, setIndo] = useState(false);
  const ir = async (u: string) => { setIndo(true); const x = await tentar(() => api<{ ok: boolean; texto: string }>("POST", u)); if (x) setR(x.texto); setIndo(false); };
  return <>
    <ul className="grid gap-3">{motores.map((m) => <li key={m.id} className="border-b border-linha pb-3"><p className="font-semibold">{m.nome}</p><p className="text-sm text-grafite"><a className="text-azul underline" href={"https://github.com/" + m.repositorio} target="_blank" rel="noreferrer">{m.repositorio}</a>, licença {m.licenca}</p></li>)}</ul>
    <div className="mt-3 flex flex-wrap gap-2"><Botao icone={indo ? LoaderCircle : RefreshCw} girando={indo} disabled={indo} onClick={() => ir("/api/motores/verificar")}>Procurar atualizações</Botao>
      {/novidades/.test(r) && <Botao tom="principal" disabled={indo} onClick={() => ir("/api/motores/atualizar")}>Atualizar os motores</Botao>}</div>
    {r && <pre role="status" className="mt-3 max-h-40 overflow-auto rounded-p bg-mesa p-3 font-sans text-xs whitespace-pre-wrap">{r.replace(/\n?→ para aplicar:.*/g, "")}</pre>}
    <h3 className="mt-5 font-semibold">Antes de publicar</h3>
    <ul className="mt-1 grid list-disc gap-1.5 pl-5 text-sm text-grafite"><li>As músicas do acervo do Boneco palito exigem crédito ao autor. O texto pronto sai junto com o vídeo. As da Curta 3D e da Maquete 3D não exigem.</li><li>A Curta 3D e a Maquete 3D usam o Remotion: grátis para uma pessoa ou empresa de até 3 pessoas. Empresas maiores precisam da licença paga.</li></ul>
    <p className="mt-4 text-sm text-grafite">O Claude Code usa o login deste computador. O Codex está {codex ? "conectado" : "desconectado: entre pela conversa de um projeto"}.</p>
  </>;
}

export function Configuracoes() {
  const { fish: f } = useEstado().ajustes;
  return <main className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-6 sm:px-6 lg:py-8">
    <div><h1 className="titulo text-xl">Configurações</h1><p className="mt-1 text-grafite">Valem para todos os vídeos. Tudo fica guardado só neste computador.</p></div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 rounded-g bg-folha p-5 sm:p-7">
      <Secao id="s-fish" titulo="Vozes do Fish Audio" texto="Vozes bem mais naturais que as grátis. É pago: cada narração gasta um pouco do seu saldo no fish.audio (um vídeo de 1 minuto custa poucos centavos). Gerar a mesma fala de novo não cobra outra vez.">
        <Chave f={f} />
        {f.conectada && <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6">
          <div><p className="mb-1 font-semibold">Jeito de falar</p><Opcoes nome="modelo-fish" valor={f.modelo} mudar={(modelo) => tentar(() => api("PUT", "/api/ajustes/fish", { modelo }), "Jeito de falar trocado")} opcoes={f.modelos.map((m) => ({ v: m.id, texto: m.nome }))} />
            <p className="mt-1 text-xs text-grafite">{f.modelos.find((m) => m.id === f.modelo)?.texto}</p></div>
          <Vozes f={f} /></div>}
      </Secao>
      <Secao id="s-chat" titulo="Chat com os agentes" texto="O que já vem escolhido quando você abre a conversa de um vídeo. Dá para mudar lá também, a qualquer momento."><PadroesChat /></Secao>
      <Secao id="s-motores" titulo="Motores e licenças" texto="O estúdio usa estes projetos como vieram. Por isso dá para atualizar quando os autores lançarem novidades."><Motores /></Secao>
    </div>
  </main>;
}
