#!/usr/bin/env node
// Gera os desenhos de um projeto com a ferramenta de imagem do Codex (login do ChatGPT do usuario, sem chave de API).
//
//   node engines/desenhos.mjs <pasta do projeto> [arquivo1.png arquivo2.png ...]   (nomes = refazer so esses)
//
// Le desenhos.json:
//   { "estilo": "como todas as imagens devem parecer (traco, cores, luz)",
//     "imagens": [ { "arquivo": "personagem.png", "pedido": "ficha do personagem: ..." },
//                  { "arquivo": "cena01.png", "pedido": "...", "referencias": ["personagem.png"] } ] }
// e grava cada imagem em desenhos/<arquivo>. Uma imagem so e refeita quando o pedido, o estilo ou as referencias mudam
// (ou quando o nome e passado na linha de comando). Cada imagem gasta um pouco do limite do plano do ChatGPT.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const AO_MESMO_TEMPO = 3;
const diz = (o) => console.log(JSON.stringify(o));
const sair = (m) => { console.error(m); process.exit(1); };

/** [programa, argumentos iniciais]. Windows: o codex.exe direto. Mac e Linux: o mesmo Node que roda o estudio abre o
 *  codex.js da pasta app (ele escolhe sozinho a versao do processador: Apple Silicon ou Intel). */
function codexExe() {
  const win = path.join(ROOT, "app/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe");
  if (process.platform === "win32" && fs.existsSync(win)) return [win, []];
  const js = path.join(ROOT, "app/node_modules/@openai/codex/bin/codex.js");
  return fs.existsSync(js) ? [process.execPath, [js]] : ["codex", []];
}

/** uma imagem: o Codex gera, e nos copiamos o arquivo que ele guardou em ~/.codex/generated_images/<conversa>/ */
function gerar(dir, item, estilo, formato) {
  const refs = (item.referencias ?? []).map((r) => path.join(dir, "desenhos", path.basename(r)));
  const falta = refs.find((r) => !fs.existsSync(r)); if (falta) return Promise.reject(new Error(`A referência ${path.basename(falta)} ainda não existe`));
  const forma = formato === "16:9" ? "horizontal, proporção 16:9 (paisagem)" : formato === "1:1" ? "quadrada, proporção 1:1" : "vertical, proporção 9:16 (retrato)";
  const texto = [
    "Gere exatamente UMA imagem com a sua ferramenta de geração de imagem (image_gen). Não rode comandos, não crie nem copie arquivos: só gere a imagem e responda \"ok\".",
    `Imagem ${forma}.`,
    estilo && `Estilo visual (vale para todas as imagens deste vídeo): ${estilo}`,
    refs.length && `As imagens anexadas são referências: mantenha os mesmos personagens (rosto, corpo, roupa, cores) e o mesmo traço.`,
    `O que a imagem mostra: ${item.pedido}`,
    "Não escreva textos, legendas nem marcas d'água na imagem, a não ser que o pedido diga exatamente qual texto.",
  ].filter(Boolean).join("\n\n");
  const args = ["exec", "--json", "--skip-git-repo-check", "-s", "read-only", "-C", dir, "-c", "model_reasoning_effort=\"low\"", ...refs.flatMap((r) => ["-i", r]), "-"];
  return new Promise((ok, erro) => {
    const [prog, antes] = codexExe(); const c = spawn(prog, [...antes, ...args], { cwd: dir, windowsHide: true, env: { ...process.env, NO_COLOR: "1" } });
    let conversa = "", resto = "", falha = "", cauda = "";
    c.stdout.setEncoding("utf8").on("data", (b) => {
      resto += b; const ls = resto.split("\n"); resto = ls.pop();
      for (const l of ls) try { const o = JSON.parse(l); if (o.type === "thread.started") conversa = o.thread_id; if (o.type === "error" || o.type === "turn.failed") falha = o.message ?? o.error?.message ?? falha; } catch { /* linha comum */ }
    });
    c.stderr.setEncoding("utf8").on("data", (b) => (cauda = (cauda + b).slice(-2000)));
    c.on("error", (e) => erro(new Error("Não consegui abrir o Codex: " + e.message)));
    c.stdin.end(texto);
    c.on("close", () => {
      const pasta = path.join(CODEX_HOME, "generated_images", conversa);
      const pngs = conversa && fs.existsSync(pasta) ? fs.readdirSync(pasta).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => path.join(pasta, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : [];
      if (!pngs.length) {
        const login = /login|logged|auth|401|unauthori/i.test(falha + cauda);
        return erro(new Error(login ? "O Codex não está conectado. Entre com sua conta do ChatGPT pela conversa de um projeto (botão Conectar o Codex)." : /limit|quota|429/i.test(falha + cauda) ? "O limite de imagens do seu plano do ChatGPT acabou por agora. Tente mais tarde." : `O Codex não gerou a imagem${falha ? ": " + falha : ""}`));
      }
      const destino = path.join(dir, "desenhos", path.basename(item.arquivo));
      fs.copyFileSync(pngs[0], destino + ".tmp"); fs.renameSync(destino + ".tmp", destino); ok(destino);
    });
  });
}

const dir = path.resolve(process.argv[2] ?? ".");
const pedidos = path.join(dir, "desenhos.json");
if (!fs.existsSync(pedidos)) sair("Falta desenhos.json neste projeto: escreva os pedidos de imagem nele primeiro.");
let d; try { d = JSON.parse(fs.readFileSync(pedidos, "utf8")); } catch (e) { sair("desenhos.json está com erro de escrita: " + e.message); }
const imagens = (d.imagens ?? []).filter((i) => i?.arquivo && i?.pedido);
if (!imagens.length) sair("desenhos.json não tem imagens (cada uma precisa de \"arquivo\" e \"pedido\").");
const nomes = imagens.map((i) => path.basename(i.arquivo));
const repetido = nomes.find((n, k) => nomes.indexOf(n) !== k); if (repetido) sair(`O arquivo ${repetido} aparece duas vezes em desenhos.json.`);
const proj = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, "project.json"), "utf8")); } catch { return {}; } })();
const formato = d.formato ?? proj.formato ?? "9:16";
fs.mkdirSync(path.join(dir, "desenhos"), { recursive: true });

