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

packed = root / 'assets-raw/clips/packed'

# 옆모습 걷기에서 잰 값: 한 걸음 묶음(22프레임)에 발이 136px 밀린다. 그때 진주의 키(꼬리 끝~발)는 442px.
# 앞모습과 뒷모습은 발이 밀리는 것을 잴 수 없어서, 같은 걸음이라고 보고 키에 비례해 계산한다.
SIDE_HEIGHT = 442
STEP_PER_HEIGHT = 136 / SIDE_HEIGHT
# 화면 안쪽이나 앞쪽으로 걸을 때는 같은 거리도 화면에서는 짧게 보인다 (원근)
DEPTH = 0.6

# 이름: 원본, 주기 시작 프레임, 주기 길이, 반복 횟수, 속도(px/초, 클립 기준), 속도를 재는 방향, 집 화면 그림 장수
#  - src가 public/assets/clips의 클립 이름이면 그 클립의 크기 정보를 물려받고,
#    assets-raw/clips/packed의 새 클립이면 크기 정보를 새로 만든다 (steps: 한 주기에 든 걸음 묶음 수)
GAITS = {
    'walk': dict(src='a068-walk', start=27, length=22, repeats=6, speed=6.2 * FPS, along='w', cells=11),
    'run': dict(src='a042-zoomies', start=32, length=27, repeats=5, speed=34.0 * FPS, along='w', cells=9),
    'front': dict(new='walk-front', start=40, length=21, repeats=6, steps=1, along='h', cells=10),
    'back': dict(new='walk-back', start=31, length=34, repeats=4, steps=2, along='h', cells=12),
    # 앞뒤로 달리기. match: 몸 크기를 그 걸음과 맞춘다 (꼬리를 세우는 정도가 달라서 키로는 맞출 수 없다)
    'runFront': dict(new='run-front', start=56, length=11, repeats=8, along='h', cells=0, match='front', dim=70),
    'runBack': dict(new='run-back', start=54, length=11, repeats=8, along='h', cells=0, match='back', dim=90),
}
# 돌아서기: 옆모습(오른쪽) → 앞모습 → 옆모습(왼쪽). 반복하지 않고 한 번 튼다. 원본이 느려서 60fps로 빠르게 담는다
TURNS = {
    'turn': dict(new='turn', start=26, end=92),
    'turnIn': dict(new='turn', start=26, end=55),
    'turnOut': dict(new='turn', start=57, end=92),
}
TURN_FPS = 60
SEAM = 2  # 이음매에서 겹쳐 섞는 프레임 수

# 뛰어오르기(뒷모습)와 뛰어내리기(앞모습): 반복하지 않고 한 번 튼다.
# 이름: 원본, 쓸 구간(시작, 끝 프레임), 발이 땅을 떠나는 프레임과 다시 닿는 프레임 (그 사이에 자리를 옮긴다)
HOPS = {
    'up': dict(new='hop-up', start=36, end=84, off=47, land=72),
    'down': dict(new='hop-down', start=20, end=80, off=42, land=60),
}


def read_frames(path: Path) -> np.ndarray:
    cmd = ['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H2, W, 3)


def write_clip(path: Path, frames: np.ndarray, fps: int = FPS):
    cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H2}', '-r', str(fps), '-i', '-',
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


def open_leg_gaps(src: np.ndarray) -> np.ndarray:
    """앞모습과 뒷모습에서 다리 사이로 보이는 흰 배경을 투명하게 되돌린다.
    변환기(matte.py)는 몸 안의 밝은 곳(눈, 혀)을 불투명하게 메우는데, 다리와 바닥 그림자로 둘러싸인
    다리 사이도 같이 메워져 흰 조각으로 남는다. 검은 고양이라 몸 아래쪽 절반에는 밝은 곳이 없으므로,
    거기서 밝은 곳은 모두 배경이다."""
    out = src.copy()
    for f in out:
        color, alpha = f[:H], f[H:]
        rows = np.where((alpha[..., 0] > 128).any(axis=1))[0]
        if not len(rows):
            continue
        mid = int(rows[0] + (rows[-1] - rows[0]) * 0.5)
        bright = color[mid:].min(axis=2) > 90
        # 가장자리의 반쯤 밝은 테두리까지 함께 지운다
        grow = bright.copy()
        grow[1:] |= bright[:-1]
        grow[:-1] |= bright[1:]
        grow[:, 1:] |= bright[:, :-1]
        grow[:, :-1] |= bright[:, 1:]
        alpha[mid:][bright] = 0
        color[mid:][grow & (color[mid:].min(axis=2) > 40)] = 0
        alpha[mid:][grow & (alpha[mid:][..., 0] > 0) & (color[mid:].max(axis=2) == 0) & bright] = 0
    return out


