from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "frontend" / "favicon.ico"

SCALE = 8
SIZE = 100 * SCALE

image = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(image)


def scale_box(coords):
    return tuple(value * SCALE for value in coords)


def scale_points(points):
    return [
        (x * SCALE, y * SCALE)
        for x, y in points
    ]


draw.rounded_rectangle(
    scale_box((1, 1, 99, 99)),
    radius=20 * SCALE,
    fill="#17191a",
)

draw.ellipse(
    scale_box((43, 12, 57, 26)),
    outline="#00b894",
    width=4 * SCALE,
)

draw.line(
    scale_points([(50, 26), (50, 45)]),
    fill="#257de0",
    width=4 * SCALE,
)

draw.polygon(
    scale_points([
        (35, 44),
        (50, 44),
        (50, 81),
        (35, 59),
    ]),
    fill="#257de0",
)

draw.polygon(
    scale_points([
        (50, 44),
        (65, 44),
        (65, 59),
        (50, 81),
    ]),
    fill="#1b63b8",
)

draw.line(
    scale_points([(28, 89), (72, 89)]),
    fill="#00b894",
    width=4 * SCALE,
)

for x in (28, 72):
    draw.ellipse(
        scale_box((x - 2, 87, x + 2, 91)),
        fill="#00b894",
    )

image.save(
    OUTPUT,
    format="ICO",
    sizes=[
        (16, 16),
        (32, 32),
        (48, 48),
        (64, 64),
    ],
)

print(f"Favicon criado em {OUTPUT}")