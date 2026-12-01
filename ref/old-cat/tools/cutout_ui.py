"""흰 배경 UI 이미지(손, 빗, 깃털) → 투명 PNG. 가장자리에서 이어진 흰색만 지운다 (안쪽 밝은 부분은 남김).
사용법: python tools/cutout_ui.py
"""
from pathlib import Path
import cv2
import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-raw" / "ui"
OUT = ROOT / "public" / "assets" / "ui"
# 이름: (가로 크기, 흰색 허용치)
ITEMS = {"hand": (260, 18), "brush": (200, 14), "feather": (180, 10)}

OUT.mkdir(parents=True, exist_ok=True)
for name, (width, tol) in ITEMS.items():
    img = cv2.imread(str(SRC / f"{name}.png"))
    dist = 255 - img.min(axis=2).astype(np.int32)  # 흰색에서 얼마나 먼가
    bgish = dist < tol
    lab, _ = ndimage.label(bgish)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    fg = ~bg
    fg = ndimage.binary_opening(fg, iterations=2)
    # 부드러운 가장자리
    a = cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 1.2)
    a = np.clip((a - 0.15) / 0.7, 0, 1)
    ys, xs = np.nonzero(a > 0.02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([img, (a * 255).astype(np.uint8)])[y0:y1, x0:x1]
    h = int(rgba.shape[0] * width / rgba.shape[1])
    rgba = cv2.resize(rgba, (width, h), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(OUT / f"{name}.png"), rgba, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print(name, rgba.shape, (OUT / f"{name}.png").stat().st_size // 1024, "KB")
