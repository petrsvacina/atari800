export const UNIT_TIPS={0:'Velmi rychlá střela a pohyb po zemi. Využij dlouhý dostřel.',1:'Teleportuje se na tři pole a sesílá sedm jednorázových kouzel.',2:'Šíp a tři pole po zemi. Drž si od soupeře odstup.',3:'Odolný, ale pomalý. Těžký kámen má dlouhé nabíjení.',4:'Přelétá figury a bojuje vrženým kopím.',5:'Létající bojovník s vysokou odolností a silným proudem vzduchu.',6:'Při ohnivém výbuchu stojí a je nezranitelný. Musí se přiblížit.',7:'Rychle nabíjí, ale útočí jen zblízka.',8:'Silný, velmi rychlý paprsek. Pozemní pohyb omezuje cesta.',9:'Teleportuje se na tři pole a ovládá sedm kouzel temné strany.',10:'Vržené ostny vyžadují přesné míření.',11:'Mnoho životů a těžká střela, pohyb je pomalý. Zvláštní regeneraci nemá.',12:'V aréně přebírá podobu i zbraň soupeře. Přežité rány se zahojí.',13:'Nejsilnější odolnost a ničivá střela. Dlouho se nabíjí.',14:'Působí průběžné zranění širokým křikem. Po uvolnění FIRE se může pohybovat.',15:'Útočí zblízka, dobíjí rychle. Ke střelci se musí dostat.',16:'Dočasně přivolaná bytost. Po jedné bitvě zmizí.',17:'Dočasně přivolaný oheň s rychlým útokem.',18:'Velmi odolný zemní elementál, jeho pohyb je pomalejší.',19:'Vodní elementál s odolností a silnou střelou.'};
export function mountReference({doc=document,t=value=>value,paint=()=>{}}={}){
 const E=globalThis.ArchonEngine,sides=['light','dark','elemental'],buttons=sides.map(side=>doc.getElementById('army-'+side));let active='light',icons=[];
 function select(side){
  active=side;
  for(let i=0;i<buttons.length;i++){const selected=sides[i]===side;buttons[i].classList.toggle('selected',selected);buttons[i].setAttribute('aria-pressed',String(selected));}
  const list=doc.getElementById('bestiary');list.replaceChildren();icons=[];
  for(const unit of globalThis.ARCHON_RULES.units.filter(unit=>unit.side===side)){
   const card=doc.createElement('article'),icon=doc.createElement('canvas'),copy=doc.createElement('div'),name=doc.createElement('h3'),stats=doc.createElement('p'),tip=doc.createElement('p');
   card.className='beast';icon.width=96;icon.height=96;icon.setAttribute('aria-hidden','true');name.textContent=t(E.NAMES[unit.id]);stats.className='beast-stats';stats.textContent=t(`${unit.hp} životů · útok ${unit.damage}${unit.id===12?' / proměna':''}`);tip.className='beast-tip';tip.textContent=t(UNIT_TIPS[unit.id]);
   copy.append(name,stats,tip);card.append(icon,copy);list.append(card);icons.push({icon,id:unit.id,side});paint(icon,unit.id,side);
  }
 }
 for(let i=0;i<buttons.length;i++){
  buttons[i].addEventListener('click',()=>select(sides[i]));
  buttons[i].addEventListener('keydown',event=>{
   if(['Space','Enter'].includes(event.code))event.stopPropagation();
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.code))return;
   event.preventDefault();event.stopPropagation();const index=event.code==='Home'?0:event.code==='End'?2:(sides.indexOf(active)+(event.code==='ArrowRight'?1:2))%3;
   select(sides[index]);buttons[index].focus();
  });
 }
 select(active);return{redraw:()=>{for(const {icon,id,side}of icons)paint(icon,id,side);}};
}
