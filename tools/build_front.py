"""계단 난간 가림판 만들기: 진주가 난간 뒤로 지나가게, 난간과 그 앞의 나뭇잎 모양을 뽑는다.

방 그림(r7)과 집 그림에서 난간은 크림색 벽보다 진하고 노랗다. 난간이 있는 영역 안에서 주변 벽보다 어둡거나
진한 점을 고르고, 손잡이와 디딤판 아래의 벽은 손으로 잰 선과 다각형으로 더한다.
시간대마다 그림의 모양은 같으므로 낮 그림에서 한 번만 만든다.

    python tools/build_front.py
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def build(src, size, region, solid, rails, box, window, out, show, gain=1.0):
    """src 그림을 size로 읽는다. region: 살대를 찾을 영역, solid: 통째로 가리는 다각형들,
    rails: [(점들, 굵기)] 손잡이. 좌표는 모두 size 기준 px. box: 처리할 영역, window: 벽 색을 재는 범위(px)"""
    im = Image.open(src).convert('RGB').resize(size, Image.LANCZOS)
    x0, y0, x1, y1 = box
    a = np.asarray(im.crop(box)).astype(np.float32)
    lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
    yel = a[..., 0] - a[..., 2]
    # 주변 벽의 밝기와 노란 정도 (살대는 가늘어서 중간값에 묻힌다)
    med = lambda v: np.asarray(Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(window))).astype(np.float32)
    dark = med(lum) - lum
    more = yel - med(yel)
    score = np.maximum(dark / 26, more / 26) * gain
    green = (a[..., 1] > a[..., 0] - 2) & (a[..., 1] > a[..., 2] + 14)
    score = np.where(green, 1.5, score)
    alpha = np.clip((score - 0.55) / 0.5, 0, 1)

    zone = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(zone).polygon([(x - x0, y - y0) for x, y in region], fill=255)
    alpha *= np.asarray(zone) / 255
    m = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    d = ImageDraw.Draw(m)
    for poly in solid:
        d.polygon([(x - x0, y - y0) for x, y in poly], fill=255)
    for pts, w in rails:
        d.line([(x - x0, y - y0) for x, y in pts], fill=255, width=w, joint='curve')
    full = Image.new('L', size, 0)
    full.paste(m, (x0, y0))
    rgba = Image.merge('RGBA', [Image.new('L', size, 255)] * 3 + [full])
    rgba.save(out, quality=90, method=6)
    prev = Image.new('RGB', size, (255, 0, 255))
    prev.paste(im, (0, 0), full)
    prev.crop(box).save(show)


# 방 그림 (계단, r7): 1080 x 1910
NOSES = [(0, 55), (55, 95), (108, 180), (155, 258), (200, 325), (238, 390), (278, 452), (320, 520), (352, 568)]
build(
    'public/assets/bg/r7-day.webp', (1080, 1910),
    region=[(0, -5), (150, -5), (400, 430), (535, 505), (535, 800), (380, 800), (352, 575)] + NOSES[::-1],
    solid=[NOSES + [(352, 640), (0, 640)]],
    rails=[([(152, 0), (200, 85), (270, 200), (345, 330), (395, 425), (398, 445), (440, 465), (495, 492), (527, 515), (520, 545)], 13),
           ([(522, 530), (490, 600), (466, 650)], 20)],
    box=(0, 0, 560, 820), window=41, out='public/assets/bg/r7-front.webp', show='.playwright-mcp/front-r7.png')

# 집 그림: 1024 기준의 두 배 (2048)
s = 2


def h(*pts):
    return [((600 + x / 3.5) * s, (330 + y / 3.5) * s) for x, y in pts]


HN = [(70, 1150), (90, 1165), (118, 1212), (140, 1250), (165, 1295), (190, 1335), (215, 1380), (243, 1385)]
build(
    'public/assets/house/house-day.webp', (2048, 2048),
    region=h((74, 1036), (118, 1036), (250, 1290), (338, 1335), (340, 1620), (250, 1620), (243, 1385)) + h(*HN)[::-1],
    solid=[h(*HN, (243, 1440), (70, 1440))],
    rails=[(h((120, 1040), (160, 1120), (215, 1225), (250, 1292), (300, 1315), (335, 1338)), 5),
           (h((335, 1340), (320, 1420), (290, 1490)), 7)],
    box=(1240, 1240, 1400, 1600), window=21, out='public/assets/house/stairs-front.webp', show='.playwright-mcp/front-house.png', gain=1.2)
