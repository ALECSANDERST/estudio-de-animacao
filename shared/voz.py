"""Narracao unica para os dois motores (edge-tts, gratis, sem chave).

  python shared/voz.py roteiro.json pasta_de_saida

roteiro.json: {"voice": "pt-BR-AntonioNeural", "rate": "+0%", "lines": [{"text": "...", "start": 4.4}, ...]}
- sem "start": fala continua, gerada pelo edge-tts-narrate.mjs ORIGINAL do stickman-video-director;
- com "start" (segundos): cada frase entra no tempo da cena (o que o motor 3D precisa), acelerada se nao couber.
Saida: voice.wav (48 kHz mono) + narration.wav (copia), words.json (w/s/e do motor 3D + word/start/end do stickman),
captions.json e timings.json.
"""
import asyncio, json, os, re, shutil, subprocess, sys, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
NARRATE = ROOT / "vendor/stickman-video-director/skills/directing-stickman-videos/scripts/edge-tts-narrate.mjs"
SR = 48000


def env():
    """O script original chama `python3` e `sleep`: no Windows eles vem do .venv e do Git."""
    e = dict(os.environ, PYTHONUTF8="1")
    extra = [str(Path(sys.executable).parent), r"C:\Program Files\Git\usr\bin"]
    e["PATH"] = os.pathsep.join(extra[:1] + [e.get("PATH", "")] + extra[1:])
    return e


def save(out, words, captions, dur, extra):
    # beat = numero da frase (a partir de 1) em que a palavra cai: o modelo Trilho (claude-shorts-skills) marca as tomadas assim
    frase = lambda t: 1 + max([i for i, c in enumerate(captions) if c["start"] <= t + 1e-3] or [0])
    words = [{"w": w["word"], "s": w["start"], "e": w["end"], **w, "beat": w.get("beat") or frase(w["start"])} for w in words]
    dump = lambda n, o: (out / n).write_text(json.dumps(o, ensure_ascii=False, indent=1), encoding="utf-8")
    dump("words.json", words)
    dump("captions.json", captions)
    dump("timings.json", {**extra, "duration": dur, "words": words, "captions": captions})
    print(json.dumps({"type": "voice", "output": str(out / "voice.wav"), "duration": dur, "words": len(words)}))


def continuous(spec, out):
    # hifen comum quebraria a contagem de palavras do script original ("guarda-chuva"): usa o hifen nao separavel
    lines = [{**l, "caption": l.get("caption", l["text"]), "text": re.sub(r"(?<=\w)-(?=\w)", "\u2011", l["text"])} for l in spec["lines"]]
    tmp = out / "_roteiro.json"
    tmp.write_text(json.dumps({**spec, "lines": lines}, ensure_ascii=False), encoding="utf-8")
    r = subprocess.run(["node", str(NARRATE), str(tmp), str(out), "--wav"], env=env(), capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit(r.stderr[-1500:])
    t = json.loads((out / "timings.json").read_text(encoding="utf-8"))
    shutil.copyfile(out / "narration.wav", out / "voice.wav")
    for w in t["words"]:
        w["word"] = w["word"].replace("\u2011", "-")
    save(out, t["words"], t["captions"], t["duration"], {k: t[k] for k in ("voice", "rate", "shots") if k in t})


async def say(text, voice, rate, mp3):
    import edge_tts
    words = []
    for attempt in range(5):
        try:
            words.clear()
            with open(mp3, "wb") as f:
                async for c in edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary").stream():
                    if c["type"] == "audio":
                        f.write(c["data"])
                    elif c["type"] == "WordBoundary":
                        words.append((c["text"], c["offset"] / 1e7, c["duration"] / 1e7))
            if words:
                break
        except Exception:
            if attempt == 4:
                raise
        await asyncio.sleep(1.5 * (attempt + 1))
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ar", str(SR), "-ac", "1", "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, np.int16).astype(np.float32)
    a, b = max(0.0, words[0][1] - 0.04), words[-1][1] + words[-1][2] + 0.12  # corta o silencio das pontas
    return x[int(a * SR): int(b * SR)], [(w, s - a, d) for w, s, d in words]


async def timed(spec, out):
    lines, total = spec["lines"], float(spec.get("duration") or 0)
    voice, base = spec.get("voice", "pt-BR-AntonioNeural"), int(re.sub(r"[^\d-]", "", spec.get("rate", "0")) or 0)
    track, words, caps, mp3 = np.zeros(int((total or 600) * SR), np.float32), [], [], str(out / "_linha.mp3")
    end = 0.0
    for i, l in enumerate(lines):
        t0 = float(l["start"])
        room = (float(lines[i + 1]["start"]) if i + 1 < len(lines) else (total or t0 + 60)) - t0 - 0.1
        rate = base
        for _ in range(3):
            x, ws = await say(l["text"], voice, f"{rate:+d}%", mp3)
            if len(x) / SR <= room:
                break
            rate = min(60, int((1 + rate / 100) * (len(x) / SR) / room * 100 - 100) + 3)
        if len(x) / SR > room + 0.1:
            print(json.dumps({"type": "warning", "message": f"Frase {i + 1} nao cabe no tempo da cena: {l['text'][:60]}"}, ensure_ascii=False))
        i0 = int(t0 * SR)
        x = x[: len(track) - i0]
        track[i0: i0 + len(x)] += x
        words += [{"index": len(words) + k, "word": w, "start": round(t0 + s, 3), "end": round(t0 + s + d, 3), "beat": i + 1} for k, (w, s, d) in enumerate(ws)]
        end = t0 + len(x) / SR
        caps.append({"start": round(t0, 3), "end": round(end, 3), "text": l.get("caption", l["text"])})
    os.remove(mp3)
    dur = total or round(end + 0.45, 3)
    with wave.open(str(out / "voice.wav"), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes(np.clip(track[: int(dur * SR)], -32767, 32767).astype(np.int16).tobytes())
    shutil.copyfile(out / "voice.wav", out / "narration.wav")
    save(out, words, caps, dur, {"voice": voice, "rate": spec.get("rate", "+0%")})


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    spec, out = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")), Path(sys.argv[2]).resolve()  # o script original falha com caminho relativo
    out.mkdir(parents=True, exist_ok=True)
    if all("start" in l for l in spec["lines"]):
        asyncio.run(timed(spec, out))
    else:
        continuous(spec, out)
