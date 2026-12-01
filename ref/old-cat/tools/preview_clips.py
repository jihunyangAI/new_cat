"""방의 자리에 특정 클립(가운데 프레임)을 합성해서 크기·위치를 확인한다 (M8 소품 클립 보정용).
사용법: python tools/preview_clips.py <출력.png> room:spot:clip[:scale] ...
"""
import re, json, sys, cv2, numpy as np
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parent.parent.as_posix()
src = open(f'{root}/shared/sim/rooms.ts', encoding='utf-8').read()
meta = json.load(open(f'{root}/src/data/clipMeta.json'))
rooms = {}
for m in re.finditer(r"(r\d): \{.*?spots: \[(.*?)\]", src, re.S):
    rooms[m.group(1)] = {s[0]: dict(x=float(s[1]), y=float(s[2]), size=float(s[3])) for s in re.findall(r"id: '([^']+)', x: ([\d.]+), y: ([\d.]+), size: ([\d.]+)", m.group(2))}

def frame(cid, pos=0.5):
    cap = cv2.VideoCapture(f'{root}/public/assets/clips/{cid}.mp4')
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(n * pos))
    ok, f = cap.read(); cap.release()
    h = f.shape[0] // 2
    return f[:h].astype(np.float32), f[h:, :, :1].astype(np.float32) / 255

outs = []
for arg in sys.argv[2:]:
    parts = arg.split(':')
    r, sp, cid = parts[:3]
    scale = float(parts[3]) if len(parts) > 3 else 1.0
    s = rooms[r][sp]
    bg = np.array(Image.open(f'{root}/public/assets/bg/{r}-day.webp').convert('RGB'))[:, :, ::-1].astype(np.float32)
    H, W = bg.shape[:2]
    m = meta[cid]; c, a = frame(cid)
    k = s['size'] * scale * W / np.sqrt(m['catArea'])
    w, h = int(m['w'] * k), int(m['h'] * k)
    c = cv2.resize(c, (w, h)); a = cv2.resize(a, (w, h))[..., None]
    x = int(s['x'] * W - m['centerX'] * w); y = int(s['y'] * H - m['footY'] * h)
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(W, x + w), min(H, y + h)
    bg[y0:y1, x0:x1] = c[y0 - y:y1 - y, x0 - x:x1 - x] + (1 - a[y0 - y:y1 - y, x0 - x:x1 - x]) * bg[y0:y1, x0:x1]
    im = np.clip(bg, 0, 255).astype(np.uint8)
    cv2.putText(im, f'{cid} x{scale}', (20, 60), cv2.FONT_HERSHEY_SIMPLEX, 1.6, (0, 0, 255), 3)
    outs.append(cv2.resize(im, (W * 3 // 10, H * 3 // 10)))
cv2.imwrite(sys.argv[1], np.hstack(outs))
