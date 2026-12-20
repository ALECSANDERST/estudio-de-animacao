// Render generico do motor 3D (Remotion + three.js, GPU via ANGLE).
// node scripts/render.mjs --entry <index.tsx> --out <arquivo.mp4 | prefixo> [--comp ID] [--frames 100,400 | --range 0-299] [--scale 0.5] [--audio mix.wav] [--public dir] [--alias nome=pasta]
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ENGINE = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ROOT = path.resolve(ENGINE, "../..");
const tmp = process.env.REMOTION_TMP || path.join(ROOT, ".cache", "remotion-tmp");
fs.mkdirSync(tmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.TMPDIR = tmp;
const { bundle } = await import("@remotion/bundler");
const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");

const opt = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const emit = (o) => console.log(JSON.stringify(o)); // uma linha JSON por evento: a interface le daqui
const entry = path.resolve(opt("entry", path.join(ENGINE, "src/bridge.tsx")));
const out = path.resolve(opt("out", path.join(ROOT, "out", "video.mp4")));
const scale = Number(opt("scale", "1"));
const audio = opt("audio");
const publicDir = path.resolve(opt("public", path.join(ENGINE, "public")));
const modules = path.join(ENGINE, "node_modules");
// --alias nome=pasta[,nome2=pasta2]: importacoes "nome/arquivo" leem da pasta (ex.: @voz = som/voice do projeto)
const alias = Object.fromEntries((opt("alias") ?? "").split(",").filter(Boolean).map((s) => { const i = s.indexOf("="); return [s.slice(0, i), path.resolve(s.slice(i + 1))]; }));
const CHROMES = [process.env.REMOTION_CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"].filter(Boolean);
const browserExecutable = CHROMES.find((p) => fs.existsSync(p)) ?? null;
const common = { browserExecutable, logLevel: "error", chromeMode: "chrome-for-testing", chromiumOptions: { gl: "angle" }, timeoutInMilliseconds: 180000 };

let serveUrl;
try {
  emit({ type: "stage", stage: "bundle" });
  serveUrl = await bundle({
    entryPoint: entry, publicDir,
    // vendor/ e projects/ nao tem node_modules proprio: todos usam o do motor (uma copia so de three/react)
    webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, modules: [modules, "node_modules"], alias: { ...(c.resolve?.alias ?? {}), ...alias } } }),
  });
  const id = opt("comp") ?? "BridgeShort";
  const composition = await selectComposition({ serveUrl, id, ...common });
  const onBrowserLog = (l) => { if (l.type === "error" && !/404/.test(l.text)) emit({ type: "browser-error", text: l.text.slice(0, 400) }); };
  fs.mkdirSync(path.dirname(out), { recursive: true });

  if (opt("frames")) {
    for (const f of opt("frames").split(",").map(Number)) {
      const t0 = Date.now(), output = `${out}${f}.jpg`;
      await renderStill({ composition, serveUrl, frame: f, output, imageFormat: "jpeg", jpegQuality: 88, scale, onBrowserLog, ...common });
      emit({ type: "still", frame: f, output, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
    }
  } else {
    const t0 = Date.now(), silent = audio ? out.replace(/\.mp4$/i, ".mudo.mp4") : out;
    let last = -1;
    await renderMedia({ composition, serveUrl, codec: "h264", crf: Number(opt("crf", "18")), outputLocation: silent, scale, onBrowserLog, muted: true,
      // o Remotion recusa mais do que os núcleos do computador (o Mac do teste do GitHub tem 3)
      concurrency: Math.max(1, Math.min(Number(opt("concurrency", "2")), os.cpus().length)), ...(opt("range") ? { frameRange: opt("range").split("-").map(Number) } : {}), ...common,
      onProgress: ({ progress }) => { const p = Math.floor(progress * 100); if (p !== last) { last = p; emit({ type: "progress", percent: p }); } } });
    if (audio) {
      const r = spawnSync(process.env.FFMPEG || "ffmpeg", ["-v", "error", "-y", "-i", silent, "-i", path.resolve(audio), "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out], { encoding: "utf8" });
      if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
      fs.rmSync(silent);
    }
    emit({ type: "done", output: out, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
  }
} catch (e) {
  emit({ type: "error", message: String(e?.message ?? e).slice(0, 1500) });
  process.exitCode = 1;
} finally {
  if (serveUrl && fs.existsSync(serveUrl)) fs.rmSync(serveUrl, { recursive: true, force: true }); // cada bundle copia public/: apagar para nao encher o disco
}
