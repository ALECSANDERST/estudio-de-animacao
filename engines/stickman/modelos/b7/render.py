"""B7 - Teatro de pixel. Modelo inicial: troque a historia e a cena; sprites, ator e legenda sao do kit original.
Regras do estilo: vendor/.../references/b7-pixel-theater.md e b7-native-portrait.md (tudo em pixel inteiro, sem suavizar)."""
import os, sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get("ESTUDIO_STICKMAN") or str(AQUI.parents[1] / "engines/stickman"))
import estudio_kit as e
p7 = e.acentos_b7()
import b7_pure_pixel_kit as k
from PIL import Image, ImageDraw

RETRATO = os.environ.get("ESTUDIO_FORMATO", "9:16") == "9:16"
BW, BH = (180, 320) if RETRATO else (320, 180)
ESC, CHAO = 6, (236 if RETRATO else 138)
tm = e.tempos(AQUI)
p = lambda w, n=1, d=0.0: e.palavra(tm, w, n, d)
DUR = tm["duration"] + .8
PISCA, LEVANTA, ABERTA = p("piscou"), p("levantou"), p("aberta")
X0, X1 = (70, 118) if RETRATO else (96, 206)          # de onde o personagem sai e onde para
JX = (112 if RETRATO else 216)                        # janela


def quadro(t, i):
    im = Image.new("RGB", (BW, BH), "#1b1a2b"); d = ImageDraw.Draw(im)
    acesa = not (PISCA <= t < PISCA + .9 and int((t - PISCA) * 9) % 2 == 0)
    tom = ("#343248", "#43405a", "#262538") if acesa else ("#1c1b2a", "#232234", "#151420")
    k.draw_speckled_wall(im, 0, 0, BW, CHAO, *tom)
    k.draw_stone_tiles(im, CHAO, BH, "#232234" if acesa else "#171624", "#37354e" if acesa else "#232234")
    # janela: fecha -> abre na palavra "aberta"; a cortina balanca depois
    jy, ab = CHAO - 92, e_suave((t - ABERTA + .25) / .35)
    d.rectangle([JX, jy, JX + 44, jy + 46], fill="#0c1230", outline="#cfc0a2")
    for sx, sy in ((6, 8), (15, 20), (31, 9), (37, 27), (24, 34)):
        d.point((JX + sx, jy + sy), fill="#e8e4d0")
    d.rectangle([JX + 30, jy + 5, JX + 35, jy + 10], fill="#e8e4d0")
    folha = round(21 * (1 - ab))
    if folha > 1:
        for x in (JX + 1, JX + 43 - folha):
            d.rectangle([x, jy + 1, x + folha, jy + 45], fill="#4e5d6c", outline="#cfc0a2")
    bal = round(3 * __import__("math").sin(t * 5)) if ab > .9 else 0
    for x, s in ((JX - 7, 1), (JX + 45, -1)):
        d.polygon([(x, jy - 4), (x + 6, jy - 4), (x + 6 + s * bal, jy + 52), (x + s * bal, jy + 52)], fill="#8a3f46")
    k.draw_pixel_lamp_nightstand(im, 8, CHAO + 2)
    if not acesa:
        d.rectangle([8, CHAO - 44, 34, CHAO - 22], fill="#2a2940")
    u = e_suave((t - LEVANTA) / 1.5)
    x = X0 + (X1 - X0) * u
    andando = 0 < u < 1
    susto = t > ABERTA
    k.draw_hero(im, x, CHAO + 8, walk_t=(x - X0) * .42 if andando else None, mode="idle", look=1,
                expr="shock" if susto else "neutral", blink=(t % 2.6) > 2.45, satchel=False)
    ap = e_suave((t - ABERTA) / .5)  # camera: recorte inteiro, sem suavizar; aproxima da janela no susto
    z = (1.3 if RETRATO else 1) + .5 * ap
    if z > 1:
        cw, ch = round(BW / z), round(BH / z)
        foco = (x + 22) * (1 - ap) + (JX + 4) * ap
        x0, y0 = min(BW - cw, max(0, round(foco - cw / 2))), min(BH - ch, max(0, round(CHAO - 34 - ch / 2)))
        im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize((BW, BH), Image.Resampling.NEAREST)
    if (txt := e.legenda(tm, t)):
        linhas = quebra(txt.upper().rstrip("."), BW - 30)
        for n, l in enumerate(linhas):
            p7.draw_caption(im, l, y=BH - (58 if RETRATO else 15) + n * 13 - (0 if RETRATO else (len(linhas) - 1) * 11), margin=8)
    return p7.upscale(im, ESC)


def e_suave(u):
    u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)


def quebra(txt, larg):
    out, cur = [], ""
    for w in txt.split():
        if cur and p7.text_size(cur + " " + w)[0] > larg:
            out.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    return out + [cur]


if __name__ == "__main__":
    e.filme(quadro, tamanho=(BW * ESC, BH * ESC), duracao=DUR, fps=30, voz=AQUI / "voz/narration.wav", ambiente="rain_loop", ganho_ambiente=.05,
            efeitos=[{"time": PISCA, "sfx": "click", "gain": .3}, {"time": PISCA + .35, "sfx": "click", "gain": .25}]
            + [{"time": LEVANTA + .25 + j * .33, "sfx": "footstep", "gain": .22} for j in range(4)]
            + [{"time": ABERTA - .25, "sfx": "creak", "gain": .4}])
