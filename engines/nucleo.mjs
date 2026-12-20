// Nucleo do estudio: projetos e tarefas. Usado pela linha de comando (estudio.mjs) e pelo servidor da interface.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { ROOT, PROJETOS, PY, ambiente } from "./comum.mjs";
import { ambienteFish, lerAjustes, vozFishValida } from "./ajustes.mjs";
import { motores, acharEstilo } from "./index.mjs";

const ler = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const dirDe = (id) => {
  if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(id)) throw new Error("Projeto inválido");
  const d = path.join(PROJETOS, id);
  if (!fs.existsSync(path.join(d, "project.json"))) throw new Error("Projeto não encontrado: " + id);
  return d;
};
export const lerProjeto = (id) => ler(path.join(dirDe(id), "project.json"));
export const salvarProjeto = (p) => {
  const f = path.join(PROJETOS, p.id, "project.json");
  fs.writeFileSync(f + ".tmp", JSON.stringify(p, null, 1)); fs.renameSync(f + ".tmp", f);
};
export const listarProjetos = () => (fs.existsSync(PROJETOS) ? fs.readdirSync(PROJETOS) : []).flatMap((id) => { try { return [lerProjeto(id)]; } catch { return []; } })
  .sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1));

/** videos e imagens produzidos, do mais novo para o mais velho */
export const arquivosDe = (id) => {
  const d = dirDe(id), r = [];
  for (const sub of ["saida", "quadros", "desenhos", "anexos"]) for (const f of fs.existsSync(path.join(d, sub)) ? fs.readdirSync(path.join(d, sub)) : []) {
    if (!/\.(mp4|jpg|jpeg|png|webp|txt|md)$/i.test(f) || /\.mudo\./.test(f)) continue;
    const s = fs.statSync(path.join(d, sub, f)); r.push({ nome: f, caminho: `${sub}/${f}`, tipo: sub, bytes: s.size, em: s.mtimeMs });
  }
  return r.sort((a, b) => b.em - a.em);
};

