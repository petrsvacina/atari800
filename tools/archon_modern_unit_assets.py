#!/usr/bin/env python3
"""Extract generated RGBA game atlases into aligned per-unit animation strips.

This is deterministic asset extraction, not an illustration substitute. Whole
connected sprites are recovered before splitting, so a raised weapon is not
clipped merely because it crosses the mathematical eight-by-eight grid.
"""
import argparse,hashlib,json,shutil
from pathlib import Path
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'archon-modern/assets/units'
RESEARCH=ROOT/'research/archon-modern'
GROUPS={
 'light-humanoids':[1,2,4,7],
 'light-creatures':[0,3,5,6],
 'dark-humanoids':[9,11,14,15],
 'dark-creatures':[8,10,12,13],
 'elementals':[16,17,18,19],
}
NAMES=['Unicorn','Wizard','Archer','Golem','Valkyrie','Djinni','Phoenix','Knight','Basilisk','Sorceress','Manticore','Troll','Shapeshifter','Dragon','Banshee','Goblin','Air','Fire','Earth','Water']
FRAME_NAMES=['right-0','right-1','right-2','right-3','down-0','down-1','down-2','up-0','up-1','up-2','attack-up','recover-up','attack-right','recover-right','attack-down','idle-right']
# The dark humanoid atlas contains four front-facing walk cells, shifting its
# three back-facing cells one place. Visually checked against the actual image.
SOURCE_FRAME_MAPS={'dark-humanoids':[0,1,2,3,4,5,6,8,9,10,11,12,13,13,14,15]}
sha=lambda data:hashlib.sha256(data).hexdigest()


def components(picture):
    """Return eight-connected alpha components, excluding invisible noise."""
    width,height=picture.size
    mask=bytearray(value>12 for value in picture.getchannel('A').getdata())
    parts=[]
    for start in range(width*height):
        if not mask[start]:continue
        mask[start]=0;queue=[start];points=[]
        left=right=start%width;top=bottom=start//width;sx=sy=0
        while queue:
            pos=queue.pop();points.append(pos);x=pos%width;y=pos//width
            sx+=x;sy+=y;left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y)
            for ny in range(max(0,y-1),min(height,y+2)):
                for nx in range(max(0,x-1),min(width,x+2)):
                    neighbor=ny*width+nx
                    if mask[neighbor]:mask[neighbor]=0;queue.append(neighbor)
        if len(points)>=4:
            parts.append({'points':points,'bbox':(left,top,right+1,bottom+1),'centre':(sx/len(points),sy/len(points)),'size':len(points)})
    return parts


def extract_cells(picture):
    """Assign independent sprite bodies to their nominal atlas cell."""
    width,height=picture.size;cw=width/8;ch=height/8
    parts=components(picture);cells=[[]for _ in range(64)]
    for part in parts:
        x,y=part['centre'];column=min(7,max(0,int(x/cw)));row=min(7,max(0,int(y/ch)))
        cells[row*8+column].append(part)
    pixels=picture.load();frames=[];boxes=[];crossings=[];global_edges=[];counts=[]
    for index,parts_in_cell in enumerate(cells):
        column=index%8;row=index//8
        points=[pos for part in parts_in_cell for pos in part['points']]
        counts.append(len(points))
        if not points:frames.append(None);boxes.append(None);continue
        left=min(p['bbox'][0]for p in parts_in_cell);top=min(p['bbox'][1]for p in parts_in_cell)
        right=max(p['bbox'][2]for p in parts_in_cell);bottom=max(p['bbox'][3]for p in parts_in_cell)
        sprite=Image.new('RGBA',(right-left,bottom-top));target=sprite.load()
        for pos in points:
            x=pos%width;y=pos//width;target[x-left,y-top]=pixels[x,y]
        anchor_x=(column+.5)*cw-left
        frames.append((sprite,anchor_x));boxes.append((left,top,right,bottom))
        if left<column*cw or right>(column+1)*cw or top<row*ch or bottom>(row+1)*ch:crossings.append(index)
        if left==0 or right==width or top==0 or bottom==height:global_edges.append(index)
    major_counts=[sum(part['size']>=1000 for part in cell_parts)for cell_parts in cells]
    assert all(count==1 for count in major_counts),('Possible mixed or missing sprite bodies',major_counts)
    return frames,boxes,{'components':len(parts),'majorSpriteBodiesPerCell':major_counts,'framePixelCounts':counts,'recoveredGridBoundaryCrossings':crossings,'actualSourceEdgeContacts':global_edges}


