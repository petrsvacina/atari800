#!/usr/bin/env python3
"""Package a self-contained static Archon website, independent of the arcade."""
import argparse,hashlib,json,re,shutil,tarfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit

ROOT=Path(__file__).resolve().parents[1]
GAME=ROOT/'archon-modern'
sha=lambda data:hashlib.sha256(data).hexdigest()
class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        for key,value in attrs:
            if key in ('src','href')and value:self.links.append(value)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',required=True,type=Path);p.add_argument('--release',required=True);p.add_argument('--commit',required=True);a=p.parse_args()
    assert re.fullmatch(r'\d{8}T\d{6}Z',a.release)
    assert re.fullmatch(r'[0-9a-f]{40}',a.commit)
    a.output.mkdir(parents=True,exist_ok=False);stage=a.output/'site';stage.mkdir()
    files=['index.html','style.css','game.js','assets/art.js','assets/favicon.svg']
    files+=['runtime/'+name for name in json.loads((GAME/'runtime-provenance.json').read_text())['files']]
    files+=['assets/units/'+item['file']for item in json.loads((GAME/'assets/units/manifest.json').read_text())['types']]
    scenery=json.loads((GAME/'assets/scenery/manifest.json').read_text())
    files+=['assets/scenery/'+item['file']for item in [scenery['background'],scenery['arenaFloor'],*scenery['portraits']]]
    for name in files:
        dest=stage/name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(GAME/name,dest)
    shared=stage/'shared';shared.mkdir()
    for name in ['touch-joystick.js','touch-joystick.css']:shutil.copyfile(ROOT/'shared'/name,shared/name)
    index=stage/'index.html';html=index.read_text().replace('../shared/','shared/').replace('href="../archon/"','href="https://atari800.gmork.cz/hry/archon/"')
    html=html.replace('<head>','<head>\n  <link rel="canonical" href="https://archon.gmork.cz/">')
    index.write_text(html)
    (stage/'version.json').write_text(json.dumps({'release':a.release,'commit':a.commit,'site':'archon.gmork.cz'},indent=2)+'\n')
    parser=Links();parser.feed(html)
    for link in parser.links:
        resolved=urlsplit(urljoin('https://archon.gmork.cz/',link))
        if resolved.netloc!='archon.gmork.cz':assert resolved.netloc=='atari800.gmork.cz';continue
        name=resolved.path.lstrip('/')or'index.html';assert(stage/name).is_file(),link
    for link in re.findall(r'url\([\'\"]?([^\)\'\"]+)',(stage/'style.css').read_text()):assert(stage/link).is_file(),link
    inventory={f.relative_to(stage).as_posix():sha(f.read_bytes())for f in sorted(stage.rglob('*'))if f.is_file()}
    archive=a.output/'archon.tar.gz'
    with tarfile.open(archive,'w:gz')as tar:
        for name in inventory:
            info=tar.gettarinfo(str(stage/name),arcname=name);info.uid=info.gid=0;info.uname=info.gname='root'
            with(stage/name).open('rb')as stream:tar.addfile(info,stream)
    with tarfile.open(archive,'r:gz')as tar:assert{m.name:sha(tar.extractfile(m).read())for m in tar.getmembers()}==inventory
    manifest={'kind':'archon-standalone-release','release':a.release,'commit':a.commit,'archive':archive.name,'archiveSha256':sha(archive.read_bytes()),'archiveBytes':archive.stat().st_size,'files':inventory,'classicURL':'https://atari800.gmork.cz/hry/archon/','domain':'archon.gmork.cz'}
    (a.output/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({'output':str(a.output),'publicFiles':len(inventory),'archiveBytes':manifest['archiveBytes'],'archiveSha256':manifest['archiveSha256']}))
if __name__=='__main__':main()
