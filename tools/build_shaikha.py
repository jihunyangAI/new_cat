"""소풍의 샤이카 클립 만들기 (new_plan.md 5.2-1).

초록 배경에서 찍은 영상(assets-raw/shaikha/)의 배경을 지우고, 진주 클립과 같은 "알파 패킹" MP4
[위: 미리 곱한 색 (검은 배경 위), 아래: 투명도]로 public/assets/shaikha/에 저장한다.
모든 클립은 같은 배율(서 있는 키 = STAND_H px)로 맞추고, 화면에 놓을 기준점을 src/data/shaikha.json에 적는다.

  walk   걷기 한 주기 (반복). 이음새에서 디딘 발이 튀지 않게 프레임마다 조금씩 옮겨 두었다
  stop   걷던 걸음에서 서 있는 자세로 (0.33초)
  start  서 있는 자세에서 걷던 걸음으로 (stop을 거꾸로)
  down   서 있다가 앉아서 눕기
  idle   누워서 쉬기 (반복. 처음과 끝 장면이 같다)
  up     일어나기 (down을 거꾸로)

    python tools/build_shaikha.py
"""
import json
import subprocess

import cv2
import numpy as np

RAW = 'assets-raw/shaikha/'
OUT = 'public/assets/shaikha/'
FPS = 24
STAND_H = 520  # 서 있는 키 (클립 px)
LOOP_S, LOOP_P = 39, 30  # 걷기 원본에서 한 주기
WALK_SPEED = 11.3  # 원본에서 디딘 발이 밀리는 속도 (px/프레임, 프레임 43~48, 60~68에서 잼)
WRAP = 15  # 주기 끝에서 처음으로 돌아갈 때 디딘 발이 튀는 거리 (원본 px)
MARGIN = 12


def read(path):
    cap = cv2.VideoCapture(path)
    out = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        out.append(f)
    return out


def alpha_of(f):
    b, g, r = [f[..., i].astype(np.float32) for i in range(3)]
    spill = g - np.maximum(r, b)
    return 1 - np.clip((spill - 18) / 40, 0, 1)


def premul(f, a):
    """초록이 번진 가장자리 색을 걷어 내고, 검은 배경 위에 미리 곱한 색으로"""
    c = f.astype(np.float32)
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2]) * 1.02)
    return c * a[..., None]


def bbox(a, thr=0.5):
    m = a > thr
    ys = np.nonzero(m.any(axis=1))[0]
    xs = np.nonzero(m.any(axis=0))[0]
    return xs[0], xs[-1], ys[0], ys[-1]


def shift(f, dx):
    M = np.float32([[1, 0, dx], [0, 1, 0]])
    return cv2.warpAffine(f, M, (f.shape[1], f.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def write(name, layers, crop):
    """layers: (색, 알파) 목록. crop: (x0, y0, x1, y1)"""
    x0, y0, x1, y1 = crop
    w, h = x1 - x0, y1 - y0
    w -= w % 2
    h -= h % 2
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h * 2}', '-r', str(FPS), '-i', '-',
                           '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', '-an',
                           OUT + name + '.mp4'], stdin=subprocess.PIPE)
    for c, a in layers:
        cc = np.clip(c[y0:y0 + h, x0:x0 + w], 0, 255).astype(np.uint8)
        a8 = np.clip(a[y0:y0 + h, x0:x0 + w] * 255 + 0.5, 0, 255).astype(np.uint8)
        ff.stdin.write(np.vstack([cc, cv2.cvtColor(a8, cv2.COLOR_GRAY2BGR)]).tobytes())
    ff.stdin.close()
    ff.wait()
    return int(w), int(h)


def union_crop(alphas, shape):
    xs0, xs1, ys0, ys1 = [], [], [], []
    for a in alphas:
        b = bbox(a, 0.02)
        xs0.append(b[0]); xs1.append(b[1]); ys0.append(b[2]); ys1.append(b[3])
    H, W = shape
    return max(0, min(xs0) - MARGIN), max(0, min(ys0) - MARGIN), min(W, max(xs1) + MARGIN + 2), min(H, max(ys1) + MARGIN + 2)


