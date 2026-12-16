/* Location-first physical inventory pilot. No network operations or production writes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.InventoryCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const finite = n => typeof n === 'number' && Number.isFinite(n);
  const positive = n => finite(n) && n > 0;
  const id = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  const clean = v => String(v ?? '').trim();
  function state() { return {schema:1, catalogue:[], locations:{}, counts:{}, events:[]}; }
  function verify(s) {
    if (!s || s.schema !== 1 || !Array.isArray(s.catalogue) || !Array.isArray(s.events) || !s.counts || typeof s.counts !== 'object' || !s.locations || typeof s.locations !== 'object') throw Error('Invalid inventory format');
    for (const items of Object.values(s.counts)) {
      if (!items || typeof items !== 'object') throw Error('Invalid location contents');
      for (const qty of Object.values(items)) if (!finite(qty) || qty < 0) throw Error('Invalid quantity');
    }
    return s;
  }
  function itemsAt(s, loc) {
    return Object.entries(s.counts[loc] || {}).filter(([,qty]) => qty > 0).map(([sku,qty]) => ({sku,qty}));
  }
  function quantity(s, loc, sku) { return (s.counts[loc] || {})[sku] || 0; }
  function touch(s, loc) {
    if (!s.locations[loc]) s.locations[loc] = {status:'inprogress'};
    else s.locations[loc].status = 'inprogress';
  }
  function update(s, kind, loc, sku, amount) {
    verify(s); loc = clean(loc); sku = clean(sku);
    if (!loc || !sku) throw Error('Select a location and product');
    if (!finite(amount) || amount < 0) throw Error('Enter a valid quantity');
    const previous = quantity(s, loc, sku);
    const next = kind === 'SET' ? amount : kind === 'ADD' ? previous + amount : kind === 'REMOVE' ? previous - amount : NaN;
    if (!finite(next) || next < 0 || (kind !== 'SET' && !positive(amount))) throw Error('Invalid count or not enough stock to remove');
    if (!s.counts[loc]) s.counts[loc] = {};
    s.counts[loc][sku] = next;
    touch(s,loc);
    s.events.push({id:id(),at:new Date().toISOString(),kind,loc,sku,previous,next,delta:next-previous});
    return next;
  }
  function transfer(s, from, to, sku, qty) {
    verify(s); from=clean(from); to=clean(to); sku=clean(sku);
    if (!from || !to || from===to || !sku || !positive(qty)) throw Error('Select two different locations and a positive quantity');
    const before = quantity(s,from,sku);
    if (qty > before) throw Error('Not enough counted stock to move');
    const dest = quantity(s,to,sku);
    if (!s.counts[to]) s.counts[to]={};
    s.counts[from][sku]=before-qty;
    s.counts[to][sku]=dest+qty;
    touch(s,from);touch(s,to);
    s.events.push({id:id(),at:new Date().toISOString(),kind:'TRANSFER',loc:from,to,sku,previous:before,next:before-qty,delta:-qty});
    return {from:before-qty,to:dest+qty};
  }
  function renameLocation(s,from,to) {
    verify(s);from=clean(from);to=clean(to);
    if (!from || !to || from===to) throw Error('Enter a new location name');
    if (s.locations[to] || s.counts[to]) throw Error('Destination already exists. Move individual items instead');
    if (!s.locations[from] && !s.counts[from]) throw Error('Original location not found');
    if (s.counts[from]) {s.counts[to]=s.counts[from];delete s.counts[from];}
    s.locations[to]=s.locations[from]||{status:'inprogress'}; delete s.locations[from];
    s.events.push({id:id(),at:new Date().toISOString(),kind:'RENAME_LOCATION',loc:from,to});
  }
  function addProvisional(s, details, existingBarcodes=[]) {
    verify(s);
    const name=clean(details.name), size=clean(details.size), barcode=clean(details.barcode), unit=clean(details.unit)||'EA';
    if (!name && !barcode) throw Error('Add a name or barcode');
    const normalize = t => clean(t).replace(/[^a-z0-9]/ig,'').toLowerCase();
    if (barcode) {
      const b=normalize(barcode);
      if (existingBarcodes.some(x=>normalize(x)===b) || s.catalogue.some(p=>p.barcode && normalize(p.barcode)===b)) throw Error('Barcode already in catalogue. Search for it instead');
    }
    const p={sku:'TMP-'+id().toUpperCase(),name:name||'Unidentified part',size,barcode,unit,notes:clean(details.notes),needsMatch:true,created:new Date().toISOString()};
    s.catalogue.push(p);
    s.events.push({id:id(),at:p.created,kind:'PROVISIONAL',sku:p.sku});
    return p;
  }
  function matchProvisional(s, sourceSku, targetSku, knownSkus, targetUnit) {
    verify(s);sourceSku=clean(sourceSku);targetSku=clean(targetSku);
    const p=s.catalogue.find(x=>x.sku===sourceSku && x.needsMatch);
    if (!p || !targetSku || targetSku===sourceSku || !knownSkus.includes(targetSku)) throw Error('Choose a valid existing catalogue product');
    if (clean(targetUnit) && clean(p.unit).toUpperCase()!==clean(targetUnit).toUpperCase())
      throw Error('Count unit mismatch. Confirm the supplier package quantity before merging stock');
    const moved=[];
    for(const [loc,entries] of Object.entries(s.counts)) {
      const qty=entries[sourceSku]||0;
      if(!qty)continue;
      entries[targetSku]=(entries[targetSku]||0)+qty;
      delete entries[sourceSku];
      // Catalogue identification changes a label, not the physical count:
      // do not reopen an already-completed bin.
      moved.push({loc,qty});
    }
    p.needsMatch=false;p.matchedTo=targetSku;
    s.events.push({id:id(),at:new Date().toISOString(),kind:'MATCH_PROVISIONAL',sourceSku,targetSku,moved});
    return moved;
  }
  function mark(s,loc,status) {
    if (!loc) throw Error('Choose a location');
    if (!['counted','inprogress'].includes(status)) throw Error('Invalid status');
    if (!s.locations[loc]) s.locations[loc]={status};
    else s.locations[loc].status=status;
    s.events.push({id:id(),at:new Date().toISOString(),kind:'STATUS',loc,status});
  }
  return {state,verify,itemsAt,quantity,update,transfer,renameLocation,addProvisional,matchProvisional,mark};
});
