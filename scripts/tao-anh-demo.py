"""Tạo ảnh minh hoạ cho thiệp demo (tự vẽ, không dùng ảnh của ai). Chạy: python3 scripts/tao-anh-demo.py"""
import random, math, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'demo')
os.makedirs(OUT, exist_ok=True)
BANG_MAU = [((247, 214, 200), (188, 120, 132)), ((214, 228, 240), (126, 148, 190)), ((240, 228, 205), (176, 140, 98)),
            ((222, 236, 214), (110, 150, 112)), ((250, 224, 228), (160, 110, 160)), ((236, 222, 206), (120, 100, 90)),
            ((30, 44, 82), (196, 160, 98)), ((252, 236, 210), (214, 140, 110))]

def doc(w, h, c1, c2):
    im = Image.new('RGB', (w, h))
    px = im.load()
    for y in range(h):
        t = y / h
        r, g, b = (int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = (r, g, b)
    return im

def ve(i, w, h, seed):
    random.seed(seed)
    c1, c2 = BANG_MAU[i % len(BANG_MAU)]
    im = doc(w, h, c1, c2).convert('RGBA')
    lop = Image.new('RGBA', (w, h), (255, 255, 255, 0))
    d = ImageDraw.Draw(lop)
    for _ in range(26):  # đốm sáng bokeh
        r = random.randint(w // 30, w // 9)
        x, y = random.randint(0, w), random.randint(0, int(h * .7))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, random.randint(25, 70)))
    lop = lop.filter(ImageFilter.GaussianBlur(w / 90))
    im = Image.alpha_composite(im, lop)
    d = ImageDraw.Draw(im)
    # đồi
    d.ellipse((-w * .3, h * .78, w * 1.3, h * 1.5), fill=tuple(int(v * .82) for v in c2) + (255,))
    # hai người (bóng)
    s = h / 900
    toi = (52, 40, 44, 235) if i % len(BANG_MAU) != 6 else (12, 18, 36, 240)
    cx = w * (.42 + random.uniform(-.06, .06)); dy = h * .80
    def nguoi(x, cao, vay):
        d.ellipse((x - 26 * s, dy - cao - 52 * s, x + 26 * s, dy - cao), fill=toi)
        if vay:
            d.polygon([(x - 22 * s, dy - cao + 4 * s), (x + 22 * s, dy - cao + 4 * s), (x + 75 * s, dy), (x - 75 * s, dy)], fill=toi)
        else:
            d.rounded_rectangle((x - 30 * s, dy - cao + 2 * s, x + 30 * s, dy), radius=int(14 * s), fill=toi)
    nguoi(cx - 34 * s, 300 * s, False)
    nguoi(cx + 40 * s, 270 * s, True)
    d.ellipse((cx - 2 * s, dy - 200 * s, cx + 22 * s, dy - 176 * s), fill=(250, 240, 240, 255))  # tay nắm
    return im.convert('RGB')

for i, (w, h) in enumerate([(1080, 1350)] + [(900, 1200)] * 8):
    ten = 'bia.jpg' if i == 0 else 'anh-%d.jpg' % i
    ve(i, w, h, i * 7 + 3).save(os.path.join(OUT, ten), quality=82, optimize=True, progressive=True)

# ảnh chia sẻ (1200x630) cho Zalo/Facebook
og = ve(4, 1200, 630, 99)
d = ImageDraw.Draw(og)
try:
    f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', 64)
    f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 30)
except OSError:
    f1 = f2 = ImageFont.load_default()
d.text((600, 250), 'Minh Khang & Ngọc Hân', font=f1, fill=(255, 255, 255), anchor='mm', stroke_width=2, stroke_fill=(120, 70, 90))
d.text((600, 330), 'Trân trọng kính mời · 17.01.2027', font=f2, fill=(255, 255, 255), anchor='mm', stroke_width=1, stroke_fill=(120, 70, 90))
og.save(os.path.join(OUT, 'chia-se.jpg'), quality=82, optimize=True)

# mã QR MẪU (không quét được, chỉ để minh hoạ bố cục)
q = Image.new('RGB', (330, 330), 'white'); d = ImageDraw.Draw(q); random.seed(5); o = 10
for y in range(29):
    for x in range(29):
        if random.random() < .45:
            d.rectangle((20 + x * o, 20 + y * o, 20 + x * o + o - 1, 20 + y * o + o - 1), fill='black')
for (x, y) in [(20, 20), (230, 20), (20, 230)]:
    d.rectangle((x, y, x + 79, y + 79), fill='white'); d.rectangle((x, y, x + 69, y + 69), outline='black', width=10)
    d.rectangle((x + 20, y + 20, x + 49, y + 49), fill='black')
d.rectangle((115, 145, 215, 185), fill='white', outline=(200, 30, 40), width=3)
d.text((165, 165), 'QR MẪU', font=f2 if f2 else None, fill=(200, 30, 40), anchor='mm')
q.save(os.path.join(OUT, 'qr-mau.png'))
print('xong')
