#!/usr/bin/env python3
"""Gera os 10 fundos PNG das cartas (assets/cards/backgrounds/).

Vertical (540x760), sem texto/nomes/overall/logos — apenas identidade visual
distinta por categoria. A categoria é escolhida automaticamente pelo overall
no jogo (js/playerCards.js); estes arquivos são apenas arte de fundo.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'cards', 'backgrounds')
W, H = 540, 760


def vgrad(w, h, top, bottom):
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top[0] + (bottom[0] - top[0]) * t)
        g = int(top[1] + (bottom[1] - top[1]) * t)
        b = int(top[2] + (bottom[2] - top[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img


def grain(img, sigma=18, alpha=0.16):
    n = Image.effect_noise(img.size, sigma).convert('L')
    return Image.blend(img, Image.merge('RGB', (n, n, n)), alpha)


def vignette(img, strength=0.55):
    w, h = img.size
    mask = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.ellipse((-w * 0.25, -h * 0.2, w * 1.25, h * 1.2), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(90))
    dark = Image.new('RGB', (w, h), (0, 0, 0))
    return Image.composite(img, Image.blend(img, dark, strength), mask)


def sparks(img, colors, n, rmin=1, rmax=4, blur=0, rng=None):
    rng = rng or random.Random(7)
    w, h = img.size
    layer = Image.new('RGB', (w, h), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(n):
        x, y = rng.randint(0, w - 1), rng.randint(0, h - 1)
        r = rng.randint(rmin, rmax)
        c = rng.choice(colors)
        d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    if blur:
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return Image.blend(img, Image.blend(img, layer, 1.0) if False else screen(img, layer), 1.0)


def screen(base, layer):
    """Screen blend puro (sem numpy)."""
    bp, lp = base.load(), layer.load()
    w, h = base.size
    out = Image.new('RGB', (w, h))
    op = out.load()
    for y in range(h):
        for x in range(w):
            b = bp[x, y]
            l = lp[x, y]
            op[x, y] = tuple(255 - (255 - b[i]) * (255 - l[i]) // 255 for i in range(3))
    return out


def madeira():
    img = vgrad(W, H, (96, 62, 34), (56, 34, 17))
    d = ImageDraw.Draw(img, 'RGBA')
    rng = random.Random(11)
    for i in range(46):
        y0 = rng.randint(-20, H)
        amp = rng.randint(4, 14)
        col = rng.choice([(120, 78, 42, 70), (70, 42, 20, 80), (140, 96, 55, 50)])
        pts = [(x, y0 + int(amp * math.sin(x / 60 + i))) for x in range(0, W, 12)]
        d.line(pts, fill=col, width=rng.randint(2, 5))
    for _ in range(4):  # nós da madeira
        x, y = rng.randint(60, W - 60), rng.randint(80, H - 80)
        for r in range(16, 4, -3):
            d.ellipse((x - r * 2, y - r, x + r * 2, y + r), outline=(52, 30, 14, 120), width=2)
    return vignette(grain(img, 22, 0.14), 0.5)


def bronze():
    img = vgrad(W, H, (154, 96, 48), (74, 40, 18))
    d = ImageDraw.Draw(img, 'RGBA')
    for i in range(-H, W, 46):  # faixas de polimento
        d.line([(i, 0), (i + H, H)], fill=(196, 132, 70, 38), width=18)
    img = grain(img, 12, 0.10)
    d = ImageDraw.Draw(img, 'RGBA')
    for x in (26, W - 26):  # rebites laterais
        for y in range(40, H, 90):
            d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(226, 168, 100, 160))
    return vignette(img, 0.45)


def prata():
    img = vgrad(W, H, (214, 222, 234), (108, 120, 140))
    d = ImageDraw.Draw(img, 'RGBA')
    for i in range(-H, W, 70):  # brilho diagonal cromado
        d.line([(i, 0), (i + H, H)], fill=(255, 255, 255, 60), width=26)
        d.line([(i + 30, 0), (i + 30 + H, H)], fill=(88, 100, 122, 60), width=12)
    img = grain(img, 8, 0.07)
    return vignette(img, 0.4)


def ouro():
    img = vgrad(W, H, (246, 205, 88), (146, 104, 24))
    d = ImageDraw.Draw(img, 'RGBA')
    for i in range(-H, W, 58):
        d.line([(i, 0), (i + H, H)], fill=(255, 236, 170, 55), width=20)
        d.line([(i + 26, 0), (i + 26 + H, H)], fill=(120, 84, 16, 55), width=10)
    img = grain(img, 10, 0.08)
    img = sparks(img, [(255, 244, 200), (255, 226, 130)], 90, 1, 3, 1)
    return vignette(img, 0.42)


def fogo():
    img = vgrad(W, H, (46, 8, 4), (14, 3, 2))
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer, 'RGBA')
    rng = random.Random(5)
    for band, col in enumerate([(180, 40, 8), (230, 96, 16), (255, 168, 40)]):
        base_y = H - 40 - band * 70
        pts = [(0, H), (0, base_y)]
        for x in range(0, W + 20, 20):
            y = base_y + int(46 * math.sin(x / 46 + band) + rng.randint(-14, 14))
            pts.append((x, y))
        pts += [(W, H)]
        d.polygon(pts, fill=(*col, 210))
    layer = layer.filter(ImageFilter.GaussianBlur(7))
    glow = sparks(layer, [(255, 200, 90)], 60, 2, 5, 3, rng)
    img = screen(img, glow)
    img = sparks(img, [(255, 170, 60), (255, 230, 150)], 70, 1, 3, 2, rng)
    return vignette(img, 0.4)


def magia():
    img = vgrad(W, H, (44, 20, 74), (14, 6, 30))
    rng = random.Random(21)
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer, 'RGBA')
    for _ in range(150):
        x, y = rng.randint(0, W - 1), rng.randint(0, H - 1)
        r = rng.randint(1, 4)
        c = rng.choice([(170, 110, 255), (120, 200, 255), (230, 170, 255), (255, 255, 255)])
        d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    for _ in range(18):  # orbes maiores
        x, y = rng.randint(0, W - 1), rng.randint(0, H - 1)
        r = rng.randint(8, 20)
        d.ellipse((x - r, y - r, x + r, y + r), outline=(200, 150, 255, 120), width=2)
    layer = layer.filter(ImageFilter.GaussianBlur(1.5))
    img = screen(img, layer)
    return vignette(img, 0.45)


def cristal():
    img = vgrad(W, H, (16, 60, 78), (6, 18, 30))
    rng = random.Random(33)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(26):  # lascas angulares
        cx, cy = rng.randint(0, W), rng.randint(0, H)
        n = rng.randint(3, 5)
        pts = []
        for k in range(n):
            a = 2 * math.pi * k / n + rng.random()
            r = rng.randint(34, 110)
            pts.append((cx + int(r * math.cos(a)), cy + int(r * math.sin(a) * 1.5)))
        col = rng.choice([(80, 220, 255, 60), (140, 240, 255, 45), (30, 140, 190, 70)])
        d.polygon(pts, fill=col, outline=(200, 250, 255, 110))
    layer = layer.filter(ImageFilter.GaussianBlur(1.2))
    base = img.convert('RGBA')
    img = Image.alpha_composite(base, layer).convert('RGB')
    img = sparks(img, [(210, 250, 255)], 40, 1, 3, 2, rng)
    return vignette(img, 0.45)


def elite():
    img = vgrad(W, H, (40, 48, 62), (14, 18, 26))
    d = ImageDraw.Draw(img, 'RGBA')
    for i in range(-H, W, 6):  # escovado metálico fino
        d.line([(i, 0), (i + H, H)], fill=(210, 222, 240, 16), width=2)
    d.rectangle((10, 10, W - 10, H - 10), outline=(210, 222, 240, 90), width=3)
    d.rectangle((18, 18, W - 18, H - 18), outline=(120, 140, 170, 70), width=1)
    img = grain(img, 9, 0.08)
    return vignette(img, 0.4)


def lendario():
    img = vgrad(W, H, (78, 16, 30), (30, 6, 12))
    d = ImageDraw.Draw(img, 'RGBA')
    for k in range(14):  # raios dourados
        a = 2 * math.pi * k / 14
        x2 = W / 2 + 900 * math.cos(a)
        y2 = H * 0.35 + 900 * math.sin(a)
        d.line([(W / 2, H * 0.35), (x2, y2)], fill=(255, 200, 90, 26), width=40)
    rng = random.Random(44)
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    dl = ImageDraw.Draw(layer)
    for _ in range(120):
        x, y = rng.randint(0, W - 1), rng.randint(0, H - 1)
        r = rng.randint(1, 5)
        dl.ellipse((x - r, y - r, x + r, y + r), fill=rng.choice([(255, 214, 120), (255, 240, 190), (240, 170, 60)]))
    layer = layer.filter(ImageFilter.GaussianBlur(1.6))
    img = screen(img, layer)
    return vignette(img, 0.5)


def supremo():
    img = vgrad(W, H, (8, 20, 44), (2, 4, 12))
    core = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(core)
    cx, cy = W // 2, int(H * 0.34)
    for r in range(190, 10, -6):
        t = r / 190
        col = (int(30 + 160 * (1 - t)), int(90 + 150 * (1 - t)), int(140 + 110 * (1 - t)))
        d.ellipse((cx - r, cy - int(r * 1.15), cx + r, cy + int(r * 1.15)), fill=col)
    core = core.filter(ImageFilter.GaussianBlur(26))
    img = screen(img, core)
    d = ImageDraw.Draw(img, 'RGBA')
    for k in range(24):  # raios finos
        a = 2 * math.pi * k / 24
        d.line([(cx, cy), (cx + 700 * math.cos(a), cy + 700 * math.sin(a))], fill=(160, 240, 255, 34), width=6)
    rng = random.Random(66)
    img = sparks(img, [(220, 250, 255), (140, 230, 255), (255, 255, 255)], 110, 1, 4, 2, rng)
    return vignette(img, 0.5)


def main():
    os.makedirs(OUT, exist_ok=True)
    gens = {
        'madeira': madeira, 'bronze': bronze, 'prata': prata, 'ouro': ouro,
        'fogo': fogo, 'magia': magia, 'cristal': cristal, 'elite': elite,
        'lendario': lendario, 'supremo': supremo,
    }
    for name, fn in gens.items():
        img = fn().convert('RGB').resize((W, H))
        path = os.path.join(OUT, f'{name}.png')
        img.save(path, 'PNG', optimize=True)
        print(f'{name}.png {img.size} {os.path.getsize(path)//1024}KB')


if __name__ == '__main__':
    main()
