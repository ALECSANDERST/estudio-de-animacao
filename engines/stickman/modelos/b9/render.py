"""B9 - Lousa (Whiteboard). Modelo inicial: troque a historia, os desenhos e os tempos; a caneta e a legenda sao do kit original.
Regras do estilo: vendor/.../references/b9-live-sketch.md (uma caneta por vez; o mouse so edita com a caneta parada)."""
import os, sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get("ESTUDIO_STICKMAN") or str(AQUI.parents[1] / "engines/stickman"))
import estudio_kit as e
k = e.acentos_b9()
from PIL import Image, ImageDraw

RETRATO = os.environ.get("ESTUDIO_FORMATO", "9:16") == "9:16"
BW, BH = (720, 1280) if RETRATO else (1280, 720)      # lousa em unidades de desenho
SAIDA, SS = (1080, 1920) if RETRATO else (1920, 1080), 3
CX, CY = BW / 2, BH * (.43 if RETRATO else .46)
tm = e.tempos(AQUI)
p = lambda w, n=1, d=0.0: e.palavra(tm, w, n, d)

# ---------------------------------------------------------------- tracos: cada um comeca na palavra falada
tracos = []
caneta = k.SerialPen(tracos, 1, max(.1, p("Um") - .1))
ox, oy, L = (CX - 150, CY - 60, 300) if RETRATO else (CX + 20, CY - 130, 300)   # o "problema"
bx, by = (CX, CY + 250) if RETRATO else (CX - 330, CY + 10)                      # cabeca do boneco
caneta.add_path("caixa", [(ox, oy), (ox + L, oy), (ox + L, oy + 200), (ox, oy + 200), (ox, oy)], .55)
caneta.add_label("titulo", "problema", ox + 78, oy - 52, 34, .45)
caneta.add_path("cabeca", k.make_circle(bx, by, 34), .28)
caneta.add_path("corpo", [(bx, by + 36), (bx, by + 118)], .12)
caneta.add_path("perna1", [(bx, by + 118), (bx - 24, by + 186)], .09); caneta.add_path("perna2", [(bx, by + 118), (bx + 24, by + 186)], .09)
caneta.add_path("braco1", [(bx, by + 62), (bx - 40, by + 96)], .08); caneta.add_path("braco2", [(bx, by + 62), (bx + 42, by + 90)], .08)
caneta.add_path("olho1", [(bx - 12, by - 6), (bx - 12, by + 4)], .04, role="detail"); caneta.add_path("olho2", [(bx + 10, by - 6), (bx + 10, by + 4)], .04, role="detail")
caneta.add_path("boca", k.arc_pts(bx, by + 20, 9, 7, 200, 340), .07, role="detail")
caneta.advance_to(p("divida") or caneta.t)
for i in (1, 2):
    caneta.add_path(f"corte{i}", [(ox + L * i / 3, oy - 14), (ox + L * i / 3, oy + 214)], .2, color=k.RED)
caneta.advance_to(p("três"))
for i in range(3):
    caneta.add_label(f"n{i + 1}", str(i + 1), ox + L * i / 3 + 38, oy + 78, 46, .16)
caneta.advance_to(p("Pronto"))
FIM_ARRASTE = p("perto") + .35
ddx, ddy = (-205 + 150, 225) if RETRATO else (-230, 60)                         # destino do 1o pedaco, ao lado do boneco
caneta.add_path("sorriso", k.arc_pts(bx, by + 8, 11, 9, 20, 160), .1, role="detail")
caneta.add_path("certo", [(ox + ddx + 24, oy + ddy + 100), (ox + ddx + 46, oy + ddy + 128), (ox + ddx + 88, oy + ddy + 62)], .3, color=k.RED)
PEDACO = (ox, oy, L / 3, 200)


def quadro(t, i):
    im = Image.new("RGB", (BW * SS, BH * SS), k.CANVAS_BG); d = ImageDraw.Draw(im)
    u = k.ease_in_out((t - p("Puxe") - .2) / max(.2, FIM_ARRASTE - p("Puxe") - .2))
    dx, dy = ddx * u, ddy * u
    if u > 0:  # caixa cortada: o pedaco 1 anda, o 2 e o 3 ficam
        for a, b, mx, my in ((0, 1, dx, dy), (1, 3, 0, 0)):
            x0, x1 = ox + L * a / 3 + mx, ox + L * b / 3 + mx
            d.line([(x * SS, y * SS) for x, y in ((x0, oy + my), (x1, oy + my), (x1, oy + 200 + my), (x0, oy + 200 + my), (x0, oy + my))],
                   fill=k.INK, width=round(4.85 * SS), joint="curve")
    for s in tracos:
        if s["gid"] == "boca" and t >= p("Pronto"):  # a boca triste sai e o sorriso e desenhado no lugar
            continue
        if u > 0 and s["gid"] in ("caixa", "corte1"):
            continue
        k.draw_stroke(d, s, t, (dx, dy) if s["gid"] == "n1" else (0, 0), SS)
    if 0 < u and t < FIM_ARRASTE + .25:  # selecao + mouse, com a caneta parada
        x, y, w, h = PEDACO
        k.draw_handles(d, (x + dx - 8, y + dy - 8, w + 16, h + 16), SS)
        k.draw_cursor(d, x + dx + w * .6, y + dy + h * .55, "arrow", SS)
    im = im.resize(SAIDA, Image.Resampling.LANCZOS)
    if (txt := e.legenda(tm, t)):
        k.paint_b9_caption(im, txt)
    return im


if __name__ == "__main__":
    e.filme(quadro, tamanho=SAIDA, duracao=tm["duration"] + .6, voz=AQUI / "voz/narration.wav",
            efeitos=[{"time": p("divida"), "sfx": "chop", "gain": .2}, {"time": p("Puxe") + .2, "sfx": "swish", "gain": .16},
                     {"time": FIM_ARRASTE, "sfx": "drop", "gain": .3}, {"time": p("Pronto") + .2, "sfx": "confirm", "gain": .2}])
