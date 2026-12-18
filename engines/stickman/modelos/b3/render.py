"""B3 - TV retro. Modelo inicial 16:9: troque a historia e as cenas; figuras, letras e acabamento de tubo sao do kit original.
Regras do estilo: vendor/.../references/b3-television.md e b3-semantic-motion.md. Para 9:16 use o autopilot.mjs original (--style B3 --ratio 9:16)."""
import math, os, sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get("ESTUDIO_STICKMAN") or str(AQUI.parents[1] / "engines/stickman"))
import estudio_kit as e
import b3_crt_engine as k
from PIL import Image, ImageDraw

tm = e.tempos(AQUI)
p = lambda w, n=1, d=0.0: e.palavra(tm, w, n, d)
DUR = tm["duration"] + .8
CORTES = [0.0, p("O") - .1, p("Ele") - .1, p("E") - .1]
BATIDAS = [p("bateu") + j * .28 for j in range(3)]


def cachorro(d, x, y, olhar=0.0, s=1.0):
    """sentado, de perfil para a direita; `olhar` ergue a cabeca"""
    S = lambda a, b: (x + a * s, y + b * s)
    k.draw_round_limb(d, [S(-34, -14), S(-58, -30 - 4 * olhar)], 9 * s)                       # rabo
    k.draw_round_limb(d, [S(-24, -18), S(6, -62)], 40 * s)                                    # tronco
    k.draw_round_limb(d, [S(10, -50), S(14, -5)], 12 * s); k.draw_round_limb(d, [S(-28, -6), S(-4, -5)], 13 * s)
    hx, hy = S(20, -92 - 8 * olhar)
    k.draw_circle(d, hx, hy, 21 * s, fill=k.WHITE); k.draw_round_limb(d, [(hx + 10 * s, hy + 5 * s), (hx + 32 * s, hy + 6 * s)], 15 * s)
    k.draw_round_limb(d, [(hx - 12 * s, hy - 10 * s), (hx - 20 * s, hy + 18 * s)], 12 * s, fill=k.MID)


def porta(d, x, y, w, h, tremor=0.0, luz=0.0):
    k.draw_rrect(d, x - 10, y - 10, w + 20, h + 10, r=4, fill=k.DARK_SLATE)
    k.draw_rrect(d, x + tremor, y, w, h, r=3, fill=(24, 30, 38), outline=k.WHITE, width=3)
    for yy in (y + 24, y + h / 2 + 8):
        k.draw_rrect(d, x + 20 + tremor, yy, w - 40, h / 2 - 46, r=3, outline=k.SLATE, width=2)
    k.draw_circle(d, x + w - 20 + tremor, y + h * .53, 7, fill=k.MID)
    if luz > 0:
        k.draw_rrect(d, x + 4, y + h - 3, w - 8, 5, r=2, fill=tuple(int(c * luz) for c in k.RED))


def cena(d, t):
    n = max(i for i, c in enumerate(CORTES) if t >= c)
    batida = max([0] + [math.exp(-(t - b) * 14) for b in BATIDAS if t >= b])
    if n == 0:                                                     # quarto, relogio
        k.draw_line(d, 90, 560, 1190, 560, fill=k.SLATE, width=3); k.draw_night_window(d, 860, 190, 190, 180)
        k.draw_rrect(d, 170, 470, 420, 70, r=16, fill=k.MID); k.draw_rrect(d, 180, 425, 110, 50, r=20, fill=k.WHITE); k.draw_circle(d, 250, 418, 34, fill=k.WHITE)
        k.draw_text(d, "03:00", 660, 300, size=84, fill=k.RED if int(t * 2) % 2 == 0 else k.RED_DIM)
    elif n == 1:                                                   # cachorro sentado, orelha em pe
        k.draw_line(d, 90, 560, 1190, 560, fill=k.SLATE, width=3); cachorro(d, 560, 556, min(1, (t - CORTES[1]) * 1.5), 2.1)
    elif n == 2:                                                   # plano aberto: cachorro x porta
        k.draw_line(d, 90, 560, 1190, 560, fill=k.SLATE, width=3); porta(d, 820, 220, 190, 340, luz=min(1, max(0, t - p("porta") + .3) * 2)); cachorro(d, 400, 556, 1, 1.3)
    else:                                                          # close na porta batendo
        porta(d, 470, 110, 340, 470, tremor=7 * batida, luz=1)
        for r in (1, 2, 3):
            if batida > .15: k.draw_circle(d, 640, 330, 70 + 46 * r * (1.1 - batida), outline=tuple(int(c * batida) for c in k.RED), width=4)


def quadro(t, i):
    im = Image.new("RGB", (k.SW, k.SH), k.BG); d = ImageDraw.Draw(im)
    cena(d, t)
    if (txt := e.legenda(tm, t)):
        k.draw_text(d, txt.upper(), 640, 646, size=27)
    corte = min([abs(i - round(c * 30)) for c in CORTES[1:]] + [99])
    return k.apply_crt_finish(im, 4 if corte == 0 else -2 if corte == 1 else 0)


if __name__ == "__main__":
    e.filme(quadro, tamanho=(k.W, k.H), duracao=DUR, voz=AQUI / "voz/narration.wav", ambiente="shop_drone", ganho_ambiente=.055,
            efeitos=[{"time": c, "sfx": "metal_click", "gain": .2} for c in CORTES[1:]] + [{"time": b, "sfx": "impact_light", "gain": .7} for b in BATIDAS])
