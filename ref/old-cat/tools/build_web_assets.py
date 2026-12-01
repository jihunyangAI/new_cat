"""M2 앱용 에셋 만들기 (assets-raw → public/assets, src/data).

  python tools/build_web_assets.py            # 배경 + 클립 + 메타 전부 (있으면 건너뜀)
  python tools/build_web_assets.py --force    # 다시 만들기
  python tools/build_web_assets.py --meta     # 메타(JSON)만 다시 계산

배경: assets-raw/backgrounds/r{n}-{tod}-{k}.png → public/assets/bg/r{n}-{tod}.webp (1080x1910)
클립: assets-raw/clips/packed/<이름>.mp4 → public/assets/clips/<id>.mp4 (웹용 압축)
메타: src/data/clipMeta.json — 클립마다 크기, 발 위치, 고양이 면적(크기 맞추기용), 시작 자세 묶음
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_BG = ROOT / "assets-raw" / "backgrounds"
RAW_CLIPS = ROOT / "assets-raw" / "clips"
OUT_BG = ROOT / "public" / "assets" / "bg"
OUT_CLIPS = ROOT / "public" / "assets" / "clips"
META = ROOT / "src" / "data" / "clipMeta.json"

FFMPEG_DIR = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin"
if FFMPEG_DIR.exists():
    os.environ["PATH"] += os.pathsep + str(FFMPEG_DIR)

# 시간대별 채택 배경 (doc/assets/m1-backgrounds.md). 낮만 방마다 고른 번호가 다르다.
DAY_PICK = {1: 1, 2: 3, 3: 2, 4: 2, 5: 1, 6: 2, 7: 1, 8: 2, 9: 1}
TODS = ["morning", "day", "sunset", "night", "late"]

# 앱에서 쓰는 클립 (packed 파일 이름 → 앱 id). v2 중 채택본만.
CLIP_FILES = {
    "a022-tile-stretch-v2": "a022-tile-stretch",
    "a055-jump-fail-v2": "a055-jump-fail",
    "a097-sunset-watch-v2": "a097-sunset-watch",
    "a098-door-wait-v2": "a098-door-wait",
}
SKIP = {"a022-tile-stretch", "a041-bunny-kick-v2", "a055-jump-fail", "a097-sunset-watch", "a098-door-wait"}


def build_backgrounds(force: bool) -> None:
    OUT_BG.mkdir(parents=True, exist_ok=True)
    for n in range(1, 10):
        for tod in TODS:
            k = DAY_PICK[n] if tod == "day" else 1
            src = RAW_BG / f"r{n}-{tod}-{k}.png"
            dst = OUT_BG / f"r{n}-{tod}.webp"
            if not src.exists():
                print("missing", src)
                continue
            if dst.exists() and not force:
                continue
            im = Image.open(src).convert("RGB").resize((1080, 1910), Image.LANCZOS)
            im.save(dst, "WEBP", quality=80, method=6)
            print(dst.name, dst.stat().st_size // 1024, "KB")


def clip_list() -> list[tuple[str, str]]:
    out = []
    for f in sorted((RAW_CLIPS / "packed").glob("*.mp4")):
        name = f.stem
        if name in SKIP:
            continue
        out.append((name, CLIP_FILES.get(name, name)))
    return out


def encode_clip(name: str, cid: str, force: bool) -> None:
    OUT_CLIPS.mkdir(parents=True, exist_ok=True)
    dst = OUT_CLIPS / f"{cid}.mp4"
    if dst.exists() and not force:
        return
    src = RAW_CLIPS / "packed" / f"{name}.mp4"
    # 768x2048 그대로, 화질은 조금 낮춰 용량 절약. 반복 재생과 빠른 시작을 위해 faststart.
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-c:v", "libx264", "-preset", "slow", "-crf", "25",
         "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "5.1", "-g", "48", "-movflags", "+faststart", "-an", str(dst)],
        check=True,
    )
    print(dst.name, dst.stat().st_size // 1024, "KB")


def read_alpha_frames(path: Path) -> tuple[list[np.ndarray], float]:
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    frames = []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        h = fr.shape[0] // 2
        frames.append(fr[h:, :, 0].astype(np.float32) / 255.0)
    cap.release()
    return frames, fps


def cat_area(raw_path: Path) -> int:
    """원본 첫 프레임에서 검은 털(진주)의 면적. 소품은 대부분 밝아서 빠진다."""
    cap = cv2.VideoCapture(str(raw_path))
    ok, fr = cap.read()
    cap.release()
    gray = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY)
    return int((gray < 70).sum())


def bbox(mask: np.ndarray) -> list[int]:
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return [0, 0, 0, 0]
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def build_meta() -> None:
    clips = {}
    sigs: list[tuple[str, np.ndarray]] = []
    for name, cid in clip_list():
        frames, fps = read_alpha_frames(RAW_CLIPS / "packed" / f"{name}.mp4")
        h, w = frames[0].shape
        first = frames[0] > 0.5
        last = frames[-1] > 0.5
        union = np.zeros_like(first)
        for a in frames:
            union |= a > 0.3
        fb = bbox(first)
        ub = bbox(union)
        sig = cv2.resize(first.astype(np.float32), (48, 64), interpolation=cv2.INTER_AREA) > 0.5
        sig_last = cv2.resize(last.astype(np.float32), (48, 64), interpolation=cv2.INTER_AREA) > 0.5
        loop_iou = float((sig & sig_last).sum() / max(1, (sig | sig_last).sum()))
        raw = RAW_CLIPS / "raw" / f"{name}.mp4"
        area = cat_area(raw) if raw.exists() else int(first.sum())
        # 발 위치: 첫 프레임 몸통 아래 끝 (화면 비율), 가로 중심
        clips[cid] = {
            "w": w,
            "h": h,
            "fps": round(fps, 3),
            "frames": len(frames),
            "duration": round(len(frames) / fps, 3),
            "box": fb,  # 첫 프레임 [x0,y0,x1,y1] px
            "union": ub,  # 모든 프레임 합친 범위
            "footY": round(fb[3] / h, 4),
            "centerX": round((fb[0] + fb[2]) / 2 / w, 4),
            "catArea": area,
            "loopIoU": round(loop_iou, 3),
        }
        sigs.append((cid, sig))
        print(cid, clips[cid]["duration"], "s", "area", area, "loop", clips[cid]["loopIoU"])
    # 시작 자세 묶음: 첫 프레임 실루엣이 거의 같으면 같은 기준 이미지 → 끊김 없이 이어 붙일 수 있다
    groups: list[tuple[str, np.ndarray]] = []
    for cid, sig in sigs:
        gid = None
        for g, gsig in groups:
            iou = (sig & gsig).sum() / max(1, (sig | gsig).sum())
            if iou > 0.88:
                gid = g
                break
        if gid is None:
            gid = f"p{len(groups) + 1:02d}"
            groups.append((gid, sig))
        clips[cid]["pose"] = gid
    META.parent.mkdir(parents=True, exist_ok=True)
    META.write_text(json.dumps(clips, indent=1, ensure_ascii=False), encoding="utf-8")
    print("meta", len(clips), "clips,", len(groups), "pose groups ->", META)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--force", action="store_true")
    p.add_argument("--meta", action="store_true")
    a = p.parse_args()
    if not a.meta:
        build_backgrounds(a.force)
        for name, cid in clip_list():
            encode_clip(name, cid, a.force)
    build_meta()


if __name__ == "__main__":
    sys.exit(main())