/** nome legivel da voz: as do Fish Audio guardam o nome nas Configuracoes */
const nomeVoz = (v) => { if (!v.startsWith("fish:")) return v; const f = lerAjustes().fish?.vozes?.find((x) => "fish:" + x.id === v); return f ? `${f.nome} (Fish Audio${f.idioma ? ", " + f.idioma : ""})` : "voz do Fish Audio"; };
const instrucoes = (p, m, e) => `# ${p.titulo}

Projeto do Estúdio de animação. Responda **sempre em português do Brasil**, curto e em palavras simples: quem lê é leigo.

- Motor: **${m.nome}** (${m.repositorio}) · Estilo: **${e.id} ${e.nome}** · Formato: **${p.formato}** · Duração pedida: **${p.segundos} s** · Voz: **${e.semVoz ? "sem narração" : nomeVoz(p.voz)}**
- Ideia do usuário: ${p.ideia || "(ainda não informada: pergunte)"}

## Leia antes de mexer
${m.instrucoes(e).map((f) => `- ${f}`).join("\n")}

Essas são as skills originais. Siga as regras de estilo e qualidade delas. Onde o caminho ou o comando delas for diferente, vale o que está aqui.

## Comandos (rode a partir desta pasta)
\`\`\`
node "${path.join(ROOT, "estudio.mjs")}" voz .                narração a partir de roteiro.json
${m.somComando ? `node "${path.join(ROOT, "estudio.mjs")}" som .                música e efeitos (som/audio), depois da voz\n` : ""}${e.modo === "imagem" ? `node "${path.join(ROOT, "estudio.mjs")}" desenhos .            desenhos de desenhos.json, em desenhos/ (pelo Codex)\n` : ""}node "${path.join(ROOT, "estudio.mjs")}" quadros . 1.5,4,8     imagens desses segundos, em quadros/ (troca as anteriores)
node "${path.join(ROOT, "estudio.mjs")}" previa . 10           prévia dos primeiros 10 s, em saida/
node "${path.join(ROOT, "estudio.mjs")}" render .              vídeo completo, em saida/
node "${path.join(ROOT, "estudio.mjs")}" conferir .            confere o último vídeo (quadros pretos, congelados, volume)
\`\`\`

${e.semVoz ? "" : `Em \`roteiro.json\`, o campo \`voice\` é sempre \`"${p.voz}"\`: foi a voz que o usuário escolheu${p.voz.startsWith("fish:") ? " (Fish Audio, serviço pago do usuário: cada geração da voz gasta um pouco do saldo dele, então só gere a voz depois do roteiro aprovado e não fique regerando à toa)" : ""}. Escreva as falas no idioma dessa voz, com as palavras e o jeito de falar do país dela (o código da voz diz o país, por exemplo pt-PT = Portugal, es-AR = Argentina).\n\n`}Os tempos de cada palavra ficam em \`voz/words.json\`${m.pastaVoz ? ` (aqui: \`${m.pastaVoz}/words.json\`)` : ""}.
No Claude Code, qualquer outro comando pede autorização ao usuário e interrompe o trabalho. Por isso leia com Read e Grep, altere com Edit e Write, e use os comandos acima para produzir. Evite \`python -c\`, \`sed -i\` e scripts avulsos.

## Como trabalhar
1. Combine o **roteiro** com o usuário no chat e espere o "ok" antes de produzir. Fatos precisam ser verdadeiros.
2. ${m.passo2 ? m.passo2(e) : m.id === "cartoon3d"
    ? "Escreva `roteiro.json` (cada frase com `start` em segundos), gere a voz e ajuste a cena em `cena3d/` (story.ts = tomadas e câmera, cast.ts/toon.ts = personagens, build.ts/world.ts = cenário) e o som em `som/audio/` (timeline.py precisa espelhar story.ts). A cena que veio é o curta de exemplo do autor: história, personagens e tomadas novas têm de ser **nossas**."
    : e.modelo ? (e.semVoz ? "A cena fica em `cena/` (stage.cjs, motion.cjs, timing-plan.json). O que veio é um exemplo funcionando: troque a história inteira." : "Escreva `roteiro.json`, gere a voz e reescreva a cena em `render.py`. O que veio é um exemplo curto funcionando: mantenha a estrutura (`quadro(t, i)` + `e.filme(...)`) e troque a história inteira. Use `palavra(...)` para cada desenho entrar na palavra falada.")
    : e.modo === "imagem" ? `Este estilo é feito com desenhos de IA, gerados aqui mesmo pelo Codex (login do ChatGPT do usuário, sem pagar à parte). Depois do roteiro aprovado:
   - escreva \`desenhos.json\`: \`{"estilo": "...", "imagens": [{"arquivo": "personagem.png", "pedido": "..."}, {"arquivo": "cena01.png", "pedido": "...", "referencias": ["personagem.png"]}]}\`. O \`estilo\` descreve o traço do guia original (cores, linha, luz) e vale para todas. Comece por uma **ficha de cada personagem** (corpo inteiro, fundo liso) e ponha essa ficha em \`referencias\` de toda cena em que ele aparece: é isso que mantém o personagem igual. Uma imagem por cena ou mudança de enquadramento; pedidos concretos (quem, onde, ação, enquadramento, emoção). Sem texto na imagem, a não ser que o guia peça.
   - gere: \`node "${path.join(ROOT, "estudio.mjs")}" desenhos .\` (umas 3 imagens por minuto; só gera de novo o que mudou). Para refazer uma imagem ruim, melhore o pedido dela ou rode \`desenhos . cena03.png\`. Cada imagem gasta um pouco do limite do plano do usuário: não gere à toa, e no máximo duas tentativas por imagem. Se você for o Codex e esse comando falhar por permissão, gere cada imagem com a sua ferramenta image_gen (pedido + estilo, com as fichas como referência) e copie o resultado para \`desenhos/<arquivo>\`.${"\n"}   - olhe as imagens em \`desenhos/\` (Read) antes de animar. Se o usuário anexar desenhos próprios (\`anexos/\`), use os dele.
   - monte \`render.py\` (ou \`render.mjs\`) aceitando \`--out\`, \`--ate\` e \`--quadros\`, animando os desenhos (câmera, cortes, entradas na palavra falada); \`engines/stickman/estudio_kit.py\` já faz vídeo, legenda e mixagem. Nunca troque os desenhos por rabisco em código.`
    : "Este estilo é feito por um gerador de vídeo externo. Entregue roteiro, storyboard e um pedido pronto por cena em `saida/prompts.md`. Quando o usuário anexar os clipes (`anexos/`), monte o filme com `render.py` e ffmpeg."}
3. Gere **quadros**, olhe as imagens e corrija. Depois a prévia. Só renderize o vídeo completo quando a prévia estiver boa.
4. No fim rode \`conferir\` e diga em poucas linhas o que ficou pronto e o que não foi possível verificar.

## Regras
- Não edite nada em \`vendor/\` nem em \`engines/\`: são compartilhados. Trabalhe só nesta pasta.
- Nada de conteúdo repetitivo: varie tema, abertura, estrutura e visual em relação aos outros projetos.
- Se o vídeo for para um canal do usuário e existir \`${path.join(path.dirname(ROOT), "REGRAS DOS CANAIS.md")}\`, leia e siga esse arquivo.
- As músicas do acervo (\`musica="bgm-..."\`) são CC BY e **exigem crédito**: avise o usuário; o texto sai em \`saida/*.creditos.txt\`. Os efeitos sonoros CC0 não exigem.
- Não publique, não gaste dinheiro e não use serviço pago sem o usuário pedir.
`;

export function criarProjeto({ motor, estilo, formato, titulo, ideia = "", voz = "pt-BR-AntonioNeural", segundos = 30, agente = "claude" }) {
  const { m, e } = acharEstilo(motor, estilo);
  titulo = String(titulo ?? "").trim().slice(0, 90); if (!titulo) throw new Error("Dê um nome ao projeto");
  if (!e.formatos.includes(formato)) formato = e.formatos[0];
  if (!/^[a-z]{2,3}-[A-Z]{2}-[A-Za-z]+Neural$/.test(voz) && !(voz.startsWith("fish:") && vozFishValida(voz.slice(5)))) throw new Error("Voz inválida");
  const base = titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "projeto";
  let id = base; for (let n = 2; fs.existsSync(path.join(PROJETOS, id)); n++) id = `${base}-${n}`;
  const dir = path.join(PROJETOS, id);
  const p = { id, titulo, motor, estilo, formato, ideia: String(ideia).slice(0, 8000), voz, segundos: Math.max(5, Math.min(900, Number(segundos) || 30)), agente, sessoes: {}, criadoEm: new Date().toISOString() };
  for (const s of ["", "saida", "quadros", "anexos"]) fs.mkdirSync(path.join(dir, s), { recursive: true });
  m.criar(dir, p, e);
  fs.writeFileSync(path.join(dir, "AGENTS.md"), instrucoes(p, m, e));  // o Codex le este
  fs.writeFileSync(path.join(dir, "CLAUDE.md"), "@AGENTS.md\n");        // e o Claude Code este
  salvarProjeto(p);
  return p;
}

const proximo = (dir, prefixo) => { let n = 1; while (fs.existsSync(path.join(dir, `${prefixo}-${n}.mp4`))) n++; return path.join(dir, `${prefixo}-${n}.mp4`); };

