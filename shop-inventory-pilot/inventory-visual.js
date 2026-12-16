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
const state=()=>api.getState();
const elt=(tag,cl,txt)=>{const e=document.createElement(tag);if(cl)e.className=cl;if(txt!=null)e.textContent=txt;return e;};
const btn=(title,fn,cl)=>{const b=elt('button',cl,title);b.type='button';b.addEventListener('click',fn);return b;};
const product=sku=>state().catalogue.find(p=>p.sku===sku)||PRODUCTS.find(p=>p.sku===sku);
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
   b.append(elt('strong','vis-bin-label',row+c),elt('small','vis-bin-qty',info.items?info.items+' types':'—'),elt('i','vis-dot vis-'+info.status));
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
function showDetail(){
 const panel=$('visDetails');panel.replaceChildren();
 if(!chosen){panel.hidden=true;return;}
 panel.hidden=false;
 const id=chosen.id,info=summary(id),s=state();
 const nav=elt('div','eb-location-nav');
 nav.append(btn('← All locations',()=>{chosen=null;viewAs('map');paint();window.scrollTo?.({top:0,behavior:'instant'});},'eb-back'));
 nav.append(elt('strong','eb-active-location',locationTitle()));
 panel.append(nav);
 if(chosen.type==='bin'){
  panel.append(elt('h3','eb-contents-heading','Top view · '+id.replace('-','')));
  const toolbar=elt('div','eb-divider-toolbar');
  toolbar.append(elt('span','','Tap a divider to make it the scan destination.'));
  toolbar.append(btn('+ Divider',()=>{
   try{const d=api.addBinDivider(id);sectionLocation=d.loc;paint();}
   catch(e){alert(e.message);}
  },'eb-divider-add'));
  panel.append(toolbar);
  const shell=elt('div','eb-bin-shell'),layout=elt('div','eb-bin-top');
  const sections=api.getBinSections(id);
  layout.style.gridTemplateColumns='repeat('+sections.length+', minmax(145px,1fr))';
  for(const sec of sections){
   const slot=elt('div','eb-bin-section'+(sectionLocation===sec.loc?' eb-bin-selected':''));
   const heading=elt('div','eb-divider-name');
   heading.append(btn(sec.label,()=>{sectionLocation=sec.loc;paint();},'eb-section-title'));
   if(sec.id){
    heading.append(btn('✎',()=>{
     const next=prompt('Name for '+sec.id,sec.label);
     if(next===null)return;
     try{api.renameBinDivider(id,sec.id,next);paint();}catch(e){alert(e.message);}
    },'eb-icon-action'));
    heading.append(btn('×',()=>{
     if(!confirm('Remove empty divider '+sec.label+'? Its count history remains recorded.'))return;
     try{api.removeBinDivider(id,sec.id);if(sectionLocation===sec.loc)sectionLocation=null;paint();}
     catch(e){alert(e.message);}
    },'eb-icon-action'));
   }
   slot.append(heading);
   const contents=Object.entries(s.counts[sec.loc]||{}).filter(([,n])=>n>0);
   if(!contents.length)slot.append(elt('p','eb-bin-empty','Empty'));
   for(const [sku,qty] of contents){
    const p=product(sku),item=elt('div','eb-bin-item');
    const photo=elt('div','eb-bin-image');
    if(p?.photo){const img=elt('img','','');img.src=p.photo;img.alt='';img.loading='lazy';photo.append(img);}
    else {
      const placeholder=elt('span','',p?.size||'Part');photo.append(placeholder);
      api.photoPreview?.(sku).then(src=>{
       if(src&&photo.isConnected){photo.replaceChildren();const img=elt('img','','');img.src=src;img.alt='';photo.append(img);}
      }).catch(()=>{});
    }
    item.append(photo,btn((p?.short_name||p?.name||sku)+(p?.size?' · '+p.size:''),()=>{
      if(work(sec.loc)){sectionLocation=sec.loc;api.selectSku(sku);viewAs('action','item');}
    },'eb-bin-item-name'));
    const adjust=elt('div','eb-bin-adjust');
    adjust.append(btn('−',()=>{try{api.adjustCount(sec.loc,sku,-1);}catch(e){alert(e.message);}},'eb-count-step'));
    adjust.append(elt('strong','eb-qty',qty+' '+(p?.unit||'EA')));
    adjust.append(btn('+',()=>{try{api.adjustCount(sec.loc,sku,1);}catch(e){alert(e.message);}},'eb-count-step'));
    item.append(adjust);slot.append(item);
   }
   const bottom=elt('div','eb-divider-actions');
   bottom.append(btn('Scan here',()=>{sectionLocation=sec.loc;openScan(true);},'eb-section-scan'));
   if(pendingItem)bottom.append(btn('+ Scanned item',()=>{
    sectionLocation=sec.loc;savePending(1);
   },'eb-add-scanned'));
   if(pendingCode)bottom.append(btn('+ New scanned part',()=>{
    sectionLocation=sec.loc;closeScan();startAction('add',sec.loc);
   },'eb-add-scanned'));
   slot.append(bottom);layout.append(slot);
  }
  shell.append(layout);panel.append(shell);
  if(sections.length>=3)panel.append(elt('p','vis-hint','Swipe left or right to view other dividers.'));
  if(pendingItem)panel.append(elt('p','eb-scan-pending','Scanned: '+(pendingItem.short_name||pendingItem.name||pendingItem.sku)+' · Choose a divider and tap + Scanned item.'));
  if(pendingCode)panel.append(elt('p','eb-scan-pending','Unknown barcode: '+pendingCode+' · Choose a divider and tap + New scanned part.'));
 }else{
  panel.append(elt('h3','eb-contents-heading','Contents'));
  panel.append(elt('p','vis-detail-count',info.items+' different item types · '+info.status));
  const used=info.keys.filter(k=>Object.values(s.counts[k]||{}).some(q=>q>0));
  if(!used.length)panel.append(elt('p','vis-hint','Nothing counted here yet.'));
  for(const k of used){
   panel.append(elt('div','vis-section-head',k===id?'Whole location':k.slice(id.length+1)));
   for(const [sku,qty] of Object.entries(s.counts[k]||{})){
    if(qty<=0)continue;
    const p=product(sku),name=p?(p.short_name||p.name||sku)+(p.size?' · '+p.size:''):sku;
    const b=btn(name+' · '+qty+' '+(p?.unit||'EA'),()=>{
      if(work(k)){sectionLocation=k;api.selectSku(sku);viewAs('action','item');}
    },'vis-item');
    panel.append(b);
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
 panel.append(actions);
 panel.append(elt('p','vis-hint','Tap an item to edit its count. Each divider is counted separately.'));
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
 scanOpen=true;scanSheet.hidden=false;document.body.classList.add('eb-scan-open');
 renderScanResult();
 if(camera&&!scanning&&!starting)$('scan').click();
 else if(!camera)$('search').focus();
}
function closeScan(){
 scanOpen=false;document.body.classList.remove('eb-scan-open');
 if(scanSheet)scanSheet.hidden=true;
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
  scanNotice((sign>0?'Added ':'Removed ')+qty+' · '+(saved.short_name||saved.name||saved.sku)+' · '+sectionLocation+'. Scan the next part.');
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
function renderScanResult(){
 if(!scanResult)return;
 scanResult.replaceChildren();
 if(!pendingItem&&!pendingCode){
  scanResult.append(elt('p','eb-scan-hint','Scan a barcode, search the catalogue, or take a barcode photo.'));
  if(sectionLocation)scanResult.append(elt('p','eb-scan-target','Bin destination: '+sectionLocation));
  return;
 }
 if(!pendingItem){
  scanResult.append(elt('strong','','Unknown barcode: '+pendingCode));
  scanResult.append(elt('p','','Select a bin/divider, then add the item with its name and size.'));
  const actions=elt('div','eb-scan-actions');
  actions.append(btn('Choose bin',()=>{closeScan();mode='bins';chosen=null;sectionLocation=null;viewAs('map');paint();}));
  actions.append(btn('Add new part',()=>{
   if(!sectionLocation){scanNotice('Choose a bin/divider first.');return;}
   closeScan();if(!chosen){chosen={type:'bin',id:sectionLocation.split('/')[0]};}
   startAction('add',sectionLocation);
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
  const title=elt('div','eb-scan-target','Selected: '+sectionLocation+' · currently '+(state().counts[sectionLocation]?.[p.sku]||0)+' '+(p.unit||'EA'));
  scanResult.append(title);
  scanResult.append(btn('Choose another bin',()=>{closeScan();mode='bins';chosen=null;sectionLocation=null;viewAs('map');paint();},'eb-change-bin'));
 }
 const controls=elt('div','eb-scan-actions');
 const qty=document.createElement('input');qty.id='ebScanQty';qty.type='number';qty.min='0.01';qty.step='any';qty.value='1';qty.setAttribute('aria-label','Quantity');
 controls.append(qty);
 controls.append(btn('+ Add',()=>savePending(1),'eb-add-scanned'));
 controls.append(btn('− Remove',()=>savePending(-1),'eb-remove-scanned'));
 scanResult.append(controls);
 scanResult.append(btn('Clear scan',()=>{pendingItem=null;renderScanResult();},'eb-clear-scan'));
}
function initScanDock(){
 const toggle=btn('▣ Scan',()=>openScan(true),'eb-floating-scan');
 document.body.append(toggle);
 scanSheet=elt('div','eb-scan-sheet');scanSheet.id='ebScanSheet';scanSheet.hidden=true;
 const card=elt('div','eb-scan-card');
 const head=elt('div','eb-scan-header');
 head.append(elt('strong','','Scan / search catalogue'),btn('Close',closeScan,'eb-scan-close'));
 card.append(head);
 const search=$('search').closest('section');
 card.append(search);
 scanResult=elt('div','eb-scan-result');scanResult.id='ebScanResult';
 card.append(scanResult);scanSheet.append(card);document.body.append(scanSheet);
 renderScanResult();
}

window.EBInventoryUI={
 backToLocation:()=>{viewAs('location');paint();},
 scanOpen:()=>scanOpen,
 onScanned:handleScan,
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
