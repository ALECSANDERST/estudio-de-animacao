// Configuracoes do estudio que valem para todos os projetos (hoje: o Fish Audio).
// Ficam FORA da pasta do estudio, em ~/.estudio-animacao/ajustes.json: assim nao vao para o GitHub e os agentes
// (que no modo automatico so leem dentro do estudio) nao enxergam a chave.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PASTA = path.join(os.homedir(), ".estudio-animacao");
const ARQ = path.join(PASTA, "ajustes.json");
/** onde outras ferramentas deste computador ja guardam a chave do Fish Audio (so para oferecer "usar esta chave") */
export const CHAVE_DO_PC = path.join(os.homedir(), ".fish_audio", "chave.txt");
export const API_FISH = "https://api.fish.audio";
export const MODELOS_FISH = [
  { id: "drama-3", nome: "Drama 3 (padrão)", texto: "Mais emoção e interpretação. Boa para histórias." },
  { id: "s2.1-pro", nome: "S2.1 Pro", texto: "Mais contida e estável. Boa para explicar." },
];
const VOZ_FISH = /^[0-9a-f]{32}$/;

export function lerAjustes() {
  try { return JSON.parse(fs.readFileSync(ARQ, "utf8")); } catch { return {}; }
}
export function salvarAjustes(a) {
  fs.mkdirSync(PASTA, { recursive: true });
  fs.writeFileSync(ARQ + ".tmp", JSON.stringify(a, null, 1), { mode: 0o600 }); fs.renameSync(ARQ + ".tmp", ARQ);
}
export const chaveFish = () => process.env.FISH_API_KEY?.trim() || lerAjustes().fish?.chave || "";
export const modeloFish = () => (MODELOS_FISH.some((m) => m.id === lerAjustes().fish?.modelo) ? lerAjustes().fish.modelo : MODELOS_FISH[0].id);

/** variaveis que o gerador de voz (shared/voz.py) precisa para usar o Fish Audio */
export const ambienteFish = () => (chaveFish() ? { FISH_API_KEY: chaveFish(), FISH_MODELO: modeloFish() } : {});

/** aceita o codigo da voz ou o link da pagina dela no fish.audio */
export function idDaVoz(texto) {
  const m = /([0-9a-f]{32})/i.exec(String(texto ?? "")); if (!m) throw new Error("Não achei o código da voz. Cole o link da página da voz no fish.audio (ele termina com um código de 32 letras e números).");
  return m[1].toLowerCase();
}
export const vozFishValida = (v) => VOZ_FISH.test(v);

/** pedido a API do Fish Audio com a chave guardada (ou a informada) */
export async function fish(caminho, { chave = chaveFish(), ...op } = {}) {
  if (!chave) throw Object.assign(new Error("Cadastre a chave do Fish Audio em Configurações."), { codigo: 400 });
  let r; try { r = await fetch(API_FISH + caminho, { ...op, headers: { Authorization: "Bearer " + chave, "User-Agent": "estudio-de-animacao", ...op.headers }, signal: AbortSignal.timeout(30000) }); }
  catch { throw Object.assign(new Error("O Fish Audio não respondeu. Confira a internet e tente de novo."), { codigo: 502 }); }
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error("O Fish Audio recusou esta chave. Confira se copiou ela inteira, sem espaços."), { codigo: 400 });
  if (r.status === 404) throw Object.assign(new Error("Essa voz não existe mais no Fish Audio ou é particular de outra pessoa."), { codigo: 404 });
  if (!r.ok) throw Object.assign(new Error(`O Fish Audio respondeu com erro ${r.status}. Tente de novo em instantes.`), { codigo: 502 });
  return r;
}
export const saldoFish = async (chave) => { const o = await (await fish("/wallet/self/api-credit", { chave })).json(); return Number(o.credit ?? 0); };
