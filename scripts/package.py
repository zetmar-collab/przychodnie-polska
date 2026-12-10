"""Prepare a release without work caches, credentials, or deployment metadata."""
from pathlib import Path
import shutil, zipfile
root=Path(__file__).resolve().parent.parent
release=root.parent/'przychodnie-polska-release'
release.mkdir(exist_ok=True)
paths=[root/name for name in ['package.json','netlify.toml','README.md','LICENSE','CHANGELOG.md','.gitignore','THIRD_PARTY_NOTICES.md']]
paths += list((root/'public').glob('*'))+list((root/'tests').glob('*.mjs'))
paths += [root/'scripts'/name for name in ['build.mjs','dev.mjs','icons.py','fetch-data.py','package.py']]
archive=root.parent/'Przychodnie-Polska-kod-zrodlowy.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as output:
    for path in paths:
        relative=path.relative_to(root)
        target=release/relative
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(path,target)
        output.write(path,'przychodnie-polska/'+str(relative).replace('\\','/'))
print('Release:',release)
print('Archive:',archive,archive.stat().st_size,'bytes')
