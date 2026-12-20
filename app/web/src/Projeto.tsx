import { useEffect, useState } from "react";
import { Tabs, DropdownMenu } from "radix-ui";
import { Brush, CircleAlert, CircleCheck, Clapperboard, Download, Ellipsis, FileText, FolderOpen, Images, LoaderCircle, Play, ScanSearch, Sparkles, Square, Trash2, TriangleAlert } from "lucide-react";
import { abrir, acharEstilo, api, avisar, duracao, midia, nomeArquivo, tamanho, tentar, useEstado, type Aberto, type Arquivo, type NomeTarefa, type Tarefa } from "./api";
import { Botao, Janela, Pinos, Quadros24, relogio, useAgora, useTela } from "./ui";
import { Chat } from "./Chat";

const ITEM = "flex min-h-11 cursor-pointer items-center gap-3 rounded-p px-3 text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:text-[#8894a0] data-[highlighted]:bg-azul-claro";

function Texto({ url }: { url: string }) {
  const [t, s] = useState("Abrindo");
  useEffect(() => { let v = true; fetch(url).then((r) => r.text()).then((x) => v && s(x), () => v && s("Não consegui abrir este arquivo.")); return () => { v = false; }; }, [url]);
  return <pre className="h-full w-full max-w-3xl overflow-auto p-5 font-sans text-sm whitespace-pre-wrap text-giz">{t}</pre>;
}

function Andamento({ t }: { t: Tarefa }) {
  const agora = useAgora(true), p = t.progresso, dec = agora - (t.inicio ?? agora), falta = p > 0.08 ? (dec / p) * (1 - p) : 0;
  const info = t.estado === "fila" ? "espera outro vídeo terminar" : p > 0 ? `${Math.round(p * 100)}%${falta > 1000 ? `, faltam cerca de ${relogio(falta)}` : ""}` : relogio(dec);
  return <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-white">
    <p className="text-sm"><span className="font-semibold">{t.etapa}</span> <span className="text-giz tabular-nums">{info}</span></p>
    <div className="order-last min-w-40 flex-1 basis-full sm:order-none sm:basis-0"><Quadros24 valor={p} rotulo={t.etapa} /></div>
    <Botao tom="palco" icone={Square} onClick={() => tentar(() => api("POST", `/api/tarefas/${t.id}/parar`), "Geração parada")}>Parar</Botao></div>;
}

/** traduz o relatorio do conferidor original para poucas linhas simples */
function laudo(r: string, lousa: boolean) {
  const g = (re: RegExp) => re.exec(r)?.[1]?.trim(), conta = (s?: string) => (!s || s === "[]" || s === "none" ? 0 : (s.match(/[\d.]+/g) ?? []).length);
  const vol = parseFloat(g(/I:\s*(-?[\d.]+) LUFS/) ?? ""), pico = parseFloat(g(/Peak:\s*(-?[\d.]+) dBFS/) ?? ""), m = /(\d+)x(\d+).*?([\d.]+) s;/.exec(r);
  const pretos = conta(g(/black (\[[^\]]*\])/)), brancos = conta(g(/white (\[[^\]]*\])/)), parados = conta(g(/frozen spans[^[]*(\[.*\])/)), saltos = conta(g(/local median\): (\[.*\])/));
  const L: [boolean, string][] = [];
  if (m) L.push([true, `${m[1]} por ${m[2]} pontos, ${Number(m[3]).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} segundos`]);
  L.push([!pretos, pretos ? "Há quadros pretos no vídeo" : "Nenhum quadro preto"], [lousa || !brancos, lousa ? "Fundo branco, como a Lousa pede" : brancos ? "Há quadros brancos fora do lugar" : "Nenhum quadro branco fora do lugar"]);
  L.push([lousa || !parados, parados ? (lousa ? "Pausas curtas entre os desenhos, normais na Lousa" : "Há trechos com a imagem parada. Veja se é de propósito") : "Nenhum trecho congelado"]);
  L.push([!saltos, saltos ? "Há mudanças bruscas de imagem. Veja se são cortes de cena" : "Nenhum salto estranho de imagem"]);
  if (!Number.isNaN(vol)) L.push([vol >= -17 && vol <= -12 && !(pico > -0.5), vol < -17 ? "O som está baixo" : vol > -12 ? "O som está alto demais" : pico > -0.5 ? "O som pode estourar nos picos" : "Volume no ponto certo"]);
  return L;
}