def split(group,path):
    picture=Image.open(path).convert('RGBA');width,height=picture.size
    alpha=picture.getchannel('A');low,high=alpha.getextrema()
    assert low==0 and high>0,f'{group}: source is not genuinely transparent'
    assert sum(value==0 for value in alpha.getdata())/(width*height)>.20,f'{group}: less than 20% transparent pixels'
    source=RESEARCH/'unit-assets-source'/f'{group}.png';source.parent.mkdir(exist_ok=True)
    if path.resolve()!=source.resolve():shutil.copyfile(path,source)
    frames,source_boxes,segmentation=extract_cells(picture)
    report={'group':group,'file':source.relative_to(ROOT).as_posix(),'sha256':sha(source.read_bytes()),'size':[width,height],'alphaRange':[low,high],'segmentation':segmentation,'types':[]}
    units=[]
    for which,type_id in enumerate(GROUPS[group]):
        source_order=SOURCE_FRAME_MAPS.get(group,list(range(16)))
        raw=[frames[which*16+index]for index in source_order]
        boxes=[source_boxes[which*16+index]for index in source_order]
        present=[i for i,frame in enumerate(raw)if frame]
        assert present,f'{group}: no sprites for {type_id}'
        fallback={}
        for frame,sprite in enumerate(raw):
            if sprite is not None:continue
            family=[range(0,4),range(4,7),range(7,10),range(10,12),range(12,14),range(14,15),range(15,16)]
            same=next(part for part in family if frame in part)
            candidates=[n for n in present if n in same]or present
            chosen=min(candidates,key=lambda n:abs(n-frame));raw[frame]=raw[chosen];boxes[frame]=boxes[chosen];fallback[str(frame)]=chosen
        # One scale per character keeps size stable across the animation.
        max_left=max(anchor_x for cell,anchor_x in raw)
        max_right=max(cell.width-anchor_x for cell,anchor_x in raw)
        max_height=max(cell.height for cell,anchor_x in raw)
        scale=min(54/max(1,max_left),54/max(1,max_right),108/max_height)
        strip=Image.new('RGBA',(2048,128));occupancy=[]
        for frame,(cell,anchor_x)in enumerate(raw):
            sprite=cell.resize((max(1,round(cell.width*scale)),max(1,round(cell.height*scale))),Image.Resampling.NEAREST)
            scaled_box=sprite.getchannel('A').getbbox();assert scaled_box
            x=round(64-anchor_x*scale);y=120-scaled_box[3]
            assert x>=0 and y>=0 and x+sprite.width<=128 and y+sprite.height<=128,(group,type_id,frame,x,y,sprite.size)
            target=Image.new('RGBA',(128,128));target.alpha_composite(sprite,(x,y))
            output_box=target.getchannel('A').getbbox();assert output_box
            strip.alpha_composite(target,(frame*128,0));occupancy.append(output_box)
        filename=f'type-{type_id:02}.png';strip.save(OUT/filename)
        left=min(box[0]for box in occupancy);top=min(box[1]for box in occupancy)
        right=max(box[2]for box in occupancy);bottom=max(box[3]for box in occupancy)
        bounds=[left,top,right-left,bottom-top]
        limitations=['Frames 11 and 13 are generated recovery or reused cardinal attack poses, not independently verified diagonal attack poses.']
        if group=='dark-humanoids':limitations.append('Source contained an extra front walk frame. Frames were reordered; right attack is reused for right recovery.')
        unit={'id':type_id,'name':NAMES[type_id],'file':filename,'width':2048,'height':128,'frames':16,'cell':128,'anchor':[64,120],'bounds':bounds,'frameNames':FRAME_NAMES,'sourceGroup':group,'sourceFrameMap':source_order,'fallbackFrames':fallback,'visualLimitations':limitations}
        units.append(unit);report['types'].append({'id':type_id,'sourceFrames':len(present),'uniqueMappedSourceFrames':len(set(source_order)),'emptyFramesReused':fallback,'sourceFrameMap':source_order,'sourceBoxes':boxes,'outputBoxes':occupancy,'scale':scale,'sha256':sha((OUT/filename).read_bytes())})
    return units,report


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--source',action='append',required=True,help='group=/absolute/source.png');args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True);RESEARCH.mkdir(parents=True,exist_ok=True)
    units=[];reports=[]
    for spec in args.source:
        group,path=spec.split('=',1);assert group in GROUPS
        group_units,report=split(group,Path(path));units.extend(group_units);reports.append(report)
    units.sort(key=lambda unit:unit['id']);assert len({unit['id']for unit in units})==len(units)
    manifest={'version':1,'generator':'built-in imagegen','cell':128,'anchor':[64,120],'frameOrder':FRAME_NAMES,'types':units}
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');(OUT/'manifest.js').write_text('globalThis.ARCHON_MODERN_UNIT_ART='+json.dumps(manifest,separators=(',',':'))+';\n')
    (RESEARCH/'unit-assets-report.json').write_text(json.dumps({'atlasGrid':[8,8],'generator':'built-in imagegen','groups':reports,'limits':['Generated animation consistency is visually reviewed, not reconstructed original pixel silhouettes.','Frames 11 and 13 were prompted as up/right recovery, not diagonal attacks; original gameplay directions remain authoritative.','Collision logic and original animation timing remain in the unchanged game core.']},indent=2)+'\n')
    contact=Image.new('RGBA',(5*128,4*128),(18,20,27,255))
    for type_id in range(20):
        path=OUT/f'type-{type_id:02}.png'
        if path.exists():contact.alpha_composite(Image.open(path).crop((0,0,128,128)),((type_id%5)*128,(type_id//5)*128))
    contact.save(RESEARCH/'unit-assets-contact.png')
    for page in range(4):
        review=Image.new('RGBA',(2048,5*148),(18,20,27,255));draw=ImageDraw.Draw(review)
        for row in range(5):
            type_id=page*5+row;path=OUT/f'type-{type_id:02}.png'
            if not path.exists():continue
            draw.text((4,row*148+2),f'{type_id:02} {NAMES[type_id]}',(225,225,225,255))
            review.alpha_composite(Image.open(path),(0,row*148+20))
        review.save(RESEARCH/f'unit-assets-review-{page+1}.png')
    print(json.dumps({'units':len(units),'manifest':str(OUT/'manifest.json'),'contact':str(RESEARCH/'unit-assets-contact.png'),'recoveredCrossings':sum(len(r['segmentation']['recoveredGridBoundaryCrossings'])for r in reports),'actualSourceEdgeContacts':sum(len(r['segmentation']['actualSourceEdgeContacts'])for r in reports),'fallbacks':sum(len(t['emptyFramesReused'])for r in reports for t in r['types'])}))
if __name__=='__main__':main()
