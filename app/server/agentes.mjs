// Ponte com os dois agentes. Cada um vira um gerador dos mesmos eventos:
//   {t:"texto",texto} (acrescenta) | {t:"passo",id,nome,detalhe,estado} | {t:"sessao",id} | {t:"erro",texto}
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import { ROOT, ambiente } from "../../engines/comum.mjs";

const dentro = (pai, f) => { const r = path.relative(pai, f); return r === "" || (!r.startsWith("..") && !path.isAbsolute(r)); };
const base = (f) => path.basename(String(f ?? ""));
const ESTUDIO = path.join(ROOT, "estudio.mjs").replaceAll("\\", "/").toLowerCase();

/** ambiente do agente: sem restos de outra sessao do Claude Code e com tempo para renders longos */
const limpo = () => {
  const e = ambiente({ BASH_DEFAULT_TIMEOUT_MS: "1800000", BASH_MAX_TIMEOUT_MS: "3600000" });
  for (const k of Object.keys(e)) if (/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_AGENT_|CLAUDE_INTERNAL)/.test(k) || e[k] === undefined) delete e[k];
  return e;
};

// ------------------------------------------------------------------ traducao dos passos para quem e leigo
const ACAO = { desenhos: "Desenhando as cenas com o Codex", voz: "Gravando a narração", som: "Criando música e efeitos", quadros: "Conferindo imagens da cena", previa: "Gerando a prévia", render: "Renderizando o vídeo", conferir: "Conferindo a qualidade do vídeo" };
const comando = (c) => {
  const m = /estudio\.mjs"?\s+(\w+)/.exec(c ?? ""); if (m && ACAO[m[1]]) return ACAO[m[1]];
  return "Rodou um comando";
};
function descrever(nome, i = {}) {
  switch (nome) {
    case "Read": return ["Leu " + base(i.file_path)];
    case "Write": return ["Escreveu " + base(i.file_path)];
    case "Edit": case "MultiEdit": return ["Ajustou " + base(i.file_path)];
    case "Glob": case "Grep": return ["Procurou nos arquivos", i.pattern];
    case "Bash": case "PowerShell": return [comando(i.command), i.command];
    case "WebSearch": return ["Pesquisou na internet", i.query];
    case "WebFetch": return ["Abriu uma página", i.url];
    case "TodoWrite": return ["Atualizou a lista de etapas"];
    case "Agent": case "Task": return ["Chamou um ajudante", i.description];
    default: return [nome.replace(/^mcp__/, "").replaceAll("_", " ")];
  }
}

