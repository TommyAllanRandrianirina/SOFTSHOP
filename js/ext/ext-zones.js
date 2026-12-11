/* ══════════════════════════════════════════════════════════════════════
   Logistique — zones géographiques de livraison
   • création / modification / suppression de zones (centre GPS + rayon)
   • détermination automatique de la zone d'un client depuis sa position
   • création d'un circuit à partir d'une zone (clients proposés, ordre optimisé)
   Données fictives (Antananarivo).
   ══════════════════════════════════════════════════════════════════════ */
(function(){
const COL = ['var(--accent)','var(--info)','#AA9E39','#BE123C','#575D8F','var(--ok)','#455D9C','#BC9C22','#747A88','#575D8F'];
const HORS = 'Hors zone';
X.zones = [
  {id:'ZON-ANA',nom:'Analakely',   q:'Analakely, Antaninarenina, Ambatonakanga', lat:-18.9137,lon:47.5216,r:3,  jours:'Lundi, jeudi',    frais:5000, h:'24 h'},
  {id:'ZON-ISO',nom:'Isotry',      q:'Isotry, Mahamasina, Ampefiloha',           lat:-18.9230,lon:47.5160,r:2,  jours:'Lundi, jeudi',    frais:5000, h:'24 h'},
  {id:'ZON-67H',nom:'67 Ha',       q:'67 Ha, Ankazomanga',                       lat:-18.9060,lon:47.5110,r:2,  jours:'Mercredi',        frais:6000, h:'24 h'},
  {id:'ZON-BEH',nom:'Behoririka',  q:'Behoririka, Anosy',                        lat:-18.9020,lon:47.5230,r:2,  jours:'Mercredi',        frais:6000, h:'24 h'},
  {id:'ZON-ANK',nom:'Ankorondrano',q:'Ankorondrano, Ivandry, Alarobia',          lat:-18.8800,lon:47.5280,r:3,  jours:'Mardi, vendredi', frais:8000, h:'48 h'},
  {id:'ZON-AMB',nom:'Ambohimanarina',q:'Ambohimanarina, Ambohibao',              lat:-18.8740,lon:47.5190,r:3,  jours:'Mardi, vendredi', frais:8000, h:'48 h'},
  {id:'ZON-IVA',nom:'Ivato',       q:'Ivato, Ivandry nord, aéroport',            lat:-18.7990,lon:47.4800,r:6,  jours:'Mardi, vendredi', frais:15000,h:'48 h'},
  {id:'ZON-ITA',nom:'Itaosy',      q:'Itaosy, Ampitatafika',                     lat:-18.9500,lon:47.4700,r:5,  jours:'Samedi',          frais:12000,h:'48 h'}
];
X.zSel = '';
const zone  = n => X.zones.find(z=>z.nom===n);
window.zoneDeShop = zone; window.kmEntreShop = (a,b)=>kmEntre(a,b);
const gpsOk = (la,lo) => !isNaN(la)&&!isNaN(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180;
const q1 = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
/* Zone déterminée par la position : centre le plus proche dont le rayon couvre le point. */
window.zoneDe = function(lat,lon){
  let best=null,bd=1e9; X.zones.forEach(z=>{ const d=kmEntre({lat:lat,lon:lon},z); if(d<=z.r&&d<bd){ bd=d; best=z; } });
  return best?best.nom:HORS;
};
const clientsDe = n => Object.keys(X.gps).filter(c=>X.gps[c].zone===n);
const hors = () => Object.keys(X.gps).filter(c=>{ const g=X.gps[c], z=zone(g.zone); return !z||kmEntre(g,z)>z.r; });
window.zonesDe = c => c.stops.map(s=>(X.gps[s]||{}).zone||HORS).filter((v,i,a)=>a.indexOf(v)===i);
const circuitsDe = n => X.circ.filter(c=>window.zonesDe(c).includes(n));

/* Menu */

/* Carte schématique (échelle en km, centrée sur le dépôt) */
function carte(){
  const D=X.depotGps, kx=105, ky=111, W=600, H=330;
  const P = (la,lo) => [(lo-D.lon)*kx,-(la-D.lat)*ky];
  let x0=0,x1=0,y0=0,y1=0;
  X.zones.forEach(z=>{ const p=P(z.lat,z.lon); x0=Math.min(x0,p[0]-z.r); x1=Math.max(x1,p[0]+z.r); y0=Math.min(y0,p[1]-z.r); y1=Math.max(y1,p[1]+z.r); });
  Object.keys(X.gps).forEach(c=>{ const p=P(X.gps[c].lat,X.gps[c].lon); x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); });
  const s=Math.min((W-20)/(x1-x0||1),(H-20)/(y1-y0||1)), T=(p)=>[10+(p[0]-x0)*s,10+(p[1]-y0)*s];
  let g='<rect width="'+W+'" height="'+H+'" rx="8" fill="var(--surface-3)" opacity=".6"/>';
  X.zones.forEach((z,i)=>{ const p=T(P(z.lat,z.lon)), x=p[0], y=p[1], on=X.zSel===z.nom;
    g+='<g style="cursor:pointer" onclick="X.zSel=\''+q1(z.nom).replace(/"/g,'&quot;')+'\';render()"><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(z.r*s).toFixed(1)+'" fill="'+COL[i%COL.length]+'" fill-opacity="'+(on?.28:.12)+'" stroke="'+COL[i%COL.length]+'" stroke-width="'+(on?2.5:1.2)+'"><title>'+esc(z.nom)+' · rayon '+z.r+' km</title></circle>'
      +'<text x="'+x.toFixed(1)+'" y="'+(y-z.r*s+12).toFixed(1)+'" text-anchor="middle" font-size="10.5" font-weight="700" fill="'+COL[i%COL.length]+'">'+esc(z.nom)+'</text></g>'; });
  Object.keys(X.gps).forEach(c=>{ const gp=X.gps[c], p=T(P(gp.lat,gp.lon)), z=zone(gp.zone), bad=!z||kmEntre(gp,z)>z.r;
    g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="3.6" fill="'+(bad?'#BE123C':'var(--ink)')+'" stroke="#fff" stroke-width="1"><title>'+esc(c)+' · '+esc(gp.zone||HORS)+'</title></circle>'; });
  const d=T(P(D.lat,D.lon)); g+='<rect x="'+(d[0]-5).toFixed(1)+'" y="'+(d[1]-5).toFixed(1)+'" width="10" height="10" fill="#fff" stroke="var(--ink)" stroke-width="2"><title>Dépôt</title></rect>';
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto">'+g+'</svg><div class="mini" style="margin-top:6px">□ dépôt · ● client (rouge : hors du rayon de sa zone) · cliquez sur une zone pour la sélectionner. Carte schématique à l\'échelle, sans fond de plan.</div>';
}

xscr('/logistique/zones','Zones de livraison',['Logistique','Zones de livraison'],'STOCK_CONSULTATION',()=>{
  const sel=zone(X.zSel), h=hors();
  const sansCirc=X.zones.filter(z=>clientsDe(z.nom).length&&!circuitsDe(z.nom).length);
  return xgrid(xkpi('Zones définies',X.zones.length,'','centre GPS et rayon')+xkpi('Clients localisés',Object.keys(X.gps).length,'','dont '+h.length+' hors rayon')
    +xkpi('Zones sans circuit',sansCirc.length,'',sansCirc.length?'à couvrir par un circuit':'toutes couvertes')+xkpi('Circuits',X.circ.length,'','liés aux zones traversées')
    +xcard('Carte des zones',carte(),'c8')
    +xcard(sel?'Zone · '+esc(sel.nom):'Détail de la zone',sel?
        '<div class="mini" style="margin-bottom:8px">'+esc(sel.q)+'</div>'
        +(clientsDe(sel.nom).length?xtable(['Client','>Distance du centre'],clientsDe(sel.nom).map(c=>[esc(c),FQ(Math.round(kmEntre(X.gps[c],sel)*10)/10)+' km'])):'<div class="mini">Aucun client dans cette zone.</div>')
        +'<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+xbtn('Modifier','modal(\'zone-form\',\''+sel.id+'\')','s',1)+xbtn('Créer un circuit pour cette zone','modal(\'circ-new\',\''+q1(sel.nom).replace(/"/g,'&quot;')+'\')','p',1)+'</div>'
        :'<div class="mini">Sélectionnez une zone sur la carte ou dans le tableau pour voir ses clients et créer un circuit.</div>','c4')
    +xcard('Zones géographiques',xtable(['Zone','Quartiers couverts','#Centre GPS','>Rayon','>Clients','Circuit(s)','FLEET','Jours de passage','>Frais','>Délai','']
      ,X.zones.map(z=>{ const cc=circuitsDe(z.nom);
        return ['<a href="javascript:void 0" onclick="X.zSel=\''+q1(z.nom).replace(/"/g,'&quot;')+'\';render()"><b>'+esc(z.nom)+'</b></a>',esc(z.q),z.lat.toFixed(4)+', '+z.lon.toFixed(4),z.r+' km',clientsDe(z.nom).length,
          cc.length?cc.map(c=>esc(c.id)).join(', '):xb('Aucun','w'),window.zfBadge?zfBadge(z):'—',esc(z.jours),F(z.frais)+' Ar',esc(z.h),
          '<button class="ra" title="Modifier" onclick="modal(\'zone-form\',\''+z.id+'\')">✎</button><button class="ra" title="Supprimer" onclick="supprimerZone(\''+z.id+'\')">×</button>']; }),
      '<span>Zone d\'un client = centre le plus proche dont le rayon couvre sa position GPS.</span>'),'c12')
    +(window.zfCard?zfCard():'')
    +(h.length?xcard('Clients hors rayon',xnote('Ces clients ne sont couverts par aucune zone (ou sont hors du rayon de la leur).','w')+xtable(['Client','Zone actuelle','Zone déterminée'],h.map(c=>[esc(c),esc(X.gps[c].zone||HORS),esc(zoneDe(X.gps[c].lat,X.gps[c].lon))]),'<span>'+xbtn('Affecter automatiquement','affecterHorsZone()','p',1)+'</span>'),'c12'):''));
},{sub:'Zones définies par un centre GPS et un rayon ; la zone d\'un client est classée automatiquement d\'après sa position GPS',
   acts:()=>xbtn('Nouvelle zone',"modal('zone-form','')",'p')+' '+xbtn('Nouveau circuit',"modal('circ-new','')")+' '+xbtn('Synchroniser avec FLEET',"zfSync()",'s')});

/* ── Création / modification d'une zone ── */
const rd = k => { const e=mb().querySelector('[data-k="'+k+'"]'); return e?e.value.trim():''; };
xmodal('zone-form',id=>{ const z=X.zones.find(x=>x.id===id)||{nom:'',q:'',lat:'',lon:'',r:3,jours:'',frais:5000,h:'24 h'}, neuf=!z.id;
  return {s:'m',t:neuf?'Nouvelle zone de livraison':'Zone · '+z.nom,b:
   '<div class="frow fr2">'+fld('Nom de la zone',z.nom,{req:1,k:'zn',ro:!neuf,ph:'Ex. Andraharo'})+fld('Rayon couvert (km)',z.r,{req:1,k:'zr',num:1,ph:'3'})+'</div>'
  +fld('Quartiers couverts',z.q,{k:'zq',ph:'Ex. Andraharo, Ambodivona'})
  +'<div class="frow fr2">'+fld('Latitude du centre',z.lat,{req:1,k:'zla',ph:'-18.9137'})+fld('Longitude du centre',z.lon,{req:1,k:'zlo',ph:'47.5216'})+'</div>'
  +'<div style="margin-bottom:10px">'+xbtn('Centrer sur les clients de la zone','centrerZone(\''+(z.id||'')+'\')','s',1)+'</div>'
  +'<div class="frow fr3">'+fld('Jours de passage',z.jours,{k:'zj',ph:'Lundi, jeudi'})+fld('Frais de livraison (Ar)',z.frais,{k:'zf',num:1})+fld('Délai de livraison',z.h,{k:'zh',ph:'24 h'})+'</div>'
  +xnote('Les clients dont la position GPS tombe dans ce rayon et qui ne sont couverts par aucune zone sont rattachés à cette zone à l\'enregistrement.','i'),
  f:xpied(1,'enregistrerZone(\''+(z.id||'')+'\')',neuf?'Créer la zone':'Enregistrer')}; });
window.centrerZone = function(id){ const z=X.zones.find(x=>x.id===id), m=mb();
  const cl = z?clientsDe(z.nom):[]; if(!cl.length){ toast('Aucun client dans cette zone','Saisissez le centre manuellement','warn'); return; }
  m.querySelector('[data-k=zla]').value=(cl.reduce((a,c)=>a+X.gps[c].lat,0)/cl.length).toFixed(4); m.querySelector('[data-k=zlo]').value=(cl.reduce((a,c)=>a+X.gps[c].lon,0)/cl.length).toFixed(4); toast('Centre calculé',cl.length+' client(s)'); };
window.enregistrerZone = function(id){
  const nom=rd('zn'), la=NUM(rd('zla')), lo=NUM(rd('zlo')), r=NUM(rd('zr')), fr=xnum(rd('zf'));
  if(!nom){ toast('Nom obligatoire','Indiquez le nom de la zone','err'); return; }
  if(!id&&zone(nom)){ toast('Zone déjà existante','Le nom « '+nom+' » est déjà utilisé','err'); return; }
  if(!gpsOk(la,lo)){ toast('Coordonnées invalides','Latitude entre −90 et 90, longitude entre −180 et 180','err'); return; }
  if(isNaN(r)||r<=0||r>50){ toast('Rayon invalide','Entre 0,1 et 50 km','err'); return; }
  const v={nom:nom,q:rd('zq'),lat:la,lon:lo,r:r,jours:rd('zj'),frais:fr,h:rd('zh')||'24 h'};
  let z=X.zones.find(x=>x.id===id);
  if(z) Object.assign(z,v); else { z=Object.assign({id:'ZON-'+nom.replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase()+(X.zones.length+1)},v); X.zones.push(z); }
  let n=0; Object.keys(X.gps).forEach(c=>{ const g=X.gps[c], cur=zone(g.zone); if((!cur||cur===z||kmEntre(g,cur)>cur.r)&&kmEntre(g,z)<=z.r){ if(g.zone!==z.nom) n++; g.zone=z.nom; } });
  X.zSel=z.nom; xfin([id?'Zone modifiée':'Zone créée',z.nom+' · rayon '+z.r+' km'+(n?' · '+n+' client(s) rattaché(s)':'')]);
};
window.supprimerZone = function(id){ const z=X.zones.find(x=>x.id===id); if(!z) return;
  const ouvert=X.tour.filter(t=>t.zone===z.nom&&t.st<2).length;
  if(ouvert){ toast('Suppression impossible',ouvert+' tournée(s) non terminée(s) dans cette zone','err'); return; }
  const cl=clientsDe(z.nom); cl.forEach(c=>X.gps[c].zone=HORS); X.zones=X.zones.filter(x=>x!==z); if(X.zSel===z.nom) X.zSel='';
  render(); toast('Zone supprimée',z.nom+(cl.length?' · '+cl.length+' client(s) passent en « '+HORS+' »':'')); };
window.affecterHorsZone = function(){ let n=0,rest=0; hors().forEach(c=>{ const g=X.gps[c], z=zoneDe(g.lat,g.lon); if(z!==HORS){ g.zone=z; n++; } else rest++; });
  render(); toast('Affectation automatique',n+' client(s) rattaché(s)'+(rest?' · '+rest+' sans zone : créez une zone':'')); };

/* La position GPS d'un client détermine sa zone */
window.enregistrerGps = function(cc){ const c=CLIENTS().find(x=>x.c===cc), m=document.querySelector('#overlay .mod'), la=NUM(m.querySelector('[data-k=glat]').value), lo=NUM(m.querySelector('[data-k=glon]').value);
  if(!gpsOk(la,lo)){ toast('Coordonnées invalides','Latitude entre −90 et 90, longitude entre −180 et 180','err'); return; }
  const z=zoneDe(la,lo); X.gps[c.n]=Object.assign(X.gps[c.n]||{},{lat:la,lon:lo,zone:z});
  xfin(['Position enregistrée',c.n+' · '+(z===HORS?'aucune zone ne couvre cette position':'zone '+z), z===HORS?'warn':'ok']); };

/* ═══ Circuits : tracés sur carte dans une zone, affectation automatique des clients par GPS ═══ */
const KX=105, KY=111, CC=['#047857','#575D8F','#455D9C','#AA9E39','#BE123C','#455D9C','#BC9C22','#575D8F'];
const xy = (la,lo) => [(lo-X.depotGps.lon)*KX,(la-X.depotGps.lat)*KY];
const circ = id => X.circ.find(c=>c.id===id);
const circDe = cl => X.circ.find(c=>c.stops.indexOf(cl)>=0);
window.circuitsDe = n => X.circ.filter(c=>c.zone===n);
window.zonesDe = c => [c.zone];
/* distance (km) d'un client au tracé et abscisse curviligne s le long du tracé */
window.projTrace = function(path,g){ const P=xy(g.lat,g.lon), q=path.map(t=>xy(t[0],t[1])); if(!q.length) return null;
  if(q.length===1) return {d:Math.hypot(P[0]-q[0][0],P[1]-q[0][1]),s:0};
  let best={d:1e9,s:0}, cum=0;
  for(let i=0;i<q.length-1;i++){ const a=q[i], b=q[i+1], dx=b[0]-a[0], dy=b[1]-a[1], l2=dx*dx+dy*dy; let t=l2?((P[0]-a[0])*dx+(P[1]-a[1])*dy)/l2:0; t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(P[0]-(a[0]+t*dx),P[1]-(a[1]+t*dy)), l=Math.sqrt(l2); if(d<best.d) best={d:d,s:cum+t*l}; cum+=l; }
  return best; };
const longTrace = path => { let d=0; for(let i=0;i<path.length-1;i++) d+=kmEntre({lat:path[i][0],lon:path[i][1]},{lat:path[i+1][0],lon:path[i+1][1]}); return d; };
const clZone = cl => { const g=X.gps[cl]; return g?zoneDe(g.lat,g.lon):HORS; };
/* 1) la zone de chaque client est déduite de sa position ; 2) chaque client d'une zone est rattaché au circuit de sa zone dont le tracé passe au plus près (dans la largeur du couloir) */
window.affectationAuto = function(){
  Object.keys(X.gps).forEach(c=>{ X.gps[c].zone=clZone(c); });
  X.circ.forEach(c=>{ c.manuel=(c.manuel||[]).filter(cl=>clZone(cl)===c.zone); c.exclus=c.exclus||[]; c.stops=c.manuel.slice(); });
  const force=new Set([].concat.apply([],X.circ.map(c=>c.manuel)));
  Object.keys(X.gps).forEach(cl=>{ if(force.has(cl)) return; const g=X.gps[cl]; let best=null;
    X.circ.filter(c=>c.zone===g.zone&&c.path.length&&c.exclus.indexOf(cl)<0).forEach(c=>{ const r=projTrace(c.path,g); if(r&&r.d<=c.larg&&(!best||r.d<best.d)) best={c:c,d:r.d}; });
    if(best) best.c.stops.push(cl); });
  X.circ.forEach(c=>{ if(c.path.length) c.stops.sort((a,b)=>projTrace(c.path,X.gps[a]).s-projTrace(c.path,X.gps[b]).s); });
};
const libres = () => Object.keys(X.gps).filter(cl=>!circDe(cl)&&zone(X.gps[cl].zone));
const plusProche = cl => { const g=X.gps[cl]; let b=null; X.circ.filter(c=>c.zone===g.zone&&c.path.length).forEach(c=>{ const r=projTrace(c.path,g); if(!b||r.d<b.d) b={c:c,d:r.d}; }); return b; };
/* proposition de tracé : du dépôt vers les clients libres de la zone, du plus proche au plus éloigné */
function proposerTrace(zn){ const rest=clientsDe(zn).filter(c=>!circDe(c)), out=[]; let p=X.depotGps;
  while(rest.length){ rest.sort((a,b)=>kmEntre(p,X.gps[a])-kmEntre(p,X.gps[b])); const n=rest.shift(); out.push([X.gps[n].lat,X.gps[n].lon]); p=X.gps[n]; }
  if(!out.length&&zone(zn)) out.push([zone(zn).lat,zone(zn).lon]); return out; }

/* Carte d'édition : zones, circuit sélectionné (tracé + couloir), clients */
let MV=null;
function carteCirc(sel){
  const D=X.depotGps, W=640, H=360, P=(la,lo)=>{ const q=xy(la,lo); return [q[0],-q[1]]; };
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; const ext=p=>{ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); };
  const zs=!X.cWide&&sel&&zone(sel.zone);
  if(zs){ const pc=P(zs.lat,zs.lon); ext([pc[0]-zs.r*1.1,pc[1]-zs.r*1.1]); ext([pc[0]+zs.r*1.1,pc[1]+zs.r*1.1]); sel.path.forEach(q=>ext(P(q[0],q[1]))); }
  else { X.zones.forEach(z=>{ const p=P(z.lat,z.lon); ext([p[0]-z.r,p[1]-z.r]); ext([p[0]+z.r,p[1]+z.r]); }); Object.keys(X.gps).forEach(c=>ext(P(X.gps[c].lat,X.gps[c].lon))); }
  const s=Math.min((W-20)/(x1-x0||1),(H-20)/(y1-y0||1)), T=p=>[10+(p[0]-x0)*s,10+(p[1]-y0)*s]; MV={x0:x0,y0:y0,s:s,W:W,H:H};
  let g='<rect width="'+W+'" height="'+H+'" rx="8" fill="var(--surface-3)" opacity=".6"/>';
  X.zones.forEach(z=>{ const p=T(P(z.lat,z.lon)), on=sel&&z.nom===sel.zone;
    g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(z.r*s).toFixed(1)+'" fill="'+(on?'#047857':'#999')+'" fill-opacity="'+(on?.10:.04)+'" stroke="'+(on?'#047857':'#999')+'" stroke-width="'+(on?2:.8)+'" stroke-dasharray="'+(on?'':'4 3')+'" pointer-events="none"/>'
      +'<text x="'+p[0].toFixed(1)+'" y="'+(p[1]-z.r*s+11).toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700" fill="'+(on?'#047857':'#888')+'" pointer-events="none">'+esc(z.nom)+'</text>'; });
  X.circ.forEach((c,i)=>{ if(!c.path.length) return; const on=sel&&c.id===sel.id, col=CC[i%CC.length], pts=c.path.map(q=>T(P(q[0],q[1])).map(v=>v.toFixed(1)).join(',')).join(' ');
    if(on) g+='<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-opacity=".20" stroke-width="'+Math.max(4,c.larg*2*s).toFixed(1)+'" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
    g+='<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-opacity="'+(on?1:.55)+'" stroke-width="'+(on?3:1.8)+'" stroke-linejoin="round" pointer-events="none"/>'; });
  if(sel) sel.path.forEach((q,i)=>{ const p=T(P(q[0],q[1])); g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="6" fill="#fff" stroke="'+CC[X.circ.indexOf(sel)%CC.length]+'" stroke-width="2" pointer-events="none"/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]+3.5).toFixed(1)+'" text-anchor="middle" font-size="8.5" font-weight="700" pointer-events="none">'+(i+1)+'</text>'; });
  Object.keys(X.gps).forEach(cl=>{ const gp=X.gps[cl], p=T(P(gp.lat,gp.lon)), c=circDe(cl), i=c?X.circ.indexOf(c):-1, mine=sel&&c===sel, nz=!!zone(gp.zone), horsC=!c;
    g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(mine?4.6:3.6)+'" fill="'+(c?CC[i%CC.length]:'#fff')+'" stroke="'+(c?'#fff':nz?'#BE123C':'#999')+'" stroke-width="'+(c?1:1.8)+'" pointer-events="none"><title>'+esc(cl)+' · '+esc(gp.zone||HORS)+(c?' · '+esc(c.nom):' · sans circuit')+'</title></circle>'; });
  const d=T(P(D.lat,D.lon)); g+='<rect x="'+(d[0]-5).toFixed(1)+'" y="'+(d[1]-5).toFixed(1)+'" width="10" height="10" fill="#fff" stroke="var(--ink)" stroke-width="2" pointer-events="none"><title>Dépôt</title></rect>';
  return '<svg id="cmap" viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;'+(X.cTrace?'cursor:crosshair;outline:2px solid var(--accent);border-radius:8px':'')+'"'+(X.cTrace?' onclick="cMapClic(event)"':'')+'>'+g+'</svg>'; }
window.cMapClic = function(e){ const c=circ(X.cSel); if(!c||!MV) return; const sv=document.getElementById('cmap'), r=sv.getBoundingClientRect();
  const sx=(e.clientX-r.left)/r.width*MV.W, sy=(e.clientY-r.top)/r.height*MV.H, kx=(sx-10)/MV.s+MV.x0, ky=(sy-10)/MV.s+MV.y0;
  const la=X.depotGps.lat-ky/KY, lo=X.depotGps.lon+kx/KX; c.path.push([Math.round(la*1e5)/1e5,Math.round(lo*1e5)/1e5]); affectationAuto(); render(); };
window.cSelect = id => { X.cSel=id; X.cTrace=false; render(); };
window.cTrace = () => { X.cTrace=!X.cTrace; render(); if(X.cTrace) toast('Mode tracé','Cliquez sur la carte pour ajouter les points du circuit, dans l\'ordre du trajet'); };
window.cWide = () => { X.cWide=!X.cWide; render(); };
window.cUndo = () => { const c=circ(X.cSel); if(c&&c.path.length){ c.path.pop(); affectationAuto(); render(); } };
window.cClear = () => { const c=circ(X.cSel); if(c){ c.path=[]; affectationAuto(); render(); toast('Tracé effacé','Les clients affectés automatiquement sont libérés'); } };
window.cPropose = () => { const c=circ(X.cSel); if(!c) return; c.path=proposerTrace(c.zone); affectationAuto(); render(); toast('Tracé proposé',c.path.length+' point(s) à travers les clients libres de la zone · ajustez-le sur la carte'); };
window.cLarg = v => { const c=circ(X.cSel); if(c){ c.larg=+v; affectationAuto(); render(); } };
window.cAuto = () => { const av=libres().length; X.circ.forEach(c=>c.exclus=[]); affectationAuto(); render(); const ap=libres().length; toast('Affectation automatique',(av-ap)+' client(s) rattaché(s) selon leur position GPS'+(ap?' · '+ap+' non détecté(s) : affectez-les à la main':' · tous les clients de zone ont un circuit')); };
window.cAffecter = (cl,id) => { if(!id) return; const c=circ(id); if(!c) return;
  X.circ.forEach(k=>{ k.manuel=(k.manuel||[]).filter(x=>x!==cl); }); c.manuel.push(cl); c.exclus=c.exclus.filter(x=>x!==cl); affectationAuto(); render(); toast('Client affecté',cl+' → '+c.nom+' (affectation manuelle)'); };
window.cRetirer = (cl) => { const c=circDe(cl); if(!c) return; c.manuel=(c.manuel||[]).filter(x=>x!==cl); if(c.exclus.indexOf(cl)<0) c.exclus.push(cl); affectationAuto(); render(); toast('Client retiré du circuit',cl+' · il ne sera plus rattaché automatiquement à ce circuit'); };
window.cSupprimer = id => { const c=circ(id); if(!c) return; X.circ=X.circ.filter(k=>k!==c); if(X.cSel===id) X.cSel=''; affectationAuto(); render(); toast('Circuit supprimé',c.nom); };
function vueCircuits(){
  affectationAuto(); const sel=circ(X.cSel)||X.circ[0]; if(sel) X.cSel=sel.id; const lib=libres(), zsans=X.zones.filter(z=>clientsDe(z.nom).length&&!circuitsDe(z.nom).length);
  const liste=X.zones.filter(z=>circuitsDe(z.nom).length).map(z=>'<div class="mini" style="margin:8px 0 4px;font-weight:700">Zone '+esc(z.nom)+'</div>'
     +circuitsDe(z.nom).map(c=>{ const i=X.circ.indexOf(c); return '<div onclick="cSelect(\''+c.id+'\')" style="cursor:pointer;display:flex;gap:8px;align-items:center;border:1px solid '+(sel&&sel.id===c.id?CC[i%CC.length]:'var(--line)')+';border-left:5px solid '+CC[i%CC.length]+';border-radius:8px;padding:6px 8px;margin-bottom:5px"><div style="flex:1"><b>'+esc(c.nom)+'</b><div class="mini">'+esc(c.id)+' · '+esc(c.jour)+' · '+c.stops.length+' client(s) · '+FQ(Math.round(longTrace(c.path)*10)/10)+' km</div></div></div>'; }).join('')).join('')
     +(zsans.length?'<div class="mini" style="margin-top:8px;color:#B45309">Zones sans circuit : '+zsans.map(z=>esc(z.nom)).join(', ')+'</div>':'');
  const bar=sel?'<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">'+xbtn(X.cTrace?'■ Terminer le tracé':'✎ Tracer sur la carte','cTrace()',X.cTrace?'p':'s',1)+xbtn('↶ Annuler le dernier point','cUndo()','g',1)+xbtn('Effacer le tracé','cClear()','g',1)+xbtn('Proposer un tracé','cPropose()','g',1)+xbtn(X.cWide?'Zoom sur la zone':'Vue d\'ensemble','cWide()','g',1)
     +'<span class="mini" style="margin-left:auto">Largeur du couloir</span>'+xsel([[0.3,'± 0,3 km'],[0.6,'± 0,6 km'],[1,'± 1 km'],[1.5,'± 1,5 km'],[2,'± 2 km'],[3,'± 3 km']],sel.larg,'cLarg(this.value)','100px')+'</div>':'';
  const dehors=sel?sel.path.filter(q=>{ const z=zone(sel.zone); return z&&kmEntre({lat:q[0],lon:q[1]},z)>z.r*1.5; }).length:0;
  const detail=sel?xcard('Circuit · '+esc(sel.nom)+' <span class="mini">'+esc(sel.id)+' · zone '+esc(sel.zone)+' · '+esc(sel.jour)+'</span>',
     (dehors?xnote(dehors+' point(s) du tracé sont loin de la zone « '+esc(sel.zone)+' » : un circuit doit rester dans sa zone de livraison.','w'):'')
     +(sel.stops.length?xtable(['#Ordre','Client','Distance au tracé','Affectation',''],sel.stops.map((cl,i)=>{ const r=projTrace(sel.path,X.gps[cl]), man=(sel.manuel||[]).indexOf(cl)>=0;
        return [i+1,'<b>'+esc(cl)+'</b>',r?FQ(Math.round(r.d*100)/100)+' km':'—',man?xb('Manuelle','w'):xb('Automatique (GPS)','o'),'<button class="ra" title="Retirer du circuit" onclick="cRetirer(\''+q1(cl)+'\')">×</button>']; }),
        '<span>Ordre de passage = ordre le long du tracé · '+sel.stops.length+' client(s) · trajet '+FQ(Math.round(longTrace(sel.path)*10)/10)+' km</span>')
       :'<div class="mini">'+(sel.path.length?'Aucun client dans le couloir du tracé : élargissez-le, modifiez le tracé ou affectez les clients à la main ci-dessous.':'Aucun tracé : cliquez sur « Tracer sur la carte » ou « Proposer un tracé ».')+'</div>')
     +'<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+xbtn('Modifier le circuit','modal(\'circ-form\',\''+sel.id+'\')','s',1)+xbtn('Supprimer le circuit','cSupprimer(\''+sel.id+'\')','d',1)+'</div>','c12'):'';
  const sans=xcard('Clients de zone sans circuit <span class="mini">('+lib.length+')</span>',
     (lib.length?xnote('L\'automatisation n\'a pas détecté ces clients dans le couloir d\'un circuit de leur zone. Affectez-les à la main : seuls les circuits de leur zone sont proposés.','w')
       +xtable(['Client','Zone (automatique)','Circuit le plus proche','Affecter manuellement'],lib.map(cl=>{ const g=X.gps[cl], pp=plusProche(cl), cs=circuitsDe(g.zone);
         return ['<b>'+esc(cl)+'</b><br><span class="mini">'+g.lat.toFixed(4)+', '+g.lon.toFixed(4)+'</span>',esc(g.zone),pp?esc(pp.c.nom)+'<br><span class="mini">à '+FQ(Math.round(pp.d*100)/100)+' km du tracé (couloir ± '+pp.c.larg+' km)</span>':'<span class="mini">aucun circuit dans cette zone</span>',
           cs.length?xsel([['','Choisir un circuit…']].concat(cs.map(c=>[c.id,c.nom])),'','cAffecter(\''+q1(cl)+'\',this.value)','230px'):xbtn('Créer un circuit',"modal('circ-new','"+q1(g.zone)+"')",'s',1)]; }))
       :'<div class="mini">Tous les clients localisés dans une zone sont affectés à un circuit.</div>')
     +'<div style="margin-top:10px">'+xbtn('Relancer l\'affectation automatique','cAuto()','p',1)+' <span class="mini">Toujours disponible : recalcule les clients d\'après leur position GPS et le tracé des circuits.</span></div>','c12');
  return xgrid(xkpi('Circuits',X.circ.length,'','chacun rattaché à une zone')+xkpi('Clients affectés',Object.keys(X.gps).filter(c=>circDe(c)).length,'','automatique ou manuel')
      +xkpi('Clients sans circuit',lib.length,'',lib.length?'à affecter':'tous affectés')+xkpi('Zones sans circuit',zsans.length,'',zsans.length?'à couvrir':'toutes couvertes')
      +xcard('Circuits par zone',liste||'<div class="mini">Aucun circuit.</div>','c4')
      +xcard('Tracé du circuit sur la carte',bar+carteCirc(sel)+'<div class="mini" style="margin-top:6px">□ dépôt · ● client coloré selon son circuit · ○ rouge : client de zone sans circuit · couloir translucide : largeur d\'affectation automatique. Carte schématique à l\'échelle.</div>','c8')
      +detail+sans); }

xmodal('circ-new',zn=>({s:'m',t:'Nouveau circuit de livraison',b:
   '<div class="frow fr2">'+fld('Nom du circuit',zn?'Circuit '+zn:'',{req:1,k:'cn',ph:'Circuit Sud'})
   +'<div class="f"><label>Zone de livraison <span class="req">*</span></label><select data-k="cz">'+X.zones.map(z=>'<option'+(z.nom===zn?' selected':'')+'>'+esc(z.nom)+'</option>').join('')+'</select></div></div>'
   +'<div class="frow fr2">'+fld('Jours de passage',zn&&zone(zn)?zone(zn).jours:'',{k:'cj',ph:'Lundi, jeudi'})+'<div class="f"><label>Largeur du couloir d\'affectation</label><select data-k="cl"><option value="0.6">± 0,6 km</option><option value="1" selected>± 1 km</option><option value="1.5">± 1,5 km</option><option value="2">± 2 km</option></select></div></div>'
   +xnote('Un circuit appartient à une zone. Un premier tracé est proposé à travers les clients libres de la zone ; vous le dessinez ensuite sur la carte et les clients sont affectés automatiquement selon leur position GPS.','i'),
   f:xpied(1,'creerCircuit()','Créer le circuit')}));
window.creerCircuit = function(){
  const nom=rd('cn'), zn=rd('cz'), z=zone(zn);
  if(!nom){ toast('Nom obligatoire','Indiquez le nom du circuit','err'); return; }
  if(!z){ toast('Zone obligatoire','Un circuit doit appartenir à une zone de livraison','err'); return; }
  const id='CIR-'+zn.replace(/[^A-Za-z0-9]/g,'').slice(0,4).toUpperCase()+(X.circ.length+1);
  X.circ.push({id:id,nom:nom,zone:zn,jour:rd('cj')||z.jours||'À définir',larg:+rd('cl')||1,path:proposerTrace(zn),manuel:[],exclus:[],stops:[]});
  affectationAuto(); X.cSel=id; X.cTrace=false; closeModal(); X.tab.zc=1; go('/logistique/zones');
  toast('Circuit créé',nom+' · zone '+zn+' · '+circ(id).stops.length+' client(s) affecté(s) automatiquement');
};
xmodal('circ-form',id=>{ const c=circ(id)||{nom:'',jour:'',larg:1};
  return {s:'m',t:'Circuit · '+c.nom,b:'<div class="frow fr2">'+fld('Nom du circuit',c.nom,{req:1,k:'cn'})+fld('Zone de livraison',c.zone,{k:'cz',ro:1})+'</div>'
   +'<div class="frow fr2">'+fld('Jours de passage',c.jour,{k:'cj',ph:'Lundi, jeudi'})+'<div class="f"><label>Largeur du couloir</label><select data-k="cl">'+[0.3,0.6,1,1.5,2,3].map(v=>'<option value="'+v+'"'+(v===c.larg?' selected':'')+'>± '+String(v).replace('.',',')+' km</option>').join('')+'</select></div></div>',
   f:xpied(1,'enregistrerCircuit(\''+id+'\')','Enregistrer')}; });
window.enregistrerCircuit = function(id){ const c=circ(id), nom=rd('cn'); if(!c) return; if(!nom){ toast('Nom obligatoire','Indiquez le nom du circuit','err'); return; }
  c.nom=nom; c.jour=rd('cj')||c.jour; c.larg=+rd('cl')||c.larg; affectationAuto(); closeModal(); render(); toast('Circuit modifié',nom); };
/* les changements de zone ou de position GPS reclassent automatiquement les clients */
['enregistrerGps','enregistrerZone','supprimerZone','affecterHorsZone'].forEach(n=>{ const o=window[n]; if(!o) return; window[n]=function(){ const r=o.apply(this,arguments); affectationAuto(); render(); return r; }; });

/* Circuits de démonstration : un par zone, tracé sur carte */
X.circ = [
  {id:'CIR-ANA',nom:'Circuit Analakely centre',zone:'Analakely',jour:'Lundi, jeudi',larg:0.6,path:[[-18.9100,47.5250],[-18.9085,47.5195],[-18.9125,47.5195],[-18.9140,47.5220],[-18.9185,47.5290]]},
  {id:'CIR-ISO',nom:'Circuit Isotry – Mahamasina',zone:'Isotry',jour:'Lundi, jeudi',larg:0.6,path:[[-18.9240,47.5130],[-18.9230,47.5160],[-18.9330,47.5200],[-18.9270,47.5330]]},
  {id:'CIR-67H',nom:'Circuit 67 Ha',zone:'67 Ha',jour:'Mercredi',larg:0.6,path:[[-18.9060,47.5110],[-18.9090,47.5070]]},
  {id:'CIR-BEH',nom:'Circuit Behoririka',zone:'Behoririka',jour:'Mercredi',larg:0.6,path:[[-18.9020,47.5230],[-18.9040,47.5260]]},
  {id:'CIR-ANK',nom:'Circuit Ankorondrano – Alarobia',zone:'Ankorondrano',jour:'Mardi, vendredi',larg:0.6,path:[[-18.8810,47.5300],[-18.8800,47.5280],[-18.8730,47.5340]]},
  {id:'CIR-AMB',nom:'Circuit Ambohimanarina',zone:'Ambohimanarina',jour:'Mardi, vendredi',larg:0.6,path:[[-18.8740,47.5190],[-18.8700,47.5160]]},
  {id:'CIR-IVA',nom:'Circuit Ivato',zone:'Ivato',jour:'Mardi, vendredi',larg:0.6,path:[[-18.7990,47.4800],[-18.7980,47.4790]]},
  {id:'CIR-ITA',nom:'Circuit Itaosy',zone:'Itaosy',jour:'Samedi',larg:0.6,path:[[-18.9500,47.4700],[-18.9540,47.4680]]}
].map(c=>Object.assign({manuel:[],exclus:[],stops:[]},c));
X.cSel='CIR-ANA'; X.cTrace=false;
affectationAuto();

/* Zones et circuits : un seul écran à deux onglets */
{ const zS=SCR['/logistique/zones'], zR=zS.r, zA=zS.acts; delete SCR['/logistique/circuits'];
  zS.t='Zones et circuits de livraison'; zS.bc=['Logistique','Zones et circuits'];
  zS.r=function(){ affectationAuto(); const t=xt('zc'); return xtabs('zc',['Zones ('+X.zones.length+')','Circuits ('+X.circ.length+')'])+'<div style="margin-top:12px">'+(t===0?zR.apply(this,arguments):vueCircuits())+'</div>'; };
  zS.acts=()=>(xt('zc')===1?xbtn('Nouveau circuit',"modal('circ-new','')",'p'):(zA?zA():'')); }
})();
