// Servidor da interface: so escuta neste computador (127.0.0.1) e usa o mesmo nucleo da linha de comando.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { motores, acharEstilo, lerProjeto, salvarProjeto, listarProjetos, arquivosDe, criarProjeto, planejar, executar, dirDe, PROJETOS, ROOT } from "../../engines/nucleo.mjs";
import { PY } from "../../engines/comum.mjs";
import { agentes, codexConectado, codexEntrar, modelos, escolha } from "./agentes.mjs";
import { lerAjustes, salvarAjustes, chaveFish, modeloFish, saldoFish, fish, idDaVoz, CHAVE_DO_PC, MODELOS_FISH } from "../../engines/ajustes.mjs";

const PORTA = Number(process.env.PORT) || 4173;
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "../web/dist");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8" };
const NOME = { claude: "Claude Code", codex: "Codex" };
class Erro extends Error { constructor(codigo, m) { super(m); this.codigo = codigo; } }

// ------------------------------------------------------------------ eventos ao vivo
const clientes = new Set();
const emitir = (o) => { const s = `data: ${JSON.stringify(o)}\n\n`; for (const c of clientes) c.write(s); };
setInterval(() => { for (const c of clientes) c.write(": vivo\n\n"); }, 20000).unref();

fs.mkdirSync(PROJETOS, { recursive: true });
const espera = new Map();
fs.watch(PROJETOS, { recursive: true }, (_, f) => {
  const [id, sub, nome] = String(f ?? "").split(/[\\/]/); if (!nome || !["saida", "quadros", "desenhos", "anexos"].includes(sub)) return;
  clearTimeout(espera.get(id)); espera.set(id, setTimeout(() => { espera.delete(id); try { emitir({ t: "arquivos", projeto: id, arquivos: arquivosDe(id) }); } catch { /* projeto removido */ } }, 500));
});

// ------------------------------------------------------------------ conversa (uma por projeto, compartilhada pelos dois agentes)
const conversas = new Map(), vivos = new Map(); // vivos: projeto -> { ac, pedidos }
const arqConversa = (id) => path.join(dirDe(id), "conversa.json");
function conversa(id) {
  if (!conversas.has(id)) {
    let c = []; try { c = JSON.parse(fs.readFileSync(arqConversa(id), "utf8")); } catch { /* ainda nao ha */ }
    for (const m of c) if (m.estado === "fazendo") { m.estado = "parado"; for (const p of m.partes) if (p.estado === "fazendo") p.estado = "falhou"; else if (p.t === "pedido") p.resposta ??= "nao"; }
    conversas.set(id, c);
  }
  return conversas.get(id);
}
const guardar = (id) => { const f = arqConversa(id); fs.writeFileSync(f + ".tmp", JSON.stringify(conversa(id))); fs.renameSync(f + ".tmp", f); };
const soTexto = (m) => m.partes.filter((p) => p.t === "texto").map((p) => p.texto).join("\n").trim();

/** quando o usuario troca de agente, o que chega recebe o que foi conversado com o outro */
function contexto(msgs, agente) {
  const ultima = msgs.findLastIndex((m) => m.de === agente);
  const novas = msgs.slice(ultima + 1, -1).filter((m) => soTexto(m)); if (!novas.some((m) => m.de !== "voce")) return "";
  const t = novas.map((m) => `${m.de === "voce" ? "Usuário" : NOME[m.de]}: ${soTexto(m)}`).join("\n\n").slice(-9000);
  return `<conversa_com_outro_agente>\nO usuário conversou sobre este projeto com outro agente. Os arquivos da pasta já refletem esse trabalho.\n\n${t}\n</conversa_com_outro_agente>\n\n`;
}

async function conversar(id, { texto, agente, modo, anexos = [], modelo, esforco }) {
  if (vivos.has(id)) throw new Erro(409, "O agente ainda está trabalhando. Espere terminar ou clique em parar.");
  if (!agentes[agente]) throw new Erro(400, "Agente desconhecido");
  texto = String(texto ?? "").trim().slice(0, 20000); if (!texto && !anexos.length) throw new Erro(400, "Escreva uma mensagem");
  const p = lerProjeto(id), dir = dirDe(id), msgs = conversa(id);
  anexos = anexos.map((a) => path.basename(String(a))).filter((a) => fs.existsSync(path.join(dir, "anexos", a)));
  msgs.push({ id: randomUUID(), de: "voce", em: Date.now(), partes: [{ t: "texto", texto }], anexos });
  const m = { id: randomUUID(), de: agente, em: Date.now(), estado: "fazendo", partes: [] }; msgs.push(m);
  if (p.agente !== agente) { p.agente = agente; salvarProjeto(p); }
  const ac = new AbortController(), pedidos = new Map(); vivos.set(id, { ac, pedidos });
  guardar(id); emitir({ t: "conversa", projeto: id, mensagens: msgs });

  const passar = () => emitir({ t: "mensagem", projeto: id, mensagem: m });
  let agendado = null; const logo = () => { agendado ??= setTimeout(() => { agendado = null; passar(); }, 80); };
  const pedir = (o, sinal) => new Promise((ok) => {
    const pid = randomUUID(), parte = { t: "pedido", id: pid, titulo: o.titulo, ferramenta: o.ferramenta, detalhe: o.detalhe, sempre: o.regras.length > 0, resposta: null };
    const fim = (r) => {
      if (!pedidos.delete(pid)) return; parte.resposta = r;
      if (r === "sempre") { const q = lerProjeto(id); q.permitidos = [...new Set([...(q.permitidos ?? []), ...o.regras])]; salvarProjeto(q); permitidos.push(...o.regras); }
      logo(); ok(r !== "nao");
    };
    pedidos.set(pid, fim); m.partes.push(parte); passar(); guardar(id);
    sinal?.addEventListener("abort", () => fim("nao"), { once: true });
  });
  const permitidos = [...(p.permitidos ?? [])];
  const envio = contexto(msgs.slice(0, -1), agente) + texto + (anexos.length ? `\n\nArquivos anexados pelo usuário:\n${anexos.map((a) => "- anexos/" + a).join("\n")}` : "");
  (async () => {
    try {
      for await (const e of agentes[agente]({ texto: envio, dir, sessao: p.sessoes?.[agente], modo: ["direto", "auto"].includes(modo) ? modo : "perguntar", permitidos, sinal: ac.signal, pedir, ...escolha(agente, modelo, esforco) })) {
        if (e.t === "sessao") { const q = lerProjeto(id); q.sessoes = { ...q.sessoes, [agente]: e.id }; salvarProjeto(q); continue; }
        if (e.t === "texto") { const u = m.partes.at(-1); if (u?.t === "texto") u.texto += e.texto; else if (e.texto.trim()) m.partes.push({ t: "texto", texto: e.texto.trimStart() }); }
        else if (e.t === "passo") { const a = m.partes.find((x) => x.t === "passo" && x.id === e.id); if (a) Object.assign(a, Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined))); else if (e.nome) m.partes.push({ ...e, detalhe: e.detalhe && String(e.detalhe).slice(0, 1500) }); }
        else if (e.t === "erro") m.partes.push(e);
        logo();
      }
      m.estado = ac.signal.aborted ? "parado" : "pronto";
    } catch (e) { console.error(e); m.partes.push({ t: "erro", texto: `O ${NOME[agente]} parou: ${e.message}`.slice(0, 800) }); m.estado = "parado"; }
    for (const x of m.partes) if (x.estado === "fazendo") x.estado = m.estado === "pronto" ? "feito" : "falhou";
    if (m.estado === "pronto" && m.partes.some((x) => x.t === "erro")) m.estado = "parado";
    m.fim = Date.now(); clearTimeout(agendado); vivos.delete(id); guardar(id); passar(); emitir({ t: "projetos", projetos: listar() });
  })();
  return { ok: true };
}

