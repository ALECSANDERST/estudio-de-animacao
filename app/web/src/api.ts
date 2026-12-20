import { useSyncExternalStore } from "react";
export type Modo = "local" | "imagem" | "video";
export type Estilo = { motor: string; id: string; nome: string; descricao: string; modo: Modo; formatos: string[]; semVoz: boolean };
export type Motor = { id: string; nome: string; repositorio: string; licenca: string; estilos: Estilo[] };
export type Agente = "claude" | "codex";
export type Projeto = { id: string; titulo: string; motor: string; estilo: string; formato: string; ideia: string; voz: string; segundos: number; agente: Agente; criadoEm: string; video?: string; quadro?: string; ocupado: boolean; montada: boolean; pedidosDesenho?: boolean };
export type Arquivo = { nome: string; caminho: string; tipo: "saida" | "quadros" | "desenhos" | "anexos"; bytes: number; em: number };
export type Parte = { t: "texto"; texto: string } | { t: "erro"; texto: string } | { t: "passo"; id: string; nome: string; detalhe?: string; estado: "fazendo" | "feito" | "falhou" } | { t: "pedido"; id: string; titulo: string; ferramenta: string; detalhe: string; sempre: boolean; resposta: null | "sim" | "sempre" | "nao" };
export type Mensagem = { id: string; de: "voce" | Agente; em: number; fim?: number; estado?: "fazendo" | "pronto" | "parado"; partes: Parte[]; anexos?: string[] };
export type NomeTarefa = "voz" | "som" | "quadros" | "desenhos" | "previa" | "render" | "conferir";
export type Tarefa = { id: string; projeto: string; tarefa: NomeTarefa; estado: "fila" | "fazendo" | "pronta" | "falhou" | "cancelada"; progresso: number; etapa: string; erro?: string; resultado?: { caminho?: string; relatorio?: string }; em: number; inicio?: number; fim?: number };
export type Aberto = { projeto: Projeto; arquivos: Arquivo[]; mensagens: Mensagem[] };
export type Opcao = { id: string; nome: string };
export type Modelo = Opcao & { esforcos: Opcao[] };
export type VozFish = { id: string; nome: string; idioma: string; idiomas?: string[]; descricao?: string; usos?: number; amostra?: boolean };
export type Ajustes = { fish: { conectada: boolean; final: string; doSistema: boolean; modelo: string; modelos: (Opcao & { texto: string })[]; vozes: VozFish[]; chaveNoPc: boolean; saldo?: { valor: number; em: number } } };
export type Estado = { carregando: boolean; ajustes: Ajustes; erro?: string; ligado: boolean; motores: Motor[]; projetos: Projeto[]; tarefas: Tarefa[]; codex: boolean; modelos: Record<Agente, Modelo[]>; abertos: Record<string, Aberto>; aviso?: { texto: string; erro?: boolean; n: number } };

export const NOME_AGENTE = { claude: "Claude Code", codex: "Codex" } as const;
let estado: Estado = { carregando: true, ligado: true, motores: [], projetos: [], tarefas: [], codex: false, modelos: { claude: [], codex: [] }, abertos: {}, ajustes: { fish: { conectada: false, final: "", doSistema: false, modelo: "", modelos: [], vozes: [], chaveNoPc: false } } };
const ouvintes = new Set<() => void>();
export const mudar = (p: Partial<Estado> | ((e: Estado) => Partial<Estado>)) => { estado = { ...estado, ...(typeof p === "function" ? p(estado) : p) }; ouvintes.forEach((f) => f()); };
export const useEstado = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => estado);

let relogio = 0;
export const avisar = (texto: string, erro = false) => { clearTimeout(relogio); mudar({ aviso: { texto, erro, n: Date.now() } }); relogio = window.setTimeout(() => mudar({ aviso: undefined }), erro ? 8000 : 4000); };

export async function api<T = unknown>(metodo: string, url: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { method: metodo, headers: { "X-Estudio": "1", ...(corpo instanceof Blob ? {} : { "Content-Type": "application/json" }) }, body: corpo instanceof Blob ? corpo : corpo === undefined ? undefined : JSON.stringify(corpo) }); }
  catch { throw new Error("O estúdio está fechado. Abra o arquivo “Abrir Estúdio” de novo."); }
  const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.erro ?? "Algo deu errado"); return o as T;
}
/** roda uma acao e mostra o erro na tela, se houver */
export const tentar = async <T,>(f: () => Promise<T>, ok?: string): Promise<T | undefined> => { try { const r = await f(); if (ok) avisar(ok); return r; } catch (e) { avisar((e as Error).message, true); return undefined; } };

