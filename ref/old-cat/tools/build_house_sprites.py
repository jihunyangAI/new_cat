"""집 전체 화면(HouseView)용 작은 진주 스프라이트를 클립에서 뽑는다.
알파 패킹 영상(위: 미리 곱한 색, 아래: 투명도) → 투명 webp 한 줄 (프레임을 가로로 이어 붙임) + 크기 정보 json.
사용법: python tools/build_house_sprites.py
"""
import json, cv2, numpy as np
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
meta = json.load(open(root / 'src/data/clipMeta.json'))
out = root / 'public/assets/house'
out.mkdir(parents=True, exist_ok=True)

# 이름: (클립, 프레임 수, 재생 fps)
SPRITES = {
    'walk': ('a068-walk', 16, 14),
    'run': ('a042-zoomies', 16, 18),
    'sit': ('a008-look-around', 12, 6),
    'loaf': ('a006-loaf', 8, 4),
    'sleep': ('a016-donut-sleep', 8, 3),
    'groom': ('a004-face-wash', 12, 8),
    'play': ('a034-butt-wiggle', 12, 10),
    'window': ('a097-sunset-watch', 8, 4),
    'eat': ('a027-eat', 12, 8),
}
H = 128  # 시트 한 칸 높이 (화면에서는 약 1/3~1/2 크기로 보인다)

def frames(cid, n):
    cap = cv2.VideoCapture(str(root / f'public/assets/clips/{cid}.mp4'))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    res = []
    for i in range(n):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(i * total / n))
        ok, f = cap.read()
        if not ok:
            break
        h = f.shape[0] // 2
        c = f[:h, :, ::-1].astype(np.float32)
        a = f[h:2 * h, :, 0].astype(np.float32) / 255
        res.append((c, a))
    cap.release()
    return res

info = {}
for name, (cid, n, fps) in SPRITES.items():
    m = meta[cid]
    x0, y0, x1, y1 = m['union']
    pad = 6
    x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(m['w'], x1 + pad), min(m['h'], y1 + pad)
    cw, ch = x1 - x0, y1 - y0
    k = H / ch
    W = int(round(cw * k))
    cells = []
    for c, a in frames(cid, n):
        c, a = c[y0:y1, x0:x1], a[y0:y1, x0:x1]
        rgb = np.clip(c / np.maximum(a[..., None], 1e-3), 0, 255)
        # 털 색은 어둡게 (렌더러와 같은 처리: 반투명 테두리는 밝은 배경이 남지 않게)
        cap = 255 * (0.28 + 0.72 * np.clip((a - 0.3) / 0.67, 0, 1))
        rgb = np.minimum(rgb, cap[..., None])
        rgba = np.dstack([rgb, a * 255]).astype(np.uint8)
        cells.append(np.array(Image.fromarray(rgba, 'RGBA').resize((W, H), Image.LANCZOS)))
    sheet = np.hstack(cells)
    Image.fromarray(sheet, 'RGBA').save(out / f'{name}.webp', 'WEBP', quality=88, method=6)
    bx0, _, bx1, _ = m['box']
    info[name] = {
        'frames': len(cells), 'fps': fps, 'w': W, 'h': H,
        # 발 위치와 몸 가운데 (칸 안 비율), 몸 폭 (칸 폭 대비)
        'footY': round((m['footY'] * m['h'] - y0) / ch, 4),
        'centerX': round((m['centerX'] * m['w'] - x0) / cw, 4),
        'bodyW': round((bx1 - bx0) / cw, 4),
    }
    print(name, len(cells), W, H, (out / f'{name}.webp').stat().st_size // 1024, 'KB')

json.dump(info, open(root / 'src/data/houseSprites.json', 'w'), indent=1)
