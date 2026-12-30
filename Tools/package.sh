#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app=Release/GELAnalysis.app
name="GELAnalysis-1.0-Beta-Universal"
test -x "$app/Contents/MacOS/GELAnalysis"
architectures="$(lipo -archs "$app/Contents/MacOS/GELAnalysis")"
[[ "$architectures" == *"arm64"* && "$architectures" == *"x86_64"* ]]
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/disk"
ditto --norsrc --noextattr "$app" "$stage/disk/GELAnalysis.app"
codesign --verify --deep --strict --all-architectures "$stage/disk/GELAnalysis.app"
ln -s /Applications "$stage/disk/Applications"
ditto -c -k --keepParent --norsrc --noextattr "$stage/disk/GELAnalysis.app" "$stage/$name.zip"
ditto -x -k "$stage/$name.zip" "$stage/unpacked"
codesign --verify --strict --deep --all-architectures "$stage/unpacked/GELAnalysis.app"
mv "$stage/$name.zip" Release
hdiutil create -quiet -srcfolder "$stage/disk" -volname 'GELAnalysis Beta 1.0' -fs HFS+ -format UDZO "$stage/$name.dmg"
hdiutil verify "$stage/$name.dmg"
mv "$stage/$name.dmg" Release
cd Release
shasum -a 256 "$name".* > SHA256SUMS
cat SHA256SUMS