export const carregar = async () => { try { mudar({ ...(await api<Partial<Estado>>("GET", "/api/estado")), carregando: false, erro: undefined }); } catch (e) { mudar({ carregando: false, erro: (e as Error).message }); } };
export const abrir = async (id: string) => { const a = await api<Aberto>("GET", "/api/projetos/" + id); mudar((e) => ({ abertos: { ...e.abertos, [id]: a } })); };
const noAberto = (id: string, f: (a: Aberto) => Partial<Aberto>) => mudar((e) => (e.abertos[id] ? { abertos: { ...e.abertos, [id]: { ...e.abertos[id], ...f(e.abertos[id]) } } } : {}));
const noProjeto = (id: string, p: Partial<Projeto>) => mudar((e) => ({ projetos: e.projetos.map((x) => (x.id === id ? { ...x, ...p } : x)) }));

export function conectar() {
  const s = new EventSource("/api/eventos"); let caiu = false;
  s.onopen = () => { mudar({ ligado: true }); if (caiu) { caiu = false; void carregar(); Object.keys(estado.abertos).forEach((id) => void abrir(id).catch(() => {})); } };
  s.onerror = () => { caiu = true; mudar({ ligado: false }); };
  s.onmessage = (ev) => {
    const o = JSON.parse(ev.data);
    if (o.t === "projetos") mudar({ projetos: o.projetos });
    else if (o.t === "codex") mudar({ codex: o.conectado });
    else if (o.t === "ajustes") mudar({ ajustes: o.ajustes });
    else if (o.t === "conversa") { noAberto(o.projeto, () => ({ mensagens: o.mensagens })); noProjeto(o.projeto, { ocupado: true }); }
    else if (o.t === "mensagem") {
      noAberto(o.projeto, (a) => ({ mensagens: a.mensagens.some((m) => m.id === o.mensagem.id) ? a.mensagens.map((m) => (m.id === o.mensagem.id ? o.mensagem : m)) : [...a.mensagens, o.mensagem] }));
      noProjeto(o.projeto, { ocupado: o.mensagem.estado === "fazendo" });
    } else if (o.t === "arquivos") {
      const v = (o.arquivos as Arquivo[]).find((a) => a.tipo === "saida" && a.nome.endsWith(".mp4")), q = (o.arquivos as Arquivo[]).find((a) => a.tipo === "quadros");
      noAberto(o.projeto, () => ({ arquivos: o.arquivos })); noProjeto(o.projeto, { video: v?.caminho, quadro: q?.caminho });
    } else if (o.t === "tarefa") mudar((e) => ({ tarefas: e.tarefas.some((t) => t.id === o.tarefa.id) ? e.tarefas.map((t) => (t.id === o.tarefa.id ? o.tarefa : t)) : [...e.tarefas, o.tarefa] }));
  };
}
export const midia = (id: string, a: { caminho: string; em?: number } | string) => `/midia/${id}/${(typeof a === "string" ? a : a.caminho).split("/").map(encodeURIComponent).join("/")}${typeof a === "string" || !a.em ? "" : "?v=" + Math.round(a.em)}`;
export const capa = (motor: string, estilo: string) => `/capa/${motor}/${estilo}`;
export const acharEstilo = (e: Estado, motor: string, id: string) => e.motores.find((m) => m.id === motor)?.estilos.find((s) => s.id === id);
export const nomeArquivo = (nome: string) => {
  const m = /^(previa|final)-(\d+)\.mp4$/.exec(nome); if (m) return `${m[1] === "previa" ? "Prévia" : "Vídeo completo"} ${m[2]}`;
  const c = /^final-(\d+)\.creditos\.txt$/.exec(nome); if (c) return `Crédito da música ${c[1]}`; if (nome === "imagens.md") return "Pedidos de imagem"; if (nome === "prompts.md") return "Pedidos de vídeo";
  return nome;
};
export const tamanho = (b: number) => (b > 1e6 ? (b / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB");
export const duracao = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`);
export const dinheiro = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "USD" });
/** endereco da amostra de uma voz (gratis ou do Fish Audio) */
export const amostraDe = (voz: string) => (voz.startsWith("fish:") ? "/amostra/fish/" + voz.slice(5) : "/amostra/" + voz);
