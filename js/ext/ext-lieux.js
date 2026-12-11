/* ══════════════════════════════════════════════════════════════════
   CLIENTS — LIEUX DE LIVRAISON MULTIPLES AVEC POSITION GPS
   • Chaque client peut avoir plusieurs lieux de livraison, chacun avec sa position GPS
     (saisie manuelle modifiable à tout moment, ou captage smartphone).
   • Le lieu par défaut alimente la position historique du client (X.gps[client]) ;
     les autres lieux deviennent des points de livraison « CLIENT — Lieu » :
     zones, circuits et planning les traitent comme des arrêts à part entière.
   Données fictives.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ok = (t,d) => toast(t,d||'','ok'), ko = (t,d) => toast(t,d||'','err');
const keyOf = (c,l) => c.n+' — '+l.nom;
const cli = code => CLIENTS().find(x=>x.c===code);
const zd = (la,lo) => (typeof W.zoneDe==='function'?W.zoneDe(la,lo):'—');
const okPos = (la,lo) => !isNaN(la)&&!isNaN(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180;
let UID=100;

/* ── Données : le lieu principal reprend la position existante du client ── */
const LX = X.lieux = {};
X.lkeys = {};
CLIENTS().forEach(c=>{ const g=X.gps[c.n]; LX[c.c]=g?[{id:++UID,nom:'Principal',adresse:'Adresse du client',contact:'',tel:c.tel||'',lat:g.lat,lon:g.lon,defaut:true,actif:true,src:'Manuelle'}]:[]; });
const seed = (code,l) => { if(LX[code]) LX[code].push(Object.assign({id:++UID,actif:true,defaut:false,src:'Manuelle',contact:'',tel:''},l)); };
seed('CLI-000142',{nom:'Entrepôt Isotry',adresse:'Isotry, Antananarivo',lat:-18.9238,lon:47.5165,contact:'Hery Rabe',tel:'034 12 000 11'});
seed('CLI-000142',{nom:'Annexe 67 Ha',adresse:'67 Ha, Antananarivo',lat:-18.9090,lon:47.5072,contact:'Lalao',tel:'034 12 000 22',src:'Smartphone'});
seed('CLI-000205',{nom:'Terrasse Ivandry',adresse:'Ivandry, Antananarivo',lat:-18.8660,lon:47.5290,contact:'Chef Tahina',tel:'034 88 000 33'});

/* ── Synchronisation avec les positions utilisées par la logistique ── */
function utilise(key){ try{ return !!X.ds&&JSON.stringify([X.ds.cmds,X.ds.routes,X.ds.pool]).includes(JSON.stringify(key).slice(1,-1)); }catch(e){ return false; } }
function sync(c){
  const L=LX[c.c]||[], act=L.filter(l=>l.actif!==false);
  const d=act.find(l=>l.defaut)||act[0]; L.forEach(l=>{ l.defaut=(l===d); });
  (X.lkeys[c.c]||[]).forEach(k=>{ delete X.gps[k]; });
  X.lkeys[c.c]=[];
  if(d) X.gps[c.n]=Object.assign(X.gps[c.n]||{},{lat:d.lat,lon:d.lon,zone:zd(d.lat,d.lon)});
  act.filter(l=>l!==d).forEach(l=>{ const k=keyOf(c,l); X.gps[k]={lat:l.lat,lon:l.lon,zone:zd(l.lat,l.lon)}; X.lkeys[c.c].push(k); });
  if(X.circ) X.circ.forEach(ci=>{ ci.stops=ci.stops.filter(s=>X.gps[s]); });
  if(typeof W.affectationAuto==='function') W.affectationAuto();
}
CLIENTS().forEach(c=>{ if((LX[c.c]||[]).length>1) sync(c); });
W.lieuxTxt = c => { const L=(LX[c.c]||[]).filter(l=>l.actif!==false), d=L.find(l=>l.defaut);
  return L.length?'<b>'+L.length+'</b> lieu'+(L.length>1?'x':'')+' · <span class="mini">'+esc(d?d.nom:'')+' '+(d?d.lat.toFixed(4)+', '+d.lon.toFixed(4):'')+'</span>':'<span class="mini">non renseigné</span>'; };

