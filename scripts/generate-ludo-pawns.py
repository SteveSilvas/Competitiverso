"""Gera as imagens dos peões do ludo em assets/images/ludo/.

Cada peão é um PNG 192x192 com fundo transparente: silhueta de peão de
tabuleiro, face em degradê pastel -> cor funda, brilho superior e contorno
escuro, no mesmo vocabulário de volume das peças de damas e xadrez.

Uso: python3 scripts/generate-ludo-pawns.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = Path(__file__).resolve().parent.parent / 'assets' / 'images' / 'ludo'
SIZE = 192
SUPERSAMPLE = 4
CANVAS = SIZE * SUPERSAMPLE

# face pastel (topo) -> cor funda (base) -> contorno, por cor do ludo
PALETTE = {
        'coral': ('#F4A29E', '#B8706C', '#4A2A29'),
        'mint': ('#B5EAD7', '#5FAE8E', '#20453A'),
        'sky': ('#A2D2FF', '#5B8FC7', '#1F3549'),
        'lavender': ('#C7CEEA', '#7D86B5', '#272C42'),
}


def hex_to_rgb(value: str) -> np.ndarray:
        value = value.lstrip('#')
        return np.array([int(value[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float64) / 255.0


def pawn_mask() -> np.ndarray:
        """Silhueta do peão: cabeça, pescoço, colarinho, corpo e base escalonada.

        Todas as partes são desenhadas com cantos arredondados; juntar elipses
        finas com o corpo criaria bicos nas laterais do colarinho e do pé.
        """
        img = Image.new('L', (CANVAS, CANVAS), 0)
        draw = ImageDraw.Draw(img)
        u = CANVAS

        def box(x0: float, y0: float, x1: float, y1: float) -> list[float]:
                return [x0 * u, y0 * u, x1 * u, y1 * u]

        # cabeça
        draw.ellipse(box(0.405, 0.07, 0.595, 0.26), fill=255)
        # pescoço
        draw.rounded_rectangle(box(0.45, 0.19, 0.55, 0.36), radius=0.022 * u, fill=255)
        # colarinho
        draw.rounded_rectangle(box(0.375, 0.335, 0.625, 0.395), radius=0.028 * u, fill=255)

        # corpo: lados côncavos, abrindo do colarinho até a base
        steps = 96
        left: list[tuple[float, float]] = []
        right: list[tuple[float, float]] = []
        for i in range(steps + 1):
                t = i / steps
                y = 0.385 + t * 0.335
                half = 0.078 + 0.107 * t**1.6
                left.append(((0.5 - half) * u, y * u))
                right.append(((0.5 + half) * u, y * u))
        draw.polygon(left + right[::-1], fill=255)

        # base em dois degraus arredondados
        draw.rounded_rectangle(box(0.335, 0.70, 0.665, 0.775), radius=0.022 * u, fill=255)
        draw.rounded_rectangle(box(0.245, 0.765, 0.755, 0.885), radius=0.045 * u, fill=255)

        return np.array(img) > 127


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
        t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
        return t * t * (3 - 2 * t)


def render(color: str) -> Image.Image:
        face = hex_to_rgb(PALETTE[color][0])
        deep = hex_to_rgb(PALETTE[color][1])
        edge = hex_to_rgb(PALETTE[color][2])

        mask = pawn_mask()
        yy, xx = np.mgrid[0:CANVAS, 0:CANVAS] / CANVAS

        # degradê vertical: pastel em cima, cor funda embaixo
        t = (0.2 + 0.8 * smoothstep(0.12, 0.95, yy))[..., None]
        rgb = face * (1 - t) + deep * t

        # brilho da cabeça (reflexo superior esquerdo)
        glow = np.exp(-(((xx - 0.445) ** 2) / 0.004 + ((yy - 0.135) ** 2) / 0.0025))
        rgb = rgb + (1 - rgb) * (0.45 * glow[..., None])

        # faixa de brilho descendo pelo corpo, como nas peças de damas
        strip = np.exp(-(((xx - 0.40) ** 2) / 0.0025)) * smoothstep(0.42, 0.5, yy) * (1 - smoothstep(0.6, 0.85, yy))
        rgb = rgb + (1 - rgb) * (0.30 * strip[..., None])

        # sombra interna no pé, para assentar a base
        foot_shade = smoothstep(0.80, 0.90, yy)
        rgb = rgb * (1 - 0.35 * foot_shade[..., None])

        # contorno escuro: a borda do mask menos uma erosão
        m_img = Image.fromarray((mask * 255).astype(np.uint8))
        eroded = np.array(m_img.filter(ImageFilter.MinFilter(SUPERSAMPLE * 3 + 1))) > 127
        rim = mask & ~eroded
        rgb[rim] = rgb[rim] * 0.45 + edge * 0.55

        # luz na borda superior esquerda, sombra na inferior direita
        shifted = np.zeros_like(mask)
        shift = SUPERSAMPLE * 2
        shifted[shift:, shift:] = mask[:-shift, :-shift]
        lit = mask & ~shifted & ~rim
        light_falloff = 1 - smoothstep(0.35, 0.75, yy)
        rgb[lit] = rgb[lit] + (1 - rgb[lit]) * (0.30 * light_falloff[lit])[..., None]
        shifted_back = np.zeros_like(mask)
        shifted_back[:-shift, :-shift] = mask[shift:, shift:]
        shaded = mask & ~shifted_back & ~rim
        rgb[shaded] = rgb[shaded] * 0.72

        rgba = np.dstack([np.clip(rgb, 0, 1), mask.astype(np.float64)])
        pawn = Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').resize(
                (SIZE, SIZE), Image.LANCZOS
        )

        # sombra de contato difusa embaixo, para a peça não flutuar na casa
        shadow = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(shadow)
        sdraw.ellipse([SIZE * 0.24, SIZE * 0.80, SIZE * 0.76, SIZE * 0.94], fill=(0, 0, 0, 110))
        shadow = shadow.filter(ImageFilter.GaussianBlur(SIZE * 0.035))

        return Image.alpha_composite(shadow, pawn)


def main() -> None:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        for color in PALETTE:
                target = OUT_DIR / f'pawn-{color}.png'
                render(color).save(target)
                print(f'{target.relative_to(OUT_DIR.parent.parent.parent)}')


if __name__ == '__main__':
        main()
