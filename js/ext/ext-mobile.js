/* ══════════════════════════════════════════════════════════════════
   VENTES — COMMANDE MOBILE (application smartphone / tablette, type APK)
   • Reprend les informations et règles des documents de vente (ext-docs-vente.js, DV_API) :
     client, grille tarifaire et catégorie comptable de la fiche client (modifiables),
     article + conditionnement × nombre = quantité, prix et remises de Catalogue › Tarifs,
     code taxe de la catégorie comptable, totaux brut / remises / HT / taxes / TTC.
   • Tournées (ext-tournees.js, TRN_API) : le commercial travaille sur sa tournée ouverte.
     – Tournée de Livraison : vente directe en Bon de livraison + Facture, uniquement sur les
       articles chargés, dans la limite du restant ;
     – Tous types de tournée (et hors tournée) : prise de commande en Bon de commande
       (commande client) avec la liste des articles en stock.
   • Optimisée pour l'écran tactile : onglets en bas, cartes, compteurs − / +. Smartphone ou Tablette.
   • Hors connexion : travail sur les données embarquées ; les saisies sont mises en file et
     créées dans SoftShop à la synchronisation.
   • Multi-échéances retiré des ventes : écran /ventes/echeances et entrée de menu supprimés.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, A = W.DV_API; if(!A) return;

/* ── Multi-échéances retiré des ventes ── */
delete SCR['/ventes/echeances'];
{ const v = NAV.find(n=>n.id==='ventes'); if(v) v.sub = v.sub.filter(s=>s[1]!=='/ventes/echeances'); }
DB.alertes.forEach(a=>{ if(a.r==='/ventes/echeances'){ a.r='/document/FV-2026-000141'; a.m=a.m.replace(/^Échéance \d+\/\d+ · /,''); } });

/* ── État de l'application mobile ── */
const brouillon = () => ({n:'MOB-LOCAL', ty:'BCV', tyl:'Commande client', t:'', tc:'', lignes:[], remG:0, saisie:true, e:1});
const M = X.mob = {dev:'tel', online:false, ecran:'client', q:'', qc:'', cat:'', sel:{}, d:brouillon(), tour:'', mode:'cmd',
  queue:[], synchro:[], sync:'14/08 06:30', vendeur:'Mialy Rasoanaivo', mod:'vente', user:''};

/* ── Modules de l'application (un seul APK « SoftShop Mobile ») ──
   Vente (ce fichier) · Chargement, Sécurité, Encaissement (ext-mobile-logi.js).
   Les modules proposés dépendent des fonctions de l'utilisateur connecté (Logistique › Collaborateurs).
   Module = {id, lib, ic, fonctions:[…], corps(), nav() → [[action, libellé, icône, badge, actif]], sous()} */
const MOB = W.MOB = W.MOB || {mods:[], syncs:[], attente:[], css:''};
MOB.mods.unshift({id:'vente', lib:'Vente', ic:'🛒', fonctions:['Commercial']});
/* utilisateurs de l'application : collaborateurs actifs du référentiel (Paramétrage › Collaborateurs) */
const USERS = () => { const L=((W.collabs?W.collabs():X.col)||[]).map(c=>({n:c.n, f:(c.f||[]).slice()}));
  (X.veh||[]).forEach(v=>{ if(v.ch && v.ch!=='—' && !L.some(u=>u.n===v.ch)) L.push({n:v.ch, f:['Chauffeur','Livreur']}); });
  return L; };
