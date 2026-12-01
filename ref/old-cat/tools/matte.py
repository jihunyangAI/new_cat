"""진주 영상 투명 합성용 "알파 패킹" 변환기 (doc/plan.md 7장 C 방식).

흰 배경 위의 검은 고양이 영상에서 투명도(알파)를 계산하고,
한 장의 MP4 안에 [위: 진주 색상(검은 배경 위), 아래: 알파 마스크(흑백)]를 붙여 저장한다.
앱은 WebGL에서 두 부분을 합쳐 투명 배경 진주를 그린다. iPhone/Android 공통 H.264.

사용법:
  python tools/matte.py 입력.mp4 출력.mp4 [--preview 미리보기.png] [--bg 배경.png] [--props]

원리 (검은 고양이 + 흰 배경이라 가능한 방법):
  1) 프레임 가장자리에서 배경 밝기를 추정한다.
  2) 배경과의 밝기 차이로 부드러운 알파를 만든다 (털 끝이 자연스럽게 반투명).
  3) 확실한 몸통 마스크의 구멍(눈, 혀, 입 속처럼 밝은 부분)을 메워서 몸 안쪽은 완전히 불투명하게 한다.
  4) 바닥 그림자는 옅은 반투명으로 남아 배경 위에서 자연스러운 접지 그림자가 된다.
"""

from __future__ import annotations

import argparse
import subprocess
import sys

import cv2
import numpy as np
from scipy import ndimage


def estimate_bg_level(gray: np.ndarray) -> float:
    h, w = gray.shape
    b = max(4, min(h, w) // 40)
    border = np.concatenate([gray[:b].ravel(), gray[-b:].ravel(), gray[:, :b].ravel(), gray[:, -b:].ravel()])
    return float(np.percentile(border, 60))


def compute_alpha(frame_bgr: np.ndarray, prev_core: np.ndarray | None = None) -> tuple[np.ndarray, np.ndarray]:
    gray = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    bg = estimate_bg_level(gray)

    # 부드러운 알파: 배경보다 어두운 정도. 배경-6 이상은 0, 배경-90 이하는 1.
    lo, hi = bg - 6.0, bg - 90.0
    soft = np.clip((lo - gray) / (lo - hi), 0.0, 1.0)

    # 확실한 몸통: 충분히 어두운 영역 → 가장 큰 덩어리만 → 구멍 메우기
    core = gray < (bg - 60.0)
    core = ndimage.binary_opening(core, iterations=2)
    labels, n = ndimage.label(core)
    if n > 0:
        sizes = ndimage.sum(core, labels, range(1, n + 1))
        core = labels == (int(np.argmax(sizes)) + 1)
    core = ndimage.binary_fill_holes(core)
    # 가장자리 털은 soft가 담당하도록 살짝 안쪽만 확정
    core_inner = ndimage.binary_erosion(core, iterations=3)

    alpha = np.maximum(soft, core_inner.astype(np.float32))
    # 몸통 밖의 아주 옅은 얼룩 제거 (배경 노이즈)
    alpha[alpha < 0.04] = 0.0
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    return alpha, core


def static_prop_mask(frame_bgr: np.ndarray, diff_thr: float = 28.0, drop_gray: bool = False) -> np.ndarray:
    """소품(밥그릇, 박스, 쇼핑백 등)용 고정 마스크. 첫 프레임에서 배경과 확실히 다른 영역을 찾아 구멍을 메운다.
    흰 그릇처럼 밝은 소품도 테두리가 닫혀 있으면 안쪽까지 채워진다. 옅은 그림자는 diff_thr 아래라 빠진다.
    고양이 몸(어두운 부분)은 매 프레임 따로 계산하므로 여기서는 빼지 않는다 (겹쳐도 max로 합쳐짐)."""
    img = frame_bgr.astype(np.float32)
    gray = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    bg = estimate_bg_level(gray)
    diff = np.max(np.abs(img - bg), axis=2)
    m = diff > diff_thr
    m = ndimage.binary_closing(m, iterations=4)
    m = ndimage.binary_fill_holes(m)
    m = ndimage.binary_opening(m, iterations=2)
    # 작은 조각 제거
    labels, n = ndimage.label(m)
    if n:
        sizes = ndimage.sum(m, labels, range(1, n + 1))
        keep = np.isin(labels, [i + 1 for i, s in enumerate(sizes) if s > 2000])
        m = keep
    # 고양이 몸통(아주 어두운 곳)은 빼서, 고양이가 움직이면 그 자리가 비도록 한다
    cat = ndimage.binary_dilation(gray < bg - 150, iterations=6)
    m = m & ~cat
    # 소품 사이에 갇힌 배경(박스 밑, 다리 사이)은 메우지 않는다: 배경과 거의 같은 흰색은 뺀다
    m = m & (diff > 9)
    if drop_gray:
        # 흰 소품이 없는 클립: 무채색의 밝은 회색(바닥 그림자)은 불투명 소품에서 빼서 반투명 그림자로 남긴다
        sat = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2HSV)[..., 1].astype(np.float32)
        m = m & ~((sat < 22) & (gray > bg - 70))
    m = ndimage.binary_opening(m, iterations=3)
    return cv2.GaussianBlur(m.astype(np.float32), (5, 5), 0)


