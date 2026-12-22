"""Gera as artes do Disco Voador.

- `assets/images/games/ovni.png`: card da home (600x400), na linguagem dos outros cards.
- `assets/images/ovni/disco.png`: sprite do disco voador, com fundo transparente.
- `assets/images/fases/lua-1.png`: fundo da fase 1 (900x1600), a Lua vista de perto.

Roda offline: `python3 scripts/generate-ovni-art.py`.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
CARD_OUT = ROOT / "assets" / "images" / "games" / "ovni.png"
SPRITE_OUT = ROOT / "assets" / "images" / "ovni" / "disco.png"
PHASE_OUT = ROOT / "assets" / "images" / "fases" / "lua-1.png"

# Paleta (mesmos pastéis do app)
MINT = (167, 243, 208)
MINT_DEEP = (95, 174, 142)
LAVENDER = (196, 181, 253)
SKY = (147, 197, 253)
PEACH = (253, 186, 116)
ROSE = (249, 168, 212)
HULL_LIGHT = (238, 241, 250)
HULL_DARK = (66, 72, 96)
HULL_EDGE = (46, 52, 72)
GLASS = (206, 236, 252)
GLASS_EDGE = (140, 198, 232)
EYE = (23, 28, 38)
SPACE_TOP = (8, 11, 20)
SPACE_BOTTOM = (24, 31, 48)


def gradient(size: tuple[int, int], top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    width, height = size
    ramp = np.linspace(0.0, 1.0, height)[:, None]
    colors = np.array(top, dtype=float) + (np.array(bottom, dtype=float) - np.array(top, dtype=float)) * ramp
    canvas = np.repeat(colors[:, None, :], width, axis=1)
    return Image.fromarray(np.clip(canvas, 0, 255).astype("uint8"), "RGB")


def add_glow(image: Image.Image, center: tuple[float, float], radius: float, color: tuple[int, int, int], strength: float) -> Image.Image:
    width, height = image.size
    yy, xx = np.mgrid[0:height, 0:width]
    distance = np.sqrt(((xx - center[0]) / radius) ** 2 + ((yy - center[1]) / radius) ** 2)
    glow = np.clip(1.0 - distance, 0.0, 1.0) ** 2 * strength
    canvas = np.asarray(image, dtype=float) + glow[:, :, None] * np.array(color, dtype=float)
    return Image.fromarray(np.clip(canvas, 0, 255).astype("uint8"), "RGB")


def star_field(size: tuple[int, int], count: int, seed: int, bright: int = 10) -> Image.Image:
    width, height = size
    unit = max(1.0, width / 900)
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    rng = np.random.default_rng(seed)
    for _ in range(count):
        x = rng.uniform(0, width)
        y = rng.uniform(0, height)
        radius = rng.uniform(0.5, 1.6) * unit
        alpha = int(rng.uniform(60, 165))
        draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(226, 232, 255, alpha))
    glow = Image.new("RGBA", size, (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    for _ in range(bright):
        x = rng.uniform(0, width)
        y = rng.uniform(0, height)
        radius = rng.uniform(1.4, 2.6) * unit
        gdraw.ellipse([x - radius * 3, y - radius * 3, x + radius * 3, y + radius * 3], fill=(190, 215, 255, 40))
        gdraw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(244, 248, 255, 235))
    glow = glow.filter(ImageFilter.GaussianBlur(max(1.0, width * 0.004)))
    return Image.alpha_composite(layer, glow)


def shade_sphere(size: tuple[int, int], center: tuple[float, float], radius: float, light: tuple[float, float]) -> tuple[np.ndarray, np.ndarray]:
    """Máscara do disco e fator de luz (0..1) de uma esfera iluminada por `light`."""
    width, height = size
    yy, xx = np.mgrid[0:height, 0:width]
    nx = (xx - center[0]) / radius
    ny = (yy - center[1]) / radius
    inside = (nx**2 + ny**2) <= 1.0
    nz = np.sqrt(np.clip(1.0 - nx**2 - ny**2, 0.0, 1.0))
    length = float(np.hypot(*light))
    lx, ly = light[0] / length, light[1] / length
    lambert = np.clip(nx * lx + ny * ly + nz * 0.85, 0.0, 1.0)
    return inside, 0.18 + 0.92 * lambert


def earth(size: tuple[int, int], center: tuple[float, float], radius: float) -> Image.Image:
    width, height = size
    inside, light = shade_sphere(size, center, radius, (-0.55, -0.6))

    ocean = np.array([46, 104, 168], dtype=float)
    land = np.array([74, 148, 112], dtype=float)
    canvas = np.ones((height, width, 3), dtype=float) * ocean

    rng = np.random.default_rng(5)
    blobs = Image.new("L", size, 0)
    bdraw = ImageDraw.Draw(blobs)
    for _ in range(11):
        bx = center[0] + rng.uniform(-0.72, 0.72) * radius
        by = center[1] + rng.uniform(-0.72, 0.72) * radius
        bw = rng.uniform(0.22, 0.55) * radius
        bh = rng.uniform(0.16, 0.40) * radius
        bdraw.ellipse([bx - bw, by - bh, bx + bw, by + bh], fill=255)
    blobs = blobs.filter(ImageFilter.GaussianBlur(radius * 0.06))
    land_mask = np.asarray(blobs, dtype=float)[:, :, None] / 255.0
    canvas = canvas * (1 - land_mask) + land * land_mask

    clouds = Image.new("L", size, 0)
    cdraw = ImageDraw.Draw(clouds)
    for _ in range(16):
        bx = center[0] + rng.uniform(-0.85, 0.85) * radius
        by = center[1] + rng.uniform(-0.85, 0.85) * radius
        bw = rng.uniform(0.18, 0.42) * radius
        bh = rng.uniform(0.04, 0.10) * radius
        cdraw.ellipse([bx - bw, by - bh, bx + bw, by + bh], fill=110)
    clouds = clouds.filter(ImageFilter.GaussianBlur(radius * 0.05))
    cloud_mask = np.asarray(clouds, dtype=float)[:, :, None] / 255.0
    canvas = canvas * (1 - cloud_mask) + np.array([236, 244, 255], dtype=float) * cloud_mask

    canvas = canvas * light[:, :, None]

    rgba = np.zeros((height, width, 4), dtype=float)
    rgba[:, :, :3] = canvas
    rgba[:, :, 3] = np.where(inside, 255, 0)
    disc = Image.fromarray(np.clip(rgba, 0, 255).astype("uint8"), "RGBA")

    halo = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse(
        [center[0] - radius * 1.06, center[1] - radius * 1.06, center[0] + radius * 1.06, center[1] + radius * 1.06],
        fill=(126, 186, 240, 90),
    )
    halo = halo.filter(ImageFilter.GaussianBlur(radius * 0.10))
    return Image.alpha_composite(halo, disc)


def saucer(width: int, height: int, scale: int = 3) -> Image.Image:
    """Disco voador com cúpula, alienzinho e luzes na borda. Fundo transparente."""
    w, h = width * scale, height * scale
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    cx = w / 2
    body_cy = h * 0.63
    body_w = w * 0.90
    body_h = h * 0.30
    dome_w = body_w * 0.34
    dome_h = body_h * 1.75

    # Saia escura por baixo: dá espessura ao disco
    ImageDraw.Draw(layer).ellipse(
        [cx - body_w * 0.44, body_cy - body_h * 0.18, cx + body_w * 0.44, body_cy + body_h * 0.62],
        fill=(*HULL_EDGE, 255),
    )

    # Cúpula de vidro (a metade de baixo fica escondida pelo casco)
    dome = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dome_draw = ImageDraw.Draw(dome)
    dome_box = [cx - dome_w / 2, body_cy - dome_h * 0.92, cx + dome_w / 2, body_cy + body_h * 0.06]
    dome_draw.ellipse(dome_box, fill=(*GLASS, 215), outline=(*GLASS_EDGE, 255), width=max(2, int(w * 0.006)))

    # Alienzinho
    head_w, head_h = dome_w * 0.64, dome_h * 0.40
    head_cy = body_cy - dome_h * 0.40
    for sign in (-1, 1):
        ax, ay = cx + sign * head_w * 0.34, head_cy - head_h * 0.52
        tip_x, tip_y = ax + sign * head_w * 0.14, ay - head_h * 0.22
        dome_draw.line([(ax, ay), (tip_x, tip_y)], fill=(*MINT_DEEP, 255), width=max(2, int(w * 0.005)))
        dome_draw.ellipse(
            [tip_x - w * 0.008, tip_y - w * 0.008, tip_x + w * 0.008, tip_y + w * 0.008],
            fill=(*MINT, 255),
        )
    dome_draw.ellipse(
        [cx - head_w / 2, head_cy - head_h / 2, cx + head_w / 2, head_cy + head_h / 2],
        fill=(*MINT, 255),
        outline=(*MINT_DEEP, 255),
        width=max(2, int(w * 0.004)),
    )
    for sign in (-1, 1):
        eye_w, eye_h = head_w * 0.30, head_h * 0.44
        ex = cx + sign * head_w * 0.17
        ey = head_cy + head_h * 0.08
        dome_draw.ellipse([ex - eye_w / 2, ey - eye_h / 2, ex + eye_w / 2, ey + eye_h / 2], fill=(*EYE, 255))
        dome_draw.ellipse(
            [ex - eye_w * 0.26, ey - eye_h * 0.36, ex + eye_w * 0.02, ey - eye_h * 0.08],
            fill=(255, 255, 255, 225),
        )
    # Reflexo do vidro: arco fino no alto à esquerda
    dome_draw.arc(dome_box, start=196, end=300, fill=(255, 255, 255, 170), width=max(2, int(w * 0.006)))
    layer = Image.alpha_composite(layer, dome)

    # Casco com degradê metálico
    hull = gradient((w, h), HULL_LIGHT, HULL_DARK)
    mask = Image.new("L", (w, h), 0)
    body_box = [cx - body_w / 2, body_cy - body_h / 2, cx + body_w / 2, body_cy + body_h / 2]
    ImageDraw.Draw(mask).ellipse(body_box, fill=255)
    layer.paste(hull, (0, 0), mask)

    draw = ImageDraw.Draw(layer)
    draw.ellipse(body_box, outline=(*HULL_EDGE, 255), width=max(2, int(w * 0.007)))
    draw.arc(body_box, start=196, end=344, fill=(255, 255, 255, 130), width=max(2, int(w * 0.006)))
    draw.arc(body_box, start=16, end=164, fill=(*HULL_EDGE, 190), width=max(2, int(w * 0.010)))

    # Luzes na borda inferior
    lights = [MINT, PEACH, SKY, ROSE, LAVENDER, MINT, PEACH]
    glow_lights = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow_lights)
    for index, color in enumerate(lights):
        t = (index + 0.5) / len(lights)
        x = cx - body_w * 0.34 + body_w * 0.68 * t
        y = body_cy + body_h * 0.10 + body_h * 0.13 * (1 - abs(t - 0.5) * 2)
        radius = w * 0.010
        gdraw.ellipse([x - radius * 2.4, y - radius * 2.4, x + radius * 2.4, y + radius * 2.4], fill=(*color, 85))
        gdraw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(*color, 255))
    layer = Image.alpha_composite(layer, glow_lights.filter(ImageFilter.GaussianBlur(w * 0.010)))

    return layer.resize((width, height), Image.LANCZOS)


def crater_layer(size: tuple[int, int], horizon: float, seed: int) -> Image.Image:
    """Crateras com fundo em degradê e aro iluminado só na borda de cima."""
    width, height = size
    top = height * horizon
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    rng = np.random.default_rng(seed)

    for _ in range(20):
        radius = rng.uniform(0.014, 0.070) * width
        x = rng.uniform(-0.03, 1.03) * width
        y = top + rng.uniform(0.02, 0.99) * (height - top)
        depth_t = (y - top) / max(1.0, height - top)
        flatten = 0.18 + 0.55 * depth_t

        patch_w = int(radius * 2.4)
        patch_h = int(radius * flatten * 2.6) + 6
        if patch_w < 3 or patch_h < 3:
            continue

        yy, xx = np.mgrid[0:patch_h, 0:patch_w]
        nx = (xx - patch_w / 2) / (radius * 1.05)
        ny = (yy - patch_h / 2) / (radius * flatten * 1.05)
        dist = nx**2 + ny**2
        inside = dist <= 1.0

        # Fundo: mais escuro em cima, quase igual ao chão embaixo
        shade = 0.62 + 0.34 * np.clip(yy / max(1, patch_h), 0, 1)
        color = np.array([112, 106, 95], dtype=float)[None, None, :] * shade[:, :, None]
        # Sombra interna do lado oposto ao sol
        shadow = np.clip(1.0 - dist, 0, 1) * np.clip(0.5 - ny, 0, 1) * 0.55
        color *= (1.0 - shadow[:, :, None])
        # Aro claro na borda de cima
        rim = np.clip((dist - 0.72) / 0.28, 0, 1) * np.clip(0.35 - ny, 0, 1) * 1.5
        color += np.clip(rim, 0, 1)[:, :, None] * np.array([58, 55, 47], dtype=float)
        # Luz refletida na borda de baixo
        bounce = np.clip((dist - 0.70) / 0.30, 0, 1) * np.clip(ny - 0.30, 0, 1) * 1.2
        color += np.clip(bounce, 0, 1)[:, :, None] * np.array([34, 32, 27], dtype=float)

        rgba = np.zeros((patch_h, patch_w, 4), dtype=float)
        rgba[:, :, :3] = color
        rgba[:, :, 3] = np.where(inside, 255, 0)
        patch = Image.fromarray(np.clip(rgba, 0, 255).astype("uint8"), "RGBA")
        layer.alpha_composite(patch, (int(x - patch_w / 2), int(y - patch_h / 2)))

    return layer.filter(ImageFilter.GaussianBlur(width * 0.0018))


def moon_ground(size: tuple[int, int], horizon: float, seed: int) -> Image.Image:
    """Superfície lunar: degradê com textura, horizonte suave, crateras e pedras."""
    width, height = size
    top = height * horizon
    yy, xx = np.mgrid[0:height, 0:width]
    depth = np.clip((yy - top) / max(1.0, height - top), 0.0, 1.0)

    base_top = np.array([132, 126, 113], dtype=float)
    base_bottom = np.array([58, 55, 49], dtype=float)
    ground = base_top + (base_bottom - base_top) * depth[:, :, None]

    rng = np.random.default_rng(seed)
    ground = ground + rng.normal(0.0, 5.0, (height, width))[:, :, None]

    rgba = np.zeros((height, width, 4), dtype=float)
    rgba[:, :, :3] = ground
    rgba[:, :, 3] = np.where(yy >= top, 255, 0)
    layer = Image.fromarray(np.clip(rgba, 0, 255).astype("uint8"), "RGBA")

    haze = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(haze).rectangle([0, top - height * 0.012, width, top + height * 0.045], fill=(226, 220, 205, 70))
    layer = Image.alpha_composite(layer, haze.filter(ImageFilter.GaussianBlur(width * 0.014)))
    ImageDraw.Draw(layer).line([(0, top), (width, top)], fill=(226, 221, 208, 200), width=max(2, int(height * 0.0018)))

    mare = Image.new("RGBA", size, (0, 0, 0, 0))
    mdraw = ImageDraw.Draw(mare)
    for _ in range(7):
        mx = rng.uniform(0, width)
        my = rng.uniform(top + height * 0.02, height)
        mw = rng.uniform(0.10, 0.26) * width
        mh = rng.uniform(0.02, 0.06) * height
        mdraw.ellipse([mx - mw, my - mh, mx + mw, my + mh], fill=(46, 44, 40, 46))
    layer = Image.alpha_composite(layer, mare.filter(ImageFilter.GaussianBlur(width * 0.02)))
    layer = Image.alpha_composite(layer, crater_layer(size, horizon, seed + 1))

    stones = Image.new("RGBA", size, (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(stones)
    unit = max(1.0, width / 900)
    for _ in range(360):
        x = rng.uniform(0, width)
        y = rng.uniform(top + 6, height)
        radius = rng.uniform(0.5, 2.0) * unit
        shade = int(rng.integers(70, 132))
        sdraw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(shade, shade - 5, shade - 14, 110))
    layer = Image.alpha_composite(layer, stones.filter(ImageFilter.GaussianBlur(width * 0.0008)))

    return layer


def phase_one() -> Image.Image:
    width, height = 900, 1600
    scale = 2
    w, h = width * scale, height * scale

    canvas = gradient((w, h), SPACE_TOP, SPACE_BOTTOM)
    canvas = add_glow(canvas, (w * 0.24, h * 0.74), w * 0.95, (24, 32, 50), 0.9)
    canvas = add_glow(canvas, (w * 0.78, h * 0.10), w * 0.50, (30, 36, 62), 0.7)
    image = canvas.convert("RGBA")
    image = Image.alpha_composite(image, star_field((w, h), 340, seed=11, bright=14))
    image = Image.alpha_composite(image, earth((w, h), (w * 0.79, h * 0.125), w * 0.085))

    ridges = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rdraw = ImageDraw.Draw(ridges)
    base = h * 0.615
    points: list[tuple[float, float]] = [(0, h)]
    steps = 26
    for step in range(steps + 1):
        x = w * step / steps
        peak = base + np.sin(step * 0.9) * h * 0.012 + np.cos(step * 1.7) * h * 0.018
        points.append((x, peak))
    points.append((w, h))
    rdraw.polygon(points, fill=(22, 28, 43, 255))
    image = Image.alpha_composite(image, ridges)

    image = Image.alpha_composite(image, moon_ground((w, h), 0.705, seed=3))

    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w / 2) / (w / 2)
    ny = (yy - h / 2) / (h / 2)
    vignette = np.clip(1.0 - 0.42 * (nx**2 * 0.8 + ny**2 * 0.7), 0.0, 1.0)
    shaded = np.asarray(image.convert("RGB"), dtype=float) * vignette[:, :, None]

    return Image.fromarray(np.clip(shaded, 0, 255).astype("uint8"), "RGB").resize((width, height), Image.LANCZOS)


def card() -> Image.Image:
    width, height = 600, 400
    scale = 3
    w, h = width * scale, height * scale

    canvas = gradient((w, h), (13, 15, 25), (27, 24, 43))
    canvas = add_glow(canvas, (w * 0.50, h * 0.38), w * 0.60, (38, 56, 76), 1.0)
    canvas = add_glow(canvas, (w * 0.20, h * 0.94), w * 0.55, (40, 62, 54), 0.9)
    image = canvas.convert("RGBA")
    image = Image.alpha_composite(image, star_field((w, h), 170, seed=21, bright=9))
    image = Image.alpha_composite(image, earth((w, h), (w * 0.815, h * 0.235), w * 0.115))

    beam = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(beam).polygon(
        [(w * 0.36, h * 0.62), (w * 0.64, h * 0.62), (w * 0.84, h * 1.02), (w * 0.16, h * 1.02)],
        fill=(*MINT, 44),
    )
    image = Image.alpha_composite(image, beam.filter(ImageFilter.GaussianBlur(w * 0.014)))
    image = Image.alpha_composite(image, moon_ground((w, h), 0.84, seed=9))

    disc_w, disc_h = int(w * 0.56), int(h * 0.31)
    halo = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse(
        [w * 0.5 - disc_w * 0.55, h * 0.36, w * 0.5 + disc_w * 0.55, h * 0.72],
        fill=(*MINT, 55),
    )
    image = Image.alpha_composite(image, halo.filter(ImageFilter.GaussianBlur(w * 0.02)))
    disc = saucer(disc_w, disc_h)
    image.alpha_composite(disc, (int(w * 0.5 - disc_w / 2), int(h * 0.29)))

    return image.convert("RGB").resize((width, height), Image.LANCZOS)


def main() -> None:
    CARD_OUT.parent.mkdir(parents=True, exist_ok=True)
    SPRITE_OUT.parent.mkdir(parents=True, exist_ok=True)
    PHASE_OUT.parent.mkdir(parents=True, exist_ok=True)

    card().save(CARD_OUT, optimize=True)
    saucer(360, 200).save(SPRITE_OUT, optimize=True)
    phase_one().save(PHASE_OUT, optimize=True)
    print(f"ok: {CARD_OUT.name}, {SPRITE_OUT.name}, {PHASE_OUT.name}")


if __name__ == "__main__":
    main()