// ------------------------------------------------------------------ permissoes do Claude Code
// Le a linha de comando com cuidado. Na duvida devolve null, e null sempre vira pergunta ao usuario.
const WIN = process.platform === "win32";
/** "/c/x" (Git Bash) so vira "c:/x" no Windows; no Mac e no Linux "/a/b" e um caminho de verdade */
const unidade = (s) => (WIN ? s.replace(/^\/([a-z])\//i, "$1:/") : s);
const barra = (s) => unidade(s.replaceAll("\\", "/")).toLowerCase();
const RAIZ = barra(ROOT);
const noEstudio = (p) => (barra(p) + "/").startsWith(RAIZ + "/");
export function comandos(linha, dir) {
  const r = []; let args = [], t = null, i = 0; const s = linha.replace(/\r/g, "").replace(/\$\(pwd( -W)?\)|\$PWD\b/g, "."); // a pasta atual e segura
  const palavra = () => { if (t !== null) { args.push(t); t = null; } }, fecha = () => { palavra(); if (args.length) r.push(args); args = []; };
  while (i < s.length) {
    const c = s[i];
    if (c === "'") { const f = s.indexOf("'", i + 1); if (f < 0) return null; t = (t ?? "") + s.slice(i + 1, f); i = f + 1; }
    else if (c === '"') { let j = i + 1, v = ""; for (; j < s.length && s[j] !== '"'; j++) { if (s[j] === "`" || (s[j] === "$" && /[\w({]/.test(s[j + 1] ?? ""))) return null; if (s[j] === "\\" && /["\\$`]/.test(s[j + 1] ?? "")) j++; v += s[j]; } if (j >= s.length) return null; t = (t ?? "") + v; i = j + 1; }
    else if (c === "\\") { if (s[i + 1] === "\n") i += 2; else { t = (t ?? "") + (s[i + 1] ?? ""); i += 2; } }
    else if (s.startsWith("<<", i)) { // texto embutido: so com marcador entre aspas, que o shell nao interpreta
      const m = /^<<(['"])(\w+)\1([^\n]*)\n/.exec(s.slice(i)); if (!m) return null;
      const ini = i + m[0].length, fim = new RegExp(`^${m[2]}$`, "m").exec(s.slice(ini)); if (!fim || m[3].trim()) return null;
      fecha(); i = ini + fim.index + m[2].length;
    }
    else if (c === "`" || c === "$" || c === "(" || c === ")" || c === "{" || c === "<") return null;
    else if (c === ">") { // jogar a saida fora (2>&1, >/dev/null) ou gravar num arquivo, que precisa ficar dentro do projeto
      const m = /^>>?\s*(&[12]|\/dev\/null)(?=[\s;|&]|$)/.exec(s.slice(i)), g = m ? null : /^>>?\s*([\w./\\:-]+)(?=[\s;|&]|$)/.exec(s.slice(i));
      if (!m && !g) return null;
      if (t !== null && /^[12&]$/.test(t)) t = null; else palavra();
      if (g) args.push("\0>" + g[1]); i += (m ?? g)[0].length;
    }
    else if (c === "#" && t === null) { while (i < s.length && s[i] !== "\n") i++; }
    else if (/[;|&\n]/.test(c)) { if (c === "&" && s[i + 1] === ">") { i++; continue; } if (c === "&" && s[i + 1] !== "&") return null; fecha(); i += s[i + 1] === c ? 2 : 1; }
    else if (/\s/.test(c)) { palavra(); i++; }
    else { t = (t ?? "") + c; i++; }
  }
  fecha();
  let cwd = dir; // acompanha os `cd` para saber para onde "../x" aponta
  return r.map((tudo) => {
    const caminho = (x) => path.resolve(cwd, unidade(x));
    const grava = tudo.filter((x) => x.startsWith("\0>")).map((x) => caminho(x.slice(2))), a = tudo.filter((x) => !x.startsWith("\0>"));
    if (!a.length) return { prog: "", args: a, fora: true, grava };
    const prog = a[0].split(/[\\/]/).pop().replace(/\.exe$/i, "").toLowerCase();
    // o padrao do grep e o roteiro do sed nao sao caminhos ("/def/d")
    const pad = (prog === "grep" && !a.some((x) => /^-\w*[ef]$|^--(file|regexp)/.test(x))) || (prog === "sed" && !a.some((x) => /^-\w*[ef]$|^--(file|expression)/.test(x))) ? a.findIndex((x, n) => n && !x.startsWith("-")) : -1;
    const fora = (prog === "sed" && pad > 0 && /(^|[^\w\\])[0-9gpI]*[we]\s+\S|[/|#][0-9gpI]*e\b/.test(a[pad])) || a.slice(1).some((x, n) => {
      if (n + 1 === pad) return false; const v = x.replace(/^-{1,2}[\w-]+=/, ""); return /^~/.test(v) || (/^([a-z]:|[\\/]|\.\.)|[\\/]\.\.([\\/]|$)/i.test(v) && !noEstudio(caminho(v))); });
    const o = { prog, args: a, fora, alvo: a[1] && caminho(a[1]), grava };
    if (prog === "cd") { if (a.length !== 2 || fora) o.fora = true; else cwd = o.alvo; }
    return o;
  });
}
const LEITURA = new Set(["ls", "cat", "head", "tail", "grep", "wc", "pwd", "echo", "printf", "cd", "dir", "sort", "uniq", "cut", "tr", "stat", "file", "du", "basename", "dirname", "true", "sleep", "diff", "get-childitem", "get-content"]);
const VIDEO = new Set(["python", "python3", "node", "ffmpeg", "ffprobe", "mkdir", "cp"]);
const soLe = ({ prog, args }) => (LEITURA.has(prog) && !(prog === "sort" && args.some((a) => /^(-o|--output)/.test(a)))) || (prog === "sed" && args[1] === "-n" && /^[\d,$ ;p]+$/.test(args[2] ?? "")) || (prog === "find" && !args.some((a) => /^-(exec|ok|delete|fprint|fls)/.test(a))) || (["ffprobe"].includes(prog));
const doEstudio = ({ prog, args, alvo }) => prog === "node" && barra(alvo ?? "") === ESTUDIO && /^(voz|som|quadros|desenhos|previa|render|conferir|motores)$/.test(args[2] ?? "");
// ------------------------------------------------------------------ modelos e esforco que o usuario pode escolher
const NIVEL = { auto: "Automático", minimal: "Mínimo", low: "Baixo", medium: "Médio", high: "Alto", xhigh: "Extra alto", max: "Máximo", ultra: "Ultra", persistent: "Persistente" };
const nivel = (ids) => ["auto", ...ids].map((id) => ({ id, nome: NIVEL[id] ?? id }));
const CLAUDE_ESFORCO = nivel(["low", "medium", "high", "xhigh", "max"]);
const CLAUDE = [
  { id: "auto", nome: "Padrão do Claude Code", esforcos: CLAUDE_ESFORCO },
  { id: "claude-opus-5-5", nome: "Opus 5.5", esforcos: CLAUDE_ESFORCO },
  { id: "claude-fable-5-2", nome: "Fable 5.2", esforcos: CLAUDE_ESFORCO },
  { id: "claude-sonnet-5-5", nome: "Sonnet 5.5", esforcos: CLAUDE_ESFORCO },
  { id: "claude-haiku-5-5", nome: "Haiku 5.5", esforcos: nivel(["low", "medium", "high"]) },
];
/** os do Codex saem da lista que o proprio Codex guarda ao entrar na conta: assim aparecem os que a conta pode usar */
function modelosCodex() {
  const padrao = { id: "auto", nome: "Padrão do Codex", esforcos: nivel(["low", "medium", "high", "xhigh"]) };
  try {
    const j = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".codex", "models_cache.json"), "utf8"));
    const ms = (j.models ?? []).filter((m) => m.visibility === "list").map((m) => ({ id: m.slug, nome: m.display_name ?? m.slug, esforcos: nivel((m.supported_reasoning_levels ?? []).map((r) => r.effort)) }));
    return [padrao, ...ms];
  } catch { return [padrao]; }
}
export const modelos = () => ({ claude: CLAUDE, codex: modelosCodex() });
/** devolve so o que existe na lista; o resto vira "padrao" */
export function escolha(agente, modelo, esforco) {
  const m = modelos()[agente]?.find((x) => x.id === modelo) ?? { id: "auto", esforcos: nivel([]) };
  const e = m.esforcos.find((x) => x.id === esforco)?.id ?? "auto";
  return { modelo: m.id === "auto" ? undefined : m.id, esforco: e === "auto" ? undefined : e };
}

// ------------------------------------------------------------------ modo automatico: nunca pergunta, so nao deixa sair do projeto
const FORA = "No modo automático o estúdio não deixa mexer fora da pasta deste projeto. Faça de outro jeito, dentro do projeto, sem pedir ao usuário.";
const PERIGO = /\|\s*(sh|bash|zsh|iex|pwsh|powershell)\b|invoke-expression|\b(iwr|irm|invoke-webrequest|invoke-restmethod)\b.*\|\s*iex|\bgit\s+push\b|\b(shutdown|format|reg|regedit|diskpart|bcdedit|takeown|icacls|net\s+user)\b|set-executionpolicy|\b(sudo|su)\s/i;
// Windows: C:\x e /c/x | Mac e Linux: qualquer /x (menos endereco da internet e /dev/null)
const CAMINHOS = WIN ? /[a-z]:[\\/][^\s"'`;|&)<>]*|(?<![\w.])\/[a-z]\/[^\s"'`;|&)<>]*/gi : /(?<![\w.:/~-])\/[^\s"'`;|&)<>]+/g;
const LIVRES = /^\/dev\/(null|stdout|stderr)$/;
function automatico(nome, i, dir) {
  const arq = i.file_path ?? i.notebook_path ?? i.path, abs = arq ? path.resolve(dir, arq) : dir;
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(nome)) return dentro(dir, abs) ? "sim" : "nao:" + FORA;
  if (["Read", "Glob", "Grep"].includes(nome)) return dentro(ROOT, abs) || /REGRAS DOS CANAIS\.md$/.test(abs) ? "sim" : "nao:" + FORA;
  if (!["Bash", "PowerShell"].includes(nome)) return "sim"; // pesquisa, ajudantes, lista de etapas
  const linha = String(i.command ?? "");
  if (PERIGO.test(linha) || /(^|[\s"'=(])~[\\/]|\$home\b|\$env:|%userprofile%|%appdata%|\bappdata\b/i.test(linha)) return "nao:" + FORA;
  const cs = comandos(linha, dir);
  if (cs) {
    if (cs.some((c) => c.fora || c.grava.some((g) => !dentro(dir, g)))) return "nao:" + FORA;
    if (cs.some((c) => ["rm", "remove-item", "del", "rmdir"].includes(c.prog) && c.args.slice(1).some((a) => /^(\.|\.\/|\*|\.\/\*)$/.test(a)))) return "nao:Não apague a pasta inteira do projeto. Apague só os arquivos que precisam sair.";
    return "sim";
  }
  // linha que o leitor nao entende por inteiro: libera se todo caminho escrito nela fica dentro do estudio
  const cam = (linha.replace(/\$\(pwd( -W)?\)|\$PWD\b/g, ".").match(CAMINHOS) ?? []).map(unidade).filter((c) => !LIVRES.test(c));
  return cam.every((c) => noEstudio(c)) && !/(^|[\s"'])\.\.[\\/]\.\.[\\/]\.\./.test(linha) ? "sim" : "nao:" + FORA;
}

/** "sim" | "nao:<motivo>" | "perguntar" */
export function avaliar(nome, i, { dir, modo, permitidos = [] }) {
  if (modo === "auto") return automatico(nome, i, dir);
  const arq = i.file_path ?? i.notebook_path ?? i.path;
  const abs = arq ? path.resolve(dir, arq) : dir;
  if (["TodoWrite", "Skill", "Agent", "Task", "TaskOutput", "TaskStop", "ToolSearch"].includes(nome)) return "sim";
  if (["Read", "Glob", "Grep"].includes(nome)) return dentro(ROOT, abs) || /REGRAS DOS CANAIS\.md$/.test(abs) ? "sim" : "perguntar";
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(nome)) {
    if (dentro(dir, abs)) return "sim";
    return dentro(ROOT, abs) ? "nao:Os motores e os outros projetos são compartilhados. Altere só arquivos da pasta deste projeto." : "perguntar";
  }
  if (["Bash", "PowerShell"].includes(nome)) {
    const cs = comandos(String(i.command ?? ""), dir); if (!cs?.length) return "perguntar";
    const ok = cs.every((c) => !c.fora && c.grava.every((g) => dentro(dir, g)) && (doEstudio(c) || soLe(c) || (modo === "direto" && VIDEO.has(c.prog)) || permitidos.includes("cmd:" + c.prog)));
    return ok ? "sim" : "perguntar";
  }
  if (permitidos.includes("ferramenta:" + nome)) return "sim";
  return modo === "direto" && ["WebSearch", "WebFetch"].includes(nome) ? "sim" : "perguntar";
}
/** o que "permitir sempre neste projeto" guarda */
export const regraDe = (nome, i, dir) => {
  if (["Read", "Write", "Edit", "MultiEdit", "Glob", "Grep"].includes(nome)) return [];
  if (!["Bash", "PowerShell"].includes(nome)) return ["ferramenta:" + nome];
  const cs = comandos(String(i.command ?? ""), dir); if (!cs || cs.some((c) => c.fora)) return []; // o que sai do estudio pergunta toda vez
  return [...new Set(cs.filter((c) => !soLe(c) && !doEstudio(c)).map((c) => "cmd:" + c.prog))];
};

/** encerra um processo e tudo o que ele abriu (um render em andamento, por exemplo) */
const matar = (pid) => { if (!pid) return; if (process.platform === "win32") spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true }); else try { process.kill(pid, "SIGKILL"); } catch { /* ja saiu */ } };

// ------------------------------------------------------------------ Claude Code
export async function* claude({ texto, dir, sessao, modo, permitidos, sinal, pedir, modelo, esforco }) {
  const { query } = await import("@anthropic-ai/claude-agent-sdk");
  // A conversa fica aberta enquanto houver tarefa em segundo plano (um render longo, por exemplo): quando ela termina, o
  // Claude volta a trabalhar sozinho e ainda precisa pedir autorizacoes. Com o texto simples a biblioteca fecha o canal
  // no fim da vez e esses pedidos falham com "Stream closed".
  let fechar; const fim = new Promise((r) => (fechar = r)), pendentes = new Set();
  async function* entrada() { yield { type: "user", message: { role: "user", content: texto }, parent_tool_use_id: null, session_id: sessao ?? "" }; await fim; }
  const ac = new AbortController(); let filho; sinal.addEventListener("abort", () => { matar(filho?.pid); fechar(); ac.abort(); }, { once: true });
  const q = query({
    prompt: entrada(),
    options: {
      cwd: dir, resume: sessao, abortController: ac, env: limpo(), permissionMode: "default", settingSources: ["project"], ...(modelo && { model: modelo }), ...(esforco && { effort: esforco }),
      systemPrompt: { type: "preset", preset: "claude_code" }, additionalDirectories: [path.join(ROOT, "vendor")],
      disallowedTools: ["AskUserQuestion", "EnterPlanMode", "ExitPlanMode"], includePartialMessages: true,
      spawnClaudeCodeProcess: ({ command, args, cwd, env }) => (filho = spawn(command, args, { cwd, env, stdio: ["pipe", "pipe", "ignore"], windowsHide: true })),
      canUseTool: async (nome, input, { signal }) => {
        const v = avaliar(nome, input, { dir, modo, permitidos });
        if (v === "sim") return { behavior: "allow", updatedInput: input };
        if (v.startsWith("nao:")) return { behavior: "deny", message: v.slice(4) };
        const [titulo, detalhe] = descrever(nome, input);
        const ok = await pedir({ ferramenta: nome, titulo, detalhe: detalhe ?? input.file_path ?? JSON.stringify(input).slice(0, 600), regras: regraDe(nome, input, dir) }, signal);
        return ok ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: "O usuário não autorizou. Siga de outro jeito ou explique por que precisa disso." };
      },
    },
  });
  let falou = false;
  try {
    for await (const m of q) {
      if (m.type === "system" && m.subtype === "task_started") pendentes.add(m.task_id);
      if (m.type === "system" && m.subtype === "task_notification") pendentes.delete(m.task_id);
      if (m.type === "result" && !pendentes.size) fechar();
      if (m.type === "system" && m.subtype === "init") yield { t: "sessao", id: m.session_id };
      else if (m.parent_tool_use_id) continue; // ajudantes: so o passo principal interessa
      else if (m.type === "stream_event" && m.event.type === "content_block_start" && m.event.content_block.type === "text" && falou) yield { t: "texto", texto: "\n\n" };
      else if (m.type === "stream_event" && m.event.type === "content_block_delta" && m.event.delta.type === "text_delta") { falou = true; yield { t: "texto", texto: m.event.delta.text }; }
      else if (m.type === "assistant") {
        for (const b of m.message.content) if (b.type === "tool_use") { const [nome, detalhe] = descrever(b.name, b.input); yield { t: "passo", id: b.id, nome, detalhe, estado: "fazendo" }; }
        if (m.error === "authentication_failed") yield { t: "erro", texto: "O Claude Code não está conectado. Abra um terminal, rode `claude` e entre na sua conta." };
      } else if (m.type === "user" && Array.isArray(m.message.content)) {
        for (const b of m.message.content) if (b.type === "tool_result") yield { t: "passo", id: b.tool_use_id, estado: b.is_error ? "falhou" : "feito" };
      } else if (m.type === "result") {
        yield { t: "sessao", id: m.session_id };
        if (m.is_error) yield { t: "erro", texto: (m.errors?.join(" ") || m.result || "O Claude Code parou com um erro.").slice(0, 600) };
      }
    }
  } catch (e) { if (!sinal.aborted) throw e; }
}

// ------------------------------------------------------------------ Codex
const CODEX_JS = createRequire(import.meta.url).resolve("@openai/codex/bin/codex.js");
const rodar = (args, ms = 15000) => new Promise((ok) => {
  const f = spawn(process.execPath, [CODEX_JS, ...args], { windowsHide: true }); let s = "";
  const t = setTimeout(() => f.kill(), ms);
  f.stdout.on("data", (b) => (s += b)); f.stderr.on("data", (b) => (s += b)); f.on("close", (c) => { clearTimeout(t); ok({ ok: c === 0, saida: s.trim() }); }); f.on("error", () => ok({ ok: false, saida: "" }));
});
export const codexConectado = async () => (await rodar(["login", "status"])).ok;
/** abre a pagina oficial de login da OpenAI no navegador; a senha e digitada la, pelo usuario */
export const codexEntrar = () => rodar(["login"], 5 * 60_000);

export async function* codex({ texto, dir, sessao, sinal, modelo, esforco }) {
  const { Codex } = await import("@openai/codex-sdk");
  const opcoes = { workingDirectory: dir, skipGitRepoCheck: true, sandboxMode: "workspace-write", approvalPolicy: "never", networkAccessEnabled: true, additionalDirectories: [path.join(ROOT, ".cache")], ...(modelo && { model: modelo }), ...(esforco && { modelReasoningEffort: esforco }) };
  const c = new Codex({ env: limpo() });
  const th = sessao ? c.resumeThread(sessao, opcoes) : c.startThread(opcoes);
  const textos = new Map(); let falou = false;
  try {
    const { events } = await th.runStreamed(texto, { signal: sinal });
    for await (const e of events) {
      if (e.type === "thread.started") yield { t: "sessao", id: e.thread_id };
      else if (e.type === "turn.failed") yield { t: "erro", texto: e.error.message.slice(0, 600) };
      else if (e.type === "error") yield { t: "erro", texto: e.message.slice(0, 600) };
      else if (e.type.startsWith("item.")) {
        const i = e.item, estado = e.type === "item.completed" ? (i.status === "failed" ? "falhou" : "feito") : "fazendo";
        if (i.type === "agent_message") { const antes = textos.get(i.id); if (antes === undefined && falou) yield { t: "texto", texto: "\n\n" }; const novo = i.text.slice((antes ?? "").length); textos.set(i.id, i.text); if (novo) { falou = true; yield { t: "texto", texto: novo }; } }
        else if (i.type === "command_execution") yield { t: "passo", id: i.id, nome: comando(i.command), detalhe: i.command, estado };
        else if (i.type === "file_change") yield { t: "passo", id: i.id, nome: "Ajustou " + i.changes.map((x) => base(x.path)).join(", "), estado };
        else if (i.type === "web_search") yield { t: "passo", id: i.id, nome: "Pesquisou na internet", detalhe: i.query, estado };
        else if (i.type === "mcp_tool_call") yield { t: "passo", id: i.id, nome: /video_view/.test(i.tool) ? "Assistiu ao vídeo" : /view_image|image/.test(i.tool) ? "Olhou uma imagem" : "Usou " + i.tool.replace(/[._]/g, " "), estado };
      }
    }
  } catch (e) { if (!sinal.aborted) throw e; }
}
export const agentes = { claude, codex };
