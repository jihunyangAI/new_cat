"""진주 소리 만들기 (doc/sounds.md): assets-raw/sounds → public/assets/sounds/*.mp3 + src/data/sounds.json

  python tools/build_sounds.py

- 원본 녹음(Wikimedia Commons)은 구간을 잘라 변형 여러 개로 쓴다. 출처·라이선스는 src/data/sounds.json에 함께 적는다.
- AI 효과음(Higgsfield Mirelo)은 앞뒤 무음을 자르고 크기를 맞춘다.
- 모두 모노 44.1kHz MP3. 효과음은 -20 LUFS 근처, 배경음은 더 작게.
"""

from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-raw" / "sounds" / "src"
AI = ROOT / "assets-raw" / "sounds" / "ai"
OUT = ROOT / "public" / "assets" / "sounds"
META = ROOT / "src" / "data" / "sounds.json"

FF = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin"
if FF.exists():
    os.environ["PATH"] += os.pathsep + str(FF)

AI_CREDIT = {"source": "AI generated (Higgsfield · Mirelo SFX)", "license": "generated for this app"}

# (소리 id, 변형 목록). 변형 = (원본 파일, 시작초, 끝초 또는 None, 종류)
# 종류: sfx (짧은 효과음), voice (진주 목소리), loop (반복 배경음)
SOUNDS: dict[str, list[tuple[str, float, float | None, str]]] = {
    # V1 인사 야옹 · V5 대답 야옹: 짧은 실제 야옹 + AI 후보
    "meow-greet": [
        ("src/meow-siamese.wav", 0.0, 1.08, "voice"),
        ("src/meow-haklai.ogg", 0.62, 1.87, "voice"),
        ("src/meow-haklai.ogg", 2.95, 4.0, "voice"),
        ("ai/meow-ai-greet.mp3", 0, None, "voice"),
    ],
    "meow-answer": [
        ("src/meow-haklai.ogg", 13.6, 14.58, "voice"),
        ("src/meow-haklai.ogg", 16.44, 17.41, "voice"),
        ("ai/meow-ai-answer.mp3", 0, None, "voice"),
    ],
    # V3 조르기 야옹 (공개 도메인 녹음 하나에서 4개)
    "meow-beg": [
        ("src/meow-pleading.oga", 0.25, 1.55, "voice"),
        ("src/meow-pleading.oga", 3.55, 4.85, "voice"),
        ("src/meow-pleading.oga", 6.65, 7.62, "voice"),
        ("src/meow-pleading.oga", 9.35, 11.35, "voice"),
    ],
    "trill": [("ai/trill.mp3", 0, None, "voice")],
    "grumble": [("ai/grumble.mp3", 0, None, "voice")],
    "chatter": [("ai/chatter.mp3", 0, None, "voice")],
    "hiss": [("src/hiss.wav", 0, None, "voice")],
    # V8 골골송 (공개 도메인 3개, 반복 재생)
    "purr": [
        ("src/purr-bertie.ogg", 0, None, "loop"),
        ("src/purr-whiskers.ogg", 0, None, "loop"),
        ("src/purr-mysid.oga", 0, None, "loop"),
    ],
    "yawn": [("ai/yawn.mp3", 0, None, "sfx")],
    "sneeze": [("ai/sneeze.mp3", 0, None, "sfx")],
    "sniff": [("ai/sniff.mp3", 0, None, "sfx")],
    # B5 사료 먹는 소리: 공개 도메인 녹음에서 3구간
    "eat": [
        ("src/eat-noisy.ogg", 2.0, 6.0, "sfx"),
        ("src/eat-noisy.ogg", 9.0, 13.0, "sfx"),
        ("src/eat-noisy.ogg", 16.0, 20.0, "sfx"),
    ],
    "drink": [("ai/drink.mp3", 0, None, "sfx")],
    "groom": [("ai/groom-lick.mp3", 0, None, "sfx")],
    "step-wood": [("ai/step-wood.mp3", 0, None, "sfx")],
    "step-marble": [("ai/step-marble.mp3", 0, None, "sfx")],
    "scratcher": [("ai/scratcher.mp3", 0, None, "loop")],  # 짧은 긁기 몇 번: 자르지 않고 반복 재생
    "drop-small": [("ai/drop-small.mp3", 0, None, "sfx")],
    "kibble-pour": [("ai/kibble-pour.mp3", 0, None, "sfx")],
    "wand-swish": [("ai/wand-swish.mp3", 0, None, "sfx")],
    "amb-ac": [("ai/amb-ac.mp3", 0, None, "loop")],
    "amb-birds": [("ai/amb-birds.mp3", 0, None, "loop")],
    "amb-night": [("ai/amb-night.mp3", 0, None, "loop")],
    "plane": [("ai/plane.mp3", 0, None, "sfx")],
    # 날씨 (M6): 비, 모래바람
    "amb-rain": [("ai/amb-rain.mp3", 0, None, "loop")],
    "amb-wind": [("ai/amb-wind.mp3", 0, None, "loop")],
    # M8: 집 전체 (부엌·복도·옥상·거실)와 새 동작 소리
    "amb-coffee": [("ai/amb-coffee.mp3", 0, None, "loop")],  # E6 드립커피 (아침 부엌)
    "amb-sisters": [("ai/amb-sisters.mp3", 0, None, "loop")],  # E7 언니들 방 (저녁 복도)
    "amb-roof": [("ai/amb-roof.mp3", 0, None, "loop")],  # E5·E9 옥상 바람, 빨래, 먼 동네
    "amb-clock": [("ai/amb-clock.mp3", 0, None, "loop")],  # E2 벽시계 (거실)
    "glass-clink": [("ai/glass-clink.mp3", 0, None, "sfx")],  # A5 컵 톡톡
    "paper-rustle": [("ai/paper-rustle.mp3", 0, None, "sfx")],  # A6·A7 쇼핑백·종이봉투
    "box-hop": [("ai/box-hop.mp3", 0, None, "sfx")],  # A8 박스
    "land-thump": [("ai/land-thump.mp3", 0, None, "sfx")],  # B11 점프 착지
    "bell-ball": [("ai/bell-ball.mp3", 0, None, "sfx")],  # P4 방울 공
    "bean-rustle": [("ai/bean-rustle.mp3", 0, None, "sfx")],  # P7 원두 봉지
}