// o que ja foi gerado com o mesmo pedido nao e gerado de novo
const arqMarcas = path.join(dir, "desenhos", ".pedidos.json");
const marcas = (() => { try { return JSON.parse(fs.readFileSync(arqMarcas, "utf8")); } catch { return {}; } })();
const marca = (i) => crypto.createHash("sha1").update(JSON.stringify([d.estilo ?? "", formato, i.pedido, i.referencias ?? [], (i.referencias ?? []).map((r) => marcas[path.basename(r)] ?? "")])).digest("hex");
const forcar = new Set(process.argv.slice(3).map((n) => path.basename(n)));
const fazer = new Set(imagens.filter((i) => forcar.has(path.basename(i.arquivo)) || !fs.existsSync(path.join(dir, "desenhos", path.basename(i.arquivo))) || marcas[path.basename(i.arquivo)] !== marca(i)).map((i) => path.basename(i.arquivo)));
// quem depende de uma imagem refeita tambem e refeito
for (let mudou = true; mudou;) { mudou = false; for (const i of imagens) if (!fazer.has(path.basename(i.arquivo)) && (i.referencias ?? []).some((r) => fazer.has(path.basename(r)))) { fazer.add(path.basename(i.arquivo)); mudou = true; } }
const fila = imagens.filter((i) => fazer.has(path.basename(i.arquivo)));
if (!fila.length) { console.log(`Os ${imagens.length} desenhos já estão prontos e iguais aos pedidos.`); process.exit(0); }
console.log(`Gerando ${fila.length} de ${imagens.length} desenhos pelo Codex (uns 30 a 60 segundos cada, ${AO_MESMO_TEMPO} por vez).`);

let feitos = 0; const erros = []; const prontos = new Map();
const pronto = (n) => (fazer.has(n) ? prontos.get(n) : Promise.resolve());
for (const i of fila) prontos.set(path.basename(i.arquivo), null);
let livres = AO_MESMO_TEMPO; const espera = [];
const vez = () => (livres > 0 ? (livres--, Promise.resolve()) : new Promise((r) => espera.push(r)));
const solta = () => (espera.length ? espera.shift()() : livres++);
for (const i of fila) {
  const n = path.basename(i.arquivo);
  prontos.set(n, (async () => {
    await Promise.all((i.referencias ?? []).map((r) => pronto(path.basename(r))?.catch(() => {})));
    await vez();
    try {
      for (let tentativa = 1; ; tentativa++) {
        try { const f = await gerar(dir, i, d.estilo, formato); marcas[n] = marca(i); fs.writeFileSync(arqMarcas, JSON.stringify(marcas, null, 1)); diz({ type: "still", output: f }); break; }
        catch (e) { if (tentativa >= 2 || /conectado|limite|referência/.test(e.message)) throw e; }
      }
    } catch (e) { erros.push(`${n}: ${e.message}`); throw e; }
    finally { solta(); feitos++; diz({ type: "progress", percent: Math.round((feitos / fila.length) * 100) }); }
  })());
}
await Promise.allSettled([...prontos.values()]);
if (erros.length) sair(`${erros.length} desenho(s) não saíram:\n${erros.join("\n")}`);
console.log(`Pronto: ${fila.length} desenho(s) em desenhos/.`);
