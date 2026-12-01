"""방마다 모든 자리(shared/sim/rooms.ts)에 진주 첫 프레임을 합성해 크기·위치를 확인한다.
사용법: python tools/preview_spots.py <크기배율, 보통 1> <출력.png>   (빨간 상자 = iPhone 세로 화면에 보이는 폭)
"""
import re, json, sys, cv2, numpy as np
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parent.parent.as_posix()
src = open(f'{root}/shared/sim/rooms.ts', encoding='utf-8').read()
meta = json.load(open(f'{root}/src/data/clipMeta.json'))
SCALE = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
rooms = {}
for m in re.finditer(r"(r\d): \{.*?spots: \[(.*?)\]", src, re.S):
    rooms[m.group(1)] = [dict(id=s[0], x=float(s[1]), y=float(s[2]), size=float(s[3]), surface=s[4]) for s in re.findall(r"id: '([^']+)', x: ([\d.]+), y: ([\d.]+), size: ([\d.]+), surface: '(\w+)'", m.group(2))]
def frame(cid):
    cap = cv2.VideoCapture(f'{root}/public/assets/clips/{cid}.mp4'); ok, f = cap.read(); cap.release()
    h = f.shape[0]//2
    c = f[:h].astype(np.float32); a = f[h:, :, :1].astype(np.float32)/255
    return c, a
CL = {'soft': 'a006-loaf', 'floor': 'a008-look-around', 'window': 'a097-sunset-watch'}
outs = []
for r, spots in rooms.items():
    bg = np.array(Image.open(f'{root}/public/assets/bg/{r}-day.webp').convert('RGB'))[:, :, ::-1].astype(np.float32)
    H, W = bg.shape[:2]
    for s in spots:
        cid = CL[s['surface']]
        adj = 1.0
        if s['id'] == 'bowls': cid, adj = 'a027-eat', 0.82
        m = meta[cid]; c, a = frame(cid)
        k = s['size']*SCALE*adj*W/np.sqrt(m['catArea'])
        w, h = int(m['w']*k), int(m['h']*k)
        c = cv2.resize(c, (w, h)); a = cv2.resize(a, (w, h))[..., None]
        x = int(s['x']*W - m['centerX']*w); y = int(s['y']*H - m['footY']*h)
        x0, y0 = max(0, x), max(0, y); x1, y1 = min(W, x+w), min(H, y+h)
        bg[y0:y1, x0:x1] = c[y0-y:y1-y, x0-x:x1-x] + (1-a[y0-y:y1-y, x0-x:x1-x])*bg[y0:y1, x0:x1]
    # 아이폰 화면 폭(가운데 82%)
    cw = int(W*0.82); ox = (W-cw)//2
    im = np.clip(bg, 0, 255).astype(np.uint8)
    cv2.rectangle(im, (ox, 0), (ox+cw, H-1), (0, 0, 255), 3)
    outs.append(cv2.resize(im, (W*2//5, H*2//5)))
cv2.imwrite(sys.argv[2], np.hstack(outs))
