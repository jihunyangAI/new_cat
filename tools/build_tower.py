"""옥상 시계탑 그림 만들기.

assets-raw/tower/clocktower.png (투명 배경, 바늘과 글자가 없는 탑)를 잘라 public/assets/tower.webp로 줄인다.
탑은 집 화면에만 있다 (방 화면 옥상에서는 풍경을 가려 뺐다).

    python tools/build_tower.py
"""
from PIL import Image

# src/clockTower.ts의 좌표는 이 크기(802 x 2647) 기준이다
CROP = (356, 15, 1158, 2662)
im = Image.open('assets-raw/tower/clocktower.png').convert('RGBA').crop(CROP)
im.resize((601, 1985), Image.LANCZOS).save('public/assets/tower.webp', quality=88, method=6)

