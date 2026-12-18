# Prepara o Estúdio num computador novo (Windows). Pode rodar de novo: o que já existe é mantido.
# Precisa de: Git, Node.js 20 ou mais novo, uv (gerenciador de Python) e ffmpeg.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
function Falta($nome, $comando) { Write-Host "Falta o $nome. Instale com:  $comando  e rode de novo." -ForegroundColor Yellow; exit 1 }
foreach ($p in @(@("git", "Git", "winget install Git.Git"), @("node", "Node.js", "winget install OpenJS.NodeJS.LTS"), @("uv", "uv", "winget install astral-sh.uv"), @("ffmpeg", "ffmpeg", "winget install Gyan.FFmpeg"))) {
  if (-not (Get-Command $p[0] -ErrorAction SilentlyContinue)) { Falta $p[1] $p[2] }
}

Write-Host "1/4 Baixando os tres projetos originais (vendor/)"
git submodule update --init

Write-Host "2/4 Python proprio do estudio (.python e .venv)"
# Fica dentro da pasta porque a area restrita do Codex nao enxerga programas instalados em AppData
if (-not (Test-Path .python\python.exe)) {
  uv python install 3.12
  $origem = Split-Path (uv python find 3.12)
  Copy-Item $origem .python -Recurse
}
if (-not (Test-Path .venv\Scripts\python.exe)) { uv venv .venv --python .python\python.exe --link-mode copy }
uv pip install --python .venv\Scripts\python.exe --link-mode copy -r requirements.txt
Copy-Item .venv\Scripts\python.exe .venv\Scripts\python3.exe -Force

Write-Host "3/4 ffmpeg (.bin)"
New-Item -ItemType Directory -Force .bin | Out-Null
foreach ($f in "ffmpeg", "ffprobe") {
  $c = (Get-Command $f).Source
  $real = (Get-Item $c).Target; if ($real) { $c = $real | Select-Object -First 1 }
  Copy-Item $c ".bin\$f.exe" -Force
}

Write-Host "4/4 Bibliotecas da interface e do motor 3D (pode levar alguns minutos)"
npm ci --prefix app
npm ci --prefix engines\cartoon3d
npm --prefix app run build

Write-Host ""
Write-Host "Pronto. De dois cliques em 'Abrir Estudio.cmd'." -ForegroundColor Green
Write-Host "Para o chat funcionar, entre uma vez no Claude Code (claude) e/ou no Codex (codex login) pelo terminal."
