// Motor "stickman": adapta doorlessai/stickman-video-director ao contrato do estudio.
import fs from "node:fs";
import path from "node:path";
import { ROOT, PY, copiar } from "../comum.mjs";

const VENDOR = path.join(ROOT, "vendor/stickman-video-director");
export const SKILL = path.join(VENDOR, "skills/directing-stickman-videos");
const AQUI = path.join(ROOT, "engines/stickman");

// modo: "local" = sai pronto do PC, sem servico externo | "imagem" = precisa de desenhos gerados por uma IA de imagem
//       "video" = o estudio entrega roteiro + prompts; os clipes saem de um gerador de video (ex.: Google Flow)
const E = (id, nome, descricao, modo, guia, extra = {}) => ({ id, nome, descricao, modo, guia: `references/${guia}`, capa: `assets/style-previews/${id.toLowerCase()}.jpg`, formatos: ["9:16", "16:9"], ...extra });
export const estilos = [
  E("B9", "Lousa", "A caneta desenha e o mouse arrasta as peças enquanto a voz explica", "local", "b9-live-sketch.md", { modelo: "b9" }),
  E("B7", "Teatro de pixel", "Mistério e fábula em pixel art de 16 bits", "local", "b7-pixel-theater.md", { modelo: "b7" }),
  E("B3", "TV retrô", "Silhuetas brancas numa TV de tubo, tom de madrugada", "local", "b3-television.md", { modelo: "b3", formatos: ["16:9"] }),
  E("B10", "Cotidiano", "Cena noturna com luz e gestos, sem narração", "local", "b10-installed-workflow.md", { modelo: "b10", formatos: ["9:16"], semVoz: true }),
  E("B1", "Traço mínimo", "Explicação com boneco fino e letras à mão", "imagem", "b1-minimal-handdrawn.md"),
  E("B2", "Desenho colorido", "Histórias leves em aquarela chapada", "imagem", "b2-colorful-handdrawn.md"),
  E("B4", "Suspense de sobrevivência", "Quadrinho escuro com cortes rápidos", "imagem", "b4-survival-storytelling.md"),
  E("B5", "Apresentador", "Um apresentador desenhado comenta a cena", "imagem", "b5-character-explainer.md"),
  E("B6", "Meme animado", "Cabeças de meme e câmera nervosa", "imagem", "b6-dynamic-meme.md"),
  E("B8", "Mitologia grega", "Mitos pintados, com luz dourada", "imagem", "b8-installed-workflow.md"),
  E("A1", "Preto e branco", "Metáforas visuais em preto e branco", "video", "a1-prompt-structure.md"),
  E("A2", "Pop moderno", "Boneco de gorro vermelho em cenas de tecnologia", "video", "a1-a5-direction.md"),
  E("A3", "Caverna pré-histórica", "Humor seco com homens das cavernas", "video", "prehistoric-dark-comedy.md"),
  E("A4", "História aconchegante", "Emoções do dia a dia em cenas calmas", "video", "cozy-storytelling.md"),
  E("A5", "Desenho histórico", "Vida comum em outras épocas", "video", "historical-cartoon.md"),
  E("A6", "Noir âmbar", "E se…? em luz dourada e sombras roxas", "video", "amber-noir.md"),
  E("A7", "Anos 1930", "Comédia elástica de desenho antigo", "video", "rubber-hose.md"),
  E("A8", "Pintura de verão", "Paisagem pintada à mão e gestos delicados", "video", "a8-production-guide.md"),
  E("A9", "Mundo de blocos", "Aventura num cenário de cubos", "video", "a9-voxel-sandbox.md"),
  E("A10", "Papel em stop motion", "Recortes de papel quadro a quadro", "video", "a10-paper-stop-motion.md"),
];

export const motor = {
  id: "stickman", nome: "Boneco palito", repositorio: "doorlessai/stickman-video-director", vendor: VENDOR, licenca: "MIT", estilos,
  capa: (e) => path.join(SKILL, e.capa),
  instrucoes: (e) => [path.join(SKILL, "SKILL.md"), path.join(SKILL, e.guia), ...(e.modo === "video" ? [path.join(SKILL, "references/mode-execution-boundaries.md")] : [path.join(SKILL, "references/cross-platform-code-animation.md")])],
  criar(dir, p, e) {
    if (e.modelo === "b10") {
      for (const f of ["render.py", "stage.cjs", "motion.cjs", "timing-plan.json", "Poppins-Bold.ttf", "OFL-Poppins.txt", "audio"]) copiar(path.join(SKILL, "examples/b10-window", f), path.join(dir, "cena", f));
      return;
    }
    if (!e.modelo) return; // B com imagem e A: o agente monta a partir do guia original
    copiar(path.join(AQUI, "modelos", e.modelo, "render.py"), path.join(dir, "render.py"));
    const r = JSON.parse(fs.readFileSync(path.join(AQUI, "modelos", e.modelo, "roteiro.json"), "utf8"));
    if (p.voz) r.voice = p.voz;
    fs.writeFileSync(path.join(dir, "roteiro.json"), JSON.stringify(r, null, 1));
  },
  /** comando que renderiza o projeto; o contrato e: aceita --out, --ate (previa em s) e --quadros */
  comando(dir, { out, ate, quadros }) {
    const extra = [...(ate ? ["--ate", String(ate)] : []), ...(quadros ? ["--quadros", quadros] : [])];
    if (fs.existsSync(path.join(dir, "render.py"))) return { cmd: PY, args: ["render.py", "--out", out, ...extra] };
    if (fs.existsSync(path.join(dir, "render.mjs"))) return { cmd: process.execPath, args: ["render.mjs", "--out", out, ...extra] };
    if (fs.existsSync(path.join(dir, "cena/render.py"))) return { cmd: PY, args: [path.join(AQUI, "b10.py"), dir, "--out", out, ...extra] };
    throw new Error("Este projeto ainda não tem cena para renderizar. Peça no chat para o agente montar a cena.");
  },
  env: () => ({ ESTUDIO_STICKMAN: AQUI, B10_SKILL: SKILL, B6_PYTHON: PY, B8_PYTHON: PY, NODE_PATH: path.join(SKILL, "node_modules") }),
};
