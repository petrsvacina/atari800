#!/usr/bin/env python3
"""Export portal artwork directly from the native original-data renderer."""
import base64,json,shutil,subprocess
from pathlib import Path
from extract_assets import png
ROOT=Path(__file__).resolve().parents[1]
def main():
    code="""
import './mission-shark/assets/data.js';
import {decodeAssets,renderFrame,renderTitle,rgbaImage} from './mission-shark/raster.mjs';
import {MissionShark} from './mission-shark/engine.mjs';
const assets=decodeAssets(),game=new MissionShark(assets);
for(let i=0;i<100;i++)game.tick({stick:15,fire:false});
function image(frame){const b=rgbaImage(assets,frame).data;let text='';for(let i=0;i<b.length;i+=8192)text+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(text);}
console.log(JSON.stringify({title:image(renderTitle(assets)),game:image(renderFrame(assets,game.state))}));
"""
    data=json.loads(subprocess.check_output([shutil.which('deno')or'/opt/homebrew/bin/deno','eval',code],cwd=ROOT,text=True))
    title=base64.b64decode(data['title']);game=base64.b64decode(data['game'])
    png(ROOT/'portal/assets/mission-shark.png',320,240,game)
    # Original title wordmark, without the surrounding soldier/messages.
    left,top,width,height=136,24,152,32
    logo=b''.join(title[(y*320+left)*4:(y*320+left+width)*4]for y in range(top,top+height))
    png(ROOT/'mission-shark/assets/logo.png',width,height,logo)
    shutil.copyfile(ROOT/'mission-shark/assets/logo.png',ROOT/'portal/assets/mission-shark-logo.png')
    preview=Path('/private/tmp/mission-shark-research/title-art.png');preview.parent.mkdir(exist_ok=True)
    png(preview,320,240,title)
    print('Exported original-data Mission Shark cover and title wordmark.')
if __name__=='__main__':main()
