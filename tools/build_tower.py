"""옥상 시계탑 그림 만들기.

assets-raw/tower/clocktower.png (투명 배경, 바늘과 글자가 없는 탑)를 잘라 public/assets/tower.webp로 줄이고,
옥상 방 그림(r9)에서 탑이 보이는 곳만 남기는 가림판을 만든다: 탑은 난간 뒤에 서 있으므로
난간 아래, 난간 위로 올라온 야자 잎, 왼쪽 꽃은 탑 앞에 있다.

    python tools/build_tower.py
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# src/clockTower.ts의 좌표는 이 크기(802 x 2647) 기준이다
CROP = (356, 15, 1158, 2662)
im = Image.open('assets-raw/tower/clocktower.png').convert('RGBA').crop(CROP)
im.resize((601, 1985), Image.LANCZOS).save('public/assets/tower.webp', quality=88, method=6)

room = Image.open('public/assets/bg/r9-day.webp').convert('RGB')
a = np.asarray(room).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
yy, xx = np.mgrid[: room.height, : room.width]
leaf = (yy > 895) & (xx > 360) & (xx < 560) & (g > b + 24) & (g >= r - 12)
flower = (yy > 560) & (yy < 1000) & (xx < 300) & ((r > g + 60) | (g > b + 24))
front = Image.fromarray(((leaf | flower) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
mask = Image.new('L', room.size, 0)
EDGE = [(0, 990), (200, 967), (250, 962), (300, 957), (375, 949), (450, 940), (500, 934), (550, 930), (600, 924), (640, 919), (1080, 870)]
ImageDraw.Draw(mask).polygon([(0, 0), *EDGE, (1080, 0)], fill=255)
mask.paste(0, (0, 0), front)
mask = mask.filter(ImageFilter.GaussianBlur(0.7))
Image.merge('RGBA', [Image.new('L', room.size, 255)] * 3 + [mask]).save('public/assets/bg/r9-tower.webp', quality=90, method=6)