/* ── Gestionnaire de lieux (remplace « Localiser ») ── */
X.lx = {c:'', add:{nom:'',adresse:'',contact:'',tel:'',lat:'',lon:''}};
const inp = (v,fn,w,ex) => '<input value="'+esc(v)+'" style="width:'+w+';'+(ex||'')+'" onchange="'+fn+'">';
xmodal('lieux-client',code=>{ const c=cli(code||X.lx.c); X.lx.c=c.c; const L=LX[c.c], A=X.lx.add;
  const rows=L.map(l=>'<tr style="'+(l.actif===false?'opacity:.5':'')+'"><td><b>'+esc(l.nom)+'</b>'+(l.defaut?' '+xb('Par défaut','o'):'')+'</td>'
    +'<td>'+inp(l.adresse,"lxF("+l.id+",'adresse',this.value)",'150px')+'</td><td>'+inp(l.contact||'',"lxF("+l.id+",'contact',this.value)",'100px')+'</td>'
    +'<td>'+inp(l.lat,"lxF("+l.id+",'lat',this.value)",'86px','text-align:right')+'</td><td>'+inp(l.lon,"lxF("+l.id+",'lon',this.value)",'86px','text-align:right')+'</td>'
    +'<td class="mini">'+esc(zd(l.lat,l.lon))+'<br>'+esc(l.src||'Manuelle')+'</td>'
    +'<td style="white-space:nowrap"><button class="b b-s b-sm" title="Capter la position depuis le smartphone" onclick="lxCapt('+l.id+')">Capter</button> '
    +(l.defaut?'':'<button class="b b-s b-sm" onclick="lxDef('+l.id+')">Par défaut</button> ')
    +'<button class="b b-s b-sm" onclick="lxAct('+l.id+')">'+(l.actif===false?'Activer':'Désactiver')+'</button> <button class="b b-s b-sm" onclick="lxDel('+l.id+')">Supprimer</button></td></tr>').join('');
  return {s:'l',t:'Lieux de livraison · '+c.n,b:
   '<div class="note note-i" style="margin-bottom:12px"><div>Un client peut avoir plusieurs lieux de livraison, chacun avec sa position GPS. La position se saisit ou se corrige à la main (latitude/longitude) ; la zone de livraison est déduite automatiquement. Le lieu par défaut est utilisé pour les commandes sans lieu précisé ; les autres sont planifiés comme des arrêts distincts « '+esc(c.n)+' — lieu ».</div></div>'
   +'<div class="tw"><table><thead><tr><th>Lieu</th><th>Adresse</th><th>Contact</th><th class="r">Latitude</th><th class="r">Longitude</th><th>Zone · saisie</th><th></th></tr></thead><tbody>'
   +(rows||'<tr><td colspan="7" style="text-align:center;padding:18px;color:var(--ink-3)">Aucun lieu de livraison</td></tr>')+'</tbody></table></div>'
   +'<div style="margin-top:14px;font-weight:700;border-bottom:1px solid var(--line);padding-bottom:4px">Ajouter un lieu de livraison</div>'
   +'<div class="frow fr2" style="margin-top:8px">'+fld('Nom du lieu',A.nom,{req:1,k:'lxn',ph:'Ex. Entrepôt Ankorondrano'})+fld('Adresse',A.adresse,{k:'lxa'})+fld('Personne à contacter',A.contact,{k:'lxc'})+fld('Téléphone',A.tel,{k:'lxt'})
   +fld('Latitude',A.lat,{req:1,k:'lxla',ph:'-18.9137'})+fld('Longitude',A.lon,{req:1,k:'lxlo',ph:'47.5216'})+'</div>'
   +'<div style="display:flex;gap:8px;margin-top:6px"><button class="b b-s" onclick="lxCaptAdd()">Capter depuis le smartphone</button><button class="b b-p" onclick="lxAdd()">Ajouter le lieu</button></div>',
   f:'<button class="b b-s" onclick="closeModal();render()">Fermer</button>'}; });
