"""Roda o render original do B10 (que so escreve em pasta nova) e entrega no contrato do estudio."""
import argparse, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from estudio_kit import diz

ap = argparse.ArgumentParser()
ap.add_argument("projeto"); ap.add_argument("--out", required=True); ap.add_argument("--ate", type=float); ap.add_argument("--quadros")
a = ap.parse_args()
out = Path(a.out).resolve(); out.parent.mkdir(parents=True, exist_ok=True)
tmp = Path(tempfile.mkdtemp(prefix="b10-")) / "r"
try:
    diz(type="progress", percent=5)
    p = subprocess.Popen([sys.executable, str(Path(a.projeto) / "cena/render.py"), "--out", str(tmp)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8")
    n, resto = 0, []
    for l in p.stdout:
        resto.append(l)
        if l.startswith("Encoded"):
            n += 1; diz(type="progress", percent=min(95, 5 + n * 22))
    if p.wait():
        sys.exit("".join(resto)[-1500:])
    filme = next(tmp.glob("*.mp4"))
    if a.quadros:
        for s in a.quadros.split(","):
            f = f"{out}{s}.jpg"; subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", s, "-i", str(filme), "-frames:v", "1", "-q:v", "3", f], check=True); diz(type="still", time=float(s), output=f)
    elif a.ate:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(filme), "-t", str(a.ate), str(out)], check=True); diz(type="done", output=str(out))
    else:
        shutil.move(str(filme), out); diz(type="done", output=str(out))
finally:
    shutil.rmtree(tmp.parent, ignore_errors=True)
