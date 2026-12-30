#!/usr/bin/env python3
"""Build both Windows portable archives without relying on host-specific native modules."""
from pathlib import Path
import argparse
import concurrent.futures
import hashlib
import os
import shutil
import struct
import subprocess
import tempfile
import urllib.request
import zipfile

WIN = Path(__file__).resolve().parents[1]
RELEASE = WIN.parent / 'Release'
VERSION = '45.8.1'
# From https://github.com/electron/electron/releases/download/v45.8.1/SHASUMS256.txt
OFFICIAL = {
    'x64': '79952d052efe63056a11e868b1261585222a2bad42591d92ee90e7c0e10d1178',
    'arm64': '88142a20c6212ad9cadaa18210c803b2913c8621b246f4555fcd410ce7a73bdd',
}
MACHINE = {'arm64': 0xAA64, 'x64': 0x8664}


def digest(file):
    h = hashlib.sha256()
    with file.open('rb') as src:
        for block in iter(lambda: src.read(2**20), b''):
            h.update(block)
    return h.hexdigest()


def require(value, msg):
    if not value:
        raise RuntimeError(str(msg))


def get_runtime(cache, arch):
    name = f'electron-v{VERSION}-win32-{arch}.zip'
    target = cache / name
    if not target.is_file():
        url = f'https://github.com/electron/electron/releases/download/v{VERSION}/{name}'
        with tempfile.TemporaryDirectory(dir=cache) as temp:
            download = Path(temp) / name
            with urllib.request.urlopen(url, timeout=120) as src, download.open('wb') as out:
                shutil.copyfileobj(src, out)
            require(digest(download) == OFFICIAL[arch], 'Invalid runtime download')
            os.replace(download, target)
    require(digest(target) == OFFICIAL[arch], f'Invalid cache file {target}')
    return target


def check_pe(file, arch):
    with file.open('rb') as src:
        page = src.read(8192)
    offset = struct.unpack_from('<I', page, 0x3c)[0]
    require(page[:2] == b'MZ' and page[offset:offset+4] == b'PE\0\0', file)
    require(struct.unpack_from('<H', page, offset + 4)[0] == MACHINE[arch], file)
    require(struct.unpack_from('<H', page, offset + 24)[0] == 0x20B, file)
    if file.suffix.lower() == '.exe':
        require(struct.unpack_from('<H', page, offset + 24 + 68)[0] == 2, 'Expected Windows GUI')


def node_pack(folder, arch, mode):
    subprocess.run(['node', str(WIN / 'tools/package.cjs'), str(folder), arch, mode], check=True)


def validate(archive, arch, unpack):
    name = f'GELAnalysis-{arch}'
    with zipfile.ZipFile(archive) as src:
        files = src.namelist()
        require(len(files) == len(set(x.lower() for x in files)), 'Duplicate names')
        require(all(p.startswith(name + '/') and '..' not in p.split('/') and '\\' not in p
                    and '/.' not in p and '__MACOSX' not in p and ':' not in p for p in files), 'Invalid ZIP paths')
        require(src.testzip() is None, 'ZIP CRC check failed')
        src.extractall(unpack)
    folder = unpack / name
    required = ['GELAnalysis.exe', 'GELAnalysis_wer.dll', 'icudtl.dat', 'resources.pak', 'LICENSE',
                'LICENSES.chromium.html', 'THIRD-PARTY.txt', 'START-HERE.txt',
                'resources/app.asar', 'resources/Examples/Template-test/Mock-library.dna',
                'resources/Examples/Counts.csv', 'resources/Examples/Practice/Tables/Tags-Structures.xlsx',
                'resources/Manual/GELAnalysis-Manual-zh-CN.pdf', 'resources/Manual/GELAnalysis-Manual-en.pdf',
                'locales/zh-CN.pak', 'locales/en-US.pak',
                'ffmpeg.dll', 'v8_context_snapshot.bin', 'chrome_100_percent.pak', 'chrome_200_percent.pak']
    for rel in required:
        require((folder / rel).stat().st_size > 0, rel)
    require(not (folder / 'resources/default_app.asar').exists(), 'Default app must be removed')
    require(len(list((folder / 'resources/Examples/Demo').glob('*.fastq.gz'))) == 6, 'Examples')
    for binary in [folder / 'GELAnalysis.exe', *folder.glob('*.dll')]:
        check_pe(binary, arch)
    node_pack(folder, arch, 'verify')
    print(f'PASS {arch} ZIP CRC, {len(files)} files, PE32+ GUI, dependencies, examples and locale packs', flush=True)
    return digest(folder / 'resources/app.asar')


def build(arch, cache, temp):
    name = f'GELAnalysis-{arch}'
    base = temp / arch
    app = base / name
    runtime = get_runtime(cache, arch)
    with zipfile.ZipFile(runtime) as src:
        src.extractall(app)
    node_pack(app, arch, 'build')
    out = temp / f'GELAnalysis-1.0-Beta-Windows-{arch}.zip'
    with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as package:
        for file in sorted(app.rglob('*')):
            if file.is_file():
                package.write(file, file.relative_to(base).as_posix())
    app_hash = validate(out, arch, base / 'check')
    return out, app_hash


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument('--cache', type=Path, default=Path.home()/'.cache'/'gelseq-runtimes')
    cli.add_argument('--out', type=Path, default=RELEASE)
    config = cli.parse_args()
    config.cache.mkdir(parents=True, exist_ok=True)
    config.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='gelseq-pack-') as tmp:
        temp = Path(tmp)
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda a: build(a, config.cache, temp), OFFICIAL))
        require(len({h for _, h in results}) == 1, 'Application code differs across builds')
        sums = ''
        for file, _ in results:
            sums += f'{digest(file)}  {file.name}\n'
            target = config.out / file.name
            with tempfile.NamedTemporaryFile(dir=config.out, delete=False) as dst, file.open('rb') as src:
                shutil.copyfileobj(src, dst)
            os.chmod(dst.name, 0o644)
            os.replace(dst.name, target)
            require(digest(target) == digest(file), 'Release copy mismatch')
        (config.out/'SHA256SUMS-Windows.txt').write_text(sums, encoding='ascii')
        print(sums)


if __name__ == '__main__':
    main()
