/* Physical count pilot: isolated from old browser stock transactions and all live services. */
(() => {
  'use strict';
  const C = window.InventoryCore, KEY = 'eb_shop_physical_count_pilot_v1';
  let s, working = '', selected = null, pendingPhotos = [];
  try { s = C.verify(JSON.parse(localStorage.getItem(KEY))); }
  catch (_) { s = C.state(); }
  working = s.lastLocation || '';
  const el = id => document.getElementById(id);
  const message = txt => {el('pilotMessage').textContent = txt;window.EBInventoryUI?.notify?.(txt);};
  const find = sku => s.catalogue.find(x => x.sku === sku) || PRODUCTS.find(x => x.sku === sku);
  function commit(action) {
    const next = JSON.parse(JSON.stringify(s));
    const result = action(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch (e) {throw Error('Local storage is full. Export your backup before continuing. '+e.message);}
    s = next;
    return result;
  }
  const top = el('pilotTop'), area = el('pilotSelection');
  top.innerHTML = [
    '<section class="pilot-card"><div class="pilot-heading"><h2>1. Pick a location</h2><span class="pilot-tag">Local count pilot</span></div>',
    '<div class="pilot-controls"><label>Storage type<select id="pilotKind"><option value="bin">Small bins A–L / 1–16</option><option value="shelf">Shelves / levels</option><option value="wire">Wire / west wall</option><option value="custom">Other / new location</option></select></label>',
    '<div id="pilotBin" class="pilot-grid"><label>Row<select id="pilotRow"></select></label><label>Column<select id="pilotCol"></select></label><label>Divider / section (optional)<input id="pilotDivider" placeholder="e.g. 1, 2, 3"></label></div>',
    '<div id="pilotShelf" class="pilot-grid" hidden><label>Shelf number<input id="pilotShelfNo" type="number" min="1" step="1" value="17"></label><label>Level<input id="pilotLevel" type="number" min="1" step="1" value="1"></label><label>Side<select id="pilotSide"><option value="">Single-sided</option><option value="FRONT">Front</option><option value="BACK">Back</option></select></label><label>Section (optional)<input id="pilotShelfSection" placeholder="e.g. Left"></label></div>',
    '<div id="pilotWire" hidden><label>Wire area / position<input id="pilotWireName" placeholder="e.g. West Wall - Hook 1"></label></div>',
    '<div id="pilotCustom" hidden><label>New location name<input id="pilotCustomName" placeholder="e.g. Bulk 1, Truck 2, Rack 22"></label></div>',
    '<button id="pilotUseLocation" class="primary" type="button">Work in this location</button></div>',
    '<div class="pilot-current"><strong id="pilotCurrent">No location selected</strong><span id="pilotLocStatus"></span></div>',
    '<div class="pilot-actions"><button id="pilotDone" type="button">Mark location counted</button><button id="pilotRename" type="button">Rename / move location</button></div>',
    '<div id="pilotContents"></div></section>',
    '<section class="pilot-card"><h2>2. Scan, search or add</h2>',
    '<p class="muted">Use the scanner and search below, or add an item without a barcode. Count each different size separately.</p>',
    '<button id="pilotAddUnknown" class="primary" type="button">+ Add item / unknown part</button><p class="muted">Count packaged and loose parts consistently. Automatic pieces-per-bag conversion is not yet available.</p>',
    '<form id="pilotNewForm" hidden><p class="muted"><strong>Unmatched item · save now, identify later.</strong> Photograph the part and any writing on its packaging (for example DBR/Y-6), then enter a short description and quantity. You can skip supplier search and save your own name. If you already have a Gescan product image saved on your phone, choose it instead of taking a photo. Supplier search is not connected yet.</p><div class="eb-add-fields"><label>Part<input id="pilotNewName" placeholder="e.g. EMT connector"></label><label>Size<input id="pilotNewSize" placeholder="e.g. 3/4 inch"></label><label>Quantity<input id="pilotNewQty" type="number" min="0" step="any" value="1" required></label></div>',
    '<details id="pilotExtraDetails"><summary>Barcode, unit & notes (optional)</summary><div class="pilot-grid"><label>Barcode<input id="pilotNewBarcode"></label><label>Unit<select id="pilotNewUnit"><option>EA</option><option>BOX</option><option>BAG</option><option>M</option><option>ROLL</option><option>PK</option></select></label><label>Notes / packaging<input id="pilotNewNotes" placeholder="Extra details"></label></div></details>',
    '<div class="pilot-actions"><button id="pilotNewPhotoButton" type="button">Take item photo</button><button id="pilotNewLibraryButton" type="button">Choose existing / Gescan photo</button><span id="pilotPendingPhotos" class="muted">0 photos</span></div>',
    '<div class="pilot-actions"><button class="primary" type="submit">Save item</button><button type="button" id="pilotCancelNew">Cancel</button></div></form>',
    '<input id="pilotNewPhoto" type="file" accept="image/*" capture="environment" hidden><input id="pilotNewLibraryPhoto" type="file" accept="image/*" hidden></section>'
  ].join('');
  area.innerHTML = [
    '<section class="pilot-card" id="pilotSelectedPanel" hidden><h2>Count item</h2>',
    '<div class="pilot-product"><img id="pilotSelectedPhoto" alt="" hidden><div><strong id="pilotSelectedTitle"></strong><div id="pilotSelectedMeta" class="muted"></div><div id="pilotDescription" class="muted"></div>',
    '<div id="pilotSelectedQty" class="pilot-count"></div></div></div>',
    '<div class="pilot-controls"><label>Quantity in selected location<input type="number" id="pilotQty" min="0" step="any" value="1"></label>',
    '<div class="pilot-actions"><button id="pilotSet" class="primary" type="button">Set physical count</button><button id="pilotAdd" type="button">+ Add more found</button></div></div>',
    '<div class="pilot-actions"><button id="pilotAttachPhoto" type="button">Take / attach photo</button><button id="pilotTransfer" type="button">Move to another location</button><button id="pilotMatch" type="button" hidden>Match to Gescan catalogue</button></div>',
    '<div id="pilotPhotos" class="pilot-thumbs"></div><input id="pilotItemPhoto" type="file" accept="image/*" capture="environment" hidden>',
    '<small class="muted">Set replaces the count for this location only. Add increases it. Record quantities in the displayed unit; bags/boxes are not converted to pieces automatically. Every edit is recorded.</small></section>',
    '<section class="pilot-card"><h2>Backup and review</h2><div class="pilot-actions">',
    '<button id="pilotBackup" type="button">Export full backup (with photos)</button><button id="pilotRestore" type="button">Restore backup</button>',
    '<button id="pilotMatches" type="button">Export unmatched list</button><button id="pilotCatalogueImport" type="button">Import supplier catalogue CSV</button></div>',
    '<input id="pilotRestoreFile" type="file" accept=".json,application/json" hidden><input id="pilotCatalogueFile" type="file" accept=".csv,text/csv,text/plain" hidden>',
    '<p class="muted">Supplier export: save Excel as CSV (UTF-8), move it to Files on your iPhone, then import it here on the iPhone. Importing on a Mac does not sync to the phone. Export full backup first.</p>',
    '<p class="muted" id="pilotMessage">This pilot saves only in this browser. No cloud sync is connected. Export a backup before clearing the browser.</p></section>'
  ].join('');
  for (const row of 'ABCDEFGHIJKL') el('pilotRow').add(new Option(row,row));
  for (let i=1;i<=16;i++) el('pilotCol').add(new Option(i,i));
  function locValue() {
    const k=el('pilotKind').value;
    if (k==='bin') {
      const d=el('pilotDivider').value.trim().toUpperCase();
      return el('pilotRow').value+'-'+el('pilotCol').value.padStart(2,'0')+(d?'/D'+d:'');
    }
    if (k==='shelf') {
      const n=Number(el('pilotShelfNo').value),l=Number(el('pilotLevel').value);
      if (!Number.isSafeInteger(n) || n<1 || !Number.isSafeInteger(l) || l<1) return '';
      const sec=el('pilotShelfSection').value.trim().toUpperCase();
      return 'SHELF-'+n+'/LEVEL-'+l+(el('pilotSide').value?'/'+el('pilotSide').value:'')+(sec?'/'+sec:'');
    }
    return k==='wire' ? el('pilotWireName').value.trim() : el('pilotCustomName').value.trim();
  }
  el('pilotKind').onchange=()=>{
    const k=el('pilotKind').value;
    for (const x of ['Bin','Shelf','Wire','Custom']) el('pilot'+x).hidden=k!==x.toLowerCase();
  };
  el('pilotUseLocation').onclick=()=>{
    const loc=locValue();
    if (!loc || loc.length>100) return message('Enter a valid location (max 100 characters).');
    try {
      commit(t=>{t.lastLocation=loc;if(!t.locations[loc])t.locations[loc]={status:'inprogress'};});
      working=loc;render();
      message('Working in '+loc+'. Counts will remain in this location until you switch.');
    } catch (e) {message(e.message);}
  };
  el('pilotDone').onclick=()=>{
    if (!working)return message('Select a location first.');
    try {commit(t=>C.mark(t,working,t.locations[working]?.status==='counted'?'inprogress':'counted'));render();}
    catch(e){message(e.message);}
  };
  el('pilotRename').onclick=()=>{
    if (!working)return message('Select a location first.');
    const dest=prompt('New location name for '+working+'. All its counted stock moves with it. Leave blank to cancel.');
    if (dest===null||!dest.trim())return;
    try {const prev=working;commit(t=>{C.renameLocation(t,prev,dest);t.lastLocation=dest.trim();});
      working=dest.trim();render();message('Location renamed. Count history preserved.');}
    catch(e){message(e.message);}
  };
  const originalShow=show;
  show=function(p){originalShow(p);selected=p;renderSelection();if(window.EBInventoryUI?.scanOpen?.())window.EBInventoryUI.onChosen(p);else window.EBInventoryUI?.showItem();};
  const originalLookup=lookup;
  let ambiguousLookup=false;
  lookup=function(value) {
    ambiguousLookup=false;
    const q=String(value||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
    if(!q)return originalLookup(value);
    const normalize=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
    const multiple=PRODUCTS.filter(p=>normalize(p.sku)===q || p.upc && normalize(p.upc)===q || p.manufacturer_part && normalize(p.manufacturer_part)===q);
    if(multiple.length>1) {
      ambiguousLookup=true;
      selected=null;renderSelection();
      const box=el('results');box.replaceChildren();
      const warning=document.createElement('p');warning.textContent='Multiple catalogue products share this code. Check the size or packaging and choose the correct part:';
      box.append(warning);
      for(const p of multiple){
        const b=document.createElement('button');b.type='button';
        b.textContent=productName(p)+' · '+p.sku;
        b.onclick=()=>show(p);box.append(b);
      }
      return;
    }
    const exact=s.catalogue.find(p=>normalize(p.sku)===q || p.barcode && normalize(p.barcode)===q);
    if(exact){
      if(exact.matchedTo){const master=PRODUCTS.find(p=>p.sku===exact.matchedTo);if(master)return show(master);}
      return show(exact);
    }
    originalLookup(value);
    if(selected && PRODUCTS.includes(selected))return;
    const extra=s.catalogue.filter(p=>p.needsMatch && [p.name,p.size,p.barcode,p.sku,p.notes].some(v=>normalize(v).includes(q))).slice(0,6);
    if(!extra.length)return;
    const box=el('results');
    if(box.textContent?.startsWith('No match.'))box.replaceChildren();
    for(const p of extra){
      const b=document.createElement('button');b.type='button';
      b.textContent='Needs match · '+productName(p)+' · '+p.sku;
      b.onclick=()=>show(p);
      box.append(b);
    }
  };
  // Critical safeguard: changing/typing a lookup clears the previous selection.
  el('search').addEventListener('input',()=>{selected=null;renderSelection();}, {capture:true});
  const originalScanned=scanned;
  scanned=function(code) {
    if(window.EBInventoryUI?.scanOpen?.()){
      if(window.EBOnBarcodeDecoded?.(code)===false)return;
      return window.EBInventoryUI.onScanned(code);
    }
    selected=null;renderSelection();originalScanned(code);
    if(ambiguousLookup){
      el('pilotNewForm').hidden=true;
      message('This barcode matches multiple catalogue products. Choose the correct size in the search results.');
      return;
    }
    if (!selected) {
      el('pilotNewForm').hidden=false;el('pilotNewBarcode').value=String(code||'').trim();
      el('pilotNewName').value='';el('pilotNewSize').value='';
      message('Unknown barcode. Enter the name, size and quantity to save it.');
      window.EBInventoryUI?.showAdd();
    }
  };
  function productName(p){return [p.short_name||p.name||p.sku,p.size].filter(Boolean).join(' · ');}
  function renderSelection(){
    const panel=el('pilotSelectedPanel');panel.hidden=!selected;
    if(!selected)return;
    el('pilotSelectedTitle').textContent=productName(selected);
    el('pilotSelectedMeta').textContent=selected.sku+' · '+(selected.unit||'EA')+(selected.needsMatch?' · Needs supplier match':'');
    el('pilotDescription').textContent=selected.description && selected.description!=='None' ? selected.description : '';
    el('pilotMatch').hidden=!selected.needsMatch;
    el('pilotSelectedQty').textContent=working ? 'In '+working+': '+C.quantity(s,working,selected.sku) : 'Select a location first';
    const pic=el('pilotSelectedPhoto');pic.hidden=!selected.photo;
    if(selected.photo)pic.src=selected.photo;
    renderPhotos(selected.sku);
  }
  function render(){
    el('pilotCurrent').textContent=working ? 'Current: '+working : 'Choose a location to start';
    const loc=s.locations[working];
    el('pilotLocStatus').textContent=loc ? (loc.status==='counted'?'Counted / reviewed':'In progress') : 'Not started';
    el('pilotDone').textContent=loc?.status==='counted'?'Reopen location':'Mark location counted';
    el('pilotDone').disabled=!working;
    el('pilotRename').disabled=!working;
    const list=el('pilotContents');list.replaceChildren();
    const items=working?C.itemsAt(s,working):[];
    const title=document.createElement('p');title.className='pilot-list-title';
    title.textContent=items.length+' different item'+(items.length===1?'':'s')+' at this location';list.append(title);
    if(!items.length) {
      const empty=document.createElement('p');empty.className='muted';empty.textContent='Nothing recorded here yet. Scan, search, or add the first item.';list.append(empty);
    }
    for(const item of items){
      const p=find(item.sku);const line=document.createElement('div');line.className='pilot-line';
      const b=document.createElement('button');b.type='button';b.className='pilot-line-main';
      b.textContent=(p?productName(p):item.sku)+(p?.needsMatch?' [needs match]':'');
      b.onclick=()=>{selected=p||{sku:item.sku,name:item.sku};renderSelection();el('pilotSelectedPanel').scrollIntoView({block:'nearest',behavior:'smooth'});};
      const q=document.createElement('strong');q.textContent=item.qty+' '+(p?.unit||'EA');line.append(b,q);list.append(line);
    }
    const unmatched=s.catalogue.filter(p=>p.needsMatch).length;
    if(unmatched){const note=document.createElement('p');note.className='muted';note.textContent=unmatched+' provisional catalogue item(s) waiting for supplier matching.';list.append(note);}
    renderSelection();
    if(typeof window.dispatchEvent==='function')
      window.dispatchEvent(new Event('eb-inventory-rendered'));
  }
  function physicalCount(kind) {
    if(!working||!selected)return message('First choose a location and product.');
    const qty=Number(el('pilotQty').value);
    if(!Number.isFinite(qty)||qty<0||(kind==='ADD'&&qty<=0))return message('Enter a valid quantity.');
    try {
      const next=commit(t=>C.update(t,kind,working,selected.sku,qty));
      render();message((kind==='SET'?'Physical count set to ':'Added: new location total ')+next+' '+(selected.unit||'EA')+' in '+working+'.');
      el('search').value='';
      if(window.EBInventoryUI)window.EBInventoryUI.backToLocation();
      else el('search').focus();
    }catch(e){message(e.message);}
  }
  el('pilotSet').onclick=()=>physicalCount('SET');
  el('pilotAdd').onclick=()=>physicalCount('ADD');
  el('pilotTransfer').onclick=()=>{
    if(!working||!selected)return message('Choose a location and product.');
    const fromQty=C.quantity(s,working,selected.sku);
    if(fromQty<=0)return message('This item has no recorded stock here.');
    const to=prompt('Move to which location? (e.g. B-04/D2 or SHELF-17/LEVEL-2)');
    if(to===null||!to.trim())return;
    const qtyText=prompt('How many '+(selected.unit||'EA')+' to move? (available '+fromQty+')',String(fromQty));
    if(qtyText===null)return;
    const qty=Number(qtyText);
    try{commit(t=>C.transfer(t,working,to,selected.sku,qty));render();message('Moved '+qty+' to '+to+'. Both location counts updated.');}
    catch(e){message(e.message);}
  };
  el('pilotMatch').onclick=()=>{
    if(!selected?.needsMatch)return;
    const code=prompt('Enter the confirmed Gescan catalogue SKU or UPC to match this part:');
    if(code===null||!code.trim())return;
    const norm=v=>String(v||'').trim().replace(/[^a-z0-9]/ig,'').toLowerCase();
    const match=PRODUCTS.find(p=>norm(p.sku)===norm(code)||p.upc&&norm(p.upc)===norm(code));
    if(!match)return message('No exact product in the existing catalogue. Export it in the match queue for later.');
    if(match.unit && String(selected.unit||'EA').toUpperCase()!==String(match.unit).toUpperCase())
      return message('Units differ ('+(selected.unit||'EA')+' vs '+match.unit+'). Do not merge package counts until converted and verified.');
    if(!confirm('Link '+productName(selected)+' to '+productName(match)+'? This combines counts in '+(match.unit||selected.unit||'EA')+' at every location. Confirm sizes and package units match.'))return;
    try{
      const source=selected.sku;
      const moved=commit(t=>C.matchProvisional(t,source,match.sku,PRODUCTS.map(p=>p.sku),match.unit||null));
      selected=match;render();
      message('Matched to '+match.sku+' in '+moved.length+' location(s). Original notes and photos retained.');
    }catch(e){message(e.message);}
  };
  el('pilotAddUnknown').onclick=()=>{el('pilotNewForm').hidden=false;el('pilotNewName').focus();};
  el('pilotCancelNew').onclick=()=>{el('pilotNewForm').hidden=true;el('pilotNewForm').reset();pendingPhotos=[];el('pilotPendingPhotos').textContent='0 photos';window.EBInventoryUI?.backToLocation();};
  el('pilotNewForm').onsubmit=async evt=>{
    evt.preventDefault();
    if(!working)return message('Choose the location before adding a part.');
    const info={name:el('pilotNewName').value,size:el('pilotNewSize').value,barcode:el('pilotNewBarcode').value,unit:el('pilotNewUnit').value,notes:el('pilotNewNotes').value};
    const initialQty=Number(el('pilotNewQty').value);
    if(!Number.isFinite(initialQty)||initialQty<0)return message('Enter a valid physical quantity (0 is allowed for uncounted items).');
    let p;
    try{
      const normalize=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
      const possible=[...PRODUCTS,...s.catalogue].filter(x=>
        normalize(x.short_name||x.name)===normalize(info.name)&&normalize(x.size)===normalize(info.size));
      if(possible.length && !confirm('An item with the same name and size may already exist ('+possible[0].sku+'). Create another provisional product anyway?'))return;
      const barcodeValues=PRODUCTS.flatMap(x=>[x.upc,x.sku,x.manufacturer_part]).filter(Boolean);
      p=commit(t=>{
        const item=C.addProvisional(t,info,barcodeValues);
        C.update(t,'SET',working,item.sku,initialQty);
        return item;
      });
      let photoError='';
      for(const data of pendingPhotos){try{await savePhoto(p.sku,data);}catch(e){photoError=e.message;break;}}
      pendingPhotos=[];el('pilotPendingPhotos').textContent='0 photos';
      el('pilotNewForm').reset();el('pilotNewQty').value='1';el('pilotNewForm').hidden=true;
      selected=p;render();
      window.EBInventoryUI?.onAdded?.(p);
      message('Saved '+initialQty+' '+p.unit+' in '+working+' as an unmatched item. '+(photoError?'PHOTO WARNING: '+photoError+'; add photo again.':'Photo and packaging notes can be matched to Gescan later; no supplier lookup was sent.'));
      window.EBInventoryUI?.backToLocation();
    }catch(e){message('Item not saved: '+e.message);}
  };
  // Full-resolution phone photos are too large for localStorage. Keep compressed
  // evidence in IndexedDB; include every photo in explicit JSON backups.
  function dbOpen(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB)return reject(Error('Photo storage unavailable in this browser'));
      const q=indexedDB.open('eb-inventory-pilot-photos-v1',1);
      q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('photos'))q.result.createObjectStore('photos',{keyPath:'key'});};
      q.onerror=()=>reject(q.error||Error('Cannot open photo storage'));
      q.onsuccess=()=>resolve(q.result);
    });
  }
  async function allPhotos(){
    const db=await dbOpen();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction('photos','readonly'),req=tx.objectStore('photos').getAll();
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });} finally{db.close();}
  }
  async function photosFor(sku){return (await allPhotos()).filter(x=>x.sku===sku).sort((a,b)=>a.slot-b.slot);}
  async function savePhoto(sku,data){
    const currentPhotos=await photosFor(sku);
    if(currentPhotos.length>=3)throw Error('Maximum 3 photos per product. Remove one before adding another.');
    const slot=[0,1,2].find(x=>!currentPhotos.some(p=>p.slot===x));
    const db=await dbOpen();
    try{await new Promise((resolve,reject)=>{
      const tx=db.transaction('photos','readwrite');
      tx.objectStore('photos').put({key:sku+'|'+slot,sku,slot,data,at:new Date().toISOString()});
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });}finally{db.close();}
  }
  // Reference photos belong to a physical location, not to a catalogue item.
  // Reuse the existing IndexedDB store so the full JSON/photo backup includes them.
  // Slot 0 = current; slot 1 = one recoverable previous version.
  const locationPhotoSku=loc=>'@LOCATION:'+loc;
  function validPhotoLocation(loc){
    loc=String(loc||'').trim();
    if(!/^([A-L]-(?:0[1-9]|1[0-6])|SHELF-[1-9]\d{0,2}\/LEVEL-[1-9]\d{0,1}(?:\/(?:FRONT|BACK))?)$/.test(loc))
      throw Error('Choose a valid bin or shelf level to photograph.');
    return loc;
  }
  async function getLocationPhoto(loc){
    const sku=locationPhotoSku(validPhotoLocation(loc));
    const db=await dbOpen();
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('photos','readonly'),store=tx.objectStore('photos');
        const current=store.get(sku+'|0'),previous=store.get(sku+'|1');
        tx.oncomplete=()=>resolve({current:current.result||null,previous:previous.result||null});
        tx.onerror=()=>reject(tx.error||Error('Could not load reference photo'));
        tx.onabort=()=>reject(tx.error||Error('Photo read cancelled'));
      });
    } finally {db.close();}
  }
  async function saveLocationPhoto(loc,file) {
    const sku=locationPhotoSku(validPhotoLocation(loc));
    // Compress before opening the transaction; never leave a DB transaction
    // open across camera, image-loading or compression work.
    const data=await compressPhoto(file);
    const db=await dbOpen();
    try{
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('photos','readwrite'),store=tx.objectStore('photos');
        const old=store.get(sku+'|0');
        old.onsuccess=()=>{
          if(old.result)store.put({...old.result,key:sku+'|1',slot:1});
          store.put({key:sku+'|0',sku,slot:0,data,at:new Date().toISOString()});
        };
        tx.oncomplete=()=>resolve(true);
        tx.onerror=()=>reject(tx.error||Error('Could not save location photo'));
        tx.onabort=()=>reject(tx.error||Error('Location photo save was cancelled'));
      });
    } finally {db.close();}
  }
  async function restoreLocationPhoto(loc) {
    const sku=locationPhotoSku(validPhotoLocation(loc));
    const {current,previous}=await getLocationPhoto(loc);
    if(!previous)return false;
    const db=await dbOpen();
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('photos','readwrite'),store=tx.objectStore('photos');
        // Both records are swapped in one write transaction, so an interrupted
        // restore will not leave an empty reference photo.
        store.put({...previous,key:sku+'|0',slot:0});
        if(current)store.put({...current,key:sku+'|1',slot:1});
        else store.delete(sku+'|1');
        tx.oncomplete=resolve;
        tx.onerror=()=>reject(tx.error||Error('Could not restore previous photo'));
        tx.onabort=()=>reject(tx.error||Error('Photo restoration cancelled'));
      });
      return true;
    } finally {db.close();}
  }
  async function deletePhoto(key){
    const db=await dbOpen();
    try{await new Promise((resolve,reject)=>{
      const tx=db.transaction('photos','readwrite');tx.objectStore('photos').delete(key);
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });}finally{db.close();}
  }
  async function replaceAllPhotos(photos) {
    const db=await dbOpen();
    try {await new Promise((resolve,reject)=>{
      const tx=db.transaction('photos','readwrite'),store=tx.objectStore('photos');
      store.clear();
      photos.forEach(photo=>store.put(photo));
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error || Error('Photo transaction failed'));
      tx.onabort=()=>reject(tx.error || Error('Photo transaction aborted'));
    });} finally {db.close();}
  }
  function compressPhoto(file){
    return new Promise((resolve,reject)=>{
      if(!file || !file.type.startsWith('image/'))return reject(Error('Choose a photo file'));
      const url=URL.createObjectURL(file),img=new Image();
      img.onload=()=>{
        try{
          const scale=Math.min(1,900/Math.max(img.width,img.height));
          const canvas=document.createElement('canvas');
          canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
          canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
          const out=canvas.toDataURL('image/jpeg',.68);
          if(out.length>900000)throw Error('Photo still too large. Take a closer photo.');
          resolve(out);
        }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}
      };
      img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Could not read image'));};
      img.src=url;
    });
  }
  async function renderPhotos(sku){
    const box=el('pilotPhotos');box.replaceChildren();
    try {
      const related=[sku,...s.catalogue.filter(p=>p.matchedTo===sku).map(p=>p.sku)];
      const photos=(await allPhotos()).filter(x=>related.includes(x.sku)).sort((a,b)=>a.slot-b.slot);
      if(selected?.sku!==sku)return;
      for(const shot of photos){
        const wrap=document.createElement('div');wrap.className='pilot-thumb';
        const img=document.createElement('img');img.src=shot.data;img.alt='Item photo '+(shot.slot+1);
        const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';
        remove.onclick=async()=>{if(!confirm('Remove this photo from the count pilot?'))return;try{await deletePhoto(shot.key);await renderPhotos(sku);message('Photo removed.');}catch(e){message(e.message);}};
        wrap.append(img,remove);box.append(wrap);
      }
    }catch(e){box.textContent='Photo storage unavailable: '+e.message;}
  }
  el('pilotAttachPhoto').onclick=()=>{if(!selected)return message('Select a product first.');el('pilotItemPhoto').value='';el('pilotItemPhoto').click();};
  el('pilotItemPhoto').onchange=async evt=>{
    const f=evt.target.files?.[0];if(!f||!selected)return;
    const sku=selected.sku;
    try{const data=await compressPhoto(f);await savePhoto(sku,data);await renderPhotos(sku);message('Item photo saved on this phone/browser. Include it in a full backup.');}
    catch(e){message('Photo not saved: '+e.message);}
  };
  el('pilotNewPhotoButton').onclick=()=>{el('pilotNewPhoto').value='';el('pilotNewPhoto').click();};
  el('pilotNewLibraryButton').onclick=()=>{el('pilotNewLibraryPhoto').value='';el('pilotNewLibraryPhoto').click();};
  const addPendingItemPhoto=async evt=>{
    const f=evt.target.files?.[0];if(!f)return;
    try{
      if(pendingPhotos.length>=3)throw Error('Up to 3 photos for each product.');
      pendingPhotos.push(await compressPhoto(f));
      el('pilotPendingPhotos').textContent=pendingPhotos.length+' photo(s) ready';
    }catch(e){message(e.message);}
  };
  el('pilotNewPhoto').onchange=addPendingItemPhoto;
  el('pilotNewLibraryPhoto').onchange=addPendingItemPhoto;
  function download(name,data,mime){
    const url=URL.createObjectURL(new Blob([data],{type:mime||'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=name;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
  el('pilotBackup').onclick=async()=>{
    try {
      const photos=await allPhotos(),doc={format:'eb-shop-physical-count-pilot-v1',exported:new Date().toISOString(),state:s,photos};
      download('EB-Shop-Count-Pilot-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(doc,null,2));
      message('Exported counts, provisional catalogue and '+photos.length+' photographs. Store backup safely.');
    } catch(e){message('Backup failed (not exported): '+e.message);}
  };
  el('pilotRestore').onclick=()=>{el('pilotRestoreFile').value='';el('pilotRestoreFile').click();};
  el('pilotRestoreFile').onchange=async evt=>{
    const f=evt.target.files?.[0];if(!f)return;
    try{
      const data=JSON.parse(await f.text());
      if(data.format!=='eb-shop-physical-count-pilot-v1'||!Array.isArray(data.photos))throw Error('Not a physical count backup');
      C.verify(data.state);
      if(data.photos.some(x=>!x||!x.key||!x.sku||!Number.isInteger(x.slot)||x.slot<0||x.slot>2||x.key!==x.sku+'|'+x.slot||!/^data:image\/jpeg;base64,/.test(x.data||'')))throw Error('Invalid photo record');
      if(new Set(data.photos.map(x=>x.key)).size!==data.photos.length)throw Error('Duplicate photo keys in backup');
      if(!confirm('Replace ALL local physical counts and photos with this backup? This cannot be undone.'))return;
      const json=JSON.stringify(data.state);
      const oldPhotos=await allPhotos();
      // Write photos first: if IndexedDB rejects the backup, counts stay unchanged.
      await replaceAllPhotos(data.photos);
      try {localStorage.setItem(KEY,json);}
      catch(e){
        try{await replaceAllPhotos(oldPhotos);}
        catch(rollbackError){throw Error('CRITICAL: count restore failed and photo rollback failed: '+rollbackError.message+'. Keep original backup.');}
        throw Error('Not restored: local storage write failed; previous photos restored. '+e.message);
      }
      s=data.state;working=s.lastLocation||'';selected=null;pendingPhotos=[];render();
      message('Restored '+Object.keys(s.counts).length+' location(s) and '+data.photos.length+' photo(s).');
    }catch(e){message('Restore failed: '+e.message);}
  };

  // Import exported supplier catalogue CSV without touching any recorded stock or photos.
  // Excel workbooks must be saved as CSV UTF-8 first; no account credentials are required.
  function parseCsv(text){
    const rows=[],row=[];let value='',quoted=false;
    text=String(text||'').replace(/^\uFEFF/,'');
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(quoted){
        if(ch==='"'&&text[i+1]==='"'){value+='"';i++;}
        else if(ch==='"')quoted=false;
        else value+=ch;
      }else if(ch==='"')quoted=true;
      else if(ch===','){row.push(value);value='';}
      else if(ch==='\n'||ch==='\r'){
        if(ch==='\r'&&text[i+1]==='\n')i++;
        row.push(value);value='';
        if(row.some(v=>String(v).trim()))rows.push(row.slice());
        row.length=0;
      }else value+=ch;
    }
    if(quoted)throw Error('Unclosed quote in CSV');
    row.push(value);if(row.some(v=>String(v).trim()))rows.push(row);
    return rows;
  }
  const normalizeHeader=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const normalizeCode=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
  function catalogueImport(raw){
    const rows=parseCsv(raw);
    if(rows.length<2)throw Error('CSV needs headings and at least one product');
    if(rows.length>20001)throw Error('Import limit: 20,000 products per file');
    const headings=rows[0].map(normalizeHeader);
    const field=(aliases)=>headings.findIndex(h=>aliases.includes(h));
    const cols={
      sku:field(['gescanpart','gescanpartnumber','partnumber','productnumber','productcode','itemnumber','itemcode','sku','stockcode','cataloguenumber','catalognumber']),
      barcode:field(['upc','upccode','barcode','barcodenumber','ean','gtin','upcnumber','upcean']),
      name:field(['description','productdescription','itemdescription','name','productname','itemname','shortdescription']),
      unit:field(['uom','unit','unitofmeasure','sellunit','sellingunit','orderunit']),
      maker:field(['manufacturerpart','manufacturerpartnumber','mpn','mfrpart','mfrpartnumber']),
      brand:field(['manufacturer','brand'])
    };
    if(cols.name<0||cols.sku<0&&cols.barcode<0)throw Error('Could not recognize Description plus Part Number or UPC column. Export a Gescan product CSV with these column headers.');
    const get=(r,key)=>cols[key]<0?'':String(r[cols[key]]||'').trim().slice(0,200);
    const input=[],seen=new Set();let skipped=0;
    for(const row of rows.slice(1)){
      const p={part:get(row,'sku'),barcode:get(row,'barcode'),name:get(row,'name'),unit:get(row,'unit')||'EA',maker:get(row,'maker'),brand:get(row,'brand')};
      if(!p.name||(!p.part&&!p.barcode)){skipped++;continue;}
      const key=normalizeCode(p.part||p.barcode);
      if(!key||seen.has(key)){skipped++;continue;}
      seen.add(key);input.push(p);
    }
    if(!input.length)throw Error('No usable products found');
    if(!confirm('Import '+input.length+' product descriptions into this browser catalogue? No stock counts or photos will change. Check supplier units before counting.'))return;
    let added=0,enriched=0,conflicts=0;
    commit(t=>{
      const available=[...PRODUCTS,...t.catalogue];
      for(const p of input){
        const codes=[p.part,p.barcode,p.maker].filter(Boolean).map(normalizeCode);
        const hits=available.filter(x=>[x.sku,x.barcode,x.upc,x.manufacturer_part].filter(Boolean).some(v=>codes.includes(normalizeCode(v))));
        if(hits.length>1){conflicts++;continue;}
        if(hits.length===1){
          const item=hits[0];
          if(!t.catalogue.includes(item)){conflicts++;continue;}
          if((item.unit&&p.unit&&String(item.unit).toUpperCase()!==String(p.unit).toUpperCase())||(item.barcode&&p.barcode&&normalizeCode(item.barcode)!==normalizeCode(p.barcode))){conflicts++;continue;}
          // Preserve the local SKU, physical stock, notes, existing photographs and identities.
          item.name=item.name==='Unidentified part'?p.name:(item.name||p.name);
          if(!item.barcode&&p.barcode)item.barcode=p.barcode;
          if(!item.manufacturer_part&&p.part)item.manufacturer_part=p.part;
          item.supplier='Gescan';
          item.needsMatch=false;
          enriched++;
          continue;
        }
        let sku='GES-'+String(p.part||p.barcode).replace(/[^a-z0-9_-]/ig,'').slice(0,70);
        if(!sku||available.some(x=>x.sku===sku)){conflicts++;continue;}
        const item={sku,name:p.name,barcode:p.barcode,manufacturer_part:p.maker||p.part,unit:p.unit,manufacturer:p.brand,supplier:'Gescan',needsMatch:false,source:'supplier_csv',created:new Date().toISOString()};
        t.catalogue.push(item);available.push(item);added++;
      }
      t.events.push({id:'CATALOGUE-'+Date.now(),at:new Date().toISOString(),kind:'IMPORT_CATALOGUE',added,enriched,conflicts});
    });
    render();
    message('Catalogue import: '+added+' new; '+enriched+' existing enriched; '+conflicts+' conflicts skipped; '+skipped+' invalid/duplicate rows skipped. No inventory quantities changed.');
  }
  el('pilotCatalogueImport').onclick=()=>{el('pilotCatalogueFile').value='';el('pilotCatalogueFile').click();};
  el('pilotCatalogueFile').onchange=async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{if(file.size>8*1024*1024)throw Error('CSV too large (8 MB limit)');
      catalogueImport(await file.text());
    }catch(err){message('Catalogue import failed: '+err.message);}
    finally{e.target.value='';}
  };
  el('pilotMatches').onclick=()=>{
    const fields=['SKU','Description','Size','Barcode','Unit','Notes','Locations'];
    const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const rows=s.catalogue.filter(p=>p.needsMatch).map(p=>[
      p.sku,p.name,p.size,p.barcode,p.unit,p.notes,
      Object.keys(s.counts).filter(loc=>C.quantity(s,loc,p.sku)>0).join('; ')
    ]);
    if(!rows.length)return message('No provisional items needing a supplier match.');
    download('EB-Parts-To-Match-'+new Date().toISOString().slice(0,10)+'.csv',
      [fields,...rows].map(r=>r.map(esc).join(',')).join('\r\n'),'text/csv;charset=utf-8');
    message('Exported '+rows.length+' provisional item(s) for supplier matching. Photos stay in the full JSON backup.');
  };
  // This small interface is used by the optional picture-like location map.
  // Keep stock writes through the existing guarded commit/update pathways.
  function binSections(bin) {
    if(!/^[A-L]-(0[1-9]|1[0-6])$/.test(bin))throw Error('Invalid bin');
    const saved=s.binLayouts?.[bin]?.sections||[];
    const sections=[],seen=new Set();
    const put=(id,label)=>{
      if(!id||seen.has(id)||!/^[a-z0-9_-]{1,24}$/i.test(id))return;
      seen.add(id);sections.push({id,label:label||id,loc:bin+'/'+id});
    };
    saved.forEach(x=>put(x.id,x.label));
    const keys=[...Object.keys(s.counts),...Object.keys(s.locations)];
    keys.forEach(loc=>{
      if(!loc.startsWith(bin+'/'))return;
      const id=loc.slice(bin.length+1).split('/')[0];
      put(id,id);
    });
    if(!sections.length)put('D1','Divider 1');
    if(Object.values(s.counts[bin]||{}).some(n=>n>0))
      sections.unshift({id:'',label:'Unsorted',loc:bin});
    return sections;
  }
  function saveSections(t,bin,sections) {
    t.binLayouts=t.binLayouts||{};
    t.binLayouts[bin]={sections:sections.filter(x=>x.id).map(x=>({id:x.id,label:x.label}))};
  }
  window.EBInventoryPilot = {
    getState:()=>s,
    getLocationPhoto,
    saveLocationPhoto,
    restoreLocationPhoto,
    getProduct:sku=>find(sku),
    getProducts:()=>[...PRODUCTS,...s.catalogue.filter(x=>!x.matchedTo)],
    findCodeMatches:code=>{
      const norm=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
      const q=norm(code);if(!q)return [];
      return [...PRODUCTS,...s.catalogue.filter(x=>!x.matchedTo)].filter(p=>
        [p.sku,p.upc,p.manufacturer_part,p.barcode].some(v=>v&&norm(v)===q));
    },
    locationsFor:sku=>Object.keys(s.counts).filter(loc=>C.quantity(s,loc,sku)>0)
      .sort((a,b)=>C.quantity(s,b,sku)-C.quantity(s,a,sku)),
    adjustCount:(loc,sku,delta)=>{
      loc=String(loc||'').trim();sku=String(sku||'').trim();
      if(!loc||!find(sku)||!Number.isFinite(delta)||!delta)throw Error('Select a valid item, location and quantity');
      const next=commit(t=>{
        if(!t.locations[loc])t.locations[loc]={status:'inprogress'};
        return C.update(t,delta>0?'ADD':'REMOVE',loc,sku,Math.abs(delta));
      });
      render();message((delta>0?'Added ':'Removed ')+Math.abs(delta)+' '+(find(sku)?.unit||'EA')+' · '+loc+'. Total '+next+'.');
      return next;
    },
    getBinSections:binSections,
    markBin:(bin,counted)=>{
      binSections(bin); // Validate the bin ID before touching storage.
      commit(t=>{
        const locs=new Set([bin,...Object.keys(t.counts),...Object.keys(t.locations)]);
        for(const loc of locs){
          if(loc===bin||loc.startsWith(bin+'/'))C.mark(t,loc,counted?'counted':'inprogress');
        }
      });
      render();
    },
    addBinDivider:bin=>{
      const sections=binSections(bin).filter(x=>x.id),ids=new Set(sections.map(x=>x.id));
      if(sections.length>=24)throw Error('Maximum 24 sections per bin for this layout');
      let n=1;while(ids.has('D'+n))n++;
      const item={id:'D'+n,label:'Divider '+n,loc:bin+'/D'+n};
      commit(t=>saveSections(t,bin,[...sections,item]));
      render();return item;
    },
    renameBinDivider:(bin,id,label)=>{
      label=String(label||'').trim();
      if(!label||label.length>30)throw Error('Name must be 1–30 characters');
      const sections=binSections(bin).filter(x=>x.id);
      if(!sections.some(x=>x.id===id))throw Error('Divider not found');
      commit(t=>saveSections(t,bin,sections.map(x=>x.id===id?{...x,label}:x)));
      render();
    },
    removeBinDivider:(bin,id)=>{
      const sections=binSections(bin).filter(x=>x.id);
      if(sections.length<=1)throw Error('Keep at least one section');
      if(!sections.some(x=>x.id===id))throw Error('Divider not found');
      const prefix=bin+'/'+id;
      if(Object.entries(s.counts).some(([loc,items])=>
        (loc===prefix||loc.startsWith(prefix+'/'))&&Object.values(items).some(n=>n>0)))
        throw Error('Move or remove all counted items from this divider first');
      commit(t=>{
        for(const loc of Object.keys(t.locations))if(loc===prefix||loc.startsWith(prefix+'/'))delete t.locations[loc];
        for(const loc of Object.keys(t.counts))if(loc===prefix||loc.startsWith(prefix+'/'))delete t.counts[loc];
        if(t.lastLocation===prefix||String(t.lastLocation||'').startsWith(prefix+'/'))t.lastLocation=bin;
        saveSections(t,bin,sections.filter(x=>x.id!==id));
      });
      if(working===prefix||working.startsWith(prefix+'/'))working=bin;
      render();
    },

    getWorking:()=>working,
    photoPreview:async sku=>{
      try{
        const related=[sku,...s.catalogue.filter(x=>x.matchedTo===sku).map(x=>x.sku)];
        const shot=(await allPhotos()).find(x=>related.includes(x.sku));
        return shot?.data||null;
      }catch(_){return null;}
    },
    useLocation:loc=>{
      loc=String(loc||'').trim();
      if(!loc || loc.length>100)throw Error('Choose a valid location');
      commit(t=>{t.lastLocation=loc;if(!t.locations[loc])t.locations[loc]={status:'inprogress'};});
      working=loc;
      const bin=loc.match(/^([A-L])-(0[1-9]|1[0-6])(?:\/D(.+))?$/);
      const shelf=loc.match(/^SHELF-(\d+)\/LEVEL-(\d+)(?:\/(FRONT|BACK))?(?:\/(.+))?$/);
      if(bin){
        el('pilotKind').value='bin';el('pilotKind').onchange();
        el('pilotRow').value=bin[1];el('pilotCol').value=String(Number(bin[2]));
        el('pilotDivider').value=bin[3]||'';
      } else if(shelf){
        el('pilotKind').value='shelf';el('pilotKind').onchange();
        el('pilotShelfNo').value=shelf[1];el('pilotLevel').value=shelf[2];
        el('pilotSide').value=shelf[3]||'';el('pilotShelfSection').value=shelf[4]||'';
      } else{
        el('pilotKind').value='custom';el('pilotKind').onchange();el('pilotCustomName').value=loc;
      }
      render();message('Working in '+loc+'. Counts remain here until you change locations.');
    },
    selectSku:sku=>{
      const p=find(sku);
      if(!p)throw Error('Cannot find this product');
      show(p);
    },
    configureShelf:(no,config)=>{
      const id=String(no);
      if(!/^\d{1,3}$/.test(id)||Number(id)<1)throw Error('Invalid shelf number');
      const count=Number(config.levels);
      if(!Number.isInteger(count)||count<1||count>20)throw Error('Shelves must have 1–20 levels');
      const existing=Object.keys(s.counts).some(k=>{
        const m=k.match(/^SHELF-(\d+)\/LEVEL-(\d+)(?:\/|$)/);
        return m && m[1]===id && Number(m[2])>count && Object.values(s.counts[k]).some(q=>q>0);
      });
      if(existing)throw Error('Move items off higher levels before removing those levels');
      commit(t=>{t.shelfConfigs=t.shelfConfigs||{};t.shelfConfigs[id]={levels:count,doubleSided:!!config.doubleSided};});
      render();
    }
  };
  // Old stock transaction controls remain in the untouched source for recovery,
  // but the pilot hides them to avoid mixing opening counts with IN/OUT movements.
  render();
})();