LOUD = {"voice": -19, "sfx": -21, "loop": -26}


def build_one(src: Path, start: float, end: float | None, kind: str, dst: Path) -> float:
    trim = []
    if start:
        trim += ["-ss", f"{start}"]
    if end is not None:
        trim += ["-to", f"{end}"]
    # 먼저 가장 큰 소리를 -1dB로 맞춘다 (작게 녹음된 소리도 무음 자르기 기준이 같아지게)
    probe = subprocess.run(["ffmpeg", "-hide_banner", *trim, "-i", str(src), "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    peak = float(probe.split("max_volume:")[1].split("dB")[0]) if "max_volume:" in probe else 0.0
    filters = [f"volume={-1 - peak:.1f}dB"]
    if kind != "loop":
        # 앞뒤 무음 자르기
        filters += [
            "silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.03",
            "areverse",
            "silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.12",
            "areverse",
        ]
    filters += [f"loudnorm=I={LOUD[kind]}:TP=-2:LRA=11", "afade=t=in:d=0.02"]
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *trim, "-i", str(src), "-ac", "1", "-ar", "44100", "-af", ",".join(filters),
         "-c:a", "libmp3lame", "-b:a", "64k" if kind == "loop" else "96k", str(dst)],
        check=True,
    )
    # 끝 부분 짧게 페이드 (길이를 알아야 해서 두 번째 단계)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dst)], capture_output=True, text=True).stdout.strip() or 0)
    if kind != "loop" and dur > 0.2:
        tmp = dst.with_suffix(".tmp.mp3")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(dst), "-af", f"afade=t=out:st={max(0, dur - 0.08):.3f}:d=0.08",
                        "-c:a", "libmp3lame", "-b:a", "96k", str(tmp)], check=True)
        tmp.replace(dst)
    return round(dur, 3)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    credits = json.loads((SRC / "credits.json").read_text(encoding="utf-8"))
    meta: dict[str, dict] = {}
    for sid, variants in SOUNDS.items():
        files = []
        for i, (rel, start, end, kind) in enumerate(variants, 1):
            src = ROOT / "assets-raw" / "sounds" / rel
            name = f"{sid}-{i}.mp3"
            dur = build_one(src, start, end, kind, OUT / name)
            c = credits.get(src.name)
            credit = {"source": f"Wikimedia Commons · {c['artist']}", "license": c["license"], "page": c["page"]} if c else AI_CREDIT
            files.append({"file": name, "duration": dur, **credit})
            print(f"{name:22s} {dur:6.2f}s  {credit['license']}")
        meta[sid] = {"kind": variants[0][3], "files": files}
    META.write_text(json.dumps(meta, indent=1, ensure_ascii=False), encoding="utf-8")
    total = sum(f.stat().st_size for f in OUT.glob("*.mp3"))
    print(f"{len(meta)} sounds, {total // 1024} KB -> {OUT}")


if __name__ == "__main__":
    main()