/** monta os passos de uma tarefa: { passos: [{cmd,args,cwd}], saida } */
export function planejar(id, tarefa, { segundos, quadros, alta, refazer = [] } = {}) {
  const dir = dirDe(id), p = lerProjeto(id), { m, e } = acharEstilo(p.motor, p.estilo);
  const env = ambiente({ ...m.env(), ...ambienteFish(), ESTUDIO_FORMATO: p.formato });
  const passo = (cmd, args, cwd = dir) => ({ cmd, args, cwd, env });
  const narrar = () => passo(PY, [path.join(ROOT, "shared/voz.py"), path.join(dir, "roteiro.json"), path.join(dir, m.pastaVoz ?? "voz")]);
  const som = m.somComando?.(dir);
  const mixar = () => { fs.rmSync(som.cache, { recursive: true, force: true }); return passo(PY, som.args, som.cwd); };
  const temVoz = fs.existsSync(path.join(dir, m.pastaVoz ?? "voz", "words.json")), temRoteiro = fs.existsSync(path.join(dir, "roteiro.json"));
  const passos = [];
  if (tarefa === "voz") return { passos: [narrar()] };
  if (tarefa === "desenhos") {
    if (!fs.existsSync(path.join(dir, "desenhos.json"))) throw new Error("Ainda não há pedidos de desenho. Peça no chat para o agente escrever os desenhos.");
    return { passos: [passo(process.execPath, [path.join(ROOT, "engines/desenhos.mjs"), dir, ...refazer.map((n) => path.basename(String(n)))])], saida: path.join(dir, "desenhos") };
  }
  if (tarefa === "som") { if (!som) throw new Error("Este motor já mistura o som no render"); return { passos: [...(temVoz ? [] : [narrar()]), mixar()] }; }
  if (tarefa === "conferir") {
    const v = arquivosDe(id).find((a) => a.tipo === "saida" && a.nome.endsWith(".mp4")); if (!v) throw new Error("Ainda não há vídeo para conferir");
    const qa = path.join(dir, "conferencia");
    return { passos: [passo(PY, [path.join(ROOT, "vendor/claude-animated-shorts/templates/scripts/short_qa.py"), path.join(dir, v.caminho), qa])], saida: path.join(qa, "report.md") };
  }
  if (temRoteiro && !temVoz && !e.semVoz) passos.push(narrar());
  if (tarefa === "quadros") {
    if (!/^\d+(\.\d+)?(,\d+(\.\d+)?){0,19}$/.test(quadros ?? "")) throw new Error("Informe os segundos, por exemplo 1.5,4,8 (até 20)");
    const limpar = passo(process.execPath, ["-e", "const fs = require('fs'); for (const f of fs.readdirSync('quadros')) if (/^q_.*\\.(jpe?g|png)$/.test(f)) fs.rmSync('quadros/' + f)"]); // so os quadros antigos; folhas do agente ficam
    const { cmd, args } = m.comando(dir, { out: path.join(dir, "quadros", "q_"), quadros }); return { passos: [...passos, limpar, passo(cmd, args)], saida: path.join(dir, "quadros") };
  }
  if (som && !fs.existsSync(path.join(som.cwd, "mix.wav"))) passos.push(mixar());
  const ate = tarefa === "previa" ? Math.max(1, Math.min(60, Number(segundos) || 10)) : undefined;
  const out = proximo(path.join(dir, "saida"), tarefa === "previa" ? "previa" : "final");
  const { cmd, args } = m.comando(dir, { out, ate, alta });
  return { passos: [...passos, passo(cmd, args)], saida: out };
}

/** executa os passos em sequencia; `ao(evento)` recebe progresso. Devolve { promessa, parar } */
export function executar({ passos, saida }, ao = () => {}) {
  let filho, parado = false;
  const um = ({ cmd, args, cwd, env }) => new Promise((ok, erro) => {
    filho = spawn(cmd, args, { cwd, env, windowsHide: true, detached: process.platform !== "win32" });
    let resto = "", cauda = "";
    const linha = (l) => {
      cauda = (cauda + l + "\n").slice(-3000);
      if (l.startsWith("{")) try { const o = JSON.parse(l); if (o.type) return ao(o); } catch { /* saida comum */ }
      if (l.trim()) ao({ type: "log", text: l.slice(0, 500) });
    };
    const ler = (b) => { resto += b; const ls = resto.split(/\r?\n/); resto = ls.pop(); ls.forEach(linha); };
    filho.stdout.setEncoding("utf8").on("data", ler); filho.stderr.setEncoding("utf8").on("data", ler);
    filho.on("error", erro);
    filho.on("close", (c) => { if (resto) linha(resto); if (parado) erro(new Error("Cancelado")); else if (c) erro(new Error(cauda.trim().split("\n").slice(-6).join("\n") || `saiu com código ${c}`)); else ok(); });
  });
  const promessa = (async () => { for (const [i, p] of passos.entries()) { ao({ type: "stage", n: i + 1, total: passos.length }); await um(p); } return saida; })();
  return { promessa, parar() { parado = true; if (filho?.pid) if (process.platform === "win32") spawn("taskkill", ["/pid", String(filho.pid), "/T", "/F"], { windowsHide: true }); else try { process.kill(-filho.pid, "SIGTERM"); } catch { filho.kill("SIGTERM"); } } };
}
export { motores, acharEstilo, ROOT, PROJETOS };
