"""걷기와 달리기를 "계속 걷는" 반복 클립으로 다시 만든다.

원본 클립(a068-walk, a042-zoomies)은 서 있다가 걷고 다시 멈춰 서는 5초짜리다.
그대로 반복하면 5초 중 1.5초는 가만히 선 채로 화면을 미끄러진다.
여기서는 실제로 걷는 구간에서 한 걸음 주기만 잘라 이어 붙인다.

만드는 것
- public/assets/clips/walk-loop.mp4, run-loop.mp4 (알파 패킹: 위 색, 아래 투명도)
- public/assets/house/walk.webp, run.webp (집 화면용 작은 그림)
- src/data/clipMeta.json, houseSprites.json 의 해당 항목
- src/data/gait.json (걸음 속도: 1초에 몸길이의 몇 배를 가는지)

구간과 속도는 프레임을 재서 정했다 (걸음 주기: 프레임끼리의 차이가 가장 작은 간격,
속도: 땅을 디딘 발이 뒤로 밀리는 픽셀 수).

사용법: python tools/build_gait.py
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent
clips = root / 'public/assets/clips'
house = root / 'public/assets/house'
W, H2 = 768, 2048
H = H2 // 2
FPS = 24

# 이름: (원본 클립, 주기 시작 프레임, 주기 길이, 반복 횟수, 발이 밀리는 속도 px/프레임, 집 화면 그림 장수)
GAITS = {
    'walk': ('a068-walk', 27, 22, 6, 6.2, 11),
    'run': ('a042-zoomies', 32, 27, 5, 34.0, 9),
}
SEAM = 2  # 이음매에서 겹쳐 섞는 프레임 수


def read_frames(path: Path) -> np.ndarray:
    cmd = ['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H2, W, 3)


def write_clip(path: Path, frames: np.ndarray):
    cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H2}', '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '19', '-g', '12', '-movflags', '+faststart', '-an', str(path)]
    subprocess.run(cmd, input=frames.tobytes(), check=True)


def drift(a: np.ndarray, b: np.ndarray) -> tuple[int, int]:
    """프레임 a에서 b 사이에 몸이 화면 안에서 밀린 양 (가로, 세로 px). 투명도 윤곽으로 잰다."""
    fa = a[H:, :, 0].astype(np.float32)
    fb = b[H:, :, 0].astype(np.float32)
    out = []
    for axis in (0, 1):
        pa, pb = fa.sum(axis=axis), fb.sum(axis=axis)
        best = (-1.0, 0)
        for d in range(-40, 41):
            aa = pa[max(0, -d):len(pa) - max(0, d)]
            bb = pb[max(0, d):len(pb) - max(0, -d)]
            c = float((aa * bb).sum() / (np.sqrt((aa * aa).sum() * (bb * bb).sum()) + 1e-6))
            if c > best[0]:
                best = (c, d)
        out.append(best[1])
    return out[0], out[1]


def shift(frame: np.ndarray, dx: int, dy: int) -> np.ndarray:
    """색 절반과 투명도 절반을 같은 만큼 민다 (가장자리는 비어 있어서 돌려 넣어도 된다)."""
    top = np.roll(frame[:H], (dy, dx), axis=(0, 1))
    bottom = np.roll(frame[H:], (dy, dx), axis=(0, 1))
    return np.concatenate([top, bottom])


def one_cycle(src: np.ndarray, start: int, length: int) -> np.ndarray:
    """한 주기. 제자리걸음이라도 한 주기 동안 몸이 몇 픽셀 밀리므로, 그만큼을 주기 전체에 나눠 되돌려서
    끝이 처음과 같은 자리에서 끝나게 한다. 그 뒤 끝의 몇 프레임을 주기 시작 직전 프레임과 섞는다."""
    dx, dy = drift(src[start], src[start + length])
    print('  drift over one cycle:', dx, dy)
    fix = lambda i: (-int(round(dx * i / length)), -int(round(dy * i / length)))
    cyc = np.stack([shift(src[start + i], *fix(i)) for i in range(length)]).astype(np.float32)
    for k in range(SEAM):
        f = (k + 1) / (SEAM + 1)
        i = length - SEAM + k
        # 주기 시작 직전 프레임 (시작과 같은 자리에 있다)
        cyc[i] = cyc[i] * (1 - f) + src[start - SEAM + k].astype(np.float32) * f
    return np.clip(cyc, 0, 255).astype(np.uint8)


meta = json.load(open(root / 'src/data/clipMeta.json'))
sprites = json.load(open(root / 'src/data/houseSprites.json'))
gait = {}

for name, (cid, start, length, repeats, slide, cells_n) in GAITS.items():
    src = read_frames(clips / f'{cid}.mp4')
    cyc = one_cycle(src, start, length)
    out_id = f'{name}-loop'
    write_clip(clips / f'{out_id}.mp4', np.concatenate([cyc] * repeats))

    # 이 구간에서 진주가 차지하는 범위
    alpha = cyc[:, H:, :, 0].astype(np.float32) / 255
    solid = alpha.max(axis=0) > 0.5
    xs = np.where(solid.any(axis=0))[0]
    ys = np.where(solid.any(axis=1))[0]
    union = [int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1]
    m = dict(meta[cid])
    # catArea와 footY는 원본 그대로 둔다 (다른 클립과 이어질 때 몸 크기와 발 높이가 달라지지 않게)
    m.update(frames=length * repeats, duration=round(length * repeats / FPS, 3), union=union, box=union)
    meta[out_id] = m
    body_px = union[2] - union[0]
    gait[name] = {
        'clip': out_id,
        # 한 걸음 주기 (초)
        'cycle': round(length / FPS, 3),
        # 자연스러운 속도: 1초에 몸길이(클립 안의 몸 폭)의 몇 배를 가는지
        'bodiesPerSec': round(slide * FPS / body_px, 3),
    }

    # 집 화면용 작은 그림: 한 주기에서 고르게 뽑는다
    pad = 6
    x0, y0, x1, y1 = max(0, union[0] - pad), max(0, union[1] - pad), min(W, union[2] + pad), min(H, union[3] + pad)
    cw, ch = x1 - x0, y1 - y0
    SH = 128
    SW = int(round(cw * SH / ch))
    cells = []
    for i in range(cells_n):
        f = cyc[int(i * length / cells_n)].astype(np.float32)
        c, a = f[y0:y1, x0:x1], f[H + y0:H + y1, x0:x1, 0] / 255
        rgb = np.clip(c / np.maximum(a[..., None], 1e-3), 0, 255)
        # 반투명 테두리에 밝은 배경색이 남지 않게 (방 화면 렌더러와 같은 처리)
        cap = 255 * (0.28 + 0.72 * np.clip((a - 0.3) / 0.67, 0, 1))
        rgb = np.minimum(rgb, cap[..., None])
        rgba = np.dstack([rgb, a * 255]).astype(np.uint8)
        cells.append(np.array(Image.fromarray(rgba, 'RGBA').resize((SW, SH), Image.LANCZOS)))
    Image.fromarray(np.hstack(cells), 'RGBA').save(house / f'{name}.webp', 'WEBP', quality=88, method=6)
    sprites[name] = {
        'frames': cells_n, 'fps': round(cells_n / (length / FPS), 2), 'w': SW, 'h': SH,
        'footY': round((union[3] - y0) / ch, 4),
        'centerX': round((m['centerX'] * W - x0) / cw, 4),
        'bodyW': round(body_px / cw, 4),
    }
    print(name, 'cycle', gait[name], 'union', union, 'clip KB', (clips / f'{out_id}.mp4').stat().st_size // 1024, 'sprite', sprites[name])

json.dump(meta, open(root / 'src/data/clipMeta.json', 'w'), indent=1)
json.dump(sprites, open(root / 'src/data/houseSprites.json', 'w'), indent=1)
json.dump(gait, open(root / 'src/data/gait.json', 'w'), indent=1)
