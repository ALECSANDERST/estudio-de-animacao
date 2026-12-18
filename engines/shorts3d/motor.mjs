// Motor "shorts3d": adapta fahniazz/claude-shorts-skills (skill cartoon-3d-short, modelos novos) ao contrato do estudio.
// Usa o mesmo Remotion do motor cartoon3d (engines/cartoon3d/node_modules e scripts/render.mjs): nada novo para instalar.
// vendor/ fica intocado: cada projeto recebe uma COPIA do modelo, com as poucas trocas de caminho que o README do autor manda fazer.
import fs from "node:fs";
import path from "node:path";
import { ROOT, copiar } from "../comum.mjs";

const VENDOR = path.join(ROOT, "vendor/claude-shorts-skills");
const SKILL = path.join(VENDOR, "skills/cartoon-3d-short");
const T = path.join(SKILL, "templates");
const AQUI = path.join(ROOT, "engines/shorts3d");
const RENDER = path.join(ROOT, "engines/cartoon3d/scripts/render.mjs");

/** pasta do modelo original, arquivo e nomes exportados (componente e numero de quadros) */
const MODELOS = {
  DIO: { pasta: "diorama", arquivo: "Court", comp: "CourtTest", total: "COURT_FRAMES", ceu: true, ler: ["templates/diorama/README.md", "bible/modes/pbr.md"] },
  PAT: { pasta: "court", arquivo: "Court", comp: "CourtTest", total: "COURT_FRAMES", ceu: true, ler: ["templates/court/README.md", "bible/modes/pbr.md"] },
  PAL: { pasta: "palace", arquivo: "Bridge", comp: "BridgeShort", total: "BRIDGE_FRAMES", ler: ["bible/modes/painted.md", "bible/camera.md"] },
  TRI: { pasta: "rail", arquivo: "Bridge", comp: "BridgeShort", total: "BRIDGE_FRAMES", palavras: true, ler: ["bible/modes/painted.md", "bible/camera.md", "references/motion-camera.md"] },
};
const E = (id, nome, descricao) => ({ id, nome, descricao, modo: "local", formatos: ["9:16"], capa: `capas/${id.toLowerCase()}.jpg` });
export const estilos = [
  E("DIO", "Diorama", "Bonecos de papel recortado numa maquete de brinquedo, vista de cima"),
  E("PAT", "Pátio realista", "Luz de dia, pedra e grama realistas, bonecos 2D iluminados pela cena"),
  E("PAL", "Palácio", "Intriga noturna num palácio, traço pintado e trilha de suspense"),
  E("TRI", "Trilho", "Traço pintado e câmera que voa no ritmo de cada palavra"),
];

/** troca exata de texto na copia; falha alto se o original mudou (para a atualizacao do vendor nao quebrar calada) */
const trocar = (arq, pares) => {
  let s = fs.readFileSync(arq, "utf8");
  for (const [de, para] of pares) { if (!s.includes(de)) throw new Error(`Modelo mudou: não achei ${JSON.stringify(de)} em ${arq}`); s = s.replace(de, para); }
  fs.writeFileSync(arq, s);
};

/** O Trilho marca cada tomada numa palavra da narracao original, que nao vem no repositorio. Para o exemplo abrir,
 *  monta palavras de mentira com as palavras que o codigo pede, na ordem em que aparecem, em ~64 s. */
function palavrasExemplo(cena) {
  const arqs = fs.readdirSync(cena).filter((f) => /\.tsx?$/.test(f)).sort((a, b) => (a === "story.ts" ? -1 : b === "story.ts" ? 1 : a.localeCompare(b)));
  const fonte = arqs.map((f) => fs.readFileSync(path.join(cena, f), "utf8")).join("\n");
  const frases = new Map(), globais = new Map();
  for (const x of fonte.matchAll(/\b[A-Za-z_]\w*\((\d+),\s*"([^"]+)"(?:,\s*(\d+))?\)/g)) {
    const b = Number(x[1]), m = frases.get(b) ?? new Map(); m.set(x[2], Math.max(m.get(x[2]) ?? 0, Number(x[3] ?? 1))); frases.set(b, m);
  }
  for (const x of fonte.matchAll(/\bW\("([^"]+)"(?:,\s*(\d+))?\)/g)) globais.set(x[1], Math.max(globais.get(x[1]) ?? 0, Number(x[2] ?? 1)));
  const ultima = Math.max(1, ...frases.keys()), seq = [];
  for (let b = 1; b <= ultima; b++) for (const [w, k] of frases.get(b) ?? []) for (let i = 0; i < k; i++) seq.push({ w, beat: b });
  const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [w, k] of globais) { const tem = seq.filter((x) => norm(x.w) === norm(w)).length; for (let i = tem; i < k; i++) seq.push({ w, beat: ultima }); }
  let t = 0.3, ant = 1; const out = [];
  for (const x of seq) { if (x.beat !== ant) { t += 0.7; ant = x.beat; } out.push({ w: x.w, s: t, e: t + 0.32, beat: x.beat }); t += 0.42; }
  const k = 64 / Math.max(t, 1); // estica para a duracao do curta original
  return out.map((x, i) => ({ w: x.w, s: +(x.s * k).toFixed(3), e: +(x.e * k).toFixed(3), beat: x.beat, index: i, word: x.w, start: +(x.s * k).toFixed(3), end: +(x.e * k).toFixed(3) }));
}

const estiloDe = (dir) => MODELOS[JSON.parse(fs.readFileSync(path.join(dir, "project.json"), "utf8")).estilo];
const publico = (dir) => (fs.existsSync(path.join(dir, "publico")) ? path.join(dir, "publico") : path.join(AQUI, "public"));