const L_ = id => { const c=cli(X.lx.c), l=LX[c.c].find(x=>x.id===id); return {c:c,l:l}; };
const refresh = () => { render(); renderOverlay(); };
W.lxF=(id,k,v)=>{ const o=L_(id), l=o.l;
  if(k==='lat'||k==='lon'){ const n=NUM(v), la=k==='lat'?n:l.lat, lo=k==='lon'?n:l.lon; if(!okPos(la,lo)){ ko('Coordonnées invalides','Latitude entre −90 et 90, longitude entre −180 et 180.'); return renderOverlay(); }
    l[k]=n; l.src='Manuelle'; sync(o.c); refresh(); ok('Position modifiée',o.c.n+' · '+l.nom+' · zone '+zd(l.lat,l.lon)); }
  else { l[k]=v; } };
W.lxCapt=id=>{ const o=L_(id), l=o.l; l.lat=+(-18.9137+Math.random()*0.02).toFixed(4); l.lon=+(47.5216+Math.random()*0.02).toFixed(4); l.src='Smartphone'; sync(o.c); refresh(); ok('Position captée',l.lat+', '+l.lon); };
function lxLire(){ const A=X.lx.add, g=k=>{const e=document.querySelector('#overlay [data-k='+k+']');return e?e.value.trim():'';}; A.nom=g('lxn'); A.adresse=g('lxa'); A.contact=g('lxc'); A.tel=g('lxt'); A.lat=g('lxla'); A.lon=g('lxlo'); }
W.lxCaptAdd=()=>{ lxLire(); const A=X.lx.add; A.lat=(-18.9137+Math.random()*0.02).toFixed(4); A.lon=(47.5216+Math.random()*0.02).toFixed(4); A.src='Smartphone'; renderOverlay(); };
W.lxAdd=()=>{ lxLire(); const A=X.lx.add, c=cli(X.lx.c), la=NUM(A.lat), lo=NUM(A.lon);
  if(!A.nom) return ko('Nom du lieu obligatoire');
  if(!okPos(la,lo)) return ko('Coordonnées invalides','Latitude entre −90 et 90, longitude entre −180 et 180.');
  if(LX[c.c].some(l=>l.nom.toLowerCase()===A.nom.toLowerCase())) return ko('Lieu déjà existant',A.nom);
  LX[c.c].push({id:++UID,nom:A.nom,adresse:A.adresse,contact:A.contact,tel:A.tel,lat:la,lon:lo,defaut:!LX[c.c].some(l=>l.actif!==false),actif:true,src:A.src||'Manuelle'});
  X.lx.add={nom:'',adresse:'',contact:'',tel:'',lat:'',lon:''}; sync(c); refresh(); ok('Lieu ajouté',c.n+' · '+A.nom+' · zone '+zd(la,lo)); };
W.lxDef=id=>{ const o=L_(id); if(o.l.actif===false) return ko('Lieu désactivé','Activez-le avant de le définir par défaut.');
  if(utilise(keyOf(o.c,o.l))) return ko('Lieu utilisé par une livraison planifiée','Modifiez d\'abord le planning avant de changer le lieu par défaut.');
  LX[o.c.c].forEach(l=>l.defaut=(l===o.l)); sync(o.c); refresh(); ok('Lieu par défaut',o.l.nom); };
W.lxAct=id=>{ const o=L_(id), l=o.l; if(l.actif!==false){ if(!l.defaut&&utilise(keyOf(o.c,l))) return ko('Lieu utilisé par une livraison planifiée','Désactivation impossible tant qu\'il est planifié.');
    if(l.defaut&&LX[o.c.c].filter(x=>x.actif!==false).length<2) return ko('Dernier lieu actif','Gardez au moins un lieu actif.'); }
  l.actif=l.actif===false; sync(o.c); refresh(); ok(l.actif?'Lieu activé':'Lieu désactivé',l.nom); };
W.lxDel=id=>{ const o=L_(id), l=o.l;
  if(!l.defaut&&utilise(keyOf(o.c,l))) return ko('Lieu utilisé par une livraison planifiée','Suppression impossible.');
  if(l.defaut&&LX[o.c.c].filter(x=>x.actif!==false).length<2) return ko('Dernier lieu actif','Un client localisé garde au moins un lieu de livraison.');
  LX[o.c.c]=LX[o.c.c].filter(x=>x!==l); sync(o.c); refresh(); ok('Lieu supprimé',l.nom); };
})();

