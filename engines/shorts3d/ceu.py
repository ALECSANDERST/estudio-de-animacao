"""Ceu proprio para os modelos realistas (Patio realista e Diorama), feito aqui sem baixar nada.

  python engines/shorts3d/ceu.py <pasta_de_saida> [--sol-alt 32] [--sol-az 40] [--nuvens 0.55] [--seed 7]

Os modelos originais (claude-shorts-skills, court/diorama) iluminam a cena com uma foto HDR de ceu da Poly Haven (CC0)
que nao vem no repositorio. Este script gera o par que o world.ts carrega:
- ceu.hdr: panorama 1024x512 em Radiance RGBE (luz da cena: ceu, sol e chao);
- ceu.jpg: a metade de cima ja tonalizada (fundo visivel), topo = zenite, base = horizonte.
"""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser(description="Gera ceu.hdr + ceu.jpg para os modelos realistas do Estudio")
parser.add_argument("saida", help="pasta de saida")
parser.add_argument("--sol-alt", type=float, default=32.0, help="altura do sol em graus (padrao: %(default)s)")
parser.add_argument("--sol-az", type=float, default=40.0, help="direcao do sol em graus (padrao: %(default)s)")
parser.add_argument("--nuvens", type=float, default=0.55, help="quantidade de nuvens 0..1 (padrao: %(default)s)")
parser.add_argument("--seed", type=int, default=7, help="semente das nuvens (padrao: %(default)s)")
a = parser.parse_args()

import numpy as np
from PIL import Image

rng = np.random.default_rng(a.seed)


def ruido(h, w, oitavas=6):
    """fbm periodico na horizontal (o panorama fecha a volta sem emenda)"""
    tot, amp, norm = np.zeros((h, w)), 1.0, 0.0
    for o in range(oitavas):
        gh, gw = 3 + 3 * 2 ** o, 10 * 2 ** o
        g = rng.random((gh, gw))
        g = np.concatenate([g, g[:, :1]], axis=1)  # periodico em x
        ys, xs = np.linspace(0, gh - 1, h), np.linspace(0, gw, w, endpoint=False)
        y0, x0 = np.floor(ys).astype(int), np.floor(xs).astype(int)
        y1, x1 = np.minimum(y0 + 1, gh - 1), x0 + 1
        fy, fx = (ys - y0)[:, None], (xs - x0)[None, :]
        fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        v = (g[y0][:, x0] * (1 - fx) + g[y0][:, x1] * fx) * (1 - fy) + (g[y1][:, x0] * (1 - fx) + g[y1][:, x1] * fx) * fy
        tot += amp * v; norm += amp; amp *= 0.55
    return tot / norm


def panorama(W, H):
    el = (0.5 - (np.arange(H) + 0.5) / H) * np.pi            # +90 no topo, -90 embaixo
    az = ((np.arange(W) + 0.5) / W) * 2 * np.pi - np.pi
    EL, AZ = np.meshgrid(el, az, indexing="ij")
    d = np.stack([np.cos(EL) * np.cos(AZ), np.sin(EL), np.cos(EL) * np.sin(AZ)], -1)
    sa, sz = np.radians(a.sol_alt), np.radians(a.sol_az)
    sol = np.array([np.cos(sa) * np.cos(sz), np.sin(sa), np.cos(sa) * np.sin(sz)])
    cosg = np.clip(d @ sol, -1, 1)
    up = np.clip(np.sin(EL), 0, 1)[..., None]
    zen, hor = np.array([0.16, 0.34, 0.86]), np.array([0.78, 0.86, 0.98])
    ceu = hor + (zen - hor) * up ** 0.45                        # gradiente do horizonte ao zenite
    ceu = ceu * (0.9 + 0.5 * np.clip(cosg, 0, 1)[..., None] ** 6)  # ceu mais claro em volta do sol
    n = ruido(H, W)
    cob = np.clip((n - (0.66 - 0.2 * a.nuvens)) * 4.0, 0, 1) ** 1.3 * np.clip(np.sin(EL) * 6, 0, 1)
    sombra = 0.75 + 0.45 * np.clip(cosg, 0, 1)                  # nuvens douradas do lado do sol
    nuvem = np.array([1.0, 0.97, 0.92])[None, None] * (0.95 * sombra)[..., None]
    c = ceu * (1 - cob[..., None]) + nuvem * cob[..., None]
    halo = np.clip(cosg, 0, 1) ** 220 * 6 + np.clip(cosg, 0, 1) ** 2000 * 60  # disco e brilho do sol
    c = c + halo[..., None] * np.array([1.0, 0.93, 0.8]) * (1 - 0.8 * cob[..., None])
    chao = np.array([0.20, 0.19, 0.14]) * (0.55 + 0.25 * ruido(H, W, 4)[..., None])
    baixo = (EL < 0)[..., None]
    return np.where(baixo, chao, c).astype(np.float32)


def rgbe(img):
    m = img.max(-1)
    mant, ex = np.frexp(m)
    s = np.where(m > 1e-32, mant * 256.0 / np.maximum(m, 1e-32), 0)
    out = np.zeros(img.shape[:2] + (4,), np.uint8)
    out[..., :3] = np.clip(img * s[..., None], 0, 255).astype(np.uint8)
    out[..., 3] = np.where(m > 1e-32, ex + 128, 0).astype(np.uint8)
    return out


saida = Path(a.saida); saida.mkdir(parents=True, exist_ok=True)
W, H = 1024, 512
pan = panorama(W, H)
cab = f"#?RADIANCE\n# ceu gerado por engines/shorts3d/ceu.py\nFORMAT=32-bit_rle_rgbe\n\n-Y {H} +X {W}\n".encode()
(saida / "ceu.hdr").write_bytes(cab + rgbe(pan).tobytes())  # sem RLE: o RGBELoader do three le direto

# fundo visivel: so a metade de cima, em resolucao maior, curva filmica suave como o hdr_sky.py original
W2, H2 = 4096, 1024
alto = panorama(W2, H2 * 2)[:H2]
x = alto * 1.05
x = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14)
img = (np.clip(x, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)
Image.fromarray(img).save(saida / "ceu.jpg", quality=90)
print(f"pronto {saida / 'ceu.hdr'} {saida / 'ceu.jpg'}")
