"""Build the public web project from an explicit, portable release manifest."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_text("utf-8"))["version"]
if not re.fullmatch(r"\d+\.\d+\.\d+", VERSION):
    raise ValueError("Expected a numeric release version")
PREFIX = f"kitty-rumble-v{VERSION}"

GAME_FILES = """
index.html game.json cover.webp style.css CREDITS.txt
xd-i18n.js xd-play.js world.js mesh.js fight.js wrestle.js
cats.js render.js effects.js studio.js hud.js audio.js gyro.js main.js
rooms.js room-core.js voices.js soundbank.js dev/referee.mjs
cat-light.bin cat.bin tabby.webp city.webp roof.webp faces.webp
floor.webp wood.webp brick.webp bump.webp paint.webp cracks.webp
meows.mp3 neon.mp3 pads.mp3 skyline.mp3 locales/en.json locales/zh-CN.json
""".split()
TOOLS = """
archive.py balance.cjs build-room.cjs build-gait.cjs film-gait.cjs mix-reel.cjs
pack.cjs screenshots.cjs serve.cjs browser-motion.js verify-audio.cjs verify-contact.py
verify-docs.cjs verify-gait.cjs verify-gait-view.cjs verify-game.cjs verify-room.mjs verify-gyro.cjs
""".split()
DOCS = [
    "README.md", "README.en.md",
    "docs/ENGINEERING.zh-CN.md", "docs/ENGINEERING.en.md",
    "docs/GAIT.zh-CN.md", "docs/GAIT.en.md",
    "docs/images/stride-zh-CN.webp", "docs/images/stride-en.webp",
    "docs/images/taptap.svg", "docs/images/taptap.png", "docs/images/clinch.jpg",
] + [
    f"docs/images/{scene}-{locale}.jpg"
    for locale in ("zh-CN", "en")
    for scene in ("rooftop", "tussle", "impact", "replay", "portrait", "studio", "gait")
]
OFFLINE = {"猫咪大作战.html": "kitty-rumble.html", "kitty-rumble-en.html": "kitty-rumble-en.html",
           "kitty-rumble-gait.html": "kitty-rumble-gait.html"}
SOURCE = sorted(
    [".gitattributes", ".gitignore", "package.json", "package-lock.json"]
    + ["gait/" + f for f in ("index.html", "viewer.js", "stride.js", "style.css", "analyze.py")]
    + [f"catcity-3d/{name}" for name in GAME_FILES]
    + [f"tools/{name}" for name in TOOLS] + DOCS
)


def digest(data):
    return sha256(data).hexdigest()


def checksums(files):
    return "".join(f"{digest(data)}  {name}\n" for name, data in sorted(files.items())).encode("utf-8")


def build():
    for script in ("build-room.cjs", "pack.cjs", "build-gait.cjs", "verify-game.cjs",
                   "verify-gait.cjs", "verify-room.mjs", "verify-gyro.cjs", "verify-docs.cjs"):
        subprocess.run(["node", str(ROOT / "tools" / script)], check=True, cwd=ROOT)
    if len(set(GAME_FILES)) != 42 or len(SOURCE) != len(set(SOURCE)):
        raise ValueError("Unexpected or duplicate files in release manifest")

    files = {}
    for name in SOURCE + list(OFFLINE):
        path = ROOT / name
        if not path.is_file() or path.resolve() != path:
            raise ValueError(f"Expected a regular project file at {name}")
        files[name] = path.read_bytes()
    files["FILES.sha256"] = checksums(files)

    DIST.mkdir(exist_ok=True)
    output = DIST / f"{PREFIX}.zip"
    staging = output.with_suffix(".zip.tmp")
    with ZipFile(staging, "w") as archive:
        for name, data in sorted(files.items()):
            # Ignore mtimes, local timezone and permission differences across machines.
            meta = ZipInfo(f"{PREFIX}/{name}", (2026, 12, 19, 0, 0, 0))
            meta.create_system = 3
            meta.external_attr = 0o100644 << 16
            archive.writestr(meta, data, compress_type=ZIP_DEFLATED, compresslevel=7)
    with ZipFile(staging) as archive:
        expected = [f"{PREFIX}/{name}" for name in sorted(files)]
        if archive.namelist() != expected or archive.testzip() is not None:
            raise ValueError("Unexpected or corrupt archive member")
        for name, data in files.items():
            if archive.read(f"{PREFIX}/{name}") != data:
                raise ValueError(f"Round-trip mismatch for {name}")
    staging.replace(output)
    assets = {output.name: output.read_bytes()}
    for src, name in OFFLINE.items():
        copyfile(ROOT / src, DIST / name)
        assets[name] = (DIST / name).read_bytes()
        if assets[name] != files[src]:
            raise ValueError(f"Offline copy mismatch for {name}")
    for optional in ("kitty-rumble-30s.mp4", "kitty-rumble-gaits.zip"):
        if (DIST / optional).is_file():
            assets[optional] = (DIST / optional).read_bytes()
    (DIST / "SHA256SUMS").write_bytes(checksums(assets))
    print(f"Verified {len(files)} entries in {output.name} ({len(assets[output.name])} bytes)")
    print(checksums(assets).decode(), end="")


if __name__ == "__main__":
    build()
