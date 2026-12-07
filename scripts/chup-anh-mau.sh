#!/usr/bin/env bash
# Chụp ảnh đại diện cho từng mẫu (dùng ở trang bán hàng). Cần server đang chạy (npm run dev) và Google Chrome.
#   bash scripts/chup-anh-mau.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser)
TMP=$(mktemp -d)
mkdir -p src/assets/mau
for m in $(ls public/mau); do
  for kieu in bia dau; do
    q="khach=Qu%C3%BD%20kh%C3%A1ch"; [ "$kieu" = dau ] && q="mo=1"
    timeout 40 "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=390,780 --virtual-time-budget=4000 \
      --force-prefers-reduced-motion --screenshot="$TMP/$m-$kieu.png" "http://localhost:${PORT:-8686}/mau/$m/?$q" >/dev/null 2>&1
  done
done
python3 - "$TMP" <<'PY'
import sys, glob, os
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    Image.open(f).convert('RGB').save('src/assets/mau/' + os.path.basename(f)[:-4] + '.jpg', quality=80, optimize=True, progressive=True)
PY
rm -rf "$TMP"; ls src/assets/mau
