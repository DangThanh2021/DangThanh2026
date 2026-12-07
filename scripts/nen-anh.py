"""Nén ảnh khách gửi và tạo ảnh chia sẻ Zalo/Facebook.

  python3 scripts/nen-anh.py src/anh/khang-han
  python3 scripts/nen-anh.py src/anh/khang-han --chia-se "Minh Khang & Ngọc Hân" "17.01.2027"

- Mọi ảnh .jpg/.jpeg/.png/.webp/.heic(nếu đọc được) được thu về cạnh dài tối đa 1600px, lưu .jpg chất lượng 80.
- File có tên bắt đầu bằng "qr" được giữ nguyên định dạng (chỉ thu nhỏ nếu quá 1000px) để mã QR luôn sắc nét.
- Ảnh gốc được chuyển vào thư mục con _goc/ (không bị xoá; build tự bỏ qua thư mục này). Chạy lại nhiều lần không nén chồng..
- --chia-se: tạo chia-se.jpg 1200x630 từ bia.jpg, kèm tên cô dâu chú rể và ngày cưới.
"""
import sys, os, shutil
from PIL import Image, ImageOps, ImageDraw, ImageFont, ImageFilter

if len(sys.argv) < 2:
    print(__doc__); sys.exit(1)
thu_muc = sys.argv[1]
goc = os.path.join(thu_muc, '_goc')
os.makedirs(goc, exist_ok=True)
DUOI = ('.jpg', '.jpeg', '.png', '.webp', '.heic')

for ten in sorted(os.listdir(thu_muc)):
    p = os.path.join(thu_muc, ten)
    if not os.path.isfile(p) or not ten.lower().endswith(DUOI) or ten == 'chia-se.jpg':
        continue
    if any(os.path.splitext(g)[0].lower().replace(' ', '-') == os.path.splitext(ten)[0].lower() for g in os.listdir(goc)):
        continue  # đã nén ở lần chạy trước
    try:
        im = ImageOps.exif_transpose(Image.open(p))
    except Exception as e:
        print('  bỏ qua', ten, '-', e); continue
    shutil.move(p, os.path.join(goc, ten))
    co = 1000 if ten.lower().startswith('qr') else 1600
    im.thumbnail((co, co), Image.LANCZOS)
    if ten.lower().startswith('qr'):
        im.save(os.path.join(thu_muc, ten))
        print('  giữ', ten)
    else:
        moi = os.path.splitext(ten)[0].lower().replace(' ', '-') + '.jpg'
        im.convert('RGB').save(os.path.join(thu_muc, moi), quality=80, optimize=True, progressive=True)
        print('  nén', ten, '->', moi, '%dKB' % (os.path.getsize(os.path.join(thu_muc, moi)) // 1024))

if '--chia-se' in sys.argv:
    i = sys.argv.index('--chia-se')
    ten_doi = sys.argv[i + 1] if len(sys.argv) > i + 1 else ''
    ngay = sys.argv[i + 2] if len(sys.argv) > i + 2 else ''
    bia = os.path.join(thu_muc, 'bia.jpg')
    if not os.path.exists(bia):
        print('Không thấy bia.jpg để tạo ảnh chia sẻ.'); sys.exit(1)
    im = ImageOps.fit(Image.open(bia).convert('RGB'), (1200, 630), centering=(0.5, 0.35))
    toi = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(toi)
    for y in range(630):
        d.line([(0, y), (1200, y)], fill=(0, 0, 0, int(150 * max(0, (y - 250) / 380))))
    im = Image.alpha_composite(im.convert('RGBA'), toi).convert('RGB')
    d = ImageDraw.Draw(im)
    def font(size, serif=True):
        for f in (['/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'] if serif else ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']) + ['/Library/Fonts/Georgia.ttf', 'C:/Windows/Fonts/georgia.ttf']:
            if os.path.exists(f): return ImageFont.truetype(f, size)
        return ImageFont.load_default()
    d.text((600, 470), ten_doi, font=font(60), fill='white', anchor='mm')
    d.text((600, 545), ('Trân trọng kính mời · ' + ngay) if ngay else 'Trân trọng kính mời', font=font(28, False), fill=(255, 240, 220), anchor='mm')
    im.save(os.path.join(thu_muc, 'chia-se.jpg'), quality=85, optimize=True)
    print('  tạo chia-se.jpg')
print('Xong. Ảnh gốc được giữ trong', goc, '(build tự bỏ qua thư mục _goc).')
