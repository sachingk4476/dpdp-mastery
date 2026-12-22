"""Build the public site into docs/ from an explicit list of public files.

- Copies app/ (HTML, CSS, JS, icons, manifest) and content/ (JSON only).
- Never copies deliverables/, private/, sources/ or anything else.
- Stamps a version, writes the service worker's precache list, and fills content/meta.json file lists.
- Never deletes files (deletion is blocked in this environment); reports stale files in docs/ instead.
Usage: python tools/build.py [--version X]
"""
import hashlib, json, pathlib, shutil, sys, datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "app"
CONTENT = ROOT / "content"
OUT = ROOT / "docs"

APP_FILES = ["index.html", "manifest.webmanifest", "css/app.css",
             "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"]

def collect():
    files = list(APP_FILES)
    files += sorted(str(p.relative_to(APP)).replace("\\", "/") for p in (APP / "js").rglob("*.js"))
    content = sorted(str(p.relative_to(ROOT)).replace("\\", "/") for p in CONTENT.rglob("*.json"))
    return files, content

def main():
    version = None
    if "--version" in sys.argv:
        version = sys.argv[sys.argv.index("--version") + 1]
    app_files, content_files = collect()
    # meta.json: fill file lists from what exists
    meta = json.loads((CONTENT / "meta.json").read_text(encoding="utf-8"))
    meta["files"]["banks"] = [f for f in content_files if f.startswith("content/banks/") or f.startswith("content/deliverables/")]
    meta["files"]["days"] = [f for f in content_files if f.startswith("content/days/")]
    h = hashlib.sha256()
    for f in app_files + ["sw.js"]:
        h.update((APP / f).read_bytes())
    for f in content_files:
        if f != "content/meta.json":
            h.update((ROOT / f).read_bytes())
    digest = h.hexdigest()[:8]
    if not version:
        version = datetime.datetime.now().strftime("%Y.%m.%d.%H%M") + "-" + digest
    meta["appVersion"] = version

    OUT.mkdir(exist_ok=True)
    written = []
    for f in app_files:
        dst = OUT / f
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(APP / f, dst)
        written.append("./" + f)
    for f in content_files:
        dst = OUT / f
        dst.parent.mkdir(parents=True, exist_ok=True)
        if f == "content/meta.json":
            dst.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        else:
            shutil.copyfile(ROOT / f, dst)
        written.append("./" + f)
    precache = ["./"] + written
    sw = (APP / "sw.js").read_text(encoding="utf-8")
    sw = sw.replace("'__VERSION__'", json.dumps(version)).replace("__FILES__", json.dumps(precache, indent=0))
    (OUT / "sw.js").write_text(sw, encoding="utf-8")
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    (OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
    expected = set(w[2:] for w in written) | {"sw.js", ".nojekyll", "robots.txt"}
    stale = [str(p.relative_to(OUT)).replace("\\", "/") for p in OUT.rglob("*") if p.is_file() and str(p.relative_to(OUT)).replace("\\", "/") not in expected]
    print(f"Built docs/ version {version}: {len(precache)} precached files.")
    if stale:
        print("STALE files in docs/ (not in the build; remove manually):", stale)
    return version

if __name__ == "__main__":
    main()
