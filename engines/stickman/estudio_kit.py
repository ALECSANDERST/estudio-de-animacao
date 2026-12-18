"""Cola entre um projeto do estudio e os kits ORIGINAIS do stickman-video-director (importados de vendor/, sem copia).

Um render.py de projeto define `quadro(t, i) -> PIL.Image` e chama `filme(quadro, ...)`. Argumentos aceitos:
  --out video.mp4            filme completo      --ate 5        so os primeiros 5 s (previa)
  --quadros 1.0,2.5 --out p_ imagens p_1.0.jpg   (conferencia rapida)
"""
import argparse, json, os, subprocess, sys, unicodedata
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKILL = ROOT / "vendor/stickman-video-director/skills/directing-stickman-videos"
sys.path.insert(0, str(SKILL / "scripts"))


def diz(**o):
    print(json.dumps(o, ensure_ascii=False), flush=True)  # uma linha JSON por evento: a interface le daqui


# ---------------------------------------------------------------- acentos (os alfabetos originais so tem ingles)
def _partes(ch):
    d = unicodedata.normalize("NFD", ch)
    return d[0], d[1:]


def acentos_b9():
    """Completa o alfabeto da caneta (legendas e rotulos) com acentos, cedilha e til."""
    import b9_sketch_kit as k
    marcas = {"́": [[(.38, -.02), (.56, -.2)]], "̀": [[(.2, -.2), (.38, -.02)]], "̂": [[(.18, -.02), (.36, -.2), (.54, -.02)]],
              "̃": [[(.14, -.06), (.26, -.16), (.42, -.06), (.56, -.16)]], "̈": [[(.2, -.1), (.22, -.1)], [(.48, -.1), (.5, -.1)]],
              "̧": [[(.4, 1.0), (.46, 1.12), (.3, 1.2)]], "̊": [[(.3, -.05), (.36, -.2), (.46, -.05), (.3, -.05)]],
              "̨": [[(.5, 1.0), (.42, 1.14), (.56, 1.2)]], "̇": [[(.34, -.1), (.36, -.1)]]}

    def desloca(ch, base, tracos):
        """acento sobe nas maiusculas e desce sobre as minusculas (altura-x ~0.34)"""
        dy = -.04 if base.isupper() else .26
        return [[(x, y + (0 if y > .8 else dy)) for x, y in t] for t in tracos]

    original, glifo = k._letters, k.build_rounded_glyph
    letras = dict(original())

    class Alfabeto(dict):
        def __contains__(self, ch):
            return dict.__contains__(self, ch) or self._faz(ch)

        def _faz(self, ch):
            base, ms = _partes(ch)
            if not ms or not dict.__contains__(self, base) or any(m not in marcas for m in ms):
                return False
            tr, adv = self[base]
            if base in "ij":
                tr = [t for t in tr if max(y for _, y in t) > .3]  # tira o pingo antes de acentuar
            self[ch] = (list(tr) + [t for m in ms for t in desloca(ch, base, marcas[m])], adv)
            return True

    alfa = Alfabeto(letras)
    k._letters = lambda: alfa

    def glifo_acentuado(ch):
        base, ms = _partes(ch)
        if not ms or any(m not in marcas for m in ms):
            return glifo(ch)
        adv, tr = glifo(base)
        if base in "ij":
            tr = [t for t in tr if max(y for _, y in t) > .3]
        return adv, list(tr) + [t for m in ms for t in desloca(ch, base, marcas[m])]
    k.build_rounded_glyph = glifo_acentuado
    return k


def acentos_b7():
    """Completa o alfabeto de pixel: acento em cima da letra de 7 linhas."""
    import b7_pixel_primitives as p
    topo = {"́": ["00010", "00100"], "̀": ["01000", "00100"], "̂": ["00100", "01010"], "̃": ["01101", "10010"],
            "̈": ["01010", "00000"], "̊": ["00100", "00100"], "̇": ["00100", "00000"]}
    g = p.GLYPHS
    for ch in "ÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÑĆŃŚŹŻÇĄĘ":
        base, ms = _partes(ch)
        linhas, larg = g[base], len(g[base][0])
        if ms in ("̧", "̨"):
            g[ch] = ["0" * larg] * 2 + linhas + [("00100" if ms == "̧" else "00010")[:larg].ljust(larg, "0"), ("01100" if ms == "̧" else "00011")[:larg].ljust(larg, "0")]
        else:
            m = [l if larg == 5 else l[1:1 + larg].ljust(larg, "0") for l in topo[ms]]
            g[ch] = m + linhas
    rotulo = p.draw_label

    def alinhado(draw, xy, value, color=p.CREAM, scale=1, shadow=True, glyphs=None):
        """letras acentuadas sao 2 linhas mais altas: sobe so elas para a base ficar alinhada"""
        x, y = xy
        for ch in (p._text(value, glyphs or g)):
            alto = _partes(ch)[1] != ""
            rotulo(draw, (x, y - (2 * scale if alto else 0)), ch, color, scale, shadow, glyphs)
            x += (len((glyphs or g)[ch][0]) + 1) * scale
    p.draw_label = alinhado
    return p