def unmix_color(frame_bgr: np.ndarray, alpha: np.ndarray, bg_level: float) -> np.ndarray:
    """흰 배경이 섞인 털 끝 색을 되돌린다: C = (I - (1-a)*B) / a. 검은 배경 위에 미리 곱해 둔 색(premultiplied)."""
    img = frame_bgr.astype(np.float32)
    a = alpha[..., None]
    premul = img - (1.0 - a) * bg_level
    premul = np.clip(premul, 0.0, 255.0)
    return premul.astype(np.uint8)


def process(inp: str, out: str, preview: str | None, bg_path: str | None, props: bool = False, props_dynamic: bool = False, drop_gray: bool = False) -> None:
    cap = cv2.VideoCapture(inp)
    if not cap.isOpened():
        sys.exit(f"cannot open {inp}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    # 짝수 크기 (H.264 요구)
    w2, h2 = w - (w % 2), h - (h % 2)

    ff = subprocess.Popen(
        [
            "ffmpeg", "-v", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w2}x{h2 * 2}", "-r", str(fps), "-i", "-",
            "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p",
            "-profile:v", "high", "-movflags", "+faststart", "-an", out,
        ],
        stdin=subprocess.PIPE,
    )
    assert ff.stdin is not None

    preview_done = False
    idx = 0
    prop = None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frame = frame[:h2, :w2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype(np.float32)
        bg_level = estimate_bg_level(gray)
        alpha, _ = compute_alpha(frame)
        if props:
            if prop is None or props_dynamic:
                prop = static_prop_mask(frame, drop_gray=drop_gray)
            alpha = np.maximum(alpha, prop)
        color = unmix_color(frame, alpha, bg_level)
        a8 = (alpha * 255.0 + 0.5).astype(np.uint8)
        packed = np.vstack([color, cv2.cvtColor(a8, cv2.COLOR_GRAY2BGR)])
        ff.stdin.write(packed.tobytes())

        if preview and not preview_done and idx == int(fps * 1.5):
            if bg_path:
                bgimg = cv2.imread(bg_path)
                bgimg = cv2.resize(bgimg, (w2, int(bgimg.shape[0] * w2 / bgimg.shape[1])))
                bgimg = bgimg[-h2:] if bgimg.shape[0] >= h2 else cv2.resize(bgimg, (w2, h2))
            else:
                bgimg = np.full_like(frame, (60, 140, 200))  # 눈에 띄는 배경색으로 가장자리 확인
            comp = color.astype(np.float32) + (1.0 - alpha[..., None]) * bgimg.astype(np.float32)
            sheet = np.hstack([frame, cv2.cvtColor(a8, cv2.COLOR_GRAY2BGR), np.clip(comp, 0, 255).astype(np.uint8)])
            cv2.imwrite(preview, sheet)
            preview_done = True
        idx += 1

    ff.stdin.close()
    ff.wait()
    cap.release()
    print(f"{inp} -> {out}  frames={idx} size={w2}x{h2} (packed {w2}x{h2 * 2}) fps={fps:.2f}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("inp")
    p.add_argument("out")
    p.add_argument("--preview")
    p.add_argument("--bg")
    p.add_argument("--props", action="store_true", help="소품이 있는 클립: 첫 프레임의 소품을 불투명 고정 마스크로")
    p.add_argument("--props-dynamic", action="store_true", help="소품이 움직이는 클립(밀어 떨어뜨리기): 소품 마스크를 매 프레임 다시 계산")
    p.add_argument("--shadow", action="store_true", help="흰 소품이 없는 클립: 소품 밑 회색 그림자를 흰 얼룩 대신 반투명 그림자로")
    a = p.parse_args()
    process(a.inp, a.out, a.preview, a.bg, a.props or a.props_dynamic, a.props_dynamic, a.shadow)
