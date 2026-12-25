"""Gera a imagem da caixa do jogo Caixas em assets/images/caixas/crate.png.

A caixa é um caixote de madeira 192x192 com fundo transparente: quatro tábuas
formando a moldura, painel interno com três tábuas em pé, veios, pregos nos
cantos, contorno escuro e luz vindo de cima à esquerda — o mesmo vocabulário de
volume dos peões do ludo e das peças de damas.

Uso: python3 scripts/generate-caixas-crate.py
"""

import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = Path(__file__).resolve().parent.parent / 'assets' / 'images' / 'caixas'
SIZE = 192
SUPERSAMPLE = 4
U = SIZE * SUPERSAMPLE

LIGHT = '#D9A066'
MID = '#BE8145'
DARK = '#8A5620'
OUTLINE = '#2B1809'
NAIL = '#4A2C12'
NAIL_LIGHT = '#E7BE8E'

SEED = 7


def rgb(value: str) -> tuple[int, int, int]:
        value = value.lstrip('#')
        return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def shade(color: tuple[int, int, int], factor: float) -> tuple[int, int, int]:
        return tuple(max(0, min(255, round(channel * factor))) for channel in color)


def box(x0: float, y0: float, x1: float, y1: float) -> list[float]:
        return [x0 * U, y0 * U, x1 * U, y1 * U]


def grain(draw: ImageDraw.ImageDraw, color: tuple[int, int, int], horizontal: bool, area: tuple[float, float, float, float], count: int, rng: random.Random) -> None:
        """Veios: linhas finas com uma ondulação leve, dentro de uma tábua."""
        x0, y0, x1, y1 = area
        for _ in range(count):
                offset = rng.uniform(0.08, 0.92)
                amplitude = rng.uniform(0.002, 0.006)
                phase = rng.uniform(0, math.tau)
                points = []
                steps = 24
                for index in range(steps + 1):
                        t = index / steps
                        wobble = amplitude * math.sin(phase + t * math.tau * rng.uniform(0.5, 1.5))
                        if horizontal:
                                points.append(((x0 + t * (x1 - x0)) * U, (y0 + offset * (y1 - y0) + wobble) * U))
                        else:
                                points.append(((x0 + offset * (x1 - x0) + wobble) * U, (y0 + t * (y1 - y0)) * U))
                draw.line(points, fill=color, width=max(1, round(U * 0.0025)), joint='curve')


def plank(draw: ImageDraw.ImageDraw, rect: tuple[float, float, float, float], color: tuple[int, int, int], horizontal: bool, rng: random.Random) -> None:
        x0, y0, x1, y1 = rect
        draw.rectangle(box(x0, y0, x1, y1), fill=color)
        grain(draw, shade(color, 0.88), horizontal, rect, 7, rng)
        grain(draw, shade(color, 1.08), horizontal, rect, 4, rng)
        # vinco entre a tábua e a vizinha: sombra em cima, luz embaixo
        if horizontal:
                draw.line(box(x0, y0, x1, y0), fill=shade(color, 0.55), width=max(1, round(U * 0.004)))
                draw.line(box(x0, y1, x1, y1), fill=shade(color, 1.15), width=max(1, round(U * 0.003)))
        else:
                draw.line(box(x0, y0, x0, y1), fill=shade(color, 0.5), width=max(1, round(U * 0.006)))
                draw.line(box(x1, y0, x1, y1), fill=shade(color, 1.2), width=max(1, round(U * 0.003)))


def nail(draw: ImageDraw.ImageDraw, cx: float, cy: float, radius: float) -> None:
        draw.ellipse(box(cx - radius, cy - radius, cx + radius, cy + radius), fill=NAIL)
        draw.ellipse(box(cx - radius * 0.55, cy - radius * 0.6, cx + radius * 0.35, cy + radius * 0.1), fill=NAIL_LIGHT)


