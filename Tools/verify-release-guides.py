"""Compare release manuals byte-for-byte without launching the app or writing user data."""
from pathlib import Path
import argparse
import hashlib
import json
import plistlib
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
release = root / "Release"
names = [f"GELAnalysis-Manual-{language}.pdf" for language in ("zh-CN", "en")]


def verify(ok, subject):
    if not ok:
        raise RuntimeError(f"Release mismatch at {subject}")


def digest(source):
    result = hashlib.sha256()
    with source.open("rb") as handle:
        for chunk in iter(lambda: handle.read(2**20), b""):
            result.update(chunk)
    return result.hexdigest()


def check_app(path, manuals):
    contents = path / "Contents"
    with (contents / "Info.plist").open("rb") as file:
        info = plistlib.load(file)
    verify(info["CFBundleIdentifier"] == "app.gelseq.studio", path)
    notice = info.get("NSHumanReadableCopyright")
    verify(notice == "© 2026 GELAnalysis", path / "Contents/Info.plist")
    verify(json.loads((root / "Windows/app/package.json").read_text())["copyright"] == notice, "Windows app credit")
    verify("const appCopyright='" + notice + "'" in (root / "Web/app.js").read_text(), "sidebar credit")
    for name, data in manuals.items():
        target = contents / "Resources" / "Manual" / name
        verify(target.read_bytes() == data, target)
    for name in ("manual.js", "guide.js", "tour.js", "tour.css", "counts.js", "actions.js", "app.js", "style.css", "interaction.js", "index.html"):
        target = contents / "Resources" / "Web" / name
        verify(target.read_bytes() == (root / "Web" / name).read_bytes(), target)
    print("PASS", path.name, info["CFBundleShortVersionString"], "both manuals and in-app chapters")


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--installed", type=Path, help="Additional installed or mounted macOS bundle")
    args = cli.parse_args()
    manuals = {name: (root / "output" / "pdf" / name).read_bytes() for name in names}
    for name, data in manuals.items():
        verify(data.startswith(b"%PDF-") and b"%%EOF" in data[-1024:], name)
    check_app(release / "GELAnalysis.app", manuals)
    if args.installed:
        check_app(args.installed, manuals)
    checks = {}
    for manifest in ("SHA256SUMS", "SHA256SUMS-Windows.txt"):
        for line in (release / manifest).read_text().splitlines():
            if not line.strip():
                continue
            expected, name = line.split(None, 1)
            name = name.lstrip("*")
            verify(name == Path(name).name and name not in checks, manifest)
            verify(expected == digest(release / name), name)
            checks[name] = expected
    prefix = "GELAnalysis-1.0-Beta-"
    verify(prefix + "Universal.dmg" in checks, "DMG checksum")
    for kind in ("Universal", "Windows-x64", "Windows-arm64"):
        filename = prefix + kind + ".zip"
        verify(filename in checks, filename)
        with ZipFile(release / filename) as archive:
            verify(archive.testzip() is None, filename)
            for name, data in manuals.items():
                found = [item for item in archive.namelist() if item.endswith("/Manual/" + name)]
                verify(len(found) == 1 and archive.read(found[0]) == data, filename + "/" + name)
        print("PASS", filename, "CRC and both release PDFs")


if __name__ == "__main__":
    main()
