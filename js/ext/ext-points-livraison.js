/* ══════════════════════════════════════════════════════════════════
   VENTES › TOURNÉE › POINTS DE LIVRAISON PAR CARTE DE FIDÉLITÉ
   • Scan de la carte (douchette : saisie + Entrée) ou saisie manuelle du numéro ; « Simuler un scan » pour la démonstration.
   • Client identifié par la carte (X.fid2.cartes, ext-fidelite.js) : fiche (contact, encours). Les points de fidélité ne sont pas
     affichés ici : leur consultation est une fonction distincte, sans connexion, sur le portail (portail-client, js/fidelite.js).
   • Points de livraison du client (X.lieux, ext-lieux.js) : liste et carte schématique synchronisées
     (marqueurs cliquables, zoom), détail du point (adresse, contact, téléphone, GPS, zone).
   • Utilisation du point sélectionné, selon les fonctionnalités existantes :
       – nouvelle commande client (nouveauDocVente BCV) avec ce lieu de livraison ;
       – pièce de vente en cours du client : lieu de livraison remplacé (lxDoc, ext-lieux.js) ;
       – arrêt ajouté à une tournée modifiable (TRN_API.ajouterArret, ext-tournees.js).
   Données : X.pl = {num, code, sel, z, scans:[]}. Aucune donnée existante n'est remplacée ; les clients
   localisés reçoivent une carte au format du programme (préfixe-numéro) s'ils n'en ont pas, pour la démonstration.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const P = X.fid2; if(!P || !X.lieux) return;
const R = '/ventes/points-livraison';
const PL = X.pl = X.pl || {num:'', code:'', sel:null, z:1, scans:[]};
const cli = code => CLIENTS().find(c=>c.c===code);
const lieux = code => (X.lieux[code]||[]);
const lieuDe = id => { const c=cli(PL.code); return c ? lieux(c.c).find(l=>l.id===id) : null; };
const cleGps = (c,l) => l.defaut ? c.n : c.n+' — '+l.nom;            /* clé des positions logistiques (ext-lieux.js) */
const jsq = s => esc(s).replace(/'/g,"\\'");
const norm = s => String(s||'').toUpperCase().replace(/\s+/g,'');
const chiffres = s => norm(s).replace(/\D/g,'');
const okSite = s => !W.SITES || W.SITES.ok(s);

/* cartes de démonstration : clients localisés sans carte, numéro au format du programme */
CLIENTS().forEach(c=>{ if(lieux(c.c).length && !P.cartes[c.c]) P.cartes[c.c]=(P.cartePrefix||'FID')+'-'+String(c.c).replace(/\D/g,'').padStart(6,'0'); });
/* numéro exact, ou partie numérique (au moins 4 chiffres) d'un numéro de carte */
const clientDeCarte = num => { const n=norm(num), d=chiffres(num);
  return Object.keys(P.cartes).find(k=>norm(P.cartes[k])===n) || (d.length>=4 ? Object.keys(P.cartes).find(k=>chiffres(P.cartes[k])===d) : undefined); };

/* ── Actions ── */
W.plScan = v => { const num=String(v||'').trim(); if(!num) return toast('Numéro de carte vide','Scannez la carte ou saisissez son numéro','err');
  const code=clientDeCarte(num), c=code&&cli(code);
  if(!c){ PL.num=num; PL.code=''; PL.sel=null; render(); return toast('Carte inconnue', num+' ne correspond à aucune carte de fidélité attribuée','err'); }
  PL.num=P.cartes[code]; PL.code=code; PL.z=1; const L=lieux(code).filter(l=>l.actif!==false); PL.sel=(L.find(l=>l.defaut)||L[0]||{}).id||null;
  PL.scans=[{num:PL.num, c:c.n, h:new Date().toTimeString().slice(0,5)}].concat(PL.scans.filter(s=>s.num!==PL.num)).slice(0,5);
  render(); toast('Client identifié', c.n+' · '+L.length+' point(s) de livraison actif(s)');
  setTimeout(()=>{ const i=document.getElementById('pl-carte'); if(i){ i.value=''; i.focus(); } },0); };
W.plSimuler = () => { const K=Object.keys(P.cartes).filter(k=>cli(k)); if(!K.length) return toast('Aucune carte attribuée','Attribuez des cartes dans Ventes › Fidélité client','err');
  plScan(P.cartes[K[(K.indexOf(PL.code)+1)%K.length]]); };
W.plSel = id => { PL.sel=id; render(); };
W.plZoom = d => { PL.z = d===0 ? 1 : Math.max(1, Math.min(6, PL.z*(d>0?1.6:1/1.6))); render(); };
W.plVider = () => { PL.num=''; PL.code=''; PL.sel=null; render(); };
W.plLieux = () => { if(PL.code) modal('lieux-client', PL.code); };
/* utilisation du point sélectionné */
W.plCommande = () => { const c=cli(PL.code), l=lieuDe(PL.sel); if(!c||!l) return;
  if(!can('DOCUMENTS_VENTE_GESTION')) return toast('Droit insuffisant','La création d\'une commande demande le droit de gestion des documents de vente','err');
  const avant=DB.docs.length; closeModal(); nouveauDocVente('BCV', c.n); const d=DB.docs.length>avant ? DB.docs[0] : null;
  if(d){ d.lieu=l.nom; render(); toast('Commande client créée', d.n+' · '+c.n+' · lieu de livraison : '+l.nom,'ok'); } };
W.plAffecter = () => { const l=lieuDe(PL.sel), s=document.getElementById('pl-doc'); if(!l||!s||!s.value) return toast('Aucune pièce choisie','Choisissez la pièce de vente','err');
  closeModal(); lxDoc(s.value, l.nom); };
W.plTournee = () => { const c=cli(PL.code), l=lieuDe(PL.sel), s=document.getElementById('pl-trn'); if(!c||!l||!s||!s.value) return toast('Aucune tournée choisie','Choisissez la tournée','err');
  if(!(X.gps||{})[cleGps(c,l)]) return toast('Point sans position','Ce lieu n\'a pas de position GPS active','err');
  if(W.TRN_API.ajouterArret(s.value, cleGps(c,l))){ closeModal(); render(); toast('Arrêt ajouté', s.value+' · '+cleGps(c,l)+' · la tournée sera soumise au Manager','ok'); } };
const piecesEnCours = code => (DB.docs||[]).filter(d=>d.tc===code && ['DV','BCV','BLV','FV'].indexOf(d.ty)>=0 && d.e!==3 && d.e!==6);
const tourneesModif = () => ((W.TRN_API&&W.TRN_API.T)||[]).filter(t=>t.st==='Préparée' && ['soumise','annulee'].indexOf(t.wf)<0 && !(t.type==='Livraison'&&t.mode==='circuit') && okSite(t.site));
xmodal('pl-utiliser', () => { const c=cli(PL.code), l=lieuDe(PL.sel); if(!c||!l) return {s:'s',t:'Point de livraison',b:'Aucun point sélectionné.',f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'};
  const D=piecesEnCours(c.c), T=tourneesModif();
  const bloc=(t,h)=>'<div style="border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:10px"><b>'+t+'</b><div style="margin-top:8px">'+h+'</div></div>';
  return {s:'m', t:'Utiliser le point « '+esc(l.nom)+' »', b:'<div class="mini" style="margin-bottom:10px">'+esc(c.n)+' · '+esc(l.adresse||'')+(l.contact?' · '+esc(l.contact):'')+'</div>'
    +bloc('Nouvelle commande client', '<div class="mini" style="margin-bottom:8px">Commande créée en brouillon pour '+esc(c.n)+', livrée à ce lieu.</div>'+xbtn('Créer la commande','plCommande()','p'))
    +bloc('Pièce de vente en cours ('+D.length+')', D.length?'<div style="display:flex;gap:8px;align-items:center"><select id="pl-doc" style="flex:1">'+D.map(d=>'<option value="'+esc(d.n)+'">'+esc(d.n+' · '+(d.tyl||d.ty)+' · '+F(d.ttc||0)+' Ar'+(d.lieu?' · lieu actuel : '+d.lieu:''))+'</option>').join('')+'</select>'+xbtn('Affecter le lieu','plAffecter()','s')+'</div>':'<div class="mini">Aucune pièce modifiable pour ce client.</div>')
    +bloc('Tournée ('+T.length+' modifiable(s))', T.length?'<div style="display:flex;gap:8px;align-items:center"><select id="pl-trn" style="flex:1">'+T.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.id+' · '+t.type+' · '+t.com+' · '+t.date+' · '+W.TRN_API.etat(t)[0])+'</option>').join('')+'</select>'+xbtn('Ajouter l\'arrêt','plTournee()','s')+'</div>':'<div class="mini">Aucune tournée en préparation (brouillon, validée, rejetée ou modifiée) sur vos sites.</div>'),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });

/* ── Carte schématique des points du client ── */
function carte(c){ const L=lieux(c.c), D=X.depotGps, Wd=620, H=360, kx=105, ky=111;
  if(!L.length) return '<div class="empty" style="padding:22px"><h4>Aucun point de livraison</h4><p>Ajoutez un lieu avec sa position GPS (Gérer les lieux et GPS).</p></div>';
  const ref=D||L[0], Pj=(la,lo)=>[(lo-ref.lon)*kx,-(la-ref.lat)*ky], pts=L.map(l=>Pj(l.lat,l.lon)).concat(D?[Pj(D.lat,D.lon)]:[]);
  const x0=Math.min(...pts.map(p=>p[0])), x1=Math.max(...pts.map(p=>p[0])), y0=Math.min(...pts.map(p=>p[1])), y1=Math.max(...pts.map(p=>p[1]));
  const sl=lieuDe(PL.sel), cx=sl&&PL.z>1?Pj(sl.lat,sl.lon)[0]:(x0+x1)/2, cy=sl&&PL.z>1?Pj(sl.lat,sl.lon)[1]:(y0+y1)/2;
  const span=Math.max(x1-x0, (y1-y0)*Wd/H, 1)/PL.z, s=(Wd-80)/span, Tr=p=>[Wd/2+(p[0]-cx)*s, H/2+(p[1]-cy)*s];
  let g='<rect width="'+Wd+'" height="'+H+'" rx="8" fill="var(--surface-3)" opacity=".6"/>';
  (X.zones||[]).forEach(z=>{ const p=Tr(Pj(z.lat,z.lon)); g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(z.r*s).toFixed(1)+'" fill="var(--info)" fill-opacity=".05" stroke="var(--info)" stroke-opacity=".3"/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]-z.r*s+12).toFixed(1)+'" text-anchor="middle" font-size="10" fill="var(--ink-2)" opacity=".7">'+esc(z.nom)+'</text>'; });
  if(D){ const d=Tr(Pj(D.lat,D.lon)); g+='<rect x="'+(d[0]-6).toFixed(1)+'" y="'+(d[1]-6).toFixed(1)+'" width="12" height="12" fill="#fff" stroke="var(--ink)" stroke-width="2"><title>Dépôt</title></rect>'; }
  L.forEach((l,i)=>{ const p=Tr(Pj(l.lat,l.lon)), on=l.id===PL.sel, inact=l.actif===false, col=inact?'#9AA0AE':l.defaut?'var(--ok)':'var(--accent)', r=on?11:8;
    g+='<g style="cursor:pointer" onclick="plSel('+l.id+')" role="button" aria-label="'+esc(l.nom)+'"><path d="M'+p[0].toFixed(1)+' '+p[1].toFixed(1)+' l-'+r+' -'+(on?18:14)+' a'+r+' '+r+' 0 1 1 '+(2*r)+' 0 z" fill="'+col+'" stroke="#fff" stroke-width="'+(on?2.5:1.5)+'"/>'
      +'<text x="'+p[0].toFixed(1)+'" y="'+(p[1]-(on?20:15)).toFixed(1)+'" text-anchor="middle" font-size="'+(on?11:9)+'" font-weight="700" fill="#fff">'+(i+1)+'</text>'
      +(on?'<text x="'+(p[0]+16).toFixed(1)+'" y="'+(p[1]-18).toFixed(1)+'" font-size="12" font-weight="700" fill="var(--ink)">'+esc(l.nom)+'</text>':'')+'<title>'+esc(l.nom+' · '+(l.adresse||''))+'</title></g>'; });
  return '<div style="position:relative"><svg viewBox="0 0 '+Wd+' '+H+'" style="width:100%;height:auto">'+g+'</svg>'
    +'<div style="position:absolute;top:8px;right:8px;display:flex;flex-direction:column;gap:4px">'+['+','−','⤢'].map((t,k)=>'<button class="b b-s b-sm" title="'+['Zoom avant','Zoom arrière','Vue d\'ensemble'][k]+'" onclick="plZoom('+[1,-1,0][k]+')">'+t+'</button>').join('')+'</div></div>'
    +'<div class="mini" style="margin-top:6px">● vert : lieu par défaut · ● bleu : autre lieu · ● gris : inactif · □ dépôt · cliquez un marqueur pour le sélectionner · carte schématique à l\'échelle, sans fond de plan.</div>'; }

/* ── Écran ── */
xscr(R,'Points de livraison',['Ventes','Tournée','Points de livraison'],'TIERS_CONSULTATION',()=>{
  const c=PL.code?cli(PL.code):null, L=c?lieux(c.c):[], sl=lieuDe(PL.sel);
  const scan=xcard('Carte de fidélité', '<div class="f"><label>Scanner ou saisir le numéro de carte</label><div style="display:flex;gap:8px">'
      +'<input id="pl-carte" autofocus placeholder="'+esc((P.cartePrefix||'FID')+'-000142')+'" style="flex:1;font-size:15px" onkeydown="if(event.key===\'Enter\'){event.preventDefault();plScan(this.value)}">'
      +xbtn('Rechercher',"plScan(document.getElementById('pl-carte').value)",'p')+'</div><span class="hint">Douchette : le scan saisit le numéro et valide automatiquement.</span></div>'
      +'<div style="display:flex;gap:8px;margin-top:10px">'+xbtn('Simuler un scan','plSimuler()','s')+(c?xbtn('Nouveau client','plVider()','s'):'')+'</div>'
      +(PL.num&&!c?xnote('Carte <b>'+esc(PL.num)+'</b> inconnue : vérifiez le numéro ou attribuez la carte dans Ventes › Fidélité client.','w'):'')
      +(PL.scans.length?'<div style="margin-top:12px"><b class="mini">Derniers scans</b>'+PL.scans.map(s=>'<div><a href="javascript:void 0" onclick="plScan(\''+jsq(s.num)+'\')" class="mono">'+esc(s.num)+'</a> <span class="mini">'+esc(s.c)+' · '+esc(s.h)+'</span></div>').join('')+'</div>':''),'c4');
  const fiche=c ? xcard('Client · '+esc(c.n), '<div class="frow fr3">'
      +'<div class="f"><label>Code client</label><input readonly value="'+esc(c.c)+'"></div><div class="f"><label>Carte</label><input readonly value="'+esc(P.cartes[c.c]||'')+'"></div><div class="f"><label>Téléphone</label><input readonly value="'+esc(c.tel||'—')+'"></div></div>'
      +'<div class="frow fr2" style="margin-top:8px"><div class="f"><label>Encours</label><input readonly value="'+F(c.enc||0)+' Ar'+(c.pl?' / plafond '+F(c.pl):'')+'"></div>'
      +'<div class="f"><label>Points de livraison</label><input readonly value="'+L.filter(l=>l.actif!==false).length+' actif(s) sur '+L.length+'"></div></div>'
      +'<div class="mini" style="margin-top:8px">La carte sert ici à identifier le client. La consultation des points de fidélité est une fonction distincte, ouverte au client sans connexion sur le portail.</div>'
      +'<div style="display:flex;gap:8px;margin-top:10px">'+xbtn('Gérer les lieux et GPS','plLieux()','s')+'</div>','c8')
    : xcard('Client', '<div class="empty" style="padding:22px"><h4>Aucun client identifié</h4><p>Scannez la carte de fidélité du client pour afficher ses points de livraison.</p></div>','c8');
  if(!c) return xnote('Scannez la carte de fidélité du client (ou saisissez son numéro) : ses <b>points de livraison</b> s\'affichent sur la carte. Sélectionnez un point pour l\'utiliser dans une <b>commande</b>, une <b>pièce de vente en cours</b> ou une <b>tournée</b>.','i')+xgrid(scan+fiche);
  const liste=xcard('Points de livraison ('+L.length+')', L.length?L.map((l,i)=>{ const on=l.id===PL.sel, inact=l.actif===false;
      return '<div onclick="plSel('+l.id+')" style="cursor:pointer;padding:10px 12px;margin-bottom:6px;border-radius:10px;border:'+(on?'2px solid var(--accent)':'1px solid var(--line)')+';opacity:'+(inact?.55:1)+'">'
        +'<div style="display:flex;justify-content:space-between;gap:8px"><b>'+(i+1)+'. '+esc(l.nom)+'</b><span>'+(l.defaut?xb('Par défaut','o'):'')+(inact?xb('Inactif','n'):'')+'</span></div>'
        +'<div class="mini">'+esc(l.adresse||'—')+'</div><div class="mini">'+esc(l.contact||'')+(l.tel?' · '+esc(l.tel):'')+'</div></div>'; }).join('')
      :'<div class="mini">Aucun point de livraison.</div>','c4');
  const det=sl ? '<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">'
      +'<div><b style="font-size:15px">'+esc(sl.nom)+'</b> '+(sl.defaut?xb('Par défaut','o'):'')+(sl.actif===false?xb('Inactif','n'):'')
      +'<div class="mini">'+esc(sl.adresse||'—')+'</div><div class="mini">Contact : '+esc(sl.contact||'—')+' · Tél. '+esc(sl.tel||'—')+'</div>'
      +'<div class="mini">GPS '+sl.lat.toFixed(5)+', '+sl.lon.toFixed(5)+' · zone '+esc(typeof W.zoneDe==='function'?W.zoneDe(sl.lat,sl.lon):'—')+' · saisie '+esc(sl.src||'Manuelle')
      +(typeof kmEntre==='function'&&X.depotGps?' · '+FQ(Math.round(kmEntre(X.depotGps,sl)*13)/10)+' km du dépôt (route estimée)':'')+'</div></div>'
      +(sl.actif===false?'<span class="mini">Lieu inactif : réactivez-le pour l\'utiliser.</span>':xbtn('Sélectionner ce point de livraison',"modal('pl-utiliser')",'p'))+'</div></div>' : '';
  return xgrid(scan+fiche)+'<div style="height:16px"></div>'+xgrid(liste+xcard('Carte des points de livraison', carte(c)+det,'c8'));
},{sub:'Carte de fidélité du client → points de livraison sur la carte → commande, pièce ou tournée'});

/* menu : sous-menu Ventes › Tournée (avant « Application mobile ») */
(function(){ const v=NAV.find(n=>n.id==='ventes'); if(!v) return;
  const g=v.sub.find(s=>Array.isArray(s[3]) && s[3].some(x=>x[1]==='/ventes/tournee-instantanee')); if(!g || g[2].indexOf(R)>=0) return;
  const k=g[3].findIndex(x=>x[1]==='/ventes/commande-mobile'); g[3].splice(k>=0?k:g[3].length,0,['Points de livraison',R]); g[2].push(R); })();
})();