// ------------------------------------------------------------------ fila de tarefas (um render por vez)
const tarefas = []; let atual = null;
const publico = (t) => ({ id: t.id, projeto: t.projeto, tarefa: t.tarefa, estado: t.estado, progresso: t.progresso, etapa: t.etapa, erro: t.erro, resultado: t.resultado, em: t.em, inicio: t.inicio, fim: t.fim });
const avisar = (t) => emitir({ t: "tarefa", tarefa: publico(t) });
function criarTarefa(projeto, { tarefa, segundos, quadros, alta }) {
  if (!["voz", "som", "quadros", "desenhos", "previa", "render", "conferir"].includes(tarefa)) throw new Erro(400, "Tarefa desconhecida");
  if (vivos.has(projeto)) throw new Erro(409, "O agente está mexendo neste projeto. Espere ele terminar para gerar o vídeo.");
  if (tarefas.some((t) => t.projeto === projeto && ["fila", "fazendo"].includes(t.estado))) throw new Erro(409, "Já há uma geração em andamento neste projeto.");
  planejar(projeto, tarefa, { segundos, quadros, alta }); // valida antes de entrar na fila
  const t = { id: randomUUID(), projeto, tarefa, opcoes: { segundos, quadros, alta }, estado: "fila", progresso: 0, etapa: "Na fila", em: Date.now() };
  tarefas.push(t); if (tarefas.length > 60) tarefas.splice(0, tarefas.findIndex((x) => !["fila", "fazendo"].includes(x.estado)) + 1);
  avisar(t); girar(); return publico(t);
}
const ETAPA = { desenhos: "Desenhando as cenas com o Codex", voz: "Gravando a narração", som: "Criando música e efeitos", quadros: "Desenhando os quadros", previa: "Gerando a prévia", render: "Renderizando o vídeo", conferir: "Conferindo o vídeo" };
async function girar() {
  if (atual) return; const t = tarefas.find((x) => x.estado === "fila"); if (!t) return;
  atual = t; t.estado = "fazendo"; t.inicio = Date.now(); t.etapa = ETAPA[t.tarefa]; avisar(t);
  let ultimo = 0;
  try {
    const plano = planejar(t.projeto, t.tarefa, t.opcoes);
    const ex = executar(plano, (e) => {
      if (e.type === "stage") { t.etapa = plano.passos.length > 1 && e.n < e.total ? "Preparando narração e som" : ETAPA[t.tarefa]; t.progresso = 0; }
      else if (e.type === "progress") { t.progresso = Math.max(0, Math.min(1, (e.percent ?? 0) / 100)); }
      else return;
      if (Date.now() - ultimo > 250) { ultimo = Date.now(); avisar(t); }
    });
    t.parar = ex.parar; const saida = await ex.promessa;
    t.estado = "pronta"; t.progresso = 1;
    if (t.tarefa === "conferir") t.resultado = { relatorio: fs.readFileSync(saida, "utf8").slice(0, 8000) };
    else if (saida) t.resultado = { caminho: path.relative(dirDe(t.projeto), saida).replaceAll("\\", "/") };
  } catch (e) { t.estado = t.cancelada ? "cancelada" : "falhou"; t.erro = t.cancelada ? undefined : e.message; }
  t.fim = Date.now(); delete t.parar; atual = null; avisar(t); girar();
}

// ------------------------------------------------------------------ rotas
/** a cena ja foi feita para este video? (o projeto nasce com o exemplo do estilo) */
function montada(p) {
  const d = dirDe(p.id), nasceu = Date.parse(p.criadoEm) + 3000;
  const novo = (f) => { try { const s = fs.statSync(f); return s.isDirectory() ? !/node_modules|__pycache__/.test(f) && fs.readdirSync(f).some((x) => novo(path.join(f, x))) : /\.(py|mjs|cjs|js|tsx?|json)$/.test(f) && s.mtimeMs > nasceu; } catch { return false; } };
  return ["render.py", "render.mjs", "cena", "cena3d"].some((f) => novo(path.join(d, f)));
}
const listar = () => listarProjetos().map(resumo);
const resumo = (p) => { const a = arquivosDe(p.id); const q = a.find((x) => x.tipo === "quadros"), v = a.find((x) => x.tipo === "saida" && x.nome.endsWith(".mp4")); return { ...p, sessoes: undefined, permitidos: undefined, video: v?.caminho, quadro: q?.caminho, ocupado: vivos.has(p.id), montada: montada(p), pedidosDesenho: fs.existsSync(path.join(dirDe(p.id), "desenhos.json")) }; };
const catalogo = Object.values(motores).map((m) => ({ id: m.id, nome: m.nome, repositorio: m.repositorio, licenca: m.licenca, estilos: m.estilos.map(({ id, nome, descricao, modo, formatos, semVoz }) => ({ motor: m.id, id, nome, descricao, modo, formatos, semVoz: !!semVoz })) }));
const corpo = (req, max = 200_000) => new Promise((ok, erro) => { const b = []; let n = 0; req.on("data", (c) => { n += c.length; if (n > max) { erro(new Erro(413, "Mensagem grande demais")); req.destroy(); } else b.push(c); }); req.on("end", () => { try { ok(JSON.parse(Buffer.concat(b).toString("utf8") || "{}")); } catch { erro(new Erro(400, "Pedido inválido")); } }); req.on("error", erro); });
const script = (args) => new Promise((ok) => { const f = spawn(process.execPath, [path.join(ROOT, "estudio.mjs"), ...args], { cwd: ROOT, windowsHide: true }); let s = ""; f.stdout.on("data", (b) => (s += b)); f.stderr.on("data", (b) => (s += b)); f.on("close", (c) => ok({ ok: c === 0, texto: s.trim() })); });