def body_width(cyc: np.ndarray) -> float:
    """몸통의 폭 (꼬리와 발이 아닌 가장 넓은 줄)"""
    a = cyc[:, H:, :, 0] > 128
    return float(np.median(a.sum(axis=2).max(axis=1)))


def dim_shadow(src: np.ndarray, level: int) -> np.ndarray:
    """발밑의 얼룩진 그림자를 옅게 한다"""
    out = src.copy()
    a = out[:, H:].astype(np.float32)
    out[:, H:] = np.clip((a - level) / (255 - level), 0, 1) * 255
    return out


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
widths = {}

for name, g in GAITS.items():
    start, length, repeats, cells_n = g['start'], g['length'], g['repeats'], g['cells']
    is_new = 'new' in g
    src = read_frames((packed / f"{g['new']}.mp4") if is_new else (clips / f"{g['src']}.mp4"))
    if is_new:
        src = open_leg_gaps(src)
        if g.get('dim'):
            src = dim_shadow(src, g['dim'])
    cyc = one_cycle(src, start, length)
    out_id = f'{name}-loop'
    write_clip(clips / f'{out_id}.mp4', np.concatenate([cyc] * repeats))

    # 이 구간에서 진주가 차지하는 범위
    alpha = cyc[:, H:, :, 0].astype(np.float32) / 255
    solid = alpha.max(axis=0) > 0.5
    xs = np.where(solid.any(axis=0))[0]
    ys = np.where(solid.any(axis=1))[0]
    union = [int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1]
    body_w, body_h = union[2] - union[0], union[3] - union[1]
    # 프레임마다의 키와 발 높이 (한 주기 전체의 범위는 꼬리와 내딛는 발 때문에 실제 키보다 크게 나온다)
    tops = [np.where((a > 0.5).any(axis=1))[0] for a in alpha]
    tall = float(np.median([t[-1] - t[0] + 1 for t in tops]))
    foot = float(np.median([t[-1] + 1 for t in tops]))
    if is_new:
        # 크기 정보를 새로 만든다. 옆모습 걷기와 키가 같게 보이도록 넓이 값을 정한다
        # (화면에서의 크기는 "넓이의 제곱근"으로 맞추는데, 앞모습은 옆모습보다 넓이가 작아서 그대로 두면 너무 크게 나온다)
        m = dict(w=W, h=H, fps=float(FPS), pose=name, loopIoU=1.0,
                 centerX=round((union[0] + union[2]) / 2 / W, 4), footY=round(foot / H, 4),
                 catArea=int(meta['a068-walk']['catArea'] * (tall / SIDE_HEIGHT) ** 2))
        if 'match' in g:
            # 옆으로 달릴 때와 같은 속도라고 본다 (키에 비례)
            like = meta[f"{g['match']}-loop"]
            k = body_width(cyc) / widths[g['match']]
            m['catArea'] = int(like['catArea'] * k * k)
            height = SIDE_HEIGHT * (m['catArea'] / meta['a068-walk']['catArea']) ** 0.5
            speed = GAITS['run']['speed'] * height / SIDE_HEIGHT
        else:
            speed = STEP_PER_HEIGHT * tall * g['steps'] / (length / FPS)
            widths[name] = body_width(cyc)
    else:
        # catArea와 footY는 원본 그대로 둔다 (다른 클립과 이어질 때 몸 크기와 발 높이가 달라지지 않게)
        m = dict(meta[g['src']])
        speed = g['speed']
    m.update(frames=length * repeats, duration=round(length * repeats / FPS, 3), union=union, box=union)
    meta[out_id] = m
    body_px = body_w
    depth = g['along'] == 'h'
    gait[name] = {
        'clip': out_id,
        # 한 걸음 주기 (초)
        'cycle': round(length / FPS, 3),
        # 자연스러운 속도를 재는 기준: w = 몸 폭 (옆으로 걸을 때), h = 몸 높이 (앞뒤로 걸을 때)
        'along': g['along'],
        # 1초에 그 기준 길이의 몇 배를 화면에서 가는지
        'perSec': round(speed * (DEPTH if depth else 1) / (body_h if depth else body_w), 3),
    }

    if not cells_n:
        print(name, gait[name], 'catArea', m['catArea'], 'union', union, 'KB', (clips / f'{out_id}.mp4').stat().st_size // 1024)
        continue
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

for name, g in HOPS.items():
    src = open_leg_gaps(read_frames(packed / f"{g['new']}.mp4"))
    seg = src[g['start']:g['end']]
    out_id = f'hop-{name}'
    write_clip(clips / f'{out_id}.mp4', seg)
    alpha = seg[:, H:, :, 0].astype(np.float32) / 255
    solid = alpha.max(axis=0) > 0.5
    xs = np.where(solid.any(axis=0))[0]
    ys = np.where(solid.any(axis=1))[0]
    union = [int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1]
    # 서 있는 첫 장면으로 크기와 발 높이를 정한다 (걷는 모습과 같은 크기가 되게)
    first = np.where((alpha[0] > 0.5).any(axis=1))[0]
    cols = np.where((alpha[0] > 0.5).any(axis=0))[0]
    tall = float(first[-1] - first[0] + 1)
    n = len(seg)
    meta[out_id] = dict(w=W, h=H, fps=float(FPS), pose=f'hop-{name}', loopIoU=0.0, frames=n, duration=round(n / FPS, 3),
                        centerX=round((cols[0] + cols[-1] + 1) / 2 / W, 4), footY=round((first[-1] + 1) / H, 4),
                        catArea=int(meta['a068-walk']['catArea'] * (tall / SIDE_HEIGHT) ** 2), union=union, box=union)
    gait[name] = {
        'clip': out_id,
        'cycle': round(n / FPS, 3),
        'along': 'h',
        'perSec': 0,
        # 클립의 어느 구간(0 ~ 1)에서 자리를 옮기는지: 발이 땅을 떠날 때부터 다시 닿을 때까지
        'move': [round((g['off'] - g['start']) / n, 3), round((g['land'] - g['start']) / n, 3)],
    }
    print(name, gait[name], 'union', union, 'clip KB', (clips / f'{out_id}.mp4').stat().st_size // 1024)

for name, g in TURNS.items():
    src = open_leg_gaps(read_frames(packed / f"{g['new']}.mp4"))
    seg = src[g['start']:g['end']]
    out_id = f'{name}'
    write_clip(clips / f'{out_id}.mp4', seg, TURN_FPS)
    alpha = seg[:, H:, :, 0].astype(np.float32) / 255
    solid = alpha.max(axis=0) > 0.5
    xs = np.where(solid.any(axis=0))[0]
    ys = np.where(solid.any(axis=1))[0]
    union = [int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1]
    # 원본의 첫 장면(옆모습으로 선 모습)으로 크기와 발 높이를 정한다
    a0 = src[0, H:, :, 0] > 128
    r0 = np.where(a0.any(axis=1))[0]
    c0 = np.where(a0.any(axis=0))[0]
    n = len(seg)
    meta[out_id] = dict(w=W, h=H, fps=float(TURN_FPS), pose=out_id, loopIoU=0.0, frames=n, duration=round(n / TURN_FPS, 3),
                        centerX=round((c0[0] + c0[-1] + 1) / 2 / W, 4), footY=round((r0[-1] + 1) / H, 4),
                        catArea=int(meta['a068-walk']['catArea'] * ((r0[-1] - r0[0] + 1) / SIDE_HEIGHT) ** 2), union=union, box=union)
    gait[name] = {'clip': out_id, 'cycle': round(n / TURN_FPS, 3), 'along': 'w', 'perSec': 0, 'once': True}
    print(name, gait[name], meta[out_id], 'KB', (clips / f'{out_id}.mp4').stat().st_size // 1024)

json.dump(meta, open(root / 'src/data/clipMeta.json', 'w'), indent=1)
json.dump(sprites, open(root / 'src/data/houseSprites.json', 'w'), indent=1)
json.dump(gait, open(root / 'src/data/gait.json', 'w'), indent=1)