def scaled(frames, k):
    out = []
    for f in frames:
        g = cv2.resize(f, (round(f.shape[1] * k), round(f.shape[0] * k)), interpolation=cv2.INTER_AREA)
        a = alpha_of(g)
        out.append((premul(g, a), a))
    return out


meta = {'fps': FPS, 'standH': STAND_H}

# ---- 걷기 ----
walk = read(RAW + 'walk-side.mp4')
a0 = alpha_of(walk[0])
wx0, wx1, wy0, wy1 = bbox(a0)
kw = STAND_H / (wy1 - wy0)
loop = [shift(walk[LOOP_S + i], i * WRAP / LOOP_P) for i in range(LOOP_P)]


# 멈출 장면: 다리 모양이 서 있는 장면과 가장 비슷한 프레임
def legs(f):
    return cv2.resize(alpha_of(f)[int(wy1 - (wy1 - wy0) * 0.3):int(wy1)], (80, 40))


ref = legs(walk[0])
stop_i = min(range(LOOP_P), key=lambda i: float(np.mean(np.abs(legs(loop[i]) - ref))))
walk_l = scaled(loop, kw)
stand_l = scaled([walk[0]], kw)[0]
stop_l = []
for k in range(8):
    t = (k + 1) / 8
    (c1, a1), (c2, a2) = walk_l[stop_i], stand_l
    stop_l.append((c1 * (1 - t) + c2 * t, a1 * (1 - t) + a2 * t))
crop = union_crop([a for _, a in walk_l + [stand_l]], walk_l[0][1].shape)
w, h = write('walk', walk_l, crop)
write('stop', stop_l, crop)
write('start', list(reversed(stop_l)), crop)
sx0, sx1, sy0, sy1 = bbox(stand_l[1])
meta['walk'] = {
    'w': w, 'h': h,
    # 서 있을 때 몸 가운데와 발바닥 (클립 px)
    'x': round((sx0 + sx1) / 2 - crop[0], 1), 'floor': round(sy1 - crop[1], 1),
    'frames': LOOP_P,
    # 땅을 디딘 발이 미끄러지지 않는 이동 속도 (클립 px/초). 이음새 보정으로 프레임마다 옮긴 만큼을 뺀다
    'speed': round((WALK_SPEED - WRAP / LOOP_P) * kw * FPS, 2),
    # 걷기 주기에서 멈추는 장면 (stop 클립이 이 장면에서 시작한다)
    'stopAt': stop_i,
}

# ---- 눕기 / 쉬기 / 일어나기 ----
down = read(RAW + 'lie-down.mp4')
idle = read(RAW + 'lie-idle.mp4')
d0 = alpha_of(down[0])
dx0, dx1, dy0, dy1 = bbox(d0)
kd = STAND_H / (dy1 - dy0)
down_l = scaled(down, kd)
idle_l = scaled(idle, kd)
crop = union_crop([a for _, a in down_l + idle_l], down_l[0][1].shape)
w, h = write('down', down_l, crop)
write('up', list(reversed(down_l)), crop)
write('idle', idle_l, crop)
sx0, sx1, sy0, sy1 = bbox(down_l[0][1])
lx0, lx1, ly0, ly1 = bbox(down_l[-1][1])
meta['lie'] = {
    'w': w, 'h': h,
    'x': round((sx0 + sx1) / 2 - crop[0], 1), 'floor': round(sy1 - crop[1], 1),
    'down': len(down_l), 'idle': len(idle_l),
    # 누운 몸의 왼쪽 끝과 오른쪽 끝 (클립 px)
    'lieX0': round(lx0 - crop[0], 1), 'lieX1': round(lx1 - crop[0], 1),
}
with open('src/data/shaikha.json', 'w', encoding='utf-8') as fp:
    json.dump(meta, fp, indent=1, default=float)
print(json.dumps(meta, indent=1, default=float))
