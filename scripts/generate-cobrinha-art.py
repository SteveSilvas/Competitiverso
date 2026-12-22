"""Gera a arte do card da Cobrinha (assets/images/games/cobrinha.png).

Mesma linguagem visual dos outros cards: fundo escuro com brilho, painel
claro/escuro arredondado no centro e uma ilustração chapada. Aqui o painel é o
tabuleiro, com as duas cobras (coral e azul) e a maçã que elas disputam.

Roda offline: `python3 scripts/generate-cobrinha-art.py`.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WIDTH, HEIGHT = 600, 400
SCALE = 3  # desenha grande e reduz no fim: cantos e olhos ficam suaves
W, H = WIDTH * SCALE, HEIGHT * SCALE

BG_TOP = (16, 19, 28)
BG_BOTTOM = (33, 24, 44)
BOARD_FILL = (27, 33, 48)
BOARD_EDGE = (46, 54, 72)
GRID = (255, 255, 255, 6)

CORAL = (244, 162, 158)
CORAL_DEEP = (184, 112, 108)
SKY = (147, 197, 253)
SKY_DEEP = (91, 143, 199)
APPLE = (248, 113, 113)
LEAF = (167, 243, 208)
EYE = (17, 19, 24)

OUT = Path(__file__).resolve().parent.parent / "assets" / "images" / "games" / "cobrinha.png"


def background() -> Image.Image:
    """Degradê vertical + brilho radial no canto inferior esquerdo."""
    y = np.linspace(0.0, 1.0, H)[:, None]
    top = np.array(BG_TOP, dtype=float)
    bottom = np.array(BG_BOTTOM, dtype=float)
    gradient = top + (bottom - top) * y
    canvas = np.repeat(gradient[:, None, :], W, axis=1)

    glow_y, glow_x = np.mgrid[0:H, 0:W]
    distance = np.sqrt(((glow_x - W * 0.28) / (W * 0.55)) ** 2 + ((glow_y - H * 0.95) / (H * 0.6)) ** 2)
    glow = np.clip(1.0 - distance, 0.0, 1.0) ** 2
    canvas += glow[:, :, None] * np.array([44, 30, 58], dtype=float)

    image = Image.fromarray(np.clip(canvas, 0, 255).astype("uint8"), "RGB")

    # Estrelas: pontos pequenos e esparsos, como nos outros cards.
    stars = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(stars)
    rng = np.random.default_rng(7)
    for _ in range(90):
        x = rng.uniform(0, W)
        y = rng.uniform(0, H)
        radius = rng.uniform(0.6, 1.8) * SCALE
        alpha = int(rng.uniform(28, 90))
        draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(255, 255, 255, alpha))

    return Image.alpha_composite(image.convert("RGBA"), stars)


def rounded_board(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], radius: int) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=BOARD_FILL, outline=BOARD_EDGE, width=2 * SCALE)


def grid(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], cells: int) -> None:
    left, top, right, bottom = box
    step_x = (right - left) / cells
    step_y = (bottom - top) / cells
    for index in range(1, cells):
        x = left + step_x * index
        y = top + step_y * index
        draw.line([(x, top), (x, bottom)], fill=GRID, width=SCALE)
        draw.line([(left, y), (right, y)], fill=GRID, width=SCALE)


def segment(
    draw: ImageDraw.ImageDraw,
    cell: tuple[float, float],
    cell_size: float,
    color: tuple[int, int, int],
    deep: tuple[int, int, int],
    inset: float = 1.6,
) -> None:
    left = cell[0] + inset * SCALE
    top = cell[1] + inset * SCALE
    right = cell[0] + cell_size - inset * SCALE
    bottom = cell[1] + cell_size - inset * SCALE
    radius = (right - left) * 0.3
    draw.rounded_rectangle([left, top, right, bottom], radius=radius, fill=color, outline=deep, width=SCALE)

    highlight = (right - left) * 0.34
    draw.rounded_rectangle(
        [left + highlight * 0.45, top + highlight * 0.4, right - highlight * 0.45, top + highlight * 1.25],
        radius=radius * 0.6,
        fill=(255, 255, 255, 46),
    )


def snake(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    cells: int,
    path: list[tuple[int, int]],
    color: tuple[int, int, int],
    deep: tuple[int, int, int],
) -> None:
    """`path` vai da cauda para a cabeça; a última célula ganha olhos."""
    left, top, _, _ = box
    cell_size = (box[2] - left) / cells

    for col, row in path:
        segment(draw, (left + col * cell_size, top + row * cell_size), cell_size, color, deep)

    head_col, head_row = path[-1]
    head_left = left + head_col * cell_size
    head_top = top + head_row * cell_size
    eye_size = cell_size * 0.17
    for offset_x, offset_y in ((0.32, 0.3), (0.32, 0.62)):
        x = head_left + cell_size * offset_x
        y = head_top + cell_size * offset_y
        draw.ellipse([x, y, x + eye_size, y + eye_size], fill=EYE)


def apple(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], cells: int, col: int, row: int) -> None:
    left, top, _, _ = box
    cell_size = (box[2] - left) / cells
    cx = left + (col + 0.5) * cell_size
    cy = top + (row + 0.54) * cell_size
    radius = cell_size * 0.46

    # Cabinho e folha primeiro: a maçã cobre a base deles.
    stem_w = max(2, int(cell_size * 0.09))
    draw.line([(cx, cy - radius * 0.75), (cx + radius * 0.12, cy - radius * 1.6)], fill=(126, 78, 62), width=stem_w)
    leaf = [
        (cx + radius * 0.12, cy - radius * 1.5),
        (cx + radius * 0.95, cy - radius * 1.62),
        (cx + radius * 0.5, cy - radius * 1.05),
    ]
    draw.polygon(leaf, fill=LEAF)

    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=APPLE, outline=(214, 84, 84), width=SCALE)

    # Brilho do vidro na maçã
    shine = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shine_draw = ImageDraw.Draw(shine)
    shine_draw.ellipse(
        [cx - radius * 0.55, cy - radius * 0.62, cx - radius * 0.1, cy - radius * 0.16],
        fill=(255, 255, 255, 90),
    )
    return shine


def main() -> None:
    image = background()
    draw = ImageDraw.Draw(image)

    board_size = int(min(W * 0.72, H * 0.68))
    board_left = (W - board_size) // 2
    board_top = (H - board_size) // 2
    board = (board_left, board_top, board_left + board_size, board_top + board_size)

    # Halo do tabuleiro
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.rounded_rectangle(board, radius=int(board_size * 0.14), fill=(120, 200, 170, 60))
    image = Image.alpha_composite(image, glow.filter(ImageFilter.GaussianBlur(18 * SCALE)))
    draw = ImageDraw.Draw(image)

    rounded_board(draw, board, radius=int(board_size * 0.13))
    grid(draw, board, cells=10)

    # Cobra coral: desce pela esquerda, atravessa embaixo e sobe até a maçã.
    coral_path = [(1, 1), (2, 1), (3, 1), (3, 2), (3, 3), (3, 4), (4, 4), (5, 4), (6, 4)]
    snake(draw, board, 10, coral_path, CORAL, CORAL_DEEP)

    # Cobra azul: vem do canto de baixo à direita, sem chegar na maçã.
    sky_path = [(8, 8), (8, 7), (7, 7), (6, 7), (6, 6)]
    snake(draw, board, 10, sky_path, SKY, SKY_DEEP)

    shine = apple(draw, board, 10, col=7, row=4)
    image = Image.alpha_composite(image, shine)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").resize((WIDTH, HEIGHT), Image.LANCZOS).save(OUT, optimize=True)
    print(f"gerado {OUT.relative_to(OUT.parents[3])}")


if __name__ == "__main__":
    main()