const FRASE = { pt: "Oi! Esta é a voz que vai contar a sua história.", en: "Hi! This is the voice that will tell your story.", es: "¡Hola! Esta es la voz que va a contar tu historia.", fr: "Bonjour ! Voici la voix qui racontera votre histoire.", de: "Hallo! Das ist die Stimme, die deine Geschichte erzählt.", it: "Ciao! Questa è la voce che racconterà la tua storia." };
const gerando = new Map();
function amostra(voz) {
  const f = path.join(ROOT, ".cache/vozes", voz + ".mp3"); if (fs.existsSync(f)) return f;
  const tentar = () => new Promise((ok) => { const c = spawn(PY, ["-m", "edge_tts", "--voice", voz, "--text", FRASE[voz.slice(0, 2)] ?? FRASE.en, "--write-media", f + ".tmp"], { windowsHide: true }); c.on("error", () => ok(false)); c.on("close", (n) => ok(n === 0)); });
  if (!gerando.has(voz)) gerando.set(voz, (async () => { // o servico gratuito cai de vez em quando
    fs.mkdirSync(path.dirname(f), { recursive: true });
    for (let i = 0; i < 4; i++) { if (await tentar()) { fs.renameSync(f + ".tmp", f); return f; } await new Promise((r) => setTimeout(r, 1200 * (i + 1))); }
    throw new Erro(502, "O serviço de voz não respondeu");
  })().finally(() => gerando.delete(voz)));
  return gerando.get(voz);
}

