#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
temp_dir=$(mktemp -d)
trap 'rm -rf "$temp_dir"' EXIT
mkdir -p Release
out="$temp_dir/GELAnalysis.app/Contents"
mkdir -p "$out/MacOS" "$out/Resources"
architectures=(arm64 x86_64)
if [ "${1:-}" = "--native" ]; then architectures=("$(uname -m)"); fi
binaries=()
for arch in "${architectures[@]}"; do
    echo "Building $arch"
    clang++ -O3 -std=c++17 -Wall -Wextra -arch "$arch" -mmacosx-version-min=14.0 -c Sources/Reader.cpp -o "$temp_dir/Reader.o"
    swiftc -swift-version 5 -O -target "$arch-apple-macos14.0" -import-objc-header Sources/Reader.h Sources/*.swift "$temp_dir/Reader.o" -lc++ -lz -o "$temp_dir/$arch"
    binaries+=("$temp_dir/$arch")
done
lipo -create "${binaries[@]}" -output "$out/MacOS/GELAnalysis"
cp Sources/Info.plist "$out"
cp Assets/GELAnalysis.icns "$out/Resources/"
cp -R Web Examples "$out/Resources/"
mkdir -p "$out/Resources/Manual"
cp output/pdf/GELAnalysis-Manual-{zh-CN,en}.pdf "$out/Resources/Manual/"
find "$out" -name '.DS_Store' -delete
plutil -lint "$out/Info.plist"
codesign -s - --force --timestamp=none --options runtime "$temp_dir/GELAnalysis.app"
codesign --verify --strict "$temp_dir/GELAnalysis.app"
if [ -d Release/GELAnalysis.app ]; then mv Release/GELAnalysis.app "$temp_dir/old.app"; fi
mv "$temp_dir/GELAnalysis.app" Release
file Release/GELAnalysis.app/Contents/MacOS/GELAnalysis
