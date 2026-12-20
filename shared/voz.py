"""Narracao unica para os motores: edge-tts (gratis, sem chave) ou Fish Audio (voz "fish:<codigo>", chave nas Configuracoes).

  python shared/voz.py roteiro.json pasta_de_saida

roteiro.json: {"voice": "pt-BR-AntonioNeural", "rate": "+0%", "lines": [{"text": "...", "start": 4.4}, ...]}
- sem "start": fala continua, gerada pelo edge-tts-narrate.mjs ORIGINAL do stickman-video-director;
- com "start" (segundos): cada frase entra no tempo da cena (o que o motor 3D precisa), acelerada se nao couber.
Fish Audio: a chave e o modelo chegam pelas variaveis FISH_API_KEY e FISH_MODELO (o estudio passa). Cada frase gerada fica
guardada em .cache/fish, entao gerar a voz de novo sem mudar o texto nao gasta saldo. O Fish nao informa o tempo de cada
palavra: ele e estimado pelo tamanho das palavras dentro da frase (a frase em si fica no tempo exato).
Saida: voice.wav (48 kHz mono) + narration.wav (copia), words.json (w/s/e do motor 3D + word/start/end do stickman),
captions.json e timings.json.
"""
import asyncio, hashlib, json, os, re, shutil, subprocess, sys, time, urllib.error, urllib.request, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
NARRATE = ROOT / "vendor/stickman-video-director/skills/directing-stickman-videos/scripts/edge-tts-narrate.mjs"
SR = 48000


def env():
    """O script original chama `python3` e `sleep`: no Windows eles vem do .venv e do Git."""
    e = dict(os.environ, PYTHONUTF8="1")
    extra = [str(Path(sys.executable).parent)] + ([r"C:\Program Files\Git\usr\bin"] if os.name == "nt" else [])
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


def fish_mp3(text, ref, speed, mp3):
    """uma frase no Fish Audio (com cache: o mesmo texto, voz, modelo e velocidade nao e cobrado de novo)"""
    key, model = os.environ.get("FISH_API_KEY", "").strip(), os.environ.get("FISH_MODELO") or "drama-3"
    if not key:
        sys.exit("Esta voz é do Fish Audio, mas não há chave cadastrada. No Estúdio, abra Configurações e cadastre a chave do Fish Audio.")
    cache = ROOT / ".cache/fish" / (hashlib.sha1(f"{model}|{ref}|{speed:.3f}|{text}".encode()).hexdigest() + ".mp3")
    if cache.exists():
        return shutil.copyfile(cache, mp3)
    body = json.dumps({"text": text, "reference_id": ref, "format": "mp3", "mp3_bitrate": 192, "sample_rate": 44100, "latency": "normal",
                       "normalize": True, "temperature": 0.7, "top_p": 0.7, "prosody": {"speed": speed, "volume": 0, "normalize_loudness": True}}).encode()
    wait = 4
    for attempt in range(1, 7):
        req = urllib.request.Request("https://api.fish.audio/v1/tts", data=body, method="POST", headers={
            "Authorization": "Bearer " + key, "Content-Type": "application/json", "model": model, "User-Agent": "estudio-de-animacao"})
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                data = r.read()
            if len(data) < 1000:
                raise RuntimeError("o Fish Audio devolveu um áudio vazio")
            cache.parent.mkdir(parents=True, exist_ok=True)
            cache.write_bytes(data)
            return shutil.copyfile(cache, mp3)
        except urllib.error.HTTPError as e:
            if e.code == 402:
                sys.exit("O saldo do Fish Audio acabou. Coloque crédito em fish.audio ou escolha uma voz grátis.")
            if e.code in (401, 403):
                sys.exit("O Fish Audio recusou a chave cadastrada. Confira a chave em Configurações.")
            if e.code == 404:
                sys.exit("Essa voz não existe mais no Fish Audio. Escolha outra voz.")
            if e.code not in (429, 500, 502, 503, 504) or attempt == 6:
                sys.exit(f"O Fish Audio respondeu com erro {e.code}: {e.read().decode('utf-8', 'replace')[:200]}")
        except (urllib.error.URLError, TimeoutError, RuntimeError) as e:
            if attempt == 6:
                sys.exit(f"O Fish Audio não respondeu: {e}")
        time.sleep(wait)
        wait = min(wait * 2, 60)