// ------------------------------------------------------------------ configuracoes (Fish Audio)
const IDIOMA = { pt: "português", en: "inglês", es: "espanhol", fr: "francês", de: "alemão", it: "italiano", pl: "polonês", ja: "japonês", zh: "chinês", ko: "coreano", ru: "russo", ar: "árabe", nl: "holandês", tr: "turco", hi: "hindi" };
const nomeIdioma = (l) => IDIOMA[l] ?? l;
/** o que a tela pode ver: nunca a chave, so o final dela */
function ajustesPublicos() {
  const f = lerAjustes().fish ?? {}, chave = chaveFish();
  return { fish: { conectada: !!chave, final: chave ? chave.slice(-4) : "", doSistema: !!process.env.FISH_API_KEY?.trim(), modelo: modeloFish(), modelos: MODELOS_FISH,
    vozes: f.vozes ?? [], chaveNoPc: !chave && fs.existsSync(CHAVE_DO_PC), saldo: f.saldo } };
}
const mexerFish = (f) => { const a = lerAjustes(); a.fish = f({ ...(a.fish ?? {}) }); salvarAjustes(a); const p = ajustesPublicos(); emitir({ t: "ajustes", ajustes: p }); return p; };
async function guardarChave(chave) {
  chave = String(chave ?? "").trim(); if (!/^[\w-]{16,200}$/.test(chave)) throw new Erro(400, "Essa chave não parece completa. Copie de novo a chave inteira no site do Fish Audio.");
  const saldo = await saldoFish(chave); // testa antes de guardar
  return mexerFish((f) => ({ ...f, chave, saldo: { valor: saldo, em: Date.now() } }));
}
const vozDoModelo = (o) => ({ id: o._id, nome: String(o.title ?? "Voz sem nome").trim().slice(0, 60), idioma: nomeIdioma(o.languages?.[0] ?? ""), idiomas: (o.languages ?? []).map(nomeIdioma), descricao: String(o.description ?? "").trim().slice(0, 140), usos: o.task_count ?? 0, amostra: !!o.samples?.[0]?.audio });
const amostrasFish = new Map();
function amostraFish(id) {
  const f = path.join(ROOT, ".cache/vozes", `fish-${id}.mp3`); if (fs.existsSync(f)) return f;
  if (!amostrasFish.has(id)) amostrasFish.set(id, (async () => {
    const o = await (await fish("/model/" + id)).json(), url = o.samples?.find((x) => x.audio)?.audio;
    if (!url || !/^https:\/\/[\w.-]+\.fish\.audio\//.test(url)) throw new Erro(404, "Esta voz não tem amostra para ouvir.");
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Erro(502, "Não consegui baixar a amostra desta voz.");
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tmp", Buffer.from(await r.arrayBuffer())); fs.renameSync(f + ".tmp", f); return f;
  })().finally(() => amostrasFish.delete(id)));
  return amostrasFish.get(id);
}

const rotas = [
  ["GET", "/api/ajustes", () => ajustesPublicos()],
  ["POST", "/api/ajustes/fish/chave", async (req) => { const { chave, doComputador } = await corpo(req, 5000);
    if (!doComputador) return guardarChave(chave);
    let k = ""; try { k = fs.readFileSync(CHAVE_DO_PC, "utf8"); } catch { throw new Erro(404, "Não achei nenhuma chave do Fish Audio guardada neste computador."); }
    return guardarChave(k); }],
  ["DELETE", "/api/ajustes/fish/chave", () => mexerFish(({ chave, saldo, ...f }) => f)],
  ["PUT", "/api/ajustes/fish", async (req) => { const { modelo } = await corpo(req, 5000); if (!MODELOS_FISH.some((m) => m.id === modelo)) throw new Erro(400, "Modelo desconhecido"); return mexerFish((f) => ({ ...f, modelo })); }],
  ["GET", "/api/ajustes/fish/saldo", async () => { const valor = await saldoFish(); mexerFish((f) => ({ ...f, saldo: { valor, em: Date.now() } })); return { valor }; }],
  ["GET", "/api/fish/buscar", async (req) => {
    const u = new URL(req.url, "http://x"), q = (u.searchParams.get("q") ?? "").trim().slice(0, 60), l = u.searchParams.get("idioma") ?? "";
    if (!q) throw new Erro(400, "Escreva o que procura, por exemplo: narrador");
    const o = await (await fish(`/model?page_size=24&sort_by=task_count&title=${encodeURIComponent(q)}${/^[a-z]{2}$/.test(l) ? "&language=" + l : ""}`)).json();
    return { vozes: (o.items ?? []).filter((x) => x.type === "tts" && x.state === "trained" && !x.dmca_taken_down).slice(0, 16).map(vozDoModelo) };
  }],
  ["POST", "/api/ajustes/fish/vozes", async (req) => { const { voz } = await corpo(req, 5000), id = (() => { try { return idDaVoz(voz); } catch (e) { throw new Erro(400, e.message); } })();
    const v = vozDoModelo(await (await fish("/model/" + id)).json());
    return mexerFish((f) => ({ ...f, vozes: [...(f.vozes ?? []).filter((x) => x.id !== id), { id: v.id, nome: v.nome, idioma: v.idioma }] })); }],
  ["DELETE", "/api/ajustes/fish/vozes/:id", (_, id) => mexerFish((f) => ({ ...f, vozes: (f.vozes ?? []).filter((x) => x.id !== id) }))],
  ["GET", "/api/estado", async () => ({ motores: catalogo, projetos: listar(), tarefas: tarefas.map(publico), codex: await codexConectado(), modelos: modelos(), ajustes: ajustesPublicos() })],
  ["POST", "/api/projetos", async (req) => { const p = resumo(criarProjeto(await corpo(req))); emitir({ t: "projetos", projetos: listar() }); return p; }],
  ["GET", "/api/projetos/:id", (_, id) => ({ projeto: resumo(lerProjeto(id)), arquivos: arquivosDe(id), mensagens: conversa(id) })],
  ["DELETE", "/api/projetos/:id", (_, id) => {
    if (vivos.has(id) || atual?.projeto === id) throw new Erro(409, "Pare o que está rodando neste projeto antes de remover.");
    const lixo = path.join(PROJETOS, ".lixeira"); fs.mkdirSync(lixo, { recursive: true }); fs.renameSync(dirDe(id), path.join(lixo, `${id}-${Date.now()}`)); conversas.delete(id);
    emitir({ t: "projetos", projetos: listar() }); return { ok: true };
  }],
  ["POST", "/api/projetos/:id/mensagem", async (req, id) => conversar(id, await corpo(req))],
  ["POST", "/api/projetos/:id/parar", (_, id) => { const v = vivos.get(id); if (v) { v.ac.abort(); for (const f of [...v.pedidos.values()]) f("nao"); } return { ok: true }; }],
  ["POST", "/api/projetos/:id/permissao", async (req, id) => { const { pedido, resposta } = await corpo(req); const f = vivos.get(id)?.pedidos.get(pedido); if (!f) throw new Erro(410, "Este pedido já não está mais valendo."); f(["sim", "sempre"].includes(resposta) ? resposta : "nao"); return { ok: true }; }],
  ["POST", "/api/projetos/:id/tarefas", async (req, id) => { dirDe(id); return criarTarefa(id, await corpo(req)); }],
  ["POST", "/api/tarefas/:id/parar", (_, id) => { const t = tarefas.find((x) => x.id === id); if (t?.estado === "fila") { t.estado = "cancelada"; avisar(t); } else if (t?.estado === "fazendo") { t.cancelada = true; t.parar?.(); } return { ok: true }; }],
  ["POST", "/api/projetos/:id/pasta", (_, id) => { const abrir = { win32: "explorer.exe", darwin: "open" }[process.platform] ?? "xdg-open"; spawn(abrir, [path.join(dirDe(id), "saida")], { detached: true, stdio: "ignore" }).on("error", () => {}).unref(); return { ok: true }; }],
  ["PUT", "/api/projetos/:id/anexos/:nome", (req, id, nome) => new Promise((ok, erro) => {
    const ext = path.extname(nome).toLowerCase(); if (!/^\.(jpe?g|png|webp|gif|mp4|mov|webm|mp3|wav|m4a|txt|md|json|pdf)$/.test(ext)) return erro(new Erro(415, "Tipo de arquivo não aceito. Use imagem, vídeo, áudio, texto ou PDF."));
    const base = path.basename(nome, path.extname(nome)).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").slice(0, 60) || "anexo", pasta = path.join(dirDe(id), "anexos"); fs.mkdirSync(pasta, { recursive: true });
    let n = base + ext; for (let i = 2; fs.existsSync(path.join(pasta, n)); i++) n = `${base}-${i}${ext}`;
    let total = 0; const f = path.join(pasta, n), w = fs.createWriteStream(f, { flags: "wx" }); const falha = (e) => { w.destroy(); fs.rm(f, { force: true }, () => erro(e)); };
    req.on("data", (c) => { total += c.length; if (total > 500e6) { req.destroy(); falha(new Erro(413, "Arquivo maior que 500 MB")); } }); req.on("aborted", () => falha(new Erro(400, "Envio interrompido"))); w.on("error", falha); w.on("finish", () => ok({ nome: n })); req.pipe(w);
  })],
  ["POST", "/api/codex/entrar", async () => { const r = await codexEntrar(); const ok = await codexConectado(); emitir({ t: "codex", conectado: ok }); if (!ok) throw new Erro(502, "O login não foi concluído. Tente de novo."); return r; }],
  ["POST", "/api/motores/verificar", () => script(["atualizar"])],
  ["POST", "/api/motores/atualizar", () => { if (atual || vivos.size) throw new Erro(409, "Espere as gerações e os agentes terminarem antes de atualizar."); return script(["atualizar", "--aplicar"]); }],
].map(([m, r, f]) => ({ m, re: new RegExp("^" + r.replace(/:\w+/g, "([^/]+)") + "$"), f }));

function arquivo(req, res, f, cache = "no-cache") {
  let s; try { s = fs.statSync(f); if (!s.isFile()) throw 0; } catch { throw new Erro(404, "Arquivo não encontrado"); }
  const h = { "Content-Type": MIME[path.extname(f).toLowerCase()] ?? "application/octet-stream", "Cache-Control": cache, "Accept-Ranges": "bytes", "Last-Modified": s.mtime.toUTCString() };
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  let a = 0, b = s.size - 1, codigo = 200;
  if (r && (r[1] || r[2])) { if (r[1]) { a = +r[1]; if (r[2]) b = Math.min(b, +r[2]); } else a = Math.max(0, s.size - +r[2]); if (a > b) { res.writeHead(416, { "Content-Range": `bytes */${s.size}` }); return res.end(); } codigo = 206; h["Content-Range"] = `bytes ${a}-${b}/${s.size}`; }
  h["Content-Length"] = b - a + 1; res.writeHead(codigo, h); if (req.method === "HEAD" || !s.size) return res.end();
  const st = fs.createReadStream(f, { start: a, end: b }); st.on("error", () => res.destroy()); res.on("close", () => st.destroy()); st.pipe(res);
}

const HOSTS = new Set([`127.0.0.1:${PORTA}`, `localhost:${PORTA}`]);
const servidor = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Referrer-Policy", "no-referrer"); res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
  try {
    // outro site aberto no navegador nao pode mandar nos agentes
    const origem = req.headers.origin, meu = !origem || HOSTS.has(origem.replace(/^http:\/\//, ""));
    if (!HOSTS.has(req.headers.host) || (!meu) || req.headers["sec-fetch-site"] === "cross-site" && req.url !== "/") throw new Erro(403, "Acesso só pelo próprio computador");
    if (!["GET", "HEAD"].includes(req.method) && req.headers["x-estudio"] !== "1") throw new Erro(403, "Pedido recusado");
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p === "/api/eventos") { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" }); res.write("retry: 1500\n\n"); clientes.add(res); req.on("close", () => clientes.delete(res)); return; }
    let x;
    if ((x = /^\/capa\/(\w+)\/(\w+)$/.exec(p))) { const { m, e } = acharEstilo(x[1], x[2]); return arquivo(req, res, m.capa(e), "max-age=3600"); }
    if ((x = /^\/midia\/([^/]+)\/(saida|quadros|desenhos|anexos|conferencia)\/([^/\\]+)$/.exec(p))) return arquivo(req, res, path.join(dirDe(x[1]), x[2], path.basename(x[3])));
    if ((x = /^\/amostra\/([a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural)$/.exec(p))) return arquivo(req, res, await amostra(x[1]), "max-age=86400");
    if ((x = /^\/amostra\/fish\/([0-9a-f]{32})$/.exec(p))) return arquivo(req, res, await amostraFish(x[1]), "max-age=86400");
    for (const r of rotas) { const k = r.m === req.method && r.re.exec(p); if (k) { const o = await r.f(req, ...k.slice(1)); res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify(o)); } }
    if (p.startsWith("/api/")) throw new Erro(404, "Endereço não encontrado");
    const f = path.join(DIST, path.normalize(p)); const ok = f.startsWith(DIST + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile();
    return arquivo(req, res, ok ? f : path.join(DIST, "index.html"), ok && p.startsWith("/assets/") ? "max-age=31536000, immutable" : "no-cache");
  } catch (e) {
    const codigo = e.codigo ?? (/não encontrado|inválid|Dê um nome|desconhecid|ainda não|Ainda não|Informe|mistura/.test(e.message) ? 400 : 500); if (codigo === 500) console.error(e);
    if (res.headersSent) return res.destroy(); res.writeHead(codigo, { "Content-Type": "application/json" }); res.end(JSON.stringify({ erro: e.message }));
  }
});
servidor.on("error", (e) => { console.error(e.code === "EADDRINUSE" ? `A porta ${PORTA} já está em uso. O estúdio talvez já esteja aberto em http://127.0.0.1:${PORTA}` : e); process.exit(1); });
servidor.listen(PORTA, "127.0.0.1", () => console.log(`Estúdio aberto em http://127.0.0.1:${PORTA}`));
const sair = () => { atual?.parar?.(); for (const v of vivos.values()) v.ac.abort(); setTimeout(() => process.exit(0), 600); };
process.on("SIGINT", sair); process.on("SIGTERM", sair);
