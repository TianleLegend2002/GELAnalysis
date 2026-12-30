#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
python3 Tests/fixtures.py "$temp"
clang++ -Wall -Wextra -std=c++17 -O2 -arch "$1" -mmacosx-version-min=14.0 -c Sources/Reader.cpp -o "$temp/Reader.o"
swiftc -O -swift-version 5 -target "$1-apple-macos14.0" -import-objc-header Sources/Reader.h Sources/{Tables,Analysis,Templates,Prepare}.swift Tests/check.swift "$temp/Reader.o" -lc++ -lz -o "$temp/check"
"$temp/check" "$temp" "${2:-}"
