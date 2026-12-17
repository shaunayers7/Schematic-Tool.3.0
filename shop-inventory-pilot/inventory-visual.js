/* Tappable shop rack map. Based on photo layout, without embedding the photo. */
(()=>{
'use strict';
const api=window.EBInventoryPilot;if(!api)return;
const $=id=>document.getElementById(id);
const host=document.createElement('section');host.className='pilot-card vis-map';
host.innerHTML=[
'<div class="vis-head"><div><h2>Shop inventory</h2><small>Pick a bin or shelf.</small></div><button id="ebMore" type="button" class="eb-more">More</button></div>',
'<div class="vis-mode" role="group"><button type="button" id="visBins" class="vis-active">Bins A–L</button><button type="button" id="visShelves">Shelves / levels</button></div>',
'<div id="visBinControls"><div id="visRacks" class="vis-racks"></div><div id="visBinMap"></div></div>',
'<div id="visShelfControls" hidden><div class="vis-shelf-controls"><label>Shelf<select id="visShelfNumber"></select></label><button id="ebShelfEdit" type="button">Edit shelf</button><button id="visAddShelf">+ Shelf</button><button id="visAddLevel">+ Level</button><button id="visLessLevel">− Level</button><label class="vis-double"><input id="visDouble" type="checkbox">Double-sided</label></div><div id="visShelfMap"></div></div>',
'<div class="vis-legend"><span><i class="vis-dot vis-unstarted"></i>Not started</span><span><i class="vis-dot vis-progress"></i>Working</span><span><i class="vis-dot vis-complete"></i>Done</span></div>',
'<button type="button" id="ebResume" hidden></button><div id="visDetails" hidden></div><div id="ebActionTop" hidden></div><div id="ebNotice" aria-live="polite" hidden></div><button id="visManualToggle" class="vis-advanced">Manual / other locations</button>'
].join('');
$('pilotTop').prepend(host);
const manual=$('pilotKind').closest('.pilot-controls');if(manual)manual.style.display='none';
const legacyCard=$('pilotKind').closest('section');
const newCard=$('pilotNewForm').closest('section');
const searchCard=$('search').closest('section');
const backupCard=$('pilotBackup').closest('section');
legacyCard?.classList.add('eb-location-legacy');
newCard?.classList.add('eb-new-card');
searchCard?.classList.add('eb-search-card');
backupCard?.classList.add('eb-backup-card');
document.body.classList.add('eb-simple');

const racks=[{start:1,color:'yellow'},{start:5,color:'blue'},{start:9,color:'yellow'},{start:13,color:'blue'}];
let mode='bins',rack=0,shelf='17',chosen=null,manualOpen=false,shelfEditing=false,view='map';
let sectionLocation=null,pendingItem=null,pendingCode='',scanOpen=false,scanSheet=null,scanResult=null;
let showBinExamples=true; // UI-only examples; never written into inventory storage.
const locationPhotoModes=new Map(); // per-session view; photos remain in IndexedDB
const state=()=>api.getState();
const elt=(tag,cl,txt)=>{const e=document.createElement(tag);if(cl)e.className=cl;if(txt!=null)e.textContent=txt;return e;};
const btn=(title,fn,cl)=>{const b=elt('button',cl,title);b.type='button';b.addEventListener('click',fn);return b;};
const product=sku=>state().catalogue.find(p=>p.sku===sku)||PRODUCTS.find(p=>p.sku===sku);
const readableLocation=loc=>String(loc||'').replace(/^([A-L])-0?(\d{1,2})(?:\/D(.+))?$/,(_,row,col,section)=>'Bin '+row+Number(col)+(section?' · Section '+section:''));
const locationTitle=()=>chosen?(chosen.type==='bin'?'Bin '+chosen.id:chosen.id.replaceAll('/',' · ')):'Choose a location';
function resumeLast(){
 const loc=api.getWorking();
 const b=$('ebResume');
 b.hidden=!loc || view!=='map';
 if(loc)b.textContent='Resume '+loc+'  ›';
}

function viewAs(next,action='search'){
 if(view==='action' && document.body.dataset.inventoryAction==='scan' && (next!=='action'||action!=='scan'))window.EBStopScanner?.();
 view=next;
 document.body.dataset.inventoryView=next;
 document.body.dataset.inventoryAction=action;
 document.body.classList.toggle('eb-has-selected',next==='action'&&!$('pilotSelectedPanel').hidden);
 resumeLast();
 const top=$('ebActionTop');top.replaceChildren();
 top.hidden=next!=='action';
 if(next==='action'){
  const bar=elt('div','eb-action-bar');
  bar.append(btn('← Back',()=>viewAs(action==='tools'&&!chosen?'map':'location'),'eb-back'));
  bar.append(elt('strong','eb-action-location',api.getWorking()||locationTitle()));
  top.append(bar);
 }
}
function startAction(action,location){
 if(!chosen)return;
 if(action==='scan'||action==='search'){
  if(location)sectionLocation=location;
  openScan(action==='scan');return;
 }
 if(chosen.type==='bin')location=location||sectionLocation||api.getBinSections(chosen.id).find(x=>x.id)?.loc;
 if(!work(location||chosen.id))return;
 $('pilotNewForm').hidden=action!=='add';
 if(action==='add'){
  $('pilotNewForm').hidden=false;
  if(pendingCode)$('pilotNewBarcode').value=pendingCode;
 }
 if(action!=='search'){$('search').value='';$('results').replaceChildren();}
 viewAs('action',action);
 if(action==='scan')$('scan').click();
 else if(action==='search')$('search').focus();
 else if(action==='add')$('pilotNewName').focus();
}

function paths(prefix){
 const s=state(),keys=new Set([...Object.keys(s.counts||{}),...Object.keys(s.locations||{})]);
 return [...keys].filter(x=>x===prefix||x.startsWith(prefix+'/')).sort();
}
function summary(prefix){
 const s=state(),keys=paths(prefix),skus=new Set();
 for(const k of keys)for(const [sku,qty] of Object.entries(s.counts[k]||{}))if(qty>0)skus.add(sku);
 const tagged=keys.filter(k=>s.locations[k]);
 return {items:skus.size,keys,status:!tagged.length?'unstarted':tagged.every(k=>s.locations[k].status==='counted')?'complete':'progress'};
}
function work(loc){
 try{api.useLocation(loc);paint();return true;}
 catch(e){alert(e.message);return false;}
}
function drawBins(){
 const cfg=racks[rack],tabs=$('visRacks');tabs.replaceChildren();
 racks.forEach((r,i)=>tabs.append(btn((r.color==='yellow'?'Yellow ':'Blue ')+r.start+'–'+(r.start+3),()=>{rack=i;chosen=null;paint();},'vis-rack-tab '+(i===rack?'vis-picked':'')+' vis-'+r.color+'-tab')));
 const grid=elt('div','vis-binwall');grid.setAttribute('aria-label','Rows A to L columns '+cfg.start+' through '+(cfg.start+3));
 grid.append(elt('div','vis-corner'));
 for(let c=cfg.start;c<cfg.start+4;c++)grid.append(elt('div','vis-col-label',String(c)));
 for(const row of 'ABCDEFGHIJKL'){
  grid.append(elt('div','vis-row-label',row));
  for(let c=cfg.start;c<cfg.start+4;c++){
   const id=row+'-'+String(c).padStart(2,'0'),info=summary(id);
   const b=btn(row+c,()=>{chosen={type:'bin',id};sectionLocation=null;viewAs('location');paint();$('visDetails').scrollIntoView({block:'start'});},'vis-bin vis-'+cfg.color+(chosen?.id===id?' vis-selected':'')+(api.getWorking().startsWith(id)?' vis-current':''));
   b.textContent='';
   const preview=elt('div','vis-bin-mini');
   const parts=api.getBinSections(id).filter(x=>x.id).length;
   for(let k=0;k<Math.min(parts,6);k++)preview.append(elt('i','vis-mini-section'));
   preview.style.gridTemplateColumns='minmax(0,1fr)';
   preview.style.gridTemplateRows='repeat('+Math.min(parts,6)+',minmax(0,1fr))';
   b.append(elt('strong','vis-bin-label',row+c),preview,elt('small','vis-bin-qty',info.items?info.items+' types':'Empty'),elt('i','vis-dot vis-'+info.status));
   b.setAttribute('aria-label','Bin '+id+', '+info.items+' item types, '+info.status);
   grid.append(b);
  }
 }
 const mount=$('visBinMap');mount.replaceChildren(grid,elt('p','vis-hint','A is the top row, L is the bottom. Each coloured tile is one bin.'));
}
const shelfDefaults={'17':5,'18':4,'19':5,'20':1,'21':1};
function shelfCfg(){
 const own=state().shelfConfigs?.[shelf]||{};
 return {levels:own.levels||shelfDefaults[shelf]||1,doubleSided:!!own.doubleSided};
}
function shelfList(){
 const ids=new Set(['17','18','19','20','21',...Object.keys(state().shelfConfigs||{})]);
 Object.keys(state().counts||{}).forEach(k=>{const m=k.match(/^SHELF-(\d+)\//);if(m)ids.add(m[1]);});
 return [...ids].sort((a,b)=>Number(a)-Number(b));
}
function drawShelves(){
 const picker=$('visShelfNumber');picker.replaceChildren();
 shelfList().forEach(n=>picker.add(new Option('Shelf '+n,n)));
 picker.value=shelf;
 const cfg=shelfCfg();$('visDouble').checked=cfg.doubleSided;
 const map=$('visShelfMap');map.replaceChildren();
 map.append(elt('p','vis-shelf-caption','Shelf '+shelf+' · '+cfg.levels+' levels'+(cfg.doubleSided?' · front and back':' · single-sided')));
 const frame=elt('div','vis-shelf-frame'),header=elt('div','vis-shelf-row '+(cfg.doubleSided?'vis-double-row':'vis-single-row')+' vis-shelf-header');
 header.append(elt('span','','Level'));
 for(const side of cfg.doubleSided?['Front','Back']:['Storage'])header.append(elt('span','',side));
 frame.append(header);
 for(let lv=cfg.levels;lv>=1;lv--){
  const row=elt('div','vis-shelf-row '+(cfg.doubleSided?'vis-double-row':'vis-single-row'));
  row.append(elt('strong','vis-shelf-level',String(lv)));
  for(const side of cfg.doubleSided?['FRONT','BACK']:['']){
   const id='SHELF-'+shelf+'/LEVEL-'+lv+(side?'/'+side:'');
   const info=summary(id);
   const b=btn((side?side[0]+': ':'')+(info.items?info.items+' types':'Empty'),()=>{chosen={type:'shelf',id};sectionLocation=id;viewAs('location');paint();$('visDetails').scrollIntoView({block:'start'});},'vis-shelf-slot'+(chosen?.id===id?' vis-selected':'')+(api.getWorking().startsWith(id)?' vis-current':''));
   b.append(elt('i','vis-dot vis-'+info.status));
   b.setAttribute('aria-label',id+' '+info.items+' item types, '+info.status);
   row.append(b);
  }
  frame.append(row);
 }
 map.append(frame);
}

// Outline-only illustrations are explicitly placeholders, never supplier photos.
function partArt(p) {
 const name=String((p?.short_name||p?.name||'')+' '+(p?.category||'')).toLowerCase();
 const type=!p?'empty':/tape/.test(name)?'tape':/connector|coupling|fitting|locknut|bushing/.test(name)?'connector':/box|receptacle|outlet|gang/.test(name)?'box':/wire|cable|romex|marrette/.test(name)?'wire':'part';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 100 90');svg.setAttribute('class','eb-part-illustration');
 svg.setAttribute('aria-label',p?'Illustration placeholder; no actual photo yet':'Example part image placeholder');
 svg.setAttribute('role','img');
 const add=(tag,attrs)=>{
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
  svg.append(e);return e;
 };
 const line={fill:'none',stroke:'#557d99','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'};
 if(type==='box'){
  add('rect',{x:19,y:14,width:62,height:62,rx:7,fill:'#cfdfeb',stroke:'#567b97','stroke-width':3});
  add('rect',{x:30,y:25,width:40,height:40,rx:3,fill:'#f1f6f9',stroke:'#7394aa','stroke-width':2});
  add('circle',{cx:50,cy:20,r:3,fill:'#6a8da5'});
  add('circle',{cx:50,cy:70,r:3,fill:'#6a8da5'});
 }else if(type==='connector'){
  add('ellipse',{cx:50,cy:26,rx:28,ry:13,fill:'#abc2d2',stroke:'#51748f','stroke-width':3});
  add('path',{d:'M22 26 L22 61 Q50 83 78 61 L78 26',fill:'#d4e2eb',stroke:'#51748f','stroke-width':3});
  add('ellipse',{cx:50,cy:26,rx:16,ry:6,fill:'#eef4f7',stroke:'#688ca5','stroke-width':2});
  add('path',{d:'M28 48H72 M32 58H68',...line});
 }else if(type==='tape'){
  add('ellipse',{cx:50,cy:48,rx:32,ry:30,fill:'#374f66',stroke:'#6287a0','stroke-width':3});
  add('ellipse',{cx:50,cy:48,rx:17,ry:16,fill:'#e4edf3'});
  add('ellipse',{cx:50,cy:48,rx:9,ry:8,fill:'#b8cad7'});
  add('path',{d:'M68 22L80 17 M77 29L89 25',...line});
 }else if(type==='wire'){
  add('path',{d:'M22 64 C9 31 36 12 55 29 C74 45 30 73 41 36 C47 10 90 27 81 64',...line});
  add('path',{d:'M64 65L90 71 M24 63L10 76',...line});
  add('circle',{cx:90,cy:71,r:4,fill:'#c2d6e4'});
 }else{
  add('path',{d:'M24 29 L52 14 L80 29 L80 68 L52 81 L24 68Z',fill:'#dce8f0',stroke:'#5b7e97','stroke-width':3});
  add('path',{d:'M24 29 L52 45 L80 29 M52 45V81',...line});
  if(type==='empty')add('path',{d:'M45 33Q53 25 60 34Q62 40 53 46M53 53V54',fill:'none',stroke:'#7293aa','stroke-width':3,'stroke-linecap':'round'});
 }
 return svg;
}
const previewItems=[
 [{name:'1-Gang plastic box',qty:12,unit:'EA'},{name:'EMT connector',qty:8,unit:'EA'}],
 [{name:'Wire connectors',qty:24,unit:'EA'}],
 [{name:'Electrical tape',qty:6,unit:'ROLL'}],
 [{name:'Cable straps',qty:15,unit:'EA'}]
];
function photoTile(p){
 const frame=elt('div','eb-bin-image');
 if(p?.photo){
  const im=elt('img');im.src=p.photo;im.alt=p.short_name||p.name||'Product photo';im.loading='lazy';
  im.onerror=()=>{frame.replaceChildren(partArt(p));frame.classList.add('eb-image-placeholder');};
  frame.append(im);
 } else{
  frame.classList.add('eb-image-placeholder');frame.append(partArt(p));
  if(p?.sku)api.photoPreview?.(p.sku).then(src=>{
    if(src&&frame.isConnected){
      const im=elt('img');im.src=src;im.alt='Uploaded item photo';
      frame.replaceChildren(im);frame.classList.remove('eb-image-placeholder');
    }
  }).catch(()=>{});
 }
 return frame;
}
function productTile(loc,sku,qty,p){
 const item=elt('div','eb-bin-item');
 item.append(photoTile(p));
 item.append(btn('Item photo',()=>{
  if(work(loc)){
   sectionLocation=loc;api.selectSku(sku);viewAs('action','item');
   document.getElementById('pilotAttachPhoto')?.click();
  }
 },'eb-item-photo-button'));
 item.append(btn((p?.short_name||p?.name||sku)+(p?.size?' · '+p.size:''),()=>{
  if(work(loc)){sectionLocation=loc;api.selectSku(sku);viewAs('action','item');}
 },'eb-bin-item-name'));
 const adjust=elt('div','eb-bin-adjust');
 adjust.append(btn('−',()=>{try{api.adjustCount(loc,sku,-1);}catch(e){alert(e.message);}},'eb-count-step'));
 adjust.append(elt('strong','eb-qty',qty+' '+(p?.unit||'EA')));
 adjust.append(btn('+',()=>{try{api.adjustCount(loc,sku,1);}catch(e){alert(e.message);}},'eb-count-step'));
 item.append(adjust);
 return item;
}
function exampleTile(p){
 const item=elt('div','eb-bin-item eb-bin-example');
 item.append(photoTile(p));
 item.append(elt('span','eb-example-marker','EXAMPLE'));
 item.append(elt('span','eb-bin-item-name',p.name));
 item.append(elt('span','eb-example-qty',p.qty+' '+p.unit+' (sample)'));
 return item;
}


function nextBinId(loc){
 const m=/^([A-L])-(0[1-9]|1[0-6])$/.exec(String(loc||''));
 if(!m)return null;
 const row=m[1],column=Number(m[2]),lastInRack=column%4===0;
 if(!lastInRack)return row+'-'+String(column+1).padStart(2,'0');
 if(row!=='L')return String.fromCharCode(row.charCodeAt(0)+1)+'-'+String(column-3).padStart(2,'0');
 return column===16?null:'A-'+String(column+1).padStart(2,'0');
}
function renderLocationMedia(parent,diagram,loc) {
 // Keeps the existing inventory diagram and stock operations independent of
 // a photo; a location can be photographed before any products are identified.
 const controls=elt('div','eb-location-photo-controls');
 const mode=locationPhotoModes.get(loc)||'layout';
 const choose=(name,next)=>{
  const b=btn(name,()=>{locationPhotoModes.set(loc,next);paint();},'eb-location-mode'+(mode===next?' selected':''));
  b.setAttribute('aria-pressed',String(mode===next));return b;
 };
 controls.append(elt('h3','eb-step-title','1 · Photograph the whole '+(loc.startsWith('SHELF-')?'shelf level':'bin')));
 controls.append(elt('p','eb-step-help','Take one picture showing everything inside. Replace it after reorganizing if needed.'));
 locationPhotoModes.set(loc,'photo');
 const camera=document.createElement('input'),library=document.createElement('input');
 for(const inp of [camera,library]){
  inp.type='file';inp.accept='image/*';inp.hidden=true;
 }
 camera.setAttribute('capture','environment');
 const take=btn('Take photo of whole '+(loc.startsWith('SHELF-')?'shelf level':'bin'),()=>{camera.value='';camera.click()},'eb-location-take');
 const chooseFile=btn('Use existing picture',()=>{library.value='';library.click()},'eb-location-import');
 controls.append(take,chooseFile);
 if(nextBinId(loc)){
  controls.append(btn('Next '+nextBinId(loc)+' ›',()=>{
   const next=nextBinId(loc);
   if(!next)return;
   const nextColumn=Number(next.slice(2));
   rack=Math.floor((nextColumn-1)/4);
   chosen={type:'bin',id:next};sectionLocation=null;viewAs('location');paint();
   $('visDetails').scrollIntoView({block:'start',behavior:'instant'});
  },'eb-next-bin'));
 }
 parent.append(controls);
 const status=elt('p','eb-location-photo-status','');
 status.setAttribute('aria-live','polite');parent.append(status);
 parent.append(camera,library);
 const content=elt('div','eb-location-photo-content');
 parent.append(content);
 const read=()=>api.getLocationPhoto(loc);
 const showPhoto=({current,previous})=>{
  if(!content.isConnected||chosen?.id!==loc||locationPhotoModes.get(loc)!=='photo')return;
  content.replaceChildren();
  if(current){
   const img=elt('img','eb-location-photo-image');
   img.src=current.data;img.alt='Current reference photo of '+loc;
   content.append(img);
   const updated=elt('p','eb-photo-meta','Current photo · '+new Date(current.at).toLocaleString());
   content.append(updated);
   if(previous){
    content.append(btn('Restore previous photo',async()=>{
     if(!confirm('Restore the previous photo for '+loc+'? The current photo will be kept as the previous version.'))return;
     try{
      const ok=await api.restoreLocationPhoto(loc);
      if(!ok)throw Error('No previous photo found');
      locationPhotoModes.set(loc,'photo');paint();
     }catch(e){status.textContent='Could not restore photo: '+e.message;}
    },'eb-photo-restore'));
   }
  }else{
   const empty=elt('div','eb-photo-placeholder');
   empty.append(partArt(null),elt('strong','','No reference photo yet'),elt('span','','Take a picture of the whole open '+(loc.startsWith('SHELF-')?'shelf level':'bin')+'. Add part details later.'));
   content.append(empty);
  }
  content.append(elt('p','eb-photo-local-note','Photos stay on this device/browser until exported with More → Full backup. Not shared with coworkers yet.'));
 };
 const onFile=async event=>{
  const file=event.target.files?.[0];if(!file)return;
  take.disabled=true;chooseFile.disabled=true;
  status.textContent='Saving reference photo for '+loc+'…';
  try {
   await api.saveLocationPhoto(loc,file);
   locationPhotoModes.set(loc,'photo');
   if(chosen?.id===loc){paint();const msg=document.querySelector('.eb-location-photo-status');if(msg)msg.textContent='Photo saved in this browser. Export a full backup before clearing Safari.';}
  }catch(e){status.textContent='Photo not saved: '+e.message;}
  finally{take.disabled=false;chooseFile.disabled=false;}
 };
 camera.addEventListener('change',onFile);library.addEventListener('change',onFile);
 if(mode==='photo'){
  diagram.hidden=false;
  content.append(elt('p','eb-photo-loading','Loading location photo…'));
  read().then(showPhoto).catch(e=>{if(content.isConnected)status.textContent='Could not read location photo: '+e.message;});
 }else{
  diagram.hidden=false;
  if(!locationPhotoModes.has(loc)){
   read().then(({current})=>{
    if(current&&parent.isConnected&&chosen?.id===loc&&!locationPhotoModes.has(loc)){
     locationPhotoModes.set(loc,'photo');paint();
    }
   }).catch(e=>{if(parent.isConnected)status.textContent='Photo lookup unavailable: '+e.message;});
  }
 }
}

function showDetail(){
 const panel=$('visDetails');panel.replaceChildren();
 if(!chosen){panel.hidden=true;return;}
 panel.hidden=false;
 const id=chosen.id,info=summary(id),s=state();
 const nav=elt('div','eb-location-nav');
 nav.append(btn('← All locations',()=>{chosen=null;viewAs('map');paint();window.scrollTo?.({top:0,behavior:'instant'});},'eb-back'));
 nav.append(elt('strong','eb-active-location',locationTitle()));
 panel.append(nav);
 const media=elt('div','eb-location-media'),diagram=elt('div','eb-location-diagram');
 panel.append(media,diagram);
 if(chosen.type==='bin'||chosen.type==='shelf')renderLocationMedia(media,diagram,id);
 if(chosen.type==='bin'){
  const allSections=api.getBinSections(id);
  const sections=allSections.filter(x=>x.id);
  const unsorted=allSections.find(x=>!x.id);
  const dividerCount=Math.max(0,sections.length-1);
  diagram.append(elt('h3','eb-contents-heading','2 · Scan or add items'));
  const workflow=elt('div','eb-workflow-actions');
  workflow.append(elt('p','eb-step-help','Scan each type, enter its quantity, save, and repeat. No barcode? Add a description and quantity now; match the exact supplier part later.'));
  workflow.append(elt('p','eb-step-help','Example: 2 × 15 A breakers, 2 × 20 A breakers, 2 × tandem 20 A breakers. These are three separate item entries.'));
  workflow.append(btn('Scan barcode',()=>{sectionLocation=sections.length===1?sections[0].loc:sectionLocation;openScan(true);},'eb-workflow-scan'));
  workflow.append(btn('Add item without barcode',()=>{sectionLocation=sections.length===1?sections[0].loc:sectionLocation;startAction('add',sectionLocation);},'eb-workflow-manual'));
  diagram.append(workflow);
  diagram.append(elt('h3','eb-contents-heading','3 · Items in '+id.replace('-','')));
  const toolbar=elt('div','eb-divider-toolbar');
  const labels=elt('div','eb-divider-description');
  labels.append(elt('strong','',dividerCount===0?'Open bin · no dividers':dividerCount+' physical divider'+(dividerCount===1?'':'s')));
  labels.append(elt('small','',' · '+sections.length+' compartment'+(sections.length===1?'':'s')));
  toolbar.append(labels);
  const buttons=elt('div','eb-divider-buttons');
  const removeDivider=btn('−',()=>{
    const last=sections[sections.length-1];
    if(!last||sections.length<=1)return;
    try{api.removeBinDivider(id,last.id);if(sectionLocation===last.loc)sectionLocation=null;paint();}
    catch(e){alert('Cannot remove this divider while it contains stock. '+e.message);}
  },'eb-divider-minus');
  removeDivider.disabled=sections.length<=1;
  buttons.append(removeDivider);
  buttons.append(btn('+ Divider',()=>{
    try{const d=api.addBinDivider(id);sectionLocation=d.loc;paint();}
    catch(e){alert(e.message);}
  },'eb-divider-add'));
  const dividerSettings=elt('details','eb-divider-settings');
  dividerSettings.append(elt('summary','','Adjust physical dividers (optional)'));
  dividerSettings.append(buttons);
  toolbar.append(dividerSettings);diagram.append(toolbar);
  diagram.append(elt('p','eb-orientation-hint',dividerCount===0?'This is one open bin. Scan as many different items into it as needed. Add a divider only when you physically install one.':'Physical dividers run left to right across the bin, separating back-to-front compartments.'));
  const previewAction=btn(showBinExamples?'Hide sample pictures':'Show sample pictures',()=>{
    showBinExamples=!showBinExamples;paint();
  },'eb-preview-toggle');
  if(dividerCount>0)diagram.append(previewAction);
  const shell=elt('div','eb-bin-shell');
  shell.dataset.compartmentCount=String(sections.length);
  shell.append(elt('div','eb-bin-back','BACK OF BIN'));
  const layout=elt('div','eb-bin-top');
  // A physical divider spans the full bin width, separating back-to-front compartments.
  // Keep D1, D2, ... location identity unchanged; only change the visual orientation.
  layout.style.gridTemplateColumns='minmax(0,1fr)';
  layout.style.gridTemplateRows='repeat('+sections.length+',minmax(0,auto))';
  for(let n=0;n<sections.length;n++){
   const sec=sections[n];
   const slot=elt('div','eb-bin-section'+(sectionLocation===sec.loc?' eb-bin-selected':''));
   const heading=elt('div','eb-divider-name');
   const name=sections.length===1?'Whole bin':/^(D\d+|Divider \d+)$/i.test(sec.label)?'Section '+(n+1):sec.label;
   heading.append(btn(name,()=>{sectionLocation=sec.loc;paint();},'eb-section-title'));
   heading.append(btn('✎',()=>{
     const next=prompt('Name this compartment (e.g. 1/2-inch connectors):',sec.label);
     if(next===null)return;
     try{api.renameBinDivider(id,sec.id,next);paint();}catch(e){alert(e.message);}
   },'eb-icon-action'));
   slot.append(heading);
   const items=Object.entries(s.counts[sec.loc]||{}).filter(([,qty])=>qty>0);
   const legacy=sections.length===1&&unsorted?Object.entries(s.counts[unsorted.loc]||{}).filter(([,qty])=>qty>0):[];
   for(const [sku,qty] of items)slot.append(productTile(sec.loc,sku,qty,product(sku)));
   for(const [sku,qty] of legacy)slot.append(productTile(unsorted.loc,sku,qty,product(sku)));
   if(!items.length&&!legacy.length){
    if(showBinExamples&&dividerCount>0){
     for(const sample of previewItems[n%previewItems.length]){
      slot.append(exampleTile(sample));
     }
    }else{
     const empty=elt('div','eb-bin-empty');
     empty.append(photoTile(null),elt('span','','No parts counted yet'));
     slot.append(empty);
    }
   }
   if(sections.length>1)slot.append(btn('Scan into this section',()=>{sectionLocation=sec.loc;openScan(true);},'eb-section-scan'));
   // One prominent scanner button in step 2 avoids duplicate controls.
   if(pendingItem)slot.append(btn('+ Scanned item',()=>{
     sectionLocation=sec.loc;savePending(1);
   },'eb-add-scanned'));
   if(pendingCode)slot.append(btn('+ New scanned part',()=>{
     sectionLocation=sec.loc;closeScan();startAction('add',sec.loc);
   },'eb-add-scanned'));
   layout.append(slot);
  }
  shell.append(layout);
  shell.append(elt('div','eb-bin-front','FRONT · CLOSEST TO YOU'));
  diagram.append(shell);
  if(showBinExamples&&dividerCount>0&&sections.some(sec=>!Object.values(s.counts[sec.loc]||{}).some(q=>q>0)))
   diagram.append(elt('p','eb-example-disclaimer','EXAMPLE pictures and quantities are previews only. They are not saved inventory.'));
  if(unsorted&&sections.length>1){
   const old=elt('div','eb-legacy-items');
   old.append(elt('strong','','Previously counted without a divider'));
   old.append(elt('p','vis-hint','These parts have not been assigned to a section; their existing records are preserved.'));
   for(const [sku,qty] of Object.entries(s.counts[unsorted.loc]||{}))
    if(qty>0)old.append(productTile(unsorted.loc,sku,qty,product(sku)));
   diagram.append(old);
  }
  if(pendingItem)diagram.append(elt('p','eb-scan-pending','Scanned: '+(pendingItem.short_name||pendingItem.name||pendingItem.sku)+' · Choose a compartment and tap + Scanned item.'));
  if(pendingCode)diagram.append(elt('p','eb-scan-pending','Unknown barcode: '+pendingCode+' · Choose a compartment and tap + New scanned part.'));
 }else{
  diagram.append(elt('h3','eb-contents-heading','Contents'));
  diagram.append(elt('p','vis-detail-count',info.items+' different item types · '+info.status));
  const used=info.keys.filter(k=>Object.values(s.counts[k]||{}).some(q=>q>0));
  if(!used.length)diagram.append(elt('p','vis-hint','Nothing counted here yet.'));
  for(const k of used){
   diagram.append(elt('div','vis-section-head',k===id?'Whole location':k.slice(id.length+1)));
   for(const [sku,qty] of Object.entries(s.counts[k]||{})){
    if(qty<=0)continue;
    const p=product(sku),name=p?(p.short_name||p.name||sku)+(p.size?' · '+p.size:''):sku;
    const b=btn(name+' · '+qty+' '+(p?.unit||'EA'),()=>{
      if(work(k)){sectionLocation=k;api.selectSku(sku);viewAs('action','item');}
    },'vis-item');
    diagram.append(b);
   }
  }
 }
 const actions=elt('div','vis-actions eb-quick-actions');
 const quick=elt('div','eb-primary-actions');
 quick.append(btn('Search',()=>startAction('search'),'eb-quick-search'));
 quick.append(btn('+ Add item',()=>startAction('add'),'eb-quick-add'));
 actions.append(quick);
 actions.append(btn(state().locations[id]?.status==='counted'?'Reopen location':'✓ Mark counted',()=>{
  if(!work(id))return;
  const already=state().locations[id]?.status==='counted';
  if(chosen.type==='bin')api.markBin(id,!already);
  else $('pilotDone').click();
  if(!already){chosen=null;viewAs('map');}
  paint();
 },'eb-mark-done'));
 const sections=elt('div','vis-section-buttons');
 if(chosen.type!=='bin'){
  sections.append(elt('span','','Shelf sections:'));
  sections.append(btn('+',()=>{
  const d=prompt('Name a divider / section (e.g. 5 or LEFT):');
  if(d===null||!d.trim())return;
  if(!/^[a-zA-Z0-9 _-]{1,20}$/.test(d.trim()))return alert('Use a short name without slashes.');
  const code=id+'/'+(chosen.type==='bin'?'D':'')+d.trim().toUpperCase();
  startAction('search',code);
  }));
  actions.append(sections);
 }
 diagram.append(actions);
 diagram.append(elt('p','vis-hint','Tap an item to edit its count. Each divider is counted separately.'));
}
function paint(){
 resumeLast();
 $('visBins').classList.toggle('vis-active',mode==='bins');
 $('visShelves').classList.toggle('vis-active',mode!=='bins');
 $('visBinControls').hidden=mode!=='bins';
 $('visShelfControls').hidden=mode==='bins';
 if(mode==='bins')drawBins();else drawShelves();
 showDetail();
}
$('ebMore').onclick=()=>viewAs('action','tools');
$('ebResume').onclick=()=>{
 const loc=api.getWorking();if(!loc)return;
 chosen={type:loc.startsWith('SHELF-')?'shelf':/^[A-L]-\d+/.test(loc)?'bin':'custom',id:loc};
 mode=chosen.type==='shelf'?'shelves':'bins';
 if(chosen.type==='bin'){
  const m=loc.match(/^[A-L]-(\d+)/);
  if(m)rack=Math.min(3,Math.floor((Number(m[1])-1)/4));
 } else{
  const m=loc.match(/^SHELF-(\d+)/);
  if(m)shelf=m[1];
 }
 viewAs('location');paint();
};
$('visBins').onclick=()=>{mode='bins';chosen=null;sectionLocation=null;viewAs('map');paint();};
$('visShelves').onclick=()=>{mode='shelves';chosen=null;sectionLocation=null;viewAs('map');paint();};
$('visShelfNumber').onchange=()=>{shelf=$('visShelfNumber').value;chosen=null;viewAs('map');paint();};
$('ebShelfEdit').onclick=()=>{shelfEditing=!shelfEditing;document.body.classList.toggle('eb-edit-shelf',shelfEditing);$('ebShelfEdit').textContent=shelfEditing?'Done editing':'Edit shelf';};
$('visAddShelf').onclick=()=>{
 const input=prompt('New shelf number (e.g. 22):');
 if(input===null||!String(input).trim())return;
 if(!/^[1-9]\d{0,2}$/.test(input.trim()))return alert('Enter a number from 1 to 999.');
 shelf=String(Number(input.trim()));try{api.configureShelf(shelf,{levels:1,doubleSided:false});}
 catch(e){alert(e.message);}chosen=null;paint();
};
$('visAddLevel').onclick=()=>{const cfg=shelfCfg();try{api.configureShelf(shelf,{...cfg,levels:cfg.levels+1});paint();}catch(e){alert(e.message);}};
$('visLessLevel').onclick=()=>{
 const cfg=shelfCfg();if(cfg.levels<=1)return;
 if(!confirm('Remove the top level from this shelf view? Stock on it must be moved first.'))return;
 try{api.configureShelf(shelf,{...cfg,levels:cfg.levels-1});paint();}catch(e){alert(e.message);}
};
$('visDouble').onchange=()=>{
 const cfg=shelfCfg();const next=$('visDouble').checked;
 if(cfg.doubleSided!==next){
  const hadCount=Object.keys(state().counts||{}).some(k=>k.startsWith('SHELF-'+shelf+'/') && Object.values(state().counts[k]).some(q=>q>0));
  if(hadCount){$('visDouble').checked=cfg.doubleSided;alert('Move the existing shelf stock into Front / Back locations before changing the shelf sides. This prevents hiding counted items.');return;}
 }
 try{api.configureShelf(shelf,{...cfg,doubleSided:next});paint();}catch(e){alert(e.message);}
};
$('visManualToggle').onclick=()=>{
 manualOpen=!manualOpen;if(manual)manual.style.display=manualOpen?'grid':'none';document.body.classList.toggle('eb-manual-open',manualOpen);
 $('visManualToggle').textContent=manualOpen?'Hide manual location editor':'Manual / other locations';
};
window.addEventListener('eb-inventory-rendered',paint);

function scanNotice(note){
 if(scanResult){scanResult.textContent=note;}
}
function openScan(camera){
 if(!scanSheet)return;
 if(chosen?.type==='bin'){
  const sections=api.getBinSections(chosen.id);
  if(sectionLocation?.startsWith(chosen.id+'/')&&!sections.some(x=>x.loc===sectionLocation))sectionLocation=null;
  if(!sectionLocation&&sections.length===1)sectionLocation=sections[0].loc;
 }
 if(!sectionLocation&&chosen?.type==='shelf')sectionLocation=chosen.id;
 scanOpen=true;scanSheet.hidden=false;scanSheet.removeAttribute('aria-hidden');document.body.classList.add('eb-scan-open');
 renderScanResult();
 // Start directly in the user's tap, not through a synthetic button click.
 // Safari camera authorization can reject programmatic .click() launches.
 if(camera&&!scanning&&!starting)window.EBStartScanner?.();
 else if(!camera)$('search').focus();
}
function closeScan(){
 scanOpen=false;document.body.classList.remove('eb-scan-open');
 if(scanSheet){scanSheet.hidden=true;scanSheet.setAttribute('aria-hidden','true');}
 void window.EBStopScanner?.();
}
function savePending(sign){
 if(!pendingItem)return;
 if(!sectionLocation){scanNotice('Choose a bin/divider first.');return;}
 const input=$('ebScanQty');
 const qty=Number(input?.value||1);
 if(!Number.isFinite(qty)||qty<=0){scanNotice('Enter a positive quantity.');return;}
 try{
  const saved=pendingItem;
  api.adjustCount(sectionLocation,saved.sku,sign*qty);
  pendingItem=null;pendingCode='';
  $('search').value='';$('results').replaceChildren();
  renderScanResult();
  const message=elt('p','eb-scan-target',(sign>0?'Added ':'Removed ')+qty+' · '+(saved.short_name||saved.name||saved.sku)+' · '+readableLocation(sectionLocation)+'.');
  scanResult.prepend(message);
  scanResult.append(btn('Scan next item',()=>openScan(true),'eb-clear-scan'));
  scanResult.append(btn('Done · back to bin',closeScan,'eb-scan-done'));
 }catch(e){scanNotice('Not saved: '+e.message);}
}
function choosePendingProduct(p){
 pendingItem=p;pendingCode='';
 $('results').replaceChildren();
 renderScanResult();
}
function handleScan(code){
 if(pendingItem||pendingCode)return; // do not overwrite a pending, unsaved scan
 const raw=String(code||'').trim();if(!raw)return;
 $('search').value=raw;
 const matches=api.findCodeMatches(raw);
 if(matches.length===1){choosePendingProduct(matches[0]);return;}
 if(matches.length>1){
  scanResult.replaceChildren(elt('p','','Multiple sizes use this code. Choose the correct part:'));
  matches.forEach(p=>scanResult.append(btn((p.short_name||p.name||p.sku)+(p.size?' · '+p.size:''),()=>choosePendingProduct(p))));
  return;
 }
 pendingCode=raw;renderScanResult();
}
function supplierSearch(code,name=''){
 const panel=elt('div','eb-supplier-search');
 panel.append(elt('p','eb-scan-hint','Search supplier listings in a new tab, then return here to save the item. Supplier results are not imported automatically.'));
 const field=document.createElement('input');field.type='search';field.value=code||name;field.placeholder='Barcode, manufacturer number or name';field.setAttribute('aria-label','Supplier search terms');panel.append(field);
 if(code&&name){const useName=btn('Use product name instead',()=>{field.value=name;field.focus();});panel.append(useName);}
 const actions=elt('div','eb-scan-actions');
 for(const [label,domain] of [['Search Gescan','gescan.com'],['Search Home Hardware','homehardware.ca']]){
  actions.append(btn(label,()=>{
   const query=field.value.trim();if(!query){field.focus();return;}
   const url='https://www.google.com/search?q='+encodeURIComponent('site:'+domain+' '+query);
   const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.style.display='none';document.body.append(link);link.click();link.remove();
  }));
 }
 panel.append(actions);return panel;
}
function renderScanResult(){
 if(!scanResult)return;
 scanResult.replaceChildren();
 if(!pendingItem&&!pendingCode){
  scanResult.append(elt('p','eb-scan-hint','Scan a barcode, search the catalogue, or take a barcode photo.'));
  if(sectionLocation)scanResult.append(elt('p','eb-scan-target','Destination: '+readableLocation(sectionLocation)));
  return;
 }
 if(!pendingItem){
  scanResult.append(elt('strong','','Unknown barcode: '+pendingCode));
  scanResult.append(elt('p','','Not in our catalogue. Add this item? Choose a supplier to look it up, or skip searching and save your own name, photo and quantity.'));
  scanResult.append(supplierSearch(pendingCode));
  const actions=elt('div','eb-scan-actions');
  actions.append(btn('Choose bin',()=>{closeScan();mode='bins';chosen=null;sectionLocation=null;viewAs('map');paint();}));
  actions.append(btn('Skip supplier search · photograph & count unknown',()=>{
   if(!sectionLocation){scanNotice('Choose a bin/divider first.');return;}
   const unmatchedCode=pendingCode;
   closeScan();if(!chosen){chosen={type:'bin',id:sectionLocation.split('/')[0]};}
   startAction('add',sectionLocation);
   const barcodeField=$('pilotNewBarcode');if(barcodeField)barcodeField.value=unmatchedCode;
   $('pilotExtraDetails')?.setAttribute('open','');
   $('pilotNewName')?.focus();
  }));
  actions.append(btn('Clear',()=>{pendingCode='';renderScanResult();}));
  scanResult.append(actions);return;
 }
 const p=pendingItem;
 const card=elt('div','eb-scanned-product');
 const photo=elt('div','eb-bin-image');
 if(p.photo){const im=elt('img');im.src=p.photo;im.alt='';photo.append(im);}
 else api.photoPreview?.(p.sku).then(src=>{if(src&&photo.isConnected){const im=elt('img');im.src=src;im.alt='';photo.replaceChildren(im);}}).catch(()=>{});
 card.append(photo);
 card.append(elt('div','', (p.short_name||p.name||p.sku)+(p.size?' · '+p.size:'')+' · '+(p.unit||'EA')));
 scanResult.append(card);
 scanResult.append(elt('p','eb-scan-hint','Found in our catalogue. You can count it now, or look up supplier details below.'));
 scanResult.append(supplierSearch(p.barcode||p.upc||$('search').value,p.short_name||p.name||''));
 const options=api.locationsFor(p.sku).slice(0,4);
 if(!sectionLocation){
  scanResult.append(elt('p','eb-scan-hint','Select a destination before changing stock.'));
  if(options.length){
   scanResult.append(elt('small','','Existing locations:'));
   const suggestions=elt('div','eb-scan-suggestions');
   options.forEach(loc=>suggestions.append(btn(loc,()=>{sectionLocation=loc;renderScanResult();})));
   scanResult.append(suggestions);
  }
  scanResult.append(btn('Pick bin visually',()=>{closeScan();mode='bins';chosen=null;sectionLocation=null;viewAs('map');paint();}));
 }else{
  const title=elt('div','eb-scan-target','Selected: '+readableLocation(sectionLocation)+' · currently '+(state().counts[sectionLocation]?.[p.sku]||0)+' '+(p.unit||'EA'));
  scanResult.append(title);
  scanResult.append(btn('Choose another bin',()=>{closeScan();mode='bins';chosen=null;sectionLocation=null;viewAs('map');paint();},'eb-change-bin'));
 }
 const controls=elt('div','eb-scan-actions');
 const qty=document.createElement('input');qty.id='ebScanQty';qty.type='number';qty.min='0.01';qty.step='any';qty.value='1';qty.setAttribute('aria-label','Quantity');
 controls.append(qty);
 controls.append(btn('+ Add',()=>savePending(1),'eb-add-scanned'));
 controls.append(btn('− Remove',()=>savePending(-1),'eb-remove-scanned'));
 scanResult.append(controls);
 scanResult.append(btn('Scan next item',()=>{pendingItem=null;pendingCode='';$('search').value='';renderScanResult();openScan(true);},'eb-clear-scan'));
 scanResult.append(btn('Done · back to bin',closeScan,'eb-scan-done'));
}
function initScanDock(){
 const toggle=btn('▣ Scan',()=>openScan(true),'eb-floating-scan');
 document.body.append(toggle);
 scanSheet=elt('div','eb-scan-sheet');scanSheet.id='ebScanSheet';scanSheet.hidden=true;
 const card=elt('div','eb-scan-card');
 const head=elt('div','eb-scan-header');
 head.append(elt('strong','','Scan / search catalogue'),btn('Close ✕',closeScan,'eb-scan-close'));
 card.append(head);
 const search=$('search').closest('section');
 card.append(search);
 scanSheet.addEventListener('click',e=>{if(e.target===scanSheet)closeScan();});
 document.addEventListener('keydown',e=>{if(scanOpen&&e.key==='Escape')closeScan();});
 scanResult=elt('div','eb-scan-result');scanResult.id='ebScanResult';
 card.append(scanResult);scanSheet.append(card);document.body.append(scanSheet);
 renderScanResult();
}

window.EBInventoryUI={
 backToLocation:()=>{viewAs('location');paint();},
 scanOpen:()=>scanOpen,
 onScanned:handleScan,
 prepareNewScan:()=>{
  // Scan Again is a deliberate reset of an unsaved result, never a stock write.
  pendingItem=null;pendingCode='';renderScanResult();return true;
 },
 onChosen:choosePendingProduct,
 onAdded:()=>{pendingCode='';pendingItem=null;renderScanResult();},
 showAdd:()=>{viewAs('action','add');$('pilotNewForm').hidden=false;},
 showSearch:()=>startAction('search'),
 showItem:()=>viewAs('action','item'),
 notify:txt=>{
  const n=$('ebNotice');
  if(!n)return;
  const note=String(txt||'');
  if(/saved|counted|invalid|failed|warning|error|matched|not found|no readable|unavailable/i.test(note)){
   n.textContent=note.length>135?note.slice(0,132)+'…':note;
   n.hidden=false;
  }
 },
 getView:()=>view
};
viewAs('map');
paint();
initScanDock();
})();
