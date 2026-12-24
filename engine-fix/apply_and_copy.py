from pathlib import Path
import sys, shutil, zipfile, tempfile
base=Path(__file__).resolve().parent
if len(sys.argv)!=3 or sys.argv[1] not in ("patch","install"):
    raise SystemExit("Usage: python apply_and_copy.py patch SOURCE_DIR | install WEB_ZIP")
if sys.argv[1]=="patch":
    target=Path(sys.argv[2])/"apps/figcraft-web/src/web.rs"
    if not target.is_file(): raise SystemExit("Source folder not found")
    if not target.with_suffix(".rs.original").exists(): shutil.copy2(target,target.with_suffix(".rs.original"))
    shutil.copy2(base/"web.rs",target)
else:
    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(sys.argv[2]) as z: z.extractall(tmp)
        matches=list(Path(tmp).rglob("index.html"))
        if len(matches)!=1: raise SystemExit("Expected one index.html")
        dest=base.parent/"app/src/main/assets/figcraft"
        shutil.rmtree(dest); shutil.copytree(matches[0].parent,dest)
print("Done")