def crate() -> Image.Image:
        rng = random.Random(SEED)
        body = Image.new('RGBA', (U, U), (0, 0, 0, 0))
        draw = ImageDraw.Draw(body)

        left, top, right, bottom = 0.02, 0.025, 0.98, 0.975
        frame = 0.10
        radius = 0.05 * U

        # silhueta
        draw.rounded_rectangle(box(left, top, right, bottom), radius=radius, fill=rgb(MID))

        # painel interno: três tábuas em pé
        panel = (left + frame, top + frame, right - frame, bottom - frame)
        plank_width = (panel[2] - panel[0]) / 3
        for index in range(3):
                x0 = panel[0] + index * plank_width
                tone = rgb(DARK) if index % 2 == 0 else shade(rgb(DARK), 1.14)
                plank(draw, (x0, panel[1], x0 + plank_width, panel[3]), tone, False, rng)

        # travessa no meio do painel, com prego nas pontas
        brace_top, brace_bottom = 0.43, 0.57
        plank(draw, (panel[0], brace_top, panel[2], brace_bottom), rgb(LIGHT), True, rng)
        nail(draw, panel[0] + (panel[2] - panel[0]) * 0.06, (brace_top + brace_bottom) / 2, 0.015)
        nail(draw, panel[2] - (panel[2] - panel[0]) * 0.06, (brace_top + brace_bottom) / 2, 0.015)

        # moldura: tábuas de cima e de baixo, depois as laterais por cima
        plank(draw, (left, top, right, top + frame), rgb(LIGHT), True, rng)
        plank(draw, (left, bottom - frame, right, bottom), rgb(LIGHT), True, rng)
        plank(draw, (left, top + frame, left + frame, bottom - frame), shade(rgb(LIGHT), 0.94), False, rng)
        plank(draw, (right - frame, top + frame, right, bottom - frame), shade(rgb(LIGHT), 0.94), False, rng)

        # pregos nos cantos da moldura
        for cx, cy in (
                (left + frame / 2, top + frame / 2),
                (right - frame / 2, top + frame / 2),
                (left + frame / 2, bottom - frame / 2),
                (right - frame / 2, bottom - frame / 2),
                (left + frame / 2, (top + bottom) / 2),
                (right - frame / 2, (top + bottom) / 2),
        ):
                nail(draw, cx, cy, 0.018)

        # volume: luz de cima à esquerda, sombra embaixo à direita
        pixels = np.array(body, dtype=np.float64) / 255.0
        ys, xs = np.mgrid[0:U, 0:U]
        nx = xs / (U - 1)
        ny = ys / (U - 1)
        light = 0.82 + 0.36 * (1.0 - (0.60 * nx + 0.40 * ny))
        pixels[..., :3] *= light[..., None]

        # sombra interna junto das bordas (dá a espessura da madeira)
        mask = Image.new('L', (U, U), 0)
        ImageDraw.Draw(mask).rounded_rectangle(box(left, top, right, bottom), radius=radius, fill=255)
        inner = mask.filter(ImageFilter.MinFilter(2 * round(U * 0.035) + 1))
        edge = Image.fromarray(np.clip(np.array(mask, dtype=np.int16) - np.array(inner, dtype=np.int16), 0, 255).astype(np.uint8))
        edge = edge.filter(ImageFilter.GaussianBlur(U * 0.02))
        pixels[..., :3] *= (1.0 - 0.45 * (np.array(edge, dtype=np.float64) / 255.0))[..., None]

        body = Image.fromarray(np.clip(pixels * 255, 0, 255).astype(np.uint8), 'RGBA')
        body.putalpha(mask)

        # contorno escuro por fora da silhueta
        grown = mask.filter(ImageFilter.MaxFilter(2 * round(U * 0.011) + 1))
        ring = Image.fromarray(np.clip(np.array(grown, dtype=np.int16) - np.array(mask, dtype=np.int16), 0, 255).astype(np.uint8))
        out = Image.new('RGBA', (U, U), (0, 0, 0, 0))
        out.paste(Image.new('RGBA', (U, U), rgb(OUTLINE) + (255,)), (0, 0), ring)
        out.alpha_composite(body)

        return out.resize((SIZE, SIZE), Image.LANCZOS)


def main() -> None:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        image = crate()
        image.save(OUT_DIR / 'crate.png')
        print(f'crate.png {image.size[0]}x{image.size[1]}')


if __name__ == '__main__':
        main()
