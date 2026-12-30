#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
swift Tools/Tile.swift Assets/GELAnalysis.png Assets/AppIcon.png
mkdir "$folder/GELAnalysis.iconset"
for n in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=""; if [ "$scale" = 2 ]; then suffix="@2x"; fi
    sips -z $((n * scale)) $((n * scale)) Assets/AppIcon.png --out "$folder/GELAnalysis.iconset/icon_${n}x${n}${suffix}.png" >/dev/null
  done
done
iconutil -c icns "$folder/GELAnalysis.iconset" -o Assets/GELAnalysis.icns
sips -z 128 128 Assets/AppIcon.png --out Web/brand.png >/dev/null
