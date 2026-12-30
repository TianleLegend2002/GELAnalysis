#!/bin/bash
# Build an offscreen WebKit test client and check first launch across processes.
set -euo pipefail
cd "$(dirname "$0")/.."
arch="${1:-arm64}"
work="${QA_DIR:-$(mktemp -d)}"
export QA_DIR="$work"
dest="$work/GELAnalysisTourQA.app/Contents"
mkdir -p "$dest/Resources/Manual" "$dest/MacOS"
if [[ "${2:-}" != "--run" ]]; then
    cp -R Web Examples "$dest/Resources/"
    cp output/pdf/GELAnalysis-Manual-{zh-CN,en}.pdf "$dest/Resources/Manual/"
    cp Assets/GELAnalysis.icns "$dest/Resources/"
    cp Sources/Info.plist "$dest"
    plutil -replace CFBundleIdentifier -string "app.gelseq.testing.tour.${arch//_/-}" "$dest/Info.plist"
    plutil -replace CFBundleExecutable -string GELAnalysisTourQA "$dest/Info.plist"
    clang++ -O2 -arch "$arch" -mmacosx-version-min=14.0 -std=c++17 -c Sources/Reader.cpp -o "$work/Reader.o"
    swiftc -swift-version 5 -target "$arch-apple-macos14.0" -D QA -import-objc-header Sources/Reader.h Sources/*.swift Tests/TourQA.swift "$work/Reader.o" -lc++ -lz -o "$dest/MacOS/GELAnalysisTourQA"
    codesign -s - --force --timestamp=none --options runtime "$work/GELAnalysisTourQA.app"
fi
if [[ "${2:-}" == "--build" ]]; then exit 0; fi
for phase in fresh reopen skip return; do
    TOUR_PHASE="$phase" "$dest/MacOS/GELAnalysisTourQA" | tee "$work/$phase.log"
    grep -q "PASS tour $phase" "$work/$phase.log"
done