const userM = () => USERS().find(u=>u.n===(M.user||'Mialy Rasoanaivo')) || USERS()[0];
const modsUser = () => MOB.mods.filter(m=>m.fonctions.some(f=>userM().f.includes(f)));
const modM = () => { const L=modsUser(); return L.find(m=>m.id===M.mod) || L[0] || null; };
MOB.user = () => userM().n;
const enAttente = () => M.queue.length + MOB.attente.reduce((s,f)=>s+(f()||0),0);
const choisir = (d, nom) => { const t=CLIENTS().find(c=>c.n===nom); d.t=nom; d.tc=t?t.c:''; d.gr=A.grDefaut(d); d.catCpt=A.cptDefaut(d); };
/* calcPrev attend la quantité en unité de vente : nombre de conditionnements × contenance */
const ligne = (d, r, c, nb) => { const k=A.condsArt(r).find(x=>x.id===c); return A.calcPrev(d, {r:r, c:c||'', q:(+nb||0)*(k?k.qte:1), pu:null, rem:null}).l; };
const gpsDe = nom => { const g=(X.gps||{})[nom]; return g && g.lat!=null ? (+g.lat).toFixed(4)+', '+(+g.lon).toFixed(4) : '—'; };
const clone = o => JSON.parse(JSON.stringify(o));
const jsq = s => esc(s).replace(/'/g,"\\'");

/* ── Tournées ── */
const TR = () => W.TRN_API;
const tourneeM = () => { const t = TR() && M.tour ? TR().tourDe(M.tour) : null; return t && t.st==='Ouverte' ? t : null; };
const modeM = () => { const t=tourneeM(); return t && t.type==='Livraison' && M.mode==='liv' ? 'liv' : 'cmd'; };
const LIB_MODE = {liv:'Bon de livraison + Facture', cmd:'Bon de commande'};
const enPanier = (r, sauf) => M.d.lignes.filter(l=>l.a===r && l!==sauf).reduce((s,l)=>s+l.q,0);
const resteCharge = (t, r, sauf) => { const x=t.arts.find(y=>y.r===r); return x ? x.ch - x.vd - enPanier(r, sauf) : 0; };
const arretDe = (t, nom) => t ? t.stops.find(s=>s.cl===nom) : null;

/* Deux commandes de démonstration saisies hors connexion, en attente de synchronisation */
(function(){
  const dm = (cl, ls, h) => { const d=brouillon(); choisir(d, cl); ls.forEach(x=>d.lignes.push(ligne(d,x[0],x[1],x[2]))); A.recalc(d);
    M.queue.push({id:'CM-MOB-00'+(12+M.queue.length), kind:'cmd', tour:'', doc:d, h:h, gps:gpsDe(cl), vendeur:M.vendeur}); };
  try{
    dm('EPICERIE MAHAMASINA', [['ART-00412','',4],['ART-01455','',24]], '14/08 09:05');
    dm('BOUTIQUE TANA CENTRE', [['ART-00412','U-BX-12',1],['ART-00920','',12]], '14/08 09:48');
  }catch(e){ /* données de démonstration facultatives */ }
})();

/* ── Données embarquées (hors connexion) ── */
const embarque = () => [
  ['Articles', ARTS().filter(a=>a.pv>0).length], ['Clients', CLIENTS().length],
  ['Tournées ouvertes', TR()?TR().ouvertes().length:0],
  ['Grilles tarifaires', (X.grillesDef||[]).length], ['Règles tarifaires', X.tarCl.length+X.tarGr.length+X.remCl.length+X.remGr.length],
  ['Codes taxe', (typeof CAT_TAXES!=='undefined'?CAT_TAXES:[]).length], ['Catégories comptables', A.CATS().length]];

/* ── Écrans de l'application ── */
const tab = () => M.dev==='tab';
function enTeteApp(){
  const d=M.d, t=tourneeM(), md=modM(), vente=!md||md.id==='vente', u=userM(), n=enAttente();
  return '<div class="mb-top"><div><b>SoftShop Mobile</b><div class="mb-mini">'+esc(u.n)+' · '+esc(u.f.join(', '))+'</div></div>'
    +'<span class="mb-net '+(M.online?'on':'off')+'">'+(M.online?'● En ligne':'○ Hors connexion')+'</span></div>'
    +'<div class="mb-sync">'+(vente ? (t?'Tournée '+esc(t.id)+' · '+esc(t.type):'Hors tournée')+' · <b>'+LIB_MODE[modeM()]+'</b>' : '<b>'+esc(md.lib)+'</b>'+(md.sous?' · '+md.sous():''))
      +'<br>Données du '+esc(M.sync)+(n?' · <b>'+n+'</b> saisie(s) à synchroniser':'')+'</div>'
    +(modsUser().length>1 ? '<div class="mb-mods">'+modsUser().map(m=>'<button class="'+(m===md?'on':'')+'" onclick="mobMod(\''+m.id+'\')">'+m.ic+' '+esc(m.lib)+'</button>').join('')+'</div>' : '')
    +(vente && d.t ? '<div class="mb-client"><div style="min-width:0"><b>'+esc(d.t)+'</b><div class="mb-mini">'+esc(A.libGr(d.gr))+' · '+esc(d.catCpt||'catégorie non renseignée')+'</div></div>'
        +'<button class="mb-lien" onclick="mobEcran(\'client\')">Changer</button></div>' : '');
}
function ecranClient(){
  const d=M.d, t=tourneeM(), q=sansAccent(M.qc||''), ouvertes=TR()?TR().ouvertes():[];
  const grOpts=[['','Tarif standard']].concat((X.grillesDef||[]).filter(g=>g.code!=='STANDARD'&&g.etat!=='INACTIF').map(g=>[g.code,g.libelle]));
  const cpOpts=[['','Non renseignée']].concat(A.CATS().filter(c=>c.domaine==='Vente'&&c.actif!==false).map(c=>[c.lib,c.lib+' ('+(c.codeTaxe||'—')+')']));
  /* tournée : arrêts définis ; livraison sur circuit : clients du circuit (tous les clients si aucun n'est localisé) */
  const prop = t && TR().clientsProposes ? TR().clientsProposes(t) : null;
  const noms = !t ? CLIENTS().map(c=>c.n) : prop ? (prop.length ? prop : CLIENTS().map(c=>c.n)) : t.stops.map(s=>s.cl);
  const cartes = noms.filter(n=>!q || sansAccent(n).includes(q)).map(n=>({n:n, s:arretDe(t,n), c:CLIENTS().find(c=>c.n===n)}));
  return '<div class="mb-bloc" style="margin-top:0"><label class="mb-mini">Tournée</label>'
      +xsel([['','Hors tournée (prise de commande)']].concat(ouvertes.map(x=>[x.id, x.id+' · '+x.type+' · '+x.com])), t?t.id:'', 'mobTour(this.value)')
      +(t?'<span class="mb-mini">'+t.stops.filter(s=>s.st!=='À visiter').length+' / '+t.stops.length+' arrêt(s) visité(s)'+(t.type==='Livraison'?' · véhicule '+esc(t.veh):'')+'</span>':'')+'</div>'
    +'<div class="mb-titre">'+(!t?'Client visité':prop?'Clients du circuit (au fil de la tournée)':'Arrêts de la tournée')+'</div>'
    +'<input class="mb-in" placeholder="Rechercher…" value="'+esc(M.qc||'')+'" oninput="X.mob.qc=this.value;renderGardeFocus(this)">'
    +(d.t ? '<div class="mb-bloc"><div class="mb-row2"><label>Grille tarifaire'+xsel(grOpts, d.gr||'', 'mobGrille(this.value)')+'</label>'
        +'<label>Catégorie comptable'+xsel(cpOpts, d.catCpt||'', 'mobCompta(this.value)')+'</label></div>'
        +'<div class="mb-mini">Valeurs de la fiche client, modifiables pour cette saisie.</div></div>' : '')
    +'<div class="mb-liste '+(tab()?'g2':'')+'">'+cartes.map(x=>{
      if(x.s && x.s.prospect) return '<div class="mb-carte"><b>'+esc(x.n)+'</b><span class="mb-mini">Prospect · '+esc(x.s.st)+'</span>'
        +'<div class="mb-conds" style="margin-top:6px"><button onclick="mobArret(\''+jsq(x.n)+'\',\'Visité\')">Visité</button><button onclick="mobArret(\''+jsq(x.n)+'\',\'Absent\')">Absent</button></div></div>';
      const c=x.c||{c:'',n:x.n}, g=grilleClient(x.n), e=(X.tx||{})[c.c]||{};
      return '<div class="mb-carte'+(x.n===d.t?' sel':'')+'"><button class="mb-carte-b" onclick="mobClient(\''+jsq(x.n)+'\')">'
        +'<b>'+esc(x.n)+'</b><span class="mb-mini">'+esc(c.c)+' · '+esc(g?g.libelle:'Tarif standard')+(e.catCpt?' · '+esc(e.catCpt):'')+'</span>'
        +(c.enc!=null?'<span class="mb-mini">Encours '+F(c.enc||0)+' Ar'+(c.pl?' / plafond '+F(c.pl):'')+'</span>':'')
        +(x.s?'<span class="mb-mini">Arrêt : <b>'+esc(x.s.st)+'</b></span>':'')+'</button>'
        +(x.s?'<div class="mb-conds" style="margin-top:6px"><button onclick="mobArret(\''+jsq(x.n)+'\',\'Absent\')">Absent</button></div>':'')+'</div>'; }).join('')+'</div>';
}
function ecranCatalogue(){
  const d=M.d, t=tourneeM(), md=modeM(), q=sansAccent(M.q||'');
  if(!d.t) return '<div class="mb-vide">Choisissez d\'abord le client : ses prix en dépendent.<br><button class="mb-btn" onclick="mobEcran(\'client\')">Choisir le client</button></div>';
  /* liste d'articles : chargés de la tournée (livraison) ou en stock (bon de commande) */
  const base = md==='liv' ? t.arts.map(x=>artDe(x.r)) : ARTS().filter(a=>a.pv>0 && a.q!=null && a.q>0);
  const cats=[...new Set(base.map(a=>a.c))];
  const L=base.filter(a=>(!M.cat||a.c===M.cat) && (!q || sansAccent(a.r+' '+a.d).includes(q)));
  return (t && t.type==='Livraison' ? '<div class="mb-seg" style="margin:0 0 10px">'+[['liv','Livraison (BL + Facture)'],['cmd','Bon de commande']].map(m=>
        '<button class="'+(md===m[0]?'on':'')+'" onclick="mobMode(\''+m[0]+'\')">'+m[1]+'</button>').join('')+'</div>'
      : '<div class="mb-mini" style="margin-bottom:8px">Prise de commande : <b>Bon de commande</b> · articles en stock</div>')
    +'<input class="mb-in" placeholder="Rechercher un article ou scanner…" value="'+esc(M.q||'')+'" oninput="X.mob.q=this.value;renderGardeFocus(this)">'
    +'<div class="mb-chips"><button class="'+(!M.cat?'on':'')+'" onclick="X.mob.cat=\'\';render()">Tout</button>'
      +cats.map(c=>'<button class="'+(M.cat===c?'on':'')+'" onclick="X.mob.cat=\''+jsq(c)+'\';render()">'+esc(c)+'</button>').join('')+'</div>'
    +'<div class="mb-liste '+(tab()?'g2':'')+'">'+L.map(a=>{
      const s=M.sel[a.r]||(M.sel[a.r]={c:'',nb:1}), C=A.condsArt(a.r), l=ligne(d,a.r,s.c,s.nb), u=A.uniteArt(a.r);
      const dispo = md==='liv' ? resteCharge(t,a.r) : a.q, trop = md==='liv' && l.q>dispo;
      return '<div class="mb-art"><div class="mb-art-t"><b>'+esc(a.d)+'</b><span class="mb-mini">'+esc(a.r)+' · '+(md==='liv'?'reste chargé ':'stock ')+FQ(Math.max(0,dispo))+' '+esc(u)+'</span></div>'
        +'<div class="mb-prix"><b>'+F(l.pu)+' Ar</b><span class="mb-mini">HT / '+esc(u)+' · '+esc(A.court(l.srcTxt))+(+l.rem?' · rem. '+String(l.rem).replace('.',',')+' %':'')+'</span></div>'
        +(C.length ? '<div class="mb-conds"><button class="'+(!s.c?'on':'')+'" onclick="mobCond(\''+a.r+'\',\'\')">'+esc(u)+'</button>'
            +C.map(c=>'<button class="'+(s.c===c.id?'on':'')+'" onclick="mobCond(\''+a.r+'\',\''+jsq(c.id)+'\')">'+esc(c.lib)+'</button>').join('')+'</div>' : '')
        +'<div class="mb-ajout"><div class="mb-step"><button onclick="mobNb(\''+a.r+'\',-1)">−</button><b>'+FQ(s.nb)+'</b><button onclick="mobNb(\''+a.r+'\',1)">+</button></div>'
          +'<span class="mb-mini"'+(trop?' style="color:var(--danger)"':'')+'>= '+FQ(l.q)+' '+esc(u)+' · '+F(Math.round(A.htL(l)))+' HT'+(trop?' · dépasse le chargé':'')+'</span>'
          +'<button class="mb-btn" onclick="mobAjouter(\''+a.r+'\')"'+(trop||dispo<=0?' disabled style="opacity:.5"':'')+'>Ajouter</button></div></div>'; }).join('')
    +(L.length?'':'<div class="mb-vide">'+(md==='liv'?'Aucun article chargé disponible':'Aucun article en stock')+'</div>')+'</div>';
}
function ecranPanier(){
  const d=M.d, md=modeM(); A.recalc(d);
  if(!d.lignes.length) return '<div class="mb-vide">Panier vide.<br><button class="mb-btn" onclick="mobEcran(\''+(d.t?'catalogue':'client')+'\')">'+(d.t?'Ajouter des articles':'Choisir le client')+'</button></div>';
  const tx=(d.taxes||[]).map(g=>'<div class="mb-tot"><span>'+esc(g.tx.id==='article'?'TVA':g.tx.id)+' '+A.tauxLib(g.tx)+'</span><b>'+F(Math.round(g.m))+'</b></div>').join('');
  return '<div class="mb-titre">'+LIB_MODE[md]+' · '+d.lignes.length+' ligne(s)</div>'
    +'<div class="mb-liste">'+d.lignes.map((l,i)=>{ const a=artDe(l.a), u=A.uniteArt(l.a);
      return '<div class="mb-art"><div class="mb-art-t"><b>'+esc(a.d)+'</b><span class="mb-mini">'+(l.cond?esc(l.cond.lib)+' × ':'')+FQ(l.nb!=null?l.nb:l.q)+' = '+FQ(l.q)+' '+esc(u)
        +' · '+F(l.pu)+' Ar'+(+l.rem?' · rem. '+String(l.rem).replace('.',',')+' %':'')+'</span></div>'
        +'<div class="mb-ajout"><div class="mb-step"><button onclick="mobLigneNb('+i+',-1)">−</button><b>'+FQ(l.nb!=null?l.nb:l.q)+'</b><button onclick="mobLigneNb('+i+',1)">+</button></div>'
        +'<span style="text-align:right"><b>'+F(Math.round(A.ttcL(d,l)))+'</b><span class="mb-mini">TTC · '+F(Math.round(A.htL(l)))+' HT</span></span>'
        +'<button class="mb-x" title="Retirer" onclick="mobRetirer('+i+')">✕</button></div></div>'; }).join('')+'</div>'
    +'<div class="mb-bloc">'
      +'<div class="mb-tot"><span>Total brut</span><b>'+F(Math.round(d.brut))+'</b></div>'
      +'<div class="mb-tot"><span>Remises de ligne</span><b>'+F(-Math.round(d.remL)||0)+'</b></div>'
      +'<div class="mb-tot"><span>Total HT</span><b>'+F(d.ht)+'</b></div>'+tx
      +'<div class="mb-tot big"><span>Total TTC</span><b>'+F(d.ttc)+' Ar</b></div></div>'
    +'<button class="mb-btn plein" onclick="mobEnregistrer()">'+(md==='liv'?'Livrer et facturer':'Enregistrer le bon de commande')+(M.online?'':' (hors connexion)')+'</button>'
    +'<div class="mb-mini" style="text-align:center;margin-top:6px">'+(md==='liv'?'Bon de livraison et facture créés, stock du véhicule décompté':'Bon de commande transmis à SoftShop')+' · position GPS jointe</div>';
}
function appli(){
  const md=modM(), cadre = (corps, nav) => '<div class="mb-cadre '+(tab()?'tab':'tel')+'"><div class="mb-ecran">'+enTeteApp()+'<div class="mb-corps">'+corps+'</div>'+nav+'</div></div>';
  if(!md) return cadre('<div class="mb-vide">Aucun module autorisé pour '+esc(userM().n)+'.<br>Fonctions : '+esc(userM().f.join(', ')||'aucune')+' (Logistique › Collaborateurs).</div>', '');
  /* modules logistiques : corps et barre d'onglets propres au module */
  if(md.id!=='vente'){ const N=md.nav();
    return cadre(md.corps(), '<nav class="mb-nav" style="grid-template-columns:repeat('+N.length+',1fr)">'+N.map(x=>'<button class="'+(x[4]?'on':'')+'" onclick="'+x[0]+'"><span>'+x[2]+'</span>'+x[1]+(x[3]?' <i>'+x[3]+'</i>':'')+'</button>').join('')+'</nav>'); }
  const n=M.d.lignes.length, onglet=(k,lib,ic)=>'<button class="'+(M.ecran===k?'on':'')+'" onclick="mobEcran(\''+k+'\')"><span>'+ic+'</span>'+lib+(k==='panier'&&n?' <i>'+n+'</i>':'')+'</button>';
  const corps = M.ecran==='client' ? ecranClient() : M.ecran==='catalogue' ? ecranCatalogue() : ecranPanier();
  return cadre(corps, '<nav class="mb-nav">'+onglet('client','Client','👤')+onglet('catalogue','Catalogue','▦')+onglet('panier','Panier','🛒')+'</nav>');
}
const CSS = '<style>'
 +'.mb-cadre{margin:0 auto;border:10px solid #1f2b4d;border-radius:30px;background:#1f2b4d;box-shadow:0 10px 30px rgba(0,0,0,.18)}'
 +'.mb-cadre.tel{width:390px;max-width:100%}.mb-cadre.tab{width:820px;max-width:100%;border-radius:22px}'
 +'.mb-ecran{background:var(--surface,#fff);border-radius:20px;overflow:hidden;height:720px;display:flex;flex-direction:column;font-size:15px}'
 +'.mb-cadre.tab .mb-ecran{height:640px;border-radius:12px}'
 +'.mb-top{display:flex;justify-content:space-between;align-items:center;padding:12px 14px 6px;background:var(--primary,#243569);color:#fff}'
 +'.mb-top .mb-mini{color:rgba(255,255,255,.75)}.mb-net{font-size:12px;padding:4px 10px;border-radius:12px;font-weight:600}'
 +'.mb-net.on{background:#16a34a}.mb-net.off{background:#d97706}'
 +'.mb-sync{background:var(--primary,#243569);color:rgba(255,255,255,.85);font-size:12px;padding:0 14px 10px;line-height:1.5}'
 +'.mb-client{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 14px;background:var(--neutral-100);border-bottom:1px solid var(--line)}'
 +'.mb-corps{flex:1;overflow:auto;padding:12px 14px 16px}'
 +'.mb-mini{display:block;font-size:12.5px;color:var(--ink-3)}'
 +'.mb-titre{font-weight:700;margin:2px 0 10px}'
 +'.mb-in{width:100%;min-height:46px;font-size:15px;margin-bottom:10px}'
 +'.mb-liste{display:grid;gap:10px}.mb-liste.g2{grid-template-columns:1fr 1fr}'
 +'.mb-carte{display:flex;flex-direction:column;gap:2px;text-align:left;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--surface,#fff);min-height:64px;font-size:15px}'
 +'.mb-carte-b{display:flex;flex-direction:column;gap:2px;text-align:left;border:0;background:none;padding:0;cursor:pointer;font-size:15px;color:inherit}'
 +'.mb-carte.sel{border-color:var(--accent);box-shadow:inset 4px 0 0 var(--accent)}'
 +'.mb-art{border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:8px}'
 +'.mb-art-t b{display:block}.mb-prix b{font-size:17px}'
 +'.mb-conds,.mb-chips,.mb-seg{display:flex;gap:6px;flex-wrap:wrap}'
 +'.mb-conds button,.mb-chips button,.mb-seg button{min-height:38px;padding:0 12px;border:1px solid var(--line);border-radius:19px;background:var(--surface,#fff);font-size:13.5px;cursor:pointer;white-space:nowrap}'
 +'.mb-conds button.on,.mb-chips button.on,.mb-seg button.on{background:var(--primary,#243569);color:#fff;border-color:var(--primary,#243569)}'
 +'.mb-chips{margin-bottom:10px;overflow-x:auto;flex-wrap:nowrap}.mb-seg button{flex:1}'
 +'.mb-ajout{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center}'
 +'.mb-step{display:flex;align-items:center;border:1px solid var(--line);border-radius:10px;overflow:hidden}'
 +'.mb-step button{width:46px;height:46px;border:0;background:var(--neutral-100);font-size:22px;cursor:pointer}.mb-step b{min-width:44px;text-align:center;font-size:17px}'
 +'.mb-btn{min-height:46px;padding:0 18px;border:0;border-radius:10px;background:var(--primary,#243569);color:#fff;font-weight:700;font-size:15px;cursor:pointer}'
 +'.mb-btn.plein{width:100%;min-height:52px}.mb-x{width:42px;height:42px;border:1px solid var(--line);border-radius:10px;background:none;cursor:pointer}'
 +'.mb-lien{border:0;background:none;color:var(--accent);font-weight:600;cursor:pointer;min-height:40px}'
 +'.mb-bloc{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:12px 0;display:grid;gap:4px}'
 +'.mb-bloc select{width:100%;min-height:44px;font-size:15px}'
 +'.mb-row2{display:grid;grid-template-columns:1fr;gap:8px}.mb-cadre.tab .mb-row2{grid-template-columns:1fr 1fr}.mb-row2 label{font-size:12.5px;color:var(--ink-3)}.mb-row2 select{margin-top:3px}'
 +'.mb-tot{display:flex;justify-content:space-between;font-size:14.5px}.mb-tot.big{font-size:18px;border-top:1px solid var(--line);padding-top:6px;margin-top:4px}'
 +'.mb-vide{text-align:center;color:var(--ink-3);padding:30px 10px;display:grid;gap:14px;justify-items:center}'
 +'.mb-nav{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid var(--line);background:var(--surface,#fff)}'
 +'.mb-nav button{min-height:60px;border:0;background:none;font-size:13px;color:var(--ink-3);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}'
 +'.mb-nav button span{font-size:19px}.mb-nav button.on{color:var(--primary,#243569);font-weight:700;box-shadow:inset 0 3px 0 var(--primary,#243569)}'
 +'.mb-nav i{font-style:normal;background:var(--danger);color:#fff;border-radius:9px;padding:0 6px;font-size:11px}'
 +'.mb-mods{display:flex;gap:6px;overflow-x:auto;padding:8px 14px;background:var(--neutral-100);border-bottom:1px solid var(--line)}'
 +'.mb-mods button{min-height:36px;padding:0 12px;border:1px solid var(--line);border-radius:18px;background:var(--surface,#fff);font-size:13px;cursor:pointer;white-space:nowrap}'
 +'.mb-mods button.on{background:var(--accent,#2563eb);color:#fff;border-color:var(--accent,#2563eb);font-weight:600}'
 +'</style>';

/* ── Écran de la maquette : application + pilotage (appareil, réseau, synchronisation) ── */
xscr('/ventes/commande-mobile','Application mobile',['Ventes','Application mobile'],'DOCUMENTS_VENTE_GESTION',()=>{
  const u=userM();
  const panneau = xcard('Utilisateur connecté',
      '<div class="f"><label>Collaborateur</label>'+xsel(USERS().map(x=>[x.n, x.n+' · '+x.f.join(', ')]), u.n, 'mobUser(this.value)', '100%')+'</div>'
      +'<div class="mini" style="margin-top:8px">Modules ouverts selon ses fonctions (Logistique › Collaborateurs) : '
      +(modsUser().map(m=>'<b>'+esc(m.lib)+'</b>').join(', ')||'aucun')+'.</div>'
      +xtable(['Module','Fonctions autorisées'], MOB.mods.map(m=>[m.ic+' '+esc(m.lib), esc(m.fonctions.join(', '))])), 'c12')
    + xcard('Appareil et connexion',
      '<div class="mb-seg" style="margin:0 0 12px">'+[['tel','Smartphone'],['tab','Tablette']].map(t=>'<button class="'+(M.dev===t[0]?'on':'')+'" onclick="X.mob.dev=\''+t[0]+'\';render()">'+t[1]+'</button>').join('')+'</div>'
      +'<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">'+xchk(M.online,'X.mob.online=this.checked;render()','Réseau disponible')
      +xbtn('Synchroniser maintenant','mobSync()','p',1)+'</div>'
      +'<div class="mini" style="margin-top:8px">Dernière synchronisation : '+esc(M.sync)+'. Sans réseau, l\'application travaille sur les données embarquées ci-dessous.</div>','c12')
    +xcard('Données embarquées (hors connexion)', xtable(['Données','>Nombre'], embarque().map(x=>[x[0],F(x[1])]),
      '<span>Mises à jour à chaque synchronisation : tournées, tarifs, remises, grilles, stock, clients</span>'),'c12')
    +xcard('Saisies en attente de synchronisation ('+M.queue.length+')',
      xtable(['N° mobile','Client','Documents','Tournée','>Total TTC','Saisie le'], M.queue.map(o=>['<span class="mono">'+o.id+'</span>', esc(o.doc.t), LIB_MODE[o.kind],
        esc(o.tour||'—'), F(o.doc.ttc), esc(o.h)])),'c12')
    +(M.synchro.length ? xcard('Dernières pièces reçues dans SoftShop',
      xtable(['N° mobile','Pièce créée','Client','>Total TTC',''], M.synchro.slice(0,8).map(o=>['<span class="mono">'+o.id+'</span>', '<b class="mono">'+o.n+'</b> <span class="mini">'+esc(o.tyl)+'</span>', esc(o.t), F(o.ttc),
        xbtn('Ouvrir','go(\'/document/'+o.n+'\')','s',1)])),'c12') : '')
    + (MOB.panneaux||[]).map(f=>f()).join('');
  return CSS + '<style>'+(MOB.css||'')+'</style>'
    + xnote('<b>Application mobile SoftShop (un seul APK), hors connexion.</b> Les modules s\'ouvrent selon les fonctions de l\'utilisateur : '
      +'<b>Vente</b> (commercial : tournée, Bon de livraison + Facture sur les articles chargés, ou Bon de commande, mêmes règles que les documents de vente) · '
      +'<b>Chargement</b> (chauffeur / livreur : scan du QR de chaque BL, contrôle des articles, validation du chargement de la vague) · '
      +'<b>Sécurité</b> (agent : scan du QR de la vague, contrôle des BL et articles, sortie validée ou bloquée) · '
      +'<b>Encaissement</b> (livreur / recouvreur : somme encaissée sur le BL ou la facture, mode, motif d\'écart).','i')
    + (tab() ? xgrid('<div style="grid-column:span 12;min-width:0">'+appli()+'</div>'+panneau)
             : xgrid('<div style="grid-column:span 5;min-width:0">'+appli()+'</div><div style="grid-column:span 7;min-width:0"><div class="grid">'+panneau+'</div></div>'));
},{sub:'Vente, chargement, contrôle sécurité et encaissement sur smartphone et tablette, hors connexion'});

/* ── Actions de l'application ── */
const viderSiMode = () => { if(M.d.lignes.length){ M.d.lignes=[]; A.recalc(M.d); toast('Panier vidé','Le type de document a changé','warn'); } };
W.mobEcran = e => { M.ecran = e; render(); };
W.mobUser = n => { M.user=n; const u=userM(); if(u.f.includes('Commercial')) M.vendeur=u.n; const md=modM(); M.mod=md?md.id:''; render(); toast('Utilisateur connecté', u.n+' · '+(modsUser().map(m=>m.lib).join(', ')||'aucun module'),'ok'); };
W.mobMod = id => { if(!modsUser().some(m=>m.id===id)) return toast('Module non autorisé','Fonctions de '+userM().n+' : '+userM().f.join(', '),'err'); M.mod=id; render(); };
W.mobTour = id => { M.tour=id; const t=tourneeM(); M.mode = t && t.type==='Livraison' ? 'liv' : 'cmd'; M.d=brouillon(); M.sel={}; M.cat=''; render(); };
W.mobMode = m => { if(M.mode===m) return; viderSiMode(); M.mode=m; M.sel={}; M.cat=''; render(); };
W.mobArret = (nom, st) => { const s=arretDe(tourneeM(), nom); if(s){ s.st=st; render(); toast('Arrêt mis à jour', nom+' · '+st,'ok'); } };
W.mobClient = nom => { const d=M.d; choisir(d, nom); d.lignes.forEach(l=>A.appliquerRegles(d,l)); A.recalc(d); M.ecran='catalogue'; render(); };
W.mobGrille = c => { const d=M.d; d.gr=c; d.lignes.forEach(l=>A.appliquerRegles(d,l)); A.recalc(d); render(); };
W.mobCompta = c => { M.d.catCpt=c; A.recalc(M.d); render(); };
W.mobCond = (r,c) => { const s=M.sel[r]||(M.sel[r]={c:'',nb:1}); s.c=c; render(); };
W.mobNb = (r,k) => { const s=M.sel[r]||(M.sel[r]={c:'',nb:1}); s.nb=Math.max(1,(+s.nb||1)+k); render(); };
W.mobAjouter = r => {
  const d=M.d, s=M.sel[r]||{c:'',nb:1}, md=modeM(), t=tourneeM();
  const nl=ligne(d, r, s.c, s.nb);
  if(md==='liv' && nl.q > resteCharge(t, r)) return toast('Quantité non chargée', artDe(r).d+' : reste '+FQ(Math.max(0,resteCharge(t,r)))+' '+A.uniteArt(r)+' dans le véhicule','err');
  if(md==='cmd' && nl.q + enPanier(r) > (artDe(r).q||0)) return toast('Stock insuffisant', artDe(r).d+' : '+FQ(artDe(r).q||0)+' '+A.uniteArt(r)+' en stock','err');
  const ex=d.lignes.find(l=>l.a===r && (l.cond?l.cond.id:'')===(s.c||'') && !l.manuel && !l.remManuel);
  if(ex){ ex.nb=(+ex.nb||0)+s.nb; ex.q=ex.nb*(ex.cond?ex.cond.qte:1); A.appliquerRegles(d,ex); }
  else d.lignes.push(nl);
  A.recalc(d); M.sel[r]={c:s.c,nb:1}; render(); toast('Ajouté au panier', artDe(r).d+' · '+d.lignes.length+' ligne(s)','ok');
};
W.mobLigneNb = (i,k) => { const d=M.d, l=d.lignes[i], md=modeM(), t=tourneeM();
  const nb=Math.max(1,(+(l.nb!=null?l.nb:l.q)||1)+k), q=nb*(l.cond?l.cond.qte:1);
  if(k>0 && md==='liv' && q > resteCharge(t, l.a, l)) return toast('Quantité non chargée','Reste '+FQ(Math.max(0,resteCharge(t,l.a,l)))+' '+A.uniteArt(l.a)+' dans le véhicule','err');
  if(k>0 && md==='cmd' && q + enPanier(l.a, l) > (artDe(l.a).q||0)) return toast('Stock insuffisant', FQ(artDe(l.a).q||0)+' '+A.uniteArt(l.a)+' en stock','err');
  l.nb=nb; l.q=q; A.appliquerRegles(d,l); A.recalc(d); render(); };
W.mobRetirer = i => { const d=M.d, l=d.lignes.splice(i,1)[0]; A.recalc(d); render(); toast('Ligne retirée', artDe(l.a).d,'ok',()=>{ d.lignes.splice(i,0,l); A.recalc(d); render(); }); };
W.mobEnregistrer = () => {
  const d=M.d, md=modeM(), t=tourneeM();
  if(!d.t) return toast('Client requis','Choisissez le client visité','err');
  if(!d.lignes.length) return toast('Panier vide','Ajoutez au moins un article','err');
  d.ty = md==='liv' ? 'BLV' : 'BCV'; d.tyl = md==='liv' ? 'Bon de livraison' : 'Commande client'; A.recalc(d);
  if(md==='liv') d.lignes.forEach(l=>{ const x=t.arts.find(y=>y.r===l.a); if(x) x.vd+=l.q; });   /* stock du véhicule décompté sur l'appareil */
  let s=arretDe(t, d.t); if(t && !s){ s={cl:d.t, st:'À visiter'}; t.stops.push(s); }   /* livraison sur circuit : le client servi devient un arrêt */
  if(s) s.st = md==='liv' ? 'Livré' : 'Commande prise';
  const o={id:'CM-MOB-00'+(12+M.queue.length+M.synchro.length), kind:md, tour:t?t.id:'', doc:clone(d), h:(typeof heureNow==='function'?heureNow().slice(0,11):DATE_SYS.jjmm), gps:gpsDe(d.t), vendeur:M.vendeur};
  M.queue.push(o); M.d=brouillon(); M.sel={}; M.ecran='client';
  if(M.online) mobSync(); else { render(); toast(md==='liv'?'Livraison enregistrée sur l\'appareil':'Bon de commande enregistré sur l\'appareil',
    o.id+' · '+F(o.doc.ttc)+' Ar TTC · transmis à la prochaine synchronisation','ok'); }
};
/* Synchronisation : livraison → Bon de livraison + Facture validés ; prise de commande → commande client en brouillon */
W.mobSync = () => {
  if(!M.online) return toast('Pas de réseau','Activez « Réseau disponible » pour synchroniser','err');
  const crees=[];
  M.queue.forEach(o=>{
    const base={d:DATE_SYS.fr, ec:'', dep:'DEP-VENTE', ref:o.id, rel:0, cr:o.vendeur, site:'Analakely', saisie:true, origine:'Mobile '+o.id+(o.tour?' · tournée '+o.tour:'')+' · GPS '+o.gps};
    const cree = (ty, tyl, etat) => { const n=A.prochainNo(ty);
      DB.docs.unshift(Object.assign(clone(o.doc), base, {n:n, ty:ty, tyl:tyl, e:etat[0], el:etat[1], rr: ty==='FV'?o.doc.ttc:0}));
      const r={id:o.id, n:n, ty:ty, tyl:tyl, t:o.doc.t, ttc:o.doc.ttc}; crees.push(r);
      const t=o.tour && TR() ? TR().tourDe(o.tour) : null; if(t) t.docs.push(r); };
    if(o.kind==='liv'){ cree('BLV','Bon de livraison',[2,'Validé']); cree('FV','Facture',[2,'Validé']); }
    else cree('BCV','Commande client',[1,'Brouillon']);
  });
  /* saisies des autres modules (encaissements faits hors connexion…) */
  const autres = MOB.syncs.map(f=>f()).filter(Boolean);
  M.synchro = crees.concat(M.synchro); M.queue=[]; M.sync = typeof heureNow==='function' ? heureNow() : M.sync; render();
  toast('Synchronisation terminée', (crees.length?crees.length+' pièce(s) créée(s) : '+crees.map(c=>c.n).join(', ')+' · ':'')+(autres.length?autres.join(' · ')+' · ':'')+'tournées, vagues, tarifs, remises, stock et clients mis à jour','ok');
};
})();
