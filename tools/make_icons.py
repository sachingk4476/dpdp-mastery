"""Generate plain app icons (no branding): a teal square with a section sign."""
from PIL import Image, ImageDraw, ImageFont
import pathlib
out = pathlib.Path(__file__).resolve().parent.parent / "app" / "icons"
out.mkdir(parents=True, exist_ok=True)
def font(size):
    for name in ["georgiab.ttf", "georgia.ttf", "DejaVuSerif-Bold.ttf", "arialbd.ttf"]:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()
def make(size, pad_ratio, name):
    img = Image.new("RGB", (size, size), (31, 78, 95))
    d = ImageDraw.Draw(img)
    f = font(int(size * (0.62 - pad_ratio)))
    text = "§"
    b = d.textbbox((0, 0), text, font=f)
    w, h = b[2] - b[0], b[3] - b[1]
    d.text(((size - w) / 2 - b[0], (size - h) / 2 - b[1]), text, font=f, fill=(247, 246, 242))
    img.save(out / name)
make(192, 0, "icon-192.png")
make(512, 0, "icon-512.png")
make(512, 0.14, "icon-maskable-512.png")
make(180, 0, "apple-touch-icon.png")
print("icons written")