function Miniaturas({ id, itens, atual, escolher }: { id: string; itens: Arquivo[]; atual?: string; escolher: (c: string) => void }) {
  return <div className="shrink-0 overflow-x-auto px-3 pb-3"><ul className="flex w-max gap-2 p-0.5" aria-label="Versões e quadros">
    {itens.map((a) => {
      const on = a.caminho === atual, I = a.nome.endsWith(".mp4") ? Play : FileText, img = a.tipo === "quadros" || a.tipo === "desenhos";
      return <li key={a.caminho}><button type="button" aria-pressed={on} onClick={() => escolher(a.caminho)} className={`flex h-14 items-center gap-2 overflow-hidden rounded-p text-left text-xs ${img ? "" : "px-3"} ${on ? "bg-[#8db8f7] text-tinta" : "bg-palco-2 text-giz hover:text-white"}`}>
        {img ? <img src={midia(id, a)} alt={(a.tipo === "desenhos" ? "Desenho " : "Quadro ") + a.nome.replace(/\.\w+$/, "")} loading="lazy" className={`h-full ${on ? "p-1" : ""}`} /> : <><I size={16} aria-hidden /><span><span className="block font-semibold">{nomeArquivo(a.nome)}</span>{tamanho(a.bytes)}</span></>}</button></li>;
    })}</ul></div>;
}

function Palco({ aberto, ocupado }: { aberto: Aberto; ocupado: boolean }) {
  const { projeto: p, arquivos } = aberto, estado = useEstado(), estilo = acharEstilo(estado, p.motor, p.estilo);
  const minhas = estado.tarefas.filter((t) => t.projeto === p.id), viva = minhas.find((t) => t.estado === "fila" || t.estado === "fazendo"), ultima = minhas[minhas.length - 1];
  const [sel, setSel] = useState<string>(), [rel, setRel] = useState<string>(), [visto, setVisto] = useState<string>();
  const ehVideo = (a: Arquivo) => a.nome.endsWith(".mp4"), saida = arquivos.filter((a) => a.tipo === "saida" && !/^previa.*creditos/.test(a.nome)).sort((a, b) => +ehVideo(b) - +ehVideo(a)), quadros = arquivos.filter((a) => a.tipo === "quadros"), desenhos = arquivos.filter((a) => a.tipo === "desenhos").sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })), videos = saida.filter(ehVideo);
  const ver = arquivos.find((a) => a.caminho === sel) ?? videos[0] ?? quadros[0] ?? desenhos[0] ?? saida[0], url = ver && midia(p.id, ver);
  useEffect(() => { // terminou algo agora: mostra o resultado
    if (!ultima || ultima.id === visto || ultima.estado !== "pronta") return;
    setVisto(ultima.id); if (Date.now() - (ultima.fim ?? 0) > 5000) return;
    if (ultima.resultado?.relatorio) return setRel(ultima.resultado.relatorio);
    setSel(ultima.resultado?.caminho?.endsWith(".mp4") ? ultima.resultado.caminho : ultima.tarefa === "desenhos" ? desenhos[0]?.caminho : undefined);
    avisar(ultima.tarefa === "desenhos" ? "Desenhos prontos" : ultima.tarefa === "quadros" ? "Quadros prontos" : ultima.tarefa === "previa" ? "Prévia pronta" : "Vídeo pronto");
  }, [ultima, visto]);
  useEffect(() => { if (ultima?.tarefa === "quadros" && ultima.estado === "pronta" && !sel && quadros[0] && videos[0] && quadros[0].em > videos[0].em) setSel(quadros[0].caminho); }, [ultima, quadros, videos, sel]);
  const pedir = (tarefa: NomeTarefa, o = {}) => tentar(() => api("POST", `/api/projetos/${p.id}/tarefas`, { tarefa, ...o }));
  const pedidosDesenho = estado.projetos.find((x) => x.id === p.id)?.pedidosDesenho ?? false;
  const montada = estado.projetos.find((x) => x.id === p.id)?.montada ?? false, travado = !!viva || ocupado || !montada, seis = Array.from({ length: 6 }, (_, i) => ((p.segundos * (i + 0.5)) / 6).toFixed(1)).join(",");
  return <section aria-label="Vídeo" className="palco flex h-full min-h-0 flex-col bg-palco text-white">
    <Pinos className="mx-auto mt-3 h-3 w-16 shrink-0 text-palco-2" />
    <div className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-4">
      {!ver || !url ? <div className="max-w-sm text-center"><h2 className="titulo text-lg">Aqui aparece o seu vídeo</h2><p className="mt-2 text-sm text-giz">{estilo?.modo === "local" ? "Aprove o roteiro na conversa. Depois que a cena estiver montada, peça uma prévia." : estilo?.modo === "imagem" ? "Aprove o roteiro na conversa. O Codex desenha as cenas e elas aparecem aqui antes de virar vídeo." : "Aprove o roteiro na conversa. Os pedidos de vídeo também aparecem aqui."}</p></div>
        : ver.nome.endsWith(".mp4") ? <video key={url} src={url} controls playsInline preload="metadata" className="max-h-full max-w-full rounded-p" aria-label={nomeArquivo(ver.nome)} />
          : /\.(jpe?g|png|webp)$/i.test(ver.nome) ? <img src={url} alt={nomeArquivo(ver.nome)} className="max-h-full max-w-full rounded-p object-contain" /> : <Texto url={url} />}
    </div>
    {saida.length + quadros.length + desenhos.length > 0 && <Miniaturas id={p.id} itens={[...saida, ...quadros, ...desenhos]} atual={ver?.caminho} escolher={setSel} />}
    {!viva && ultima?.estado === "falhou" && <details className="shrink-0 bg-vermelho-claro px-4 py-3 text-sm text-tinta"><summary className="font-semibold"><CircleAlert size={18} className="mr-2 inline text-vermelho" aria-hidden />A geração não deu certo. Peça no chat: “corrija o erro da última geração”.</summary><pre className="mt-2 max-h-40 overflow-auto text-xs whitespace-pre-wrap">{ultima.erro}</pre></details>}
    <div className="shrink-0 border-t border-palco-2">{viva ? <Andamento t={viva} /> : <div className="flex flex-wrap items-center gap-2 p-3">
      <Botao tom="principal" icone={Clapperboard} className="max-sm:w-[calc(100%-3.25rem)]" disabled={travado} onClick={() => pedir("render")}>Gerar vídeo completo</Botao>
      <Botao tom="palco" icone={Play} className="max-sm:order-1" disabled={travado} onClick={() => pedir("previa", { segundos: 10 })}>Prévia de 10 s</Botao>
      {estilo?.modo === "imagem" && <Botao tom="palco" icone={Brush} className="max-sm:order-1" disabled={!!viva || ocupado || !pedidosDesenho} onClick={() => pedir("desenhos")}>Gerar desenhos</Botao>}
      <Botao tom="palco" icone={Images} className="max-sm:order-1" disabled={travado} onClick={() => pedir("quadros", { quadros: seis })}>Tirar quadros</Botao>
      <DropdownMenu.Root><DropdownMenu.Trigger asChild><Botao tom="palco" icone={Ellipsis} soIcone="Mais opções" className="ml-auto" /></DropdownMenu.Trigger><DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={8} className="z-50 min-w-64 animate-aparece rounded-m bg-folha p-1.5 text-tinta ring-1 ring-linha">
          {ver && <DropdownMenu.Item asChild><a href={url} download={`${p.id}-${ver.nome}`} className={ITEM}><Download size={18} aria-hidden />Baixar {nomeArquivo(ver.nome).toLowerCase()}</a></DropdownMenu.Item>}
          <DropdownMenu.Item className={ITEM} disabled={!!viva || ocupado || !videos.length} onSelect={() => pedir("conferir")}><ScanSearch size={18} aria-hidden />Conferir a qualidade do último vídeo</DropdownMenu.Item>
          {["cartoon3d", "shorts3d"].includes(p.motor) && <DropdownMenu.Item className={ITEM} disabled={travado} onSelect={() => pedir("render", { alta: true })}><Sparkles size={18} aria-hidden />Gerar em resolução maior, mais lento</DropdownMenu.Item>}
          <DropdownMenu.Item className={ITEM} onSelect={() => void tentar(() => api("POST", `/api/projetos/${p.id}/pasta`))}><FolderOpen size={18} aria-hidden />Abrir a pasta dos vídeos</DropdownMenu.Item>
        </DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
      {(ocupado || !montada) && <p className="order-2 w-full text-xs text-giz">{ocupado ? "Os botões voltam quando o agente terminar." : estilo?.modo === "imagem" && !pedidosDesenho ? "Depois que o roteiro for aprovado, o agente escreve os desenhos e gera tudo sozinho." : "Os botões funcionam depois que a cena deste vídeo for montada."}</p>}
      {estilo?.modo === "imagem" && !estado.codex && <p className="order-2 w-full text-xs text-[#ffcf8a]">Os desenhos são feitos pelo Codex. Conecte o Codex pela conversa (escolha Codex e clique em Entrar no Codex).</p>}
    </div>}</div>
    <Janela aberta={!!rel} fechar={() => setRel(undefined)} titulo="Conferência do vídeo">
      <ul className="grid gap-2.5">{rel && laudo(rel, p.estilo === "B9").map(([ok, t]) => <li key={t} className="flex gap-2.5">{ok ? <CircleCheck size={20} className="mt-0.5 shrink-0 text-verde" aria-label="Certo" /> : <TriangleAlert size={20} className="mt-0.5 shrink-0 text-ambar" aria-label="Atenção" />}{t}</li>)}</ul>
      <details className="mt-4 text-sm text-grafite"><summary>Ver relatório técnico</summary><pre className="mt-2 max-h-56 overflow-auto rounded-p bg-mesa p-3 text-xs whitespace-pre-wrap">{rel}</pre></details></Janela>
  </section>;
}

