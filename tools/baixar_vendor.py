"""Baixa para app-web/vendor/ as bibliotecas da apresentação (versões fixas do jsDelivr), para rodar sem internet.

Uso (na pasta app-web):  python tools/baixar_vendor.py
Segue os imports relativos dos módulos (three/addons, reveal) e os url(...) das folhas de estilo (fontes).
A estrutura espelha o CDN: vendor/<pacote@versão>/<caminho>. Não baixa nada que já exista.
"""
import os
import re
import sys
import urllib.request

CDN = "https://cdn.jsdelivr.net/npm/"
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "vendor")
INICIAIS = [
    "three@0.170.0/build/three.module.js",
    "three@0.170.0/examples/jsm/controls/OrbitControls.js",
    "three@0.170.0/examples/jsm/loaders/GLTFLoader.js",
    "three@0.170.0/examples/jsm/lights/RectAreaLightUniformsLib.js",
    "three@0.170.0/examples/jsm/loaders/EXRLoader.js",
    "three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js",
    "reveal.js@6.0.2/dist/reveal.mjs",
    "reveal.js@6.0.2/dist/plugin/notes.mjs",
    "reveal.js@6.0.2/dist/reveal.css",
    "gsap@3.15.1/dist/gsap.min.js",
    "gsap@3.15.1/dist/SplitText.min.js",
    "gsap@3.15.1/dist/CustomEase.min.js",
    "gsap@3.15.1/dist/DrawSVGPlugin.min.js",
    "@fontsource/inter-tight@5.3.0/300.css",
    "@fontsource/inter-tight@5.3.0/400.css",
    "@fontsource/inter-tight@5.3.0/500.css",
    "@fontsource/geist-mono@5.3.0/400.css",
    "@fontsource-variable/archivo@5.3.0/wdth.css",   # pitch-d02: Archivo variável (peso e largura), OFL
]
IMPORT = re.compile(r"""(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}/[^'"]+)['"]|import\s*\(\s*['"](\.{1,2}/[^'"]+)['"]""")
URLCSS = re.compile(r"""url\(\s*['"]?(\.{0,2}/?[^'")]+)['"]?\s*\)""")


def baixar(caminho, feitos):
    if caminho in feitos:
        return
    feitos.add(caminho)
    destino = os.path.join(RAIZ, *caminho.split("/"))
    if not os.path.exists(destino):
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        req = urllib.request.Request(CDN + caminho, headers={"User-Agent": "baixar-vendor/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            dados = r.read()
        with open(destino, "wb") as f:
            f.write(dados)
        print(f"{len(dados) / 1024:8.1f} kB  {caminho}")
    base = caminho.rsplit("/", 1)[0]
    if caminho.endswith((".js", ".mjs")):
        texto = open(destino, encoding="utf-8", errors="ignore").read()
        for m in IMPORT.finditer(texto):
            rel = m.group(1) or m.group(2)
            baixar(os.path.normpath(base + "/" + rel).replace("\\", "/"), feitos)
    elif caminho.endswith(".css"):
        texto = open(destino, encoding="utf-8", errors="ignore").read()
        for rel in URLCSS.findall(texto):
            if rel.startswith(("data:", "http")):
                continue
            baixar(os.path.normpath(base + "/" + rel).replace("\\", "/"), feitos)


if __name__ == "__main__":
    feitos = set()
    for c in INICIAIS:
        baixar(c, feitos)
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(RAIZ) for f in fs)
    print(f"VENDOR_OK {len(feitos)} arquivos, {total / 1e6:.2f} MB em {os.path.abspath(RAIZ)}")
    sys.exit(0)