export const motor = {
  id: "shorts3d", nome: "Maquete 3D", repositorio: "fahniazz/claude-shorts-skills", vendor: VENDOR, licenca: "MIT", estilos,
  capa: (e) => path.join(AQUI, e.capa),
  instrucoes: (e) => [path.join(SKILL, "SKILL.md"), path.join(SKILL, "references/lessons-summary.md"), path.join(SKILL, "bible/README.md"), ...MODELOS[e.id].ler.map((f) => path.join(SKILL, f))],
  criar(dir, p, e) {
    const md = MODELOS[e.id], cena = path.join(dir, "cena3d");
    copiar(path.join(T, md.pasta), cena);
    for (const f of fs.readdirSync(path.join(T, "audio")).filter((f) => f.endsWith(".py"))) copiar(path.join(T, "audio", f), path.join(dir, "som/audio", f));
    copiar(path.join(T, "SCRIPT_example.md"), path.join(dir, "ROTEIRO-EXEMPLO.md"));
    if (md.ceu) trocar(path.join(cena, "world.ts"), [
      ['staticFile("court/sky8k.jpg")', 'staticFile("ceu/ceu.jpg")'],
      ['staticFile("court/src/kloofendal_48d_partly_cloudy_puresky_2k.hdr")', 'staticFile("ceu/ceu.hdr")'],
    ]);
    if (md.palavras) {
      trocar(path.join(cena, "story.ts"), [['import WORDS from "../../../stories/air-brake/voice/words.json";',
        '// Estudio: "@voz" e a pasta som/voice/ deste projeto quando a narracao existe; antes disso, cena3d/exemplo/\n' +
        '// (palavras de mentira, so para o exemplo abrir). Campo beat = numero da frase do roteiro, a partir de 1.\nimport WORDS from "@voz/words.json";']]);
      fs.mkdirSync(path.join(cena, "exemplo"), { recursive: true });
      fs.writeFileSync(path.join(cena, "exemplo/words.json"), JSON.stringify(palavrasExemplo(cena), null, 1));
    }
    fs.writeFileSync(path.join(dir, "index.tsx"), `// Entrada do curta deste projeto. A cena fica em cena3d/ (copia do modelo original, feita para ser editada).
import React from "react";
import { Composition, registerRoot } from "remotion";
import { ${md.comp}, ${md.total} } from "./cena3d/${md.arquivo}";

registerRoot(() => <Composition id="Curta" component={${md.comp}} durationInFrames={${md.total}} fps={30} width={1080} height={1920} />);
`);
  },
  passo2: (e) => {
    const md = MODELOS[e.id];
    return "Escreva `roteiro.json` (cada frase com `start` em segundos), gere a voz e reescreva a cena em `cena3d/` a partir do modelo que veio "
      + `(arquivo principal \`cena3d/${md.arquivo}.tsx\`; a duração é a constante \`${md.total === "COURT_FRAMES" ? "COURT_FRAMES" : "TOTAL"}\`, 30 quadros por segundo). `
      + "O som fica em `som/audio/` (timeline.py precisa espelhar as tomadas; a mixagem só roda depois que a voz existe). "
      + "A cena que veio é o exemplo do autor: história, personagens e tomadas novas têm de ser **nossas**."
      + (md.ceu ? ` O céu que ilumina a cena é \`ceu/ceu.hdr\` + \`ceu/ceu.jpg\`. Para outro sol ou nuvens: \`"${path.join(ROOT, ".venv/Scripts/python.exe")}" "${path.join(AQUI, "ceu.py")}" publico/ceu --sol-alt 20 --sol-az 120 --nuvens 0.3\` (a pasta \`publico/\` passa a valer no lugar do céu padrão).` : "")
      + (md.palavras ? " Este modelo marca cada tomada numa palavra da narração (`B(frase, \"palavra\")` em story.ts) e lê `som/voice/words.json` (campo `beat` = número da frase, a partir de 1). Antes da sua voz existir, ele usa `cena3d/exemplo/words.json`, palavras de mentira só para o exemplo abrir; com a voz nova, toda `B(...)`, `L(...)` e `W(...)` precisa apontar para palavras que existem nela." : "");
  },
  pastaVoz: "som/voice",
  somComando: (dir) => (fs.existsSync(path.join(dir, "som/audio/mix.py")) && fs.existsSync(path.join(dir, "som/voice/voice.wav"))
    ? { cwd: path.join(dir, "som/audio"), args: ["mix.py"], cache: path.join(dir, "som/audio/_cache") } : null),
  comando(dir, { out, ate, quadros, alta }) {
    const md = estiloDe(dir);
    const args = [RENDER, "--entry", path.join(dir, "index.tsx"), "--comp", "Curta", "--out", out, "--public", publico(dir)];
    if (md?.palavras) args.push("--alias", `@voz=${fs.existsSync(path.join(dir, "som/voice/words.json")) ? path.join(dir, "som/voice") : path.join(dir, "cena3d/exemplo")}`);
    const mix = path.join(dir, "som/audio/mix.wav");
    if (quadros) args.push("--frames", quadros.split(",").map((s) => Math.round(Number(s) * 30)).join(","), "--scale", "0.5");
    else args.push("--scale", ate ? "0.5" : alta ? "1.3333" : "1", "--concurrency", "4", ...(ate ? ["--range", `0-${Math.round(ate * 30) - 1}`] : []),
      ...(fs.existsSync(mix) || this.somComando(dir) /* o nucleo mixa antes do render */ ? ["--audio", mix] : []));
    return { cmd: process.execPath, args };
  },
  env: () => ({}),
};
