#!/usr/bin/env python3
"""Run the bounded Mission Shark differential and standalone suite."""
import hashlib,json,shutil,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
report=json.loads((root/'research/mission-shark/assets.json').read_text())
source=root/report['source']
if source.exists():
    assert hashlib.sha256(source.read_bytes()).hexdigest()==report['sourceSha256']
for name in ['assets','sound']:
    report=json.loads((root/f'research/mission-shark/{name}.json').read_text())
    asset=root/f'mission-shark/assets/{"data"if name=="assets"else"audio"}.js'
    assert hashlib.sha256(asset.read_bytes()).hexdigest()==report['assetSha256']
deno=shutil.which('deno')or'/opt/homebrew/bin/deno'
subprocess.run([sys.executable,str(root/'tools/build_shark.py'),'--check'],cwd=root,check=True)
for test in sorted((root/'tools').glob('test-shark-*.mjs')):
    subprocess.run([deno,'run','--allow-read',str(test)],cwd=root,check=True)
print('PASS bounded Mission Shark suite; see research/mission-shark/PORTING.md for verification limits.')
