#!/usr/bin/env bash
# 클립 내려받기 + 알파 패킹 일괄 처리
# 사용법: bash tools/fetch_and_matte.sh list.txt
#   list.txt 한 줄: <이름> <URL>    (예: a004-face-wash https://...mp4)
#   PROPS=1 소품 고정 마스크, PROPSDYN=1 소품 마스크 매 프레임, SHADOW=1 소품 밑 그림자를 반투명으로 (흰 소품 없을 때)
# 결과: assets-raw/clips/raw/<이름>.mp4, assets-raw/clips/packed/<이름>.mp4, assets-raw/clips/preview/<이름>.png
set -euo pipefail
export PATH="$PATH:/c/Users/happy/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin"
root="$(cd "$(dirname "$0")/.." && pwd)"
raw="$root/assets-raw/clips/raw"; packed="$root/assets-raw/clips/packed"; prev="$root/assets-raw/clips/preview"
mkdir -p "$raw" "$packed" "$prev"
bg="${BG:-$root/assets-raw/backgrounds/r2-day-3.png}"
while read -r name url; do
  [ -z "${name:-}" ] && continue
  case "$name" in \#*) continue;; esac
  if [ ! -s "$raw/$name.mp4" ]; then curl -sSL --fail -o "$raw/$name.mp4" "$url"; fi
  python "$root/tools/matte.py" "$raw/$name.mp4" "$packed/$name.mp4" --preview "$prev/$name.png" --bg "$bg" ${PROPS:+--props} ${PROPSDYN:+--props-dynamic} ${SHADOW:+--shadow}
done < "$1"