export function Projeto({ id }: { id: string }) {
  const estado = useEstado(), aberto = estado.abertos[id], lado = useTela("(min-width: 800px)");
  const [erro, setErro] = useState(""), [remover, setRemover] = useState(false), [aba, setAba] = useState("conversa");
  useEffect(() => { setErro(""); abrir(id).catch((e) => setErro(e.message)); }, [id]);
  if (erro) return <div className="p-8"><h1 className="titulo text-xl">Não encontrei este projeto</h1><p className="mt-2 text-grafite">{erro}</p><a href="#/" className="mt-4 inline-block font-semibold text-azul underline">Criar um vídeo novo</a></div>;
  if (!aberto) return <div role="status" className="grid h-full place-items-center text-grafite"><span className="flex items-center gap-2"><LoaderCircle size={20} className="animate-spin" aria-hidden />Abrindo o projeto</span></div>;
  const p = aberto.projeto, est = acharEstilo(estado, p.motor, p.estilo), ocupado = estado.projetos.find((x) => x.id === id)?.ocupado ?? false;
  const palco = <Palco aberto={aberto} ocupado={ocupado} />, chat = <Chat aberto={aberto} ocupado={ocupado} />;
  return <main className="flex h-full min-h-0 flex-col">
    <header className="flex shrink-0 items-center gap-3 border-b border-linha bg-folha py-2 pr-2 pl-4"><div className="min-w-0 flex-1"><h1 className="titulo truncate text-lg" title={p.titulo}>{p.titulo}</h1><p className="truncate text-xs text-grafite">{est?.nome}, {p.formato === "9:16" ? "em pé" : "deitado"}, {duracao(p.segundos)}</p></div>
      <Botao tom="leve" icone={Trash2} soIcone="Remover projeto" onClick={() => setRemover(true)} /></header>
    {lado ? <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(340px,42%)] grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_440px]">{palco}{chat}</div>
      : <Tabs.Root value={aba} onValueChange={setAba} className="flex min-h-0 flex-1 flex-col">
        <Tabs.List aria-label="Partes do projeto" className="flex shrink-0 border-b border-linha bg-folha">{[["conversa", "Conversa"], ["video", "Vídeo"]].map(([v, t]) => <Tabs.Trigger key={v} value={v} className="min-h-11 flex-1 border-b-3 border-transparent text-sm font-semibold text-grafite data-[state=active]:border-azul data-[state=active]:text-azul-forte">{t}</Tabs.Trigger>)}</Tabs.List>
        <Tabs.Content value="conversa" forceMount hidden={aba !== "conversa"} className="min-h-0 flex-1">{chat}</Tabs.Content>
        <Tabs.Content value="video" forceMount hidden={aba !== "video"} className="min-h-0 flex-1">{palco}</Tabs.Content></Tabs.Root>}
    <Janela aberta={remover} fechar={() => setRemover(false)} titulo="Remover este projeto?" descricao="Ele sai da lista, mas os arquivos continuam guardados na pasta projects/.lixeira.">
      <div className="flex flex-wrap justify-end gap-2"><Botao onClick={() => setRemover(false)}>Manter</Botao><Botao tom="parar" icone={Trash2} onClick={() => tentar(async () => { await api("DELETE", "/api/projetos/" + id); location.hash = "#/"; }, "Projeto removido")}>Remover projeto</Botao></div></Janela>
  </main>;
}