# ---------------------------------------------------------------- tempos da narracao
def tempos(pasta):
    f = Path(pasta) / "voz" / "timings.json"
    if not f.exists():
        sys.exit("Falta a narracao: rode primeiro  node estudio.mjs voz <projeto>")
    return json.loads(f.read_text(encoding="utf-8"))


def palavra(tm, texto, n=1, padrao=0.0):
    """segundo em que a n-esima ocorrencia de `texto` e falada (para a cena reagir na palavra certa)"""
    limpa = lambda s: "".join(c for c in s.lower() if c.isalnum())
    alvo = limpa(texto)
    for w in tm["words"]:
        if limpa(w["word"]) == alvo:
            n -= 1
            if n == 0:
                return w["start"]
    return padrao


def legenda(tm, t):
    return next((c["text"] for c in tm["captions"] if c["start"] <= t <= c["end"]), "")


# ---------------------------------------------------------------- filme
_fn = None


def _um(args):
    fn, t, i = args
    im = fn(t, i)
    return im if isinstance(im, (bytes, bytearray)) else im.convert("RGB").tobytes()


def _creditos(musica, destino):
    """As musicas do acervo sao CC BY: o credito e obrigatorio e sai pronto ao lado do video."""
    cat = json.loads((SKILL / "assets/b-audio-library/catalog.json").read_text(encoding="utf-8"))
    item = next((a for a in cat.get("assets", []) if Path(str(a.get("path") or a.get("file") or "")).stem == Path(musica).stem), None)
    achado = item and item.get("license", {}).get("attribution")
    destino.with_suffix(".creditos.txt").write_text(
        (achado if isinstance(achado, str) else json.dumps(item, ensure_ascii=False, indent=1) if item else f"Musica: {musica} (ver CREDITS.md do acervo)") + "\n", encoding="utf-8")


def filme(quadro, *, tamanho, duracao, fps=30, voz=None, musica=None, ganho_musica=0.08, ambiente=None, ganho_ambiente=0.05, efeitos=()):
    """tamanho=(largura, altura) do quadro devolvido; efeitos=[{"time": s, "sfx": nome, "gain": .28}] (nomes em b-audio-mixer.mjs)."""
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True); ap.add_argument("--ate", type=float); ap.add_argument("--quadros")
    a = ap.parse_args()
    out = Path(a.out).resolve(); out.parent.mkdir(parents=True, exist_ok=True)
    if a.quadros:
        from PIL import Image
        for s in a.quadros.split(","):
            t = float(s); arq = f"{out}{s}.jpg"
            Image.frombytes("RGB", tamanho, bytes(_um((quadro, t, round(t * fps))))).save(arq, quality=90)
            diz(type="still", time=t, output=arq)
        return
    dur = min(duracao, a.ate) if a.ate else duracao
    n, mudo = round(dur * fps), out.with_suffix(".mudo.mp4")
    ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % tamanho, "-r", str(fps), "-i", "-",
                           "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p", str(mudo)], stdin=subprocess.PIPE)
    feito, ultimo = 0, -1
    with ProcessPoolExecutor(max(2, min(12, (os.cpu_count() or 4) - 2))) as pool:
        for ini in range(0, n, 240):  # em lotes, para a memoria nao crescer
            for b in pool.map(_um, [(quadro, i / fps, i) for i in range(ini, min(n, ini + 240))], chunksize=6):
                ff.stdin.write(b); feito += 1
                pct = int(feito * 95 / n)
                if pct != ultimo:
                    ultimo = pct; diz(type="progress", percent=pct)
    ff.stdin.close()
    if ff.wait():
        sys.exit("ffmpeg falhou ao gravar o video")
    if not voz:  # mixador original exige uma voz: usa silencio
        voz = out.with_suffix(".silencio.wav")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", str(dur), str(voz)], check=True)
    mix = out.with_suffix(".mix.wav")
    spec = dict(voicePath=str(voz), duration=float(dur), bgm=musica, bgmGain=ganho_musica, ambience=ambiente, ambienceGain=ganho_ambiente,
                cues=[e for e in efeitos if e["time"] < dur], outputAudioPath=str(mix))
    js = (f"import {{mixSoundtrack,muxVideoAndAudio}} from {json.dumps((SKILL / 'scripts/b-audio-mixer.mjs').as_uri())};"
          "const [,v,m,o]=process.argv;if(v)muxVideoAndAudio(v,m,o);else mixSoundtrack(%s);" % json.dumps(spec))
    node = ["node", "--input-type=module", "-e", js]
    subprocess.run(node, check=True)
    nivel = out.with_suffix(".nivel.wav")  # volume final -15 LUFS, o mesmo alvo do motor 3D
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(mix), "-af", "loudnorm=I=-15:TP=-1.2:LRA=9", "-ar", "48000", str(nivel)], check=True)
    subprocess.run([*node, str(mudo), str(nivel), str(out)], check=True)
    for f in (mudo, mix, nivel, out.with_suffix(".silencio.wav")):
        f.unlink(missing_ok=True)
    if musica:
        _creditos(musica, out)
    diz(type="done", output=str(out))