def spread(text, dur):
    """tempo estimado de cada palavra numa frase de `dur` segundos: palavras longas e pausas de pontuacao pesam mais"""
    toks = text.split()
    size = [len(re.sub(r"\W", "", t)) + 1.5 for t in toks]
    pause = [0 if i == len(toks) - 1 else 4.0 if re.search(r"[.!?…]$", t) else 2.5 if re.search(r"[,;:—–]$", t) else 0 for i, t in enumerate(toks)]
    unit, t, words = dur / max(1e-6, sum(size) + sum(pause)), 0.0, []
    for w, a, p in zip(toks, size, pause):
        words.append((w, t, a * unit * 0.92))
        t += (a + p) * unit
    return words


def say_fish(text, ref, rate, mp3):
    fish_mp3(text, ref, max(0.5, min(2.0, 1 + int(re.sub(r"[^\d-]", "", rate) or 0) / 100)), mp3)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ar", str(SR), "-ac", "1", "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, np.int16).astype(np.float32)
    loud = np.flatnonzero(np.abs(x) > max(300.0, np.abs(x).max() * 0.03))  # corta o silencio das pontas
    if len(loud):
        x = x[max(0, loud[0] - int(0.03 * SR)): loud[-1] + int(0.1 * SR)]
    return x, spread(text, len(x) / SR)


async def say(text, voice, rate, mp3):
    if voice.startswith("fish:"):
        return say_fish(text, voice[5:], rate, mp3)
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


async def continuous_fish(spec, out):
    """fala continua com o Fish Audio: uma frase por pedido, emendadas com uma pausa curta (mesmos arquivos do script original)"""
    voice, rate, lines = spec["voice"], spec.get("rate", "+0%"), spec["lines"]
    lead, tail, gap, mp3 = float(spec.get("leadSec", 0.2)), float(spec.get("tailSec", 0.45)), 0.3, str(out / "_linha.mp3")
    parts, words, caps, t = [], [], [], lead
    for i, l in enumerate(lines):
        x, ws = await say(l["text"], voice, rate, mp3)
        words += [{"index": len(words) + k, "word": w, "start": round(t + s, 3), "end": round(t + s + d, 3), "beat": i + 1} for k, (w, s, d) in enumerate(ws)]
        end = t + len(x) / SR
        caps.append({"start": round(t, 3), "end": round(end + (gap / 2 if i + 1 < len(lines) else 0.18), 3), "text": l.get("caption", l["text"]), "shot": int(l.get("shot", i + 1))})
        parts.append((t, x))
        t = end + gap
    os.remove(mp3)
    dur = round(t - gap + tail, 3)
    track = np.zeros(int(dur * SR) + 1, np.float32)
    for t0, x in parts:
        i0 = int(t0 * SR)
        track[i0: i0 + len(x)] += x[: len(track) - i0]
    with wave.open(str(out / "voice.wav"), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes(np.clip(track, -32767, 32767).astype(np.int16).tobytes())
    shutil.copyfile(out / "voice.wav", out / "narration.wav")
    bounds = {}
    for c in caps:
        b = bounds.setdefault(c["shot"], {"shot": c["shot"], "start": c["start"], "end": c["end"]})
        b["end"] = c["end"]
    ordered = sorted(bounds.values(), key=lambda b: b["shot"])
    shots = [{"shot": b["shot"], "start": 0 if k == 0 else round((ordered[k - 1]["end"] + b["start"]) / 2, 3),
              "end": dur if k == len(ordered) - 1 else round((b["end"] + ordered[k + 1]["start"]) / 2, 3)} for k, b in enumerate(ordered)]
    save(out, words, caps, dur, {"voice": voice, "rate": rate, "shots": shots})


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    spec, out = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")), Path(sys.argv[2]).resolve()  # o script original falha com caminho relativo
    out.mkdir(parents=True, exist_ok=True)
    if all("start" in l for l in spec["lines"]):
        asyncio.run(timed(spec, out))
    elif str(spec.get("voice", "")).startswith("fish:"):
        asyncio.run(continuous_fish(spec, out))
    else:
        continuous(spec, out)
