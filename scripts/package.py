"""Prepare a release without work caches, credentials, or deployment metadata."""

import os
import shutil
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
output_dir = Path(os.environ.get("PP_OUTPUT", root.parent))
release = output_dir / "przychodnie-polska-release"
release.mkdir(exist_ok=True)
paths = [
    root / name
    for name in [
        "package.json",
        "netlify.toml",
        "README.md",
        "LICENSE",
        "CHANGELOG.md",
        ".gitignore",
        "THIRD_PARTY_NOTICES.md",
    ]
]
paths += [f for f in (root / "public").glob("*") if f.suffix != ".tmp"] + list(
    (root / "tests").glob("*.mjs")
)
paths += [
    root / "scripts" / name
    for name in [
        "build.mjs",
        "dev.mjs",
        "icons.py",
        "fetch-data.py",
        "package.py",
        "areas.py",
        "validate.mjs",
    ]
]
paths += [
    p
    for d in ["server", "netlify/functions", ".github/workflows", "cloudflare"]
    for p in (root / d).glob("*")
    if p.is_file()
    and (
        p.suffix in {".mjs", ".yml"}
        or p.name
        in {
            "package.json",
            "package-lock.json",
            "profile.json",
            "wrangler.jsonc",
            "README.md",
            ".gitignore",
        }
    )
]
paths += list((root / "tests").glob("*.py"))
archive = output_dir / "Przychodnie-Polska-kod-zrodlowy.zip"
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as output:
    for path in paths:
        relative = path.relative_to(root)
        target = release / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)
        output.write(path, "przychodnie-polska/" + str(relative).replace("\\", "/"))
print("Release:", release)
print("Archive:", archive, archive.stat().st_size, "bytes")