/* ══ DOCUMENTS DE VENTE — LIEU DE LIVRAISON ══
   À la création, le lieu de livraison par défaut du client est repris ; il peut être changé
   (sélection parmi les lieux actifs du client) tant que le document n'est ni transformé ni réglé. */
(function(){
const LX = X.lieux, W = window;
const actifs = code => (LX[code]||[]).filter(l=>l.actif!==false);
const defLieu = code => { const a=actifs(code); return a.find(l=>l.defaut)||a[0]||null; };
const lib = l => l.nom+' — '+l.adresse;
const trouve = v => { v=sansAccent(String(v||'')).toLowerCase().trim(); return v.length<3?null:CLIENTS().find(c=>sansAccent(c.c+' '+c.n).toLowerCase().indexOf(v)>=0); };
/* création : liste des lieux du client saisi, lieu par défaut présélectionné */
W.lxNdMaj = v => { const s=document.getElementById('nd-lieu'), h=document.getElementById('nd-lieu-h'); if(!s) return; const c=trouve(v), a=c?actifs(c.c):[], d=c&&defLieu(c.c);
  s.innerHTML='<option value="">Lieu par défaut du client (automatique)</option>'+a.map(l=>'<option value="'+esc(l.nom)+'">'+esc(lib(l))+(d&&l===d?' · par défaut':'')+'</option>').join('');
  if(h) h.textContent=!c?'Choisissez un client : son lieu de livraison par défaut est repris automatiquement.':d?'Par défaut : '+lib(d):'Ce client n\'a pas encore de lieu de livraison (Tiers › Clients › Lieux et GPS).'; };
W.lxNdOk = () => { const s=document.getElementById('nd-lieu'), cl=document.querySelector('#overlay input[oninput^="lxNdMaj"]'), cc=trouve(cl&&cl.value), d=cc&&defLieu(cc.c);
  const nom=s&&s.value?s.value:(d?d.nom:''); if(nom) toast('Lieu de livraison',nom+(s&&s.value?'':' (par défaut)'),'ok'); };
/* document : champ « Lieu de livraison » dans l'en-tête des pièces de vente */
const base = SCR['/document']; if(!base) return;
const rO = base.r;
base.r = function(){
  let h=rO.apply(this,arguments); const d=docCourant();
  if(estAchat(d)||d.ty==='FRV'||!d.tc) return h;
  const a=actifs(d.tc), df=defLieu(d.tc), cur=d.lieu&&a.find(l=>l.nom===d.lieu)||df, modif=d.e!==3&&d.e!==6;
  const champ='<div class="frow fr2"><div class="f"><label>Lieu de livraison</label>'+(!a.length
      ?'<input value="Aucun lieu renseigné" readonly><span class="hint">Ajoutez un lieu dans Tiers › Clients › Lieux et GPS.</span>'
      :modif?'<select onchange="lxDoc(\''+d.n+'\',this.value)">'+a.map(l=>'<option value="'+esc(l.nom)+'"'+(cur&&l===cur?' selected':'')+'>'+esc(lib(l))+(l===df?' · par défaut':'')+'</option>').join('')+'</select>'
         +'<span class="hint">'+(cur===df?'Lieu par défaut du client':'Lieu choisi (le défaut est « '+esc(df.nom)+' »)')+' · position GPS '+cur.lat.toFixed(4)+', '+cur.lon.toFixed(4)+'</span>'
      :'<input value="'+esc(lib(cur))+'" readonly><span class="hint">Document non modifiable.</span>')+'</div>'
    +'<div class="f"><label>Contact sur place</label><input value="'+esc(cur&&cur.contact?cur.contact+(cur.tel?' · '+cur.tel:''):'—')+'" readonly></div></div>';
  return h.replace('<div class="frow fr3"><div class="f"><label>Site</label>',champ+'<div class="frow fr3"><div class="f"><label>Site</label>'); };
W.lxDoc = (n,nom) => { const d=DB.docs.find(x=>x.n===n); if(!d) return; d.lieu=nom; render(); toast('Lieu de livraison modifié',n+' · '+nom,'ok'); };
})();
