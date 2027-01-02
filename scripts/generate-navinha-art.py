"""Gera a arte do card da Navinha na home.

- `assets/images/games/navinha.png`: card 600x400, no mesmo enquadramento dos
  outros cards (o campo de jogo visto de cima, com a nave atirando).

Roda offline: `python3 scripts/generate-navinha-art.py`.
"""

from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
CARD_OUT = ROOT / "assets" / "images" / "games" / "navinha.png"

WIDTH, HEIGHT = 600, 400

# Paleta (os mesmos tokens de `src/theme/colors.js`)
SKY_TOP = (7, 11, 24)
SKY_BOTTOM = (30, 27, 75)
HULL = (226, 232, 240)
HULL_SHADOW = (100, 116, 139)
WING = (56, 189, 248)
COCKPIT = (125, 211, 252)
LASER = (253, 224, 71)
LASER_CORE = (255, 251, 235)
DRONE = (244, 114, 182)
DRONE_DARK = (131, 24, 67)
ROCK = (107, 114, 128)
ROCK_DARK = (55, 65, 81)
PLANET = (129, 140, 248)


def gradient(size: tuple[int, int], top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    width, height = size
    image = Image.new("RGB", size)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / max(1, height - 1)
        color = tuple(round(top[i] + (bottom[i] - top[i]) * ratio) for i in range(3))
        draw.line([(0, y), (width, y)], fill=color)
    return image


def scaled(points: list[tuple[float, float]], scale: float, dx: float, dy: float) -> list[tuple[float, float]]:
    return [(x * scale + dx, y * scale + dy) for x, y in points]


def draw_ship(draw: ImageDraw.ImageDraw, cx: float, cy: float, scale: float) -> None:
    """Nave do jogador vista de cima (mesmos polígonos do SVG do campo)."""
    def place(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
        return scaled(points, scale, cx - 22 * scale, cy - 22 * scale)

    wings = [(8, 22), (18, 6), (27, 9), (20, 22), (27, 35), (18, 38)]
    hull = [(41, 22), (27, 14), (12, 22), (27, 30)]

    draw.polygon(place(wings), fill=WING, outline=HULL_SHADOW)
    draw.polygon(place(hull), fill=HULL, outline=HULL_SHADOW)
    draw.polygon(place([(41, 22), (27, 14), (27, 22)]), fill=(255, 255, 255))
    draw.ellipse(
        [
            cx + (26 - 5.4) * scale,
            cy + (22 - 4.2) * scale,
            cx + (26 + 5.4) * scale,
            cy + (22 + 4.2) * scale,
        ],
        fill=COCKPIT,
        outline=HULL_SHADOW,
    )
    draw.ellipse(
        [cx + (12 - 2) * scale, cy + (22 - 2) * scale, cx + (12 + 2) * scale, cy + (22 + 2) * scale],
        fill=LASER,
    )


def draw_drone(draw: ImageDraw.ImageDraw, cx: float, cy: float, scale: float) -> None:
    body = [(2, 20), (18, 7), (34, 12), (30, 20), (34, 28), (18, 33)]
    place = scaled(body, scale, cx - 20 * scale, cy - 20 * scale)
    draw.polygon(place, fill=DRONE, outline=DRONE_DARK)
    draw.polygon(
        scaled([(2, 20), (18, 7), (20, 20)], scale, cx - 20 * scale, cy - 20 * scale),
        fill=(255, 190, 220),
    )
    draw.ellipse(
        [
            cx + (20 - 5.2) * scale,
            cy + (20 - 6.4) * scale,
            cx + (20 + 5.2) * scale,
            cy + (20 + 6.4) * scale,
        ],
        fill=COCKPIT,
        outline=DRONE_DARK,
    )


def asteroid_layer(cx: float, cy: float, scale: float, angle: int) -> tuple[Image.Image, tuple[int, int]]:
    """Asteroide num quadro próprio (para girar) e o canto onde ele entra no card."""
    size = int(44 * scale)
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    layer_draw = ImageDraw.Draw(layer)
    body = [(20, 2), (31, 7), (38, 18), (35, 30), (25, 38), (12, 36), (3, 26), (2, 14), (10, 5)]
    layer_draw.polygon(scaled(body, scale, 2 * scale, 2 * scale), fill=ROCK + (255,), outline=ROCK_DARK + (255,))
    layer_draw.ellipse([(13 * scale, 12 * scale), (20 * scale, 19 * scale)], fill=ROCK_DARK + (255,))
    layer_draw.ellipse([(24 * scale, 25 * scale), (29 * scale, 30 * scale)], fill=ROCK_DARK + (200,))
    rotated = layer.rotate(angle, resample=Image.BICUBIC, expand=False)
    return rotated, (int(cx - size / 2), int(cy - size / 2))


def main() -> None:
    CARD_OUT.parent.mkdir(parents=True, exist_ok=True)
    card = gradient((WIDTH, HEIGHT), SKY_TOP, SKY_BOTTOM).convert("RGBA")

    # Planeta distante no canto inferior direito.
    planet = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    planet_draw = ImageDraw.Draw(planet)
    planet_draw.ellipse(
        [WIDTH * 0.55, HEIGHT * 0.35, WIDTH * 1.5, HEIGHT * 1.6],
        fill=PLANET + (60,),
        outline=PLANET + (110,),
    )
    card = Image.alpha_composite(card, planet)

    # Estrelas.
    rng = random.Random(7)
    stars = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    stars_draw = ImageDraw.Draw(stars)
    for _ in range(150):
        x = rng.uniform(0, WIDTH)
        y = rng.uniform(0, HEIGHT)
        radius = rng.uniform(0.6, 1.9)
        alpha = int(rng.uniform(70, 235))
        stars_draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(255, 255, 255, alpha))
    card = Image.alpha_composite(card, stars)

    # Brilho do motor atrás da nave.
    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse([70, 170, 190, 230], fill=WING + (120,))
    glow = glow.filter(ImageFilter.GaussianBlur(16))
    card = Image.alpha_composite(card, glow)

    # Nave no terço esquerdo, apontando para a direita.
    ship_layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw_ship(ImageDraw.Draw(ship_layer), WIDTH * 0.24, HEIGHT * 0.5, 3.5)
    card = Image.alpha_composite(card, ship_layer)

    # Rajada de tiros saindo do bico.
    shots = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    shots_draw = ImageDraw.Draw(shots)
    for index in range(4):
        x = WIDTH * 0.36 + index * 46
        y = HEIGHT * 0.5 - index * 6
        shots_draw.rounded_rectangle([x, y - 3, x + 26, y + 3], radius=3, fill=LASER + (255,))
        shots_draw.rounded_rectangle([x + 6, y - 1, x + 20, y + 1], radius=1, fill=LASER_CORE + (255,))
    shots = shots.filter(ImageFilter.GaussianBlur(0.4))
    card = Image.alpha_composite(card, shots)

    # Inimigos: dois drones e um asteroide.
    enemies = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    enemies_draw = ImageDraw.Draw(enemies)
    draw_drone(enemies_draw, WIDTH * 0.78, HEIGHT * 0.24, 2.4)
    draw_drone(enemies_draw, WIDTH * 0.9, HEIGHT * 0.66, 2.0)
    card = Image.alpha_composite(card, enemies)

    rock, rock_at = asteroid_layer(WIDTH * 0.62, HEIGHT * 0.84, 2.6, 24)
    card.alpha_composite(rock, rock_at)

    card.convert("RGB").save(CARD_OUT, optimize=True)
    print(f"ok: {CARD_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
