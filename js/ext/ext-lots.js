/* ══════════════════════════════════════════════════════════════════
   GESTION DES LOTS — DE L'ACHAT À LA VENTE (FEFO, péremption, traçabilité)
   Un seul registre de lots : celui du WMS.
     • Fiche lot = X.w.lot[n°] (article, DLC, statut, fournisseur) enrichie : lot fournisseur, date de fabrication,
       date d'entrée, coût, documents d'origine (BC, BRC, FA), quantité initiale.
     • Quantité par dépôt = X.lots.q['lot|dépôt'] ; pour un dépôt géré par le WMS, chaque mouvement est reporté
       sur les emplacements (X.w.stk) et les mouvements faits dans le WMS remontent ici (synchronisation par écart).
     • Les modules existants qui lisent X.shop.lt (inventaire, entrées/sorties, réservations, réappro) voient
       ce même registre : chaque ligne y est une vue dont la quantité écrit dans le registre.
   Branchements (sans réécrire les modules) :
     Achats   : BC → lots prévus ; BRC → saisie des lots reçus (plusieurs lots par ligne, quarantaine, contrôle
                de la quantité commandée) ; FA → lien facture / réception / lots / coûts.
     Ventes   : BCV → réservation FEFO par lot ; BLV / FV → sortie des lots (FEFO ou choix manuel) ;
                annulation → réservations libérées, lots remis ; FRV → retour par lot d'origine
                (stock, quarantaine, contrôle qualité, non réintégrable).
     Caisse   : encaissement → sortie FEFO, refus si lots valides insuffisants ; lot servi affiché au panier.
     Stock    : transferts (lots choisis ou FEFO, identité conservée, transit, réception avec écart),
                inventaire (écart par lot), statut (bloqué, quarantaine), ajustement par mouvement.
   Écran Stocks › Lots et péremption : lots, péremption, traçabilité, tableau de bord, réservations,
   paramètres, contrôle de cohérence ; fiche lot ; étiquettes avec QR code (scan = ouverture du lot).
   Activation : le stock sans lot d'un article géré par lot est repris dans un « lot de reprise » par dépôt.
   Persistance : en mémoire, comme le reste de la maquette. Chargé en dernier (après app.js).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
if(!X.w || !X.w.lot || !X.w.stk) return;
const M = X.w;
const AUJ = '2026-08-14', AUJFR = '14/08/2026';
const L = X.lots = X.lots || {q:{}, sw:{}, mv:[], res:[], seq:0, page:0, f:{art:'*', cat:'*', dep:'*', frn:'*', q:'', st:'*', per:'*', rec:'', gere:true}, trace:'', tb:{dep:'*'}};
const CFG = X.lotCfg = X.lotCfg || {prefixe:'LOT-2026-', seq:0, orange:30, jaune:60, sansDlc:'apres', expireBloque:true, retour:'Quarantaine', quar:'DEP-QUAR'};
L.docs = L.docs || {};          /* pièces virtuelles (réception sur commande) */
X.lotArt = X.lotArt || {};
/* ident : type d'identité de l'article géré par lot (fiche article) : 'lot' (n° de lot + quantité) ou 'serie' (un n° de série par unité) */
const PDEF = {actif:false, peremption:true, peremptionOblig:true, lotFOblig:false, fefo:true, manuel:true, venteExpire:false, reservation:true, ident:'lot'};
const P = r => Object.assign({}, PDEF, X.lotArt[r]||{});
const gere = r => !!(r && X.lotArt[r] && X.lotArt[r].actif);
const serie = r => gere(r) && P(r).ident==='serie';
/* Articles périssables de la maquette : gestion par lot activée */
['ART-00412','ART-00087','ART-01230','ART-00920','ART-01455','ART-01780','ART-00551','ART-00733'].forEach(r=>{ if(!X.lotArt[r]) X.lotArt[r]={actif:true}; });

/* ── Droit de dérogation : vendre ou sortir un lot expiré ── */
if(Array.isArray(PERMS.GERANT) && PERMS.GERANT.indexOf('LOT_DEROGATION')<0) PERMS.GERANT.push('LOT_DEROGATION');
{ const g=PERM_LIST.find(x=>x[0]==='STOCKS'); if(g && g[1].indexOf('LOT_DEROGATION')<0) g[1].push('LOT_DEROGATION'); }
{ const lb0=W.PERM_LBL; W.PERM_LBL = p => p==='LOT_DEROGATION' ? 'Vendre ou sortir un lot expiré (dérogation)' : lb0(p); }

/* ── Outils ── */
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const now = () => typeof heureNow==='function' ? heureNow() : AUJFR;
const ko = (t,d) => { toast(t,d||'','err'); return false; };
const ok = (t,d) => toast(t,d||'','ok');
const rnd = v => Math.round(v*1000)/1000;
const pad = (n,k) => String(n).padStart(k||2,'0');
const qa = s => "'"+String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;')+"'";
const jn = iso => { if(!iso) return null; const p=iso.split('-').map(Number); return Math.round(Date.UTC(p[0],p[1]-1,p[2])/864e5); };
const J0 = jn(AUJ);
function toIso(v){ if(!v) return ''; if(v instanceof Date) return isNaN(v)?'':v.getFullYear()+'-'+pad(v.getMonth()+1)+'-'+pad(v.getDate());
  const s=String(v); let m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if(m) return s; m=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); if(m) return m[3]+'-'+m[2]+'-'+m[1];
  const d=new Date(s); return isNaN(d)?'':toIso(d); }
const fr = iso => iso ? iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4) : '';
/* ext-inventaire.js trie les lots avec jdn() sans la définir (défaut latent tant qu'aucun lot n'existait) :
   fonction globale fournie ici, date « JJ/MM/AAAA » → jour julien ; sans date → en dernier. */
if(typeof W.jdn!=='function') W.jdn = d => { const p=String(d||'').split('/').map(Number); return p.length===3 && !p.some(isNaN) ? Math.round(Date.UTC(p[2],p[1]-1,p[0])/864e5) : 9e9; };
const dObj = iso => { if(!iso) return null; const p=iso.split('-').map(Number); return new Date(p[0],p[1]-1,p[2]); };
const depO = c => DB.depots.find(d=>d.c===c);
const depN = c => (depO(c)||{n:c}).n;
const wms = c => !!(depO(c) && depO(c).wms);
const sdep = (r,d) => { DB.stkDep[r]=DB.stkDep[r]||{}; return DB.stkDep[r][d]=DB.stkDep[r][d]||{re:0,en:0,so:0,rs:0}; };
const LEG = {'DEP-VENTE':'Magasin Analakely','DEP-IVATO':'Dépôt Ivato','DEP-RESERVE':'Réserve centrale'};
const LEGI = {}; Object.keys(LEG).forEach(k=>{ LEGI[LEG[k]]=k; });
const kq = (lot,dep) => lot+'|'+dep;
const klot = k => k.slice(0,k.lastIndexOf('|'));
const kdep = k => k.slice(k.lastIndexOf('|')+1);
const nomTiers = c => !c ? '' : typeof c==='string' ? c : (c.n||c.nom||c.c||'');
const docDe = n => (DB.docs||[]).find(x=>x.n===n) || (DB.achats||[]).find(x=>x.n===n) || (X.lots&&X.lots.docs||{})[n];
let lmCache=null, lmN=-1;
function locMap(){ if(lmCache && lmN===M.loc.length) return lmCache; lmCache={}; M.loc.forEach(l=>{ lmCache[l.id]=l.dep; }); lmN=M.loc.length; return lmCache; }
const locZone = id => (M.loc.find(l=>l.id===id)||{}).zone||'';

/* ── Registre : quantités, statut, péremption ── */
const qd = (lot,dep) => L.q[kq(lot,dep)]||0;
const qTot = lot => Object.keys(L.q).reduce((s,k)=>klot(k)===lot?s+L.q[k]:s,0);
const depsLot = lot => Object.keys(L.q).filter(k=>klot(k)===lot && L.q[k]>0).map(k=>({dep:kdep(k), q:L.q[k]}));
const resLot = (lot,dep,sauf) => L.res.filter(x=>x.lot===lot && (!dep||x.dep===dep) && (!sauf||x.doc!==sauf)).reduce((s,x)=>s+x.q,0);
const dlcLot = lot => toIso((M.lot[lot]||{}).dlc);
const jours = lot => { const d=dlcLot(lot); return d ? jn(d)-J0 : null; };
const expire = lot => { const j=jours(lot); return j!==null && j<0; };
function statut(lot){ const m=M.lot[lot]||{};
  if(m.statut==='Bloqué') return 'Bloqué';
  if(m.statut==='Quarantaine') return 'Quarantaine';
  const t=qTot(lot); if(t<=0) return 'Épuisé';
  if(expire(lot)) return 'Expiré';
  const r=resLot(lot); if(r>0 && r>=t) return 'Réservé';
  return 'Disponible'; }
const ST_K = {'Disponible':'o','Réservé':'i','Quarantaine':'w','Bloqué':'d','Expiré':'d','Épuisé':'n','En attente de réception':'n'};
const badgeSt = lot => xb(statut(lot), ST_K[statut(lot)]);
function niveau(lot){ const j=jours(lot); if(j===null) return 'sans'; if(j<0) return 'rouge'; if(j<=CFG.orange) return 'orange'; if(j<=CFG.jaune) return 'jaune'; return 'ok'; }
function badgeDlc(lot){ const d=dlcLot(lot), j=jours(lot); if(!d) return '<span class="mini">sans date</span>';
  const n=niveau(lot), st={rouge:'background:#fde2e1;color:#b42318', orange:'background:#ffedd5;color:#c2410c', jaune:'background:#fef9c3;color:#854d0e', ok:''}[n];
  return '<span style="white-space:nowrap;'+(st?st+';padding:1px 7px;border-radius:6px;font-weight:600':'')+'">'+fr(d)+'</span> <span class="mini">'+(j<0?'expiré depuis '+(-j)+' j':j===0?'expire aujourd\'hui':j+' j')+'</span>'; }
/* Quantité disponible à la sortie dans un dépôt (hors réservations des autres pièces) */
function dispoLot(lot,dep,o){ o=o||{}; const s=statut(lot);
  if(o.tous) return (s==='Épuisé' || (o.sansExpire && expire(lot))) ? 0 : Math.max(0, rnd(qd(lot,dep)-resLot(lot,dep,o.resDoc)));   /* retour fournisseur, destruction : tout statut (expiré : selon le motif) */
  if(s==='Bloqué'||s==='Quarantaine'||s==='Épuisé') return 0;
  if(s==='Expiré' && !o.expire) return 0;
  if(dep===CFG.quar) return 0;
  return Math.max(0, rnd(qd(lot,dep)-resLot(lot,dep,o.resDoc))); }

/* ── Synchronisation WMS ⇄ registre (écarts depuis la dernière lecture) ── */
let initFaite=false;
/* Rattachement lot ↔ article : un lot n'appartient qu'à un seul article. Une ligne d'emplacement dont l'article
   diffère de la fiche du lot (ex. lot automatique « R-<pièce> » du WMS partagé par plusieurs articles d'une réception)
   est rattachée à un lot propre à son article : « <lot>/<article> », mêmes dates, statut et fournisseur. */
function rattacher(){ let n=0;
  M.stk.forEach(r=>{ const m=M.lot[r.lot]; if(!m) { M.lot[r.lot]={art:r.art, dlc:null, statut:'Libre', recu:AUJFR, fourn:''}; return; }
    if(m.art===r.art) return;
    const id=r.lot+'/'+String(r.art).replace(/^ART-/,'');
    if(!M.lot[id]){ const c=Object.assign({}, m, {art:r.art, _n:0, docs:Object.assign({}, m.docs||{}), ini:0, origine:r.lot}); delete c._n; M.lot[id]=c; normMaster(id); }
    /* quantité déjà enregistrée sous l'ancien n° : reportée sur le lot de l'article, sans faux mouvement */
    const dep=locMap()[r.loc], ko2=kq(r.lot,dep), kn=kq(id,dep);
    if(dep && L.sw[ko2]!==undefined){ L.sw[ko2]=rnd(L.sw[ko2]-r.qte); L.q[ko2]=rnd((L.q[ko2]||0)-r.qte); L.sw[kn]=rnd((L.sw[kn]||0)+r.qte); L.q[kn]=rnd((L.q[kn]||0)+r.qte); }
    if(initFaite) L.mv.unshift({d:now(), type:'Rattachement à l\'article', cat:'info', lot:id, art:r.art, dep:dep||'—', q:0, doc:r.lot, docTy:'', tiers:'', u:'Contrôle', etat:'lot '+r.lot+' partagé par plusieurs articles : '+FQ(r.qte)+' rattaché(s) à '+r.art, orig:''});
    M.lot[id].ini=rnd((M.lot[id].ini||0)+r.qte);
    r.lot=id; n++; });
  return n; }
function sync(){ rattacher(); const lm=locMap(), w={};
  M.stk.forEach(r=>{ const d=lm[r.loc]; if(!d) return; const k=kq(r.lot,d); w[k]=(w[k]||0)+r.qte; });
  new Set(Object.keys(w).concat(Object.keys(L.sw))).forEach(k=>{ const nv=rnd(w[k]||0), av=L.sw[k];
    if(av===undefined) L.q[k]=rnd((L.q[k]||0)+nv);
    else if(nv!==av){ const d=rnd(nv-av); L.q[k]=rnd((L.q[k]||0)+d);
      const lot=klot(k), m=M.lot[lot]; if(initFaite && m) L.mv.unshift({d:now(), type:'Mouvement WMS', cat:d>0?'entree':'sortie', lot:lot, art:m.art, dep:kdep(k), q:d, doc:'WMS', tiers:'', u:'WMS'}); }
    L.sw[k]=nv; });
  Object.keys(M.lot).forEach(l=>normMaster(l)); }
function normMaster(l){ const m=M.lot[l]; if(!m || m._n) return; m._n=1;
  if(m.entree==null) m.entree=toIso(m.recu)||AUJ; if(m.c==null) m.c=artDe(m.art).cmup||0;
  if(m.lotF==null) m.lotF=''; if(m.dfab==null) m.dfab=''; if(!m.docs) m.docs={bc:'',brc:'',fa:''}; }

/* Report sur les emplacements du WMS (dépôt géré par le WMS) */
function miroirWms(lot, art, dep, q, emps, zone){ const lm=locMap();
  const put = (loc,x) => { const r=M.stk.find(s=>s.loc===loc&&s.art===art&&s.lot===lot); if(r) r.qte=rnd(r.qte+x); else M.stk.push({loc:loc,art:art,lot:lot,qte:x}); };
  if(q>0){ let reste=q;
    (emps||[]).forEach(e=>{ if(reste<=0||!(e.q>0)||lm[e.c]!==dep) return; const x=Math.min(reste,e.q); put(e.c,x); e.q=rnd(e.q-x); reste=rnd(reste-x); });
    if(reste>0){ const z=zone||(dep===CFG.quar?'Quarantaine':null);
      const ex=M.stk.find(s=>s.lot===lot&&lm[s.loc]===dep&&(!z||locZone(s.loc)===z)) || (!z && M.stk.find(s=>s.art===art&&lm[s.loc]===dep));
      let loc=ex&&ex.loc;
      if(!loc){ const c=M.loc.filter(l=>l.dep===dep&&!l.bloque&&(!z||l.zone===z)); loc=(c.find(l=>l.zone==='Picking')||c.find(l=>l.zone==='Réserve')||c[0]||{}).id; }
      if(loc) put(loc,reste); } }
  else { let reste=-q; const pref=(emps||[]).map(e=>e.c);
    M.stk.filter(s=>s.lot===lot&&lm[s.loc]===dep).sort((a,b)=>(pref.indexOf(b.loc)>=0)-(pref.indexOf(a.loc)>=0)||(locZone(b.loc)==='Picking')-(locZone(a.loc)==='Picking'))
      .forEach(r=>{ if(reste<=0) return; const x=Math.min(reste,r.qte); r.qte=rnd(r.qte-x); reste=rnd(reste-x); });
    for(let j=M.stk.length-1;j>=0;j--) if(M.stk[j].qte<=0) M.stk.splice(j,1); }
  let t=0; M.stk.forEach(s=>{ if(s.lot===lot&&lm[s.loc]===dep) t+=s.qte; }); L.sw[kq(lot,dep)]=rnd(t); }

/* Mouvement d'un lot. o : {type, cat, doc, docTy, tiers, emps, zone, stock (false : quantité du lot seule), etat, orig} */
function mouv(lot, dep, q, o){ o=o||{}; q=rnd(q); if(!q) return; const m=M.lot[lot]; if(!m) return;
  const k=kq(lot,dep); L.q[k]=rnd((L.q[k]||0)+q);
  if(wms(dep)) miroirWms(lot, m.art, dep, q, o.emps, o.zone);
  if(o.stock!==false){ const a=artDe(m.art); if(a.q!=null) a.q=rnd(a.q+q); const s=sdep(m.art,dep); s.re=rnd(s.re+q);
    X.mvt.unshift([now(), o.type||'Mouvement de lot', o.doc||'—', dep, m.art, q, user()]); }
  L.mv.unshift({d:now(), type:o.type||'Mouvement de lot', cat:o.cat||(q>0?'entree':'sortie'), lot:lot, art:m.art, dep:dep, q:q, doc:o.doc||'', docTy:o.docTy||'', tiers:o.tiers||'', u:user(), etat:o.etat||'', orig:o.orig||''}); }
function trace(lot, type, txt, o){ o=o||{}; const m=M.lot[lot]||{}; L.mv.unshift({d:now(), type:type, cat:o.cat||'info', lot:lot, art:m.art, dep:o.dep||'—', q:o.q||0, doc:o.doc||'', docTy:o.docTy||'', tiers:o.tiers||'', u:user(), etat:txt||'', orig:o.orig||''}); }
function nouveauNo(){ let n; do { n=CFG.prefixe+pad(++CFG.seq,3); } while(M.lot[n]); return n; }

/* ── Règle FEFO ── */
function ordreFefo(a,b){ const da=dlcLot(a), db=dlcLot(b);
  if(da && db && da!==db) return da<db?-1:1;
  if(!!da !== !!db){ const s=CFG.sansDlc==='avant'?-1:1; return da ? -s : s; }
  const ea=(M.lot[a]||{}).entree||'', eb=(M.lot[b]||{}).entree||'';
  if(ea!==eb) return ea<eb?-1:1; return a<b?-1:1; }
const lotsArt = (r,dep) => Object.keys(M.lot).filter(l=>M.lot[l].art===r && (!dep || qd(l,dep)>0));
/* Affectation : lots réservés par la pièce d'origine d'abord, puis FEFO. o : {resDoc, pris:{lot:q}, expire} */
function allouer(r, dep, q, o){ o=o||{}; const pris=o.pris||{}, res=[]; let reste=rnd(q);
  const prendre = (lot,max) => { const deja=(pris[lot]||0)+res.filter(x=>x.lot===lot).reduce((s,x)=>s+x.q,0);
    const t=Math.min(reste, Math.max(0, rnd(max-deja))); if(t>0){ res.push({lot:lot,q:rnd(t)}); reste=rnd(reste-t); } };
  const opt={resDoc:o.resDoc, expire:o.expire, tous:o.tous, sansExpire:o.sansExpire};
  if(o.prefere) o.prefere.forEach(l=>{ if(reste>0 && M.lot[l] && M.lot[l].art===r && dispoLot(l,dep,opt)>0) prendre(l, dispoLot(l,dep,opt)); });
  if(o.resDoc) L.res.filter(x=>x.doc===o.resDoc && x.dep===dep && (M.lot[x.lot]||{}).art===r).forEach(x=>{ if(reste>0 && dispoLot(x.lot,dep,opt)>0) prendre(x.lot, Math.min(dispoLot(x.lot,dep,opt), x.q)); });
  lotsArt(r,dep).filter(l=>dispoLot(l,dep,opt)>0).sort(ordreFefo).forEach(l=>{ if(reste>0) prendre(l, dispoLot(l,dep,opt)); });
  const lignes=[]; res.forEach(x=>{ const e=lignes.find(y=>y.lot===x.lot); if(e) e.q=rnd(e.q+x.q); else lignes.push({lot:x.lot,q:x.q}); });
  return {lignes:lignes, manque:rnd(reste)}; }
/* Explication d'un manque : lots expirés, bloqués ou en quarantaine exclus */
function exclus(r,dep){ const L2=lotsArt(r,dep), t=s=>L2.filter(l=>statut(l)===s).reduce((x,l)=>x+qd(l,dep),0), p=[];
  if(t('Expiré')) p.push(FQ(t('Expiré'))+' en lot expiré'); if(t('Bloqué')) p.push(FQ(t('Bloqué'))+' en lot bloqué'); if(t('Quarantaine')) p.push(FQ(t('Quarantaine'))+' en quarantaine');
  return p.length ? ' · exclus : '+p.join(', ') : ''; }
/* Contrôle d'une sélection manuelle */
function verifSel(r, dep, q, sel, resDoc, tous){ let t=0;
  for(const x of sel){ const m=M.lot[x.lot]; if(!m || m.art!==r) return 'Lot '+x.lot+' inconnu pour cet article';
    const s=statut(x.lot); if(!tous && (s==='Bloqué'||s==='Quarantaine')) return 'Lot '+x.lot+' '+s.toLowerCase()+' : sortie impossible';
    const exp = s==='Expiré'; if(!tous && exp && !(CFG.expireBloque===false || (P(r).venteExpire && can('LOT_DEROGATION')))) return 'Lot '+x.lot+' expiré le '+fr(dlcLot(x.lot))+' : sortie bloquée';
    const d=dispoLot(x.lot,dep,{resDoc:resDoc, expire:exp, tous:tous}); if(x.q>d) return 'Lot '+x.lot+' : '+FQ(d)+' disponible(s) au '+dep+' pour '+FQ(x.q);
    t=rnd(t+x.q); }
  if(t!==rnd(q)) return 'Total des lots ('+FQ(t)+') différent de la quantité ('+FQ(q)+')';
  return null; }

/* ── Réservations par lot ── */
function reserver(doc, r, dep, q, tiers){ const A=allouer(r,dep,q);
  A.lignes.forEach(x=>{ L.res.push({id:'RSL-'+pad(++L.seq,4), lot:x.lot, art:r, dep:dep, q:x.q, doc:doc, tiers:tiers||'', d:AUJFR}); trace(x.lot,'Réservation','réservé pour '+doc,{dep:dep,q:x.q,doc:doc,tiers:tiers,cat:'res'}); });
  return A; }
function libererDoc(doc, motif){ const R=L.res.filter(x=>x.doc===doc); R.forEach(x=>trace(x.lot,'Réservation libérée',motif||'',{dep:x.dep,q:x.q,doc:doc,cat:'res'})); L.res=L.res.filter(x=>x.doc!==doc); return R.length; }
function consommer(doc, r, dep, lignes, total){ if(!doc) return; let reste=rnd(total);
  lignes.forEach(l=>{ L.res.filter(x=>x.doc===doc&&x.lot===l.lot&&x.dep===dep).forEach(x=>{ const t=Math.min(l.q,x.q,reste); x.q=rnd(x.q-t); reste=rnd(reste-t); }); });
  L.res.filter(x=>x.doc===doc&&x.art===r&&x.dep===dep).forEach(x=>{ const t=Math.min(x.q,reste); x.q=rnd(x.q-t); reste=rnd(reste-t); });
  L.res=L.res.filter(x=>x.q>0); }

/* ── Activation : reprise du stock sans lot + historique d'origine ── */
sync(); initFaite=true;
Object.keys(M.lot).forEach(l=>{ const m=M.lot[l]; m.ini=m.ini||qTot(l);
  depsLot(l).forEach(x=>L.mv.push({d:(m.recu||'').slice(0,5), type:'Entrée en stock (reprise WMS)', cat:'reception', lot:l, art:m.art, dep:x.dep, q:x.q, doc:'Reprise WMS', docTy:'', tiers:m.fourn||'', u:'Reprise', etat:'', orig:''})); });
function reprise(r, stockMvt){ if(!gere(r) || !DB.stkDep[r]) return;
  Object.keys(DB.stkDep[r]).forEach(dep=>{ if(dep===CFG.quar) return; const re=DB.stkDep[r][dep].re, t=lotsArt(r,dep).reduce((s,l)=>s+qd(l,dep),0);
    if(re>t){ const n='REP-'+r.replace('ART-','')+'-'+dep.replace('DEP-',''); if(!M.lot[n]) M.lot[n]={art:r, dlc:null, statut:'Libre', recu:'01/08/2026', fourn:'Reprise de stock', reprise:true};
      normMaster(n); if(stockMvt) mouv(n, dep, re-t, {type:'Reprise de stock (activation des lots)', cat:'reception', doc:'Activation', stock:false});
      else { L.q[kq(n,dep)]=rnd(qd(n,dep)+re-t); L.mv.push({d:'01/08', type:'Reprise de stock (activation des lots)', cat:'reception', lot:n, art:r, dep:dep, q:rnd(re-t), doc:'Activation', docTy:'', tiers:'', u:'Reprise', etat:'', orig:''}); }
      M.lot[n].ini=qTot(n); } }); }
Object.keys(X.lotArt).forEach(r=>reprise(r,false));

/* ── Pont avec les modules qui lisent X.shop.lt (inventaire, entrées / sorties, réservations, réappro) ── */
function vue(lot,dep){ const m=M.lot[lot], o={__lot:1, lot:lot, ref:m.art, dep:LEG[dep]};
  Object.defineProperty(o,'q',{enumerable:true, get:()=>qd(lot,dep), set:v=>{ const d=rnd(xnum(v)-qd(lot,dep)); if(d) mouv(lot,dep,d,{type:'Mouvement de stock (lot)', cat:d>0?'entree':'sortie', stock:false}); }});
  Object.defineProperty(o,'dlc',{enumerable:true, get:()=>fr(dlcLot(lot)), set:v=>{ m.dlc=v?dObj(toIso(v)):null; }});
  Object.defineProperty(o,'c',{enumerable:true, get:()=>m.c||0, set:v=>{ m.c=v; }});
  Object.defineProperty(o,'ini',{enumerable:true, get:()=>m.ini||qTot(lot), set:v=>{ m.ini=v; }});
  return o; }
function pont(){ if(!X.shop) X.shop={}; const T=X.shop.lt=X.shop.lt||[];
  T.forEach(o=>{ if(!o || o.__lot) return; const dep=LEGI[o.dep]||o.dep;      /* lot créé par un module existant : repris dans le registre */
    if(M.lot[o.lot] && M.lot[o.lot].art!==o.ref){ console.warn('Lot '+o.lot+' déjà rattaché à '+M.lot[o.lot].art+' : ignoré pour '+o.ref); toast('Lot refusé','Le n° '+o.lot+' appartient déjà à l\'article '+M.lot[o.lot].art,'err'); return; }
    if(!M.lot[o.lot]) M.lot[o.lot]={art:o.ref, dlc:o.dlc?dObj(toIso(o.dlc)):null, statut:'Libre', recu:AUJFR, fourn:'', c:o.c};
    normMaster(o.lot); const d=rnd((+o.q||0)-qd(o.lot,dep)); if(d) mouv(o.lot,dep,d,{type:'Lot créé (stock)', stock:false}); });
  /* seuls les articles gérés par lot sont exposés : un article sans gestion par lot n'a jamais de lot à choisir
     (entrées / sorties, inventaire, réservations) ; ses lots WMS restent internes à l'entrepôt */
  const R=[]; Object.keys(L.q).forEach(k=>{ const lot=klot(k), dep=kdep(k); if(LEG[dep] && M.lot[lot] && gere(M.lot[lot].art) && L.q[k]>0) R.push(vue(lot,dep)); });
  T.splice(0, T.length, ...R); }
pont();

/* ══════════ LOT / N° DE SÉRIE D'UNE LIGNE DE PIÈCE (champ « Lot / N° de série », ⚙ Champs affichés) ══════════
   Pièces de vente et d'achat, documents de stock : lots servis ou reçus (après validation), lots saisis à la réception,
   lots choisis à la main, nouveau lot préparé ; facture d'achat : lots facturés. Article sans gestion par lot : « — ». */
W.lotsLigne = (d, i) => { const l=(d.lignes||[])[i], art=l&&(l.a||l.r); if(!art || !gere(art)) return null;
  let R = [];
  if(Array.isArray(d.lotsV) && d.lotsV.some(x=>x.i===i)) R = d.lotsV.filter(x=>x.i===i);
  else if(d.lotsR && d.lotsR[i] && d.lotsR[i].a===art) R = d.lotsR[i].rows.map(x=>({lot:x.lot||x.exist||'', lotF:x.lotF, q:x.q}));
  else if(d.lotsSel && d.lotsSel[i]) R = d.lotsSel[i];
  else if(l.lots && l.lots.length) R = l.lots;
  else if(l.lot) R = [{lot:l.lot, q:l.q}];
  else if(l.lotNew) R = [{lot:'', lotF:l.lotNew.lotF, q:l.q}];
  else if(d.ty==='FA') R = Object.keys(M.lot).filter(n=>M.lot[n].art===art && M.lot[n].docs && M.lot[n].docs.fa===d.n).map(n=>({lot:n, q:M.lot[n].ini}));
  return R; };
W.lotsLigneHtml = (d, i) => { const R=W.lotsLigne(d, i);
  if(R===null) return '<span class="mini">—</span>';
  if(!R.length) return '<span class="mini" style="color:var(--ink-3)">'+(d.ty==='BRC'||d.ty==='BC'?'saisi à la validation':'attribué à la validation (FEFO)')+'</span>';
  return R.map(x=>'<div style="white-space:nowrap">'+(x.lot?'<span class="mono mini">'+esc(x.lot)+'</span>':'<span class="mini">nouveau lot</span>')
    +(x.lotF?' <span class="mini" style="color:var(--ink-3)">· '+esc(x.lotF)+'</span>':'')+(R.length>1?' <span class="mini">×'+FQ(x.q)+'</span>':'')+'</div>').join(''); };

/* ══════════ ACHATS ══════════ */
/* Le report WMS des pièces est fait ici pour les lignes gérées par lot (n° de lot réel au lieu du lot automatique) */
if(W.LIEUX && LIEUX.mouvement){ const mv0=LIEUX.mouvement;
  LIEUX.mouvement = function(d){ if(!d || !d._lots) return mv0.apply(this, arguments);
    const autres=Object.assign({}, d, {lignes:(d.lignes||[]).filter(l=>!gere(l.a))});
    return autres.lignes.length ? mv0.call(this, autres) : ''; }; }

const lignesLot = d => (d.lignes||[]).map((l,i)=>i).filter(i=>gere(d.lignes[i].a) && d.lignes[i].q>0);
/* Lignes d'une pièce : saisies, sinon lignes de démonstration (pièces de données sans détail, lignesDemo de documents.js) */
const lignesPiece = x => Array.isArray(x.lignes) ? x.lignes : (typeof lignesDemo==='function' ? lignesDemo(x) : []);
function commandeRestante(d, i){ const l=d.lignes[i], src=d.source&&docDe(d.source); if(!src || src.ty!=='BC') return null;
  const cmd=lignesPiece(src).filter(x=>x.a===l.a).reduce((s,x)=>s+(+(x.qo!=null?x.qo:x.q)||0),0);   /* quantité origine du BC (reliquat) */
  const recu=(DB.achats||[]).filter(x=>x.ty==='BRC'&&x.source===src.n&&x.e===2&&x.n!==d.n).reduce((s,x)=>s+lignesPiece(x).filter(y=>y.a===l.a).reduce((t,y)=>t+(+y.q||0),0),0);
  return {bc:src.n, cmd:cmd, recu:recu, reste:rnd(cmd-recu)}; }
function initRecep(d){ d.lotsR=d.lotsR||{}; const src=d.source&&docDe(d.source);
  lignesLot(d).forEach(i=>{ const l=d.lignes[i]; if(d.lotsR[i] && d.lotsR[i].a===l.a) return; const pv=src&&src.lotsPrev&&src.lotsPrev[l.a]||{};
    /* article suivi par n° de série : une ligne par unité reçue (quantité 1, n° de série à saisir) */
    d.lotsR[i]={a:l.a, rows:serie(l.a) ? Array.from({length:Math.max(1,Math.round(l.q))}, ()=>({lotF:'', dfab:'', dlc:pv.dlc||'', q:1, etat:'Disponible'}))
      : [{lotF:pv.lotF||'', dfab:'', dlc:pv.dlc||'', q:l.q, etat:'Disponible'}]}; }); }
function erreursRecep(d){ const E=[];
  lignesLot(d).forEach(i=>{ const l=d.lignes[i], R=(d.lotsR&&d.lotsR[i]||{}).rows||[], a=artDe(l.a), p=P(l.a), nom=a.d;
    if(!R.length) return E.push(nom+' : saisissez au moins un lot');
    const t=rnd(R.reduce((s,x)=>s+(+x.q||0),0)); if(t!==rnd(l.q)) E.push(nom+' : total des lots '+FQ(t)+' pour '+FQ(l.q)+' reçu(s)');
    if(serie(l.a)) R.forEach((x,j)=>{ const ns=String(x.lotF||'').trim(), k=nom+' · unité '+(j+1)+' : ';
      if(!ns) E.push(k+'n° de série obligatoire');
      else if(R.some((y,m)=>m<j && String(y.lotF||'').trim()===ns)) E.push(k+'n° de série '+ns+' saisi deux fois');
      if(+x.q!==1) E.push(k+'quantité 1 par n° de série'); });
    const c=commandeRestante(d,i); if(c && l.q>c.reste) E.push(nom+' : '+FQ(l.q)+' reçu(s) pour '+FQ(c.reste)+' restant à recevoir sur '+c.bc);
    R.forEach((x,j)=>{ const k=nom+' · lot '+(j+1)+' : ';
      if(!(x.q>0)) E.push(k+'quantité supérieure à 0 requise');
      if(x.exist){ if(!M.lot[x.exist] || M.lot[x.exist].art!==l.a) E.push(k+'lot existant inconnu'); return; }   /* réalimentation : le lot garde ses dates */
      if(p.peremption && p.peremptionOblig && !x.dlc) E.push(k+'date de péremption obligatoire');
      if(p.lotFOblig && !String(x.lotF||'').trim()) E.push(k+'n° de lot fournisseur obligatoire');
      if(x.dfab && x.dfab>(toIso(d.d)||AUJ)) E.push(k+'date de fabrication postérieure à la réception');
      if(x.dfab && x.dlc && x.dlc<=x.dfab) E.push(k+'péremption antérieure à la fabrication');
      if(x.dlc && x.dlc<AUJ && x.etat==='Disponible') E.push(k+'lot déjà périmé : réception en quarantaine uniquement'); }); });
  return E; }
function creerLotsRecep(d){ const crees=[], cours=+d.cours||1;
  lignesLot(d).forEach(i=>{ const l=d.lignes[i], R=d.lotsR[i].rows, emps=(l.emps||(l.emp?[{c:l.emp,q:l.q}]:[])).map(e=>({c:e.c,q:+e.q||0}));
    R.forEach(x=>{ if(x.exist){ const m=M.lot[x.exist]; m.ini=rnd((m.ini||0)+(+x.q));
        mouv(x.exist, d.dep, +x.q, {type:'Réception fournisseur (réalimentation)', cat:'reception', doc:d.n, docTy:'BRC', tiers:d.t, emps:emps, etat:'lot existant réalimenté'}); x.lot=x.exist; crees.push(x.exist); return; }
      const n=nouveauNo(), qt=x.etat!=='Disponible';
      M.lot[n]={art:l.a, dlc:x.dlc?dObj(x.dlc):null, statut:qt?'Quarantaine':'Libre', motif:x.etat==='Contrôle qualité'?'Contrôle qualité à réception':(qt?'Quarantaine à réception':''),
        recu:fr(toIso(d.d)||AUJ), fourn:d.t||'', fournC:d.tc||'', lotF:String(x.lotF||'').trim(), dfab:x.dfab||'', entree:toIso(d.d)||AUJ,
        c:Math.round((+l.pu||0)*cours*100)/100, ini:+x.q, docs:{bc:d.source||'', brc:d.n, fa:''}};
      normMaster(n); mouv(n, d.dep, +x.q, {type:'Réception fournisseur', cat:'reception', doc:d.n, docTy:'BRC', tiers:d.t, emps:emps, etat:x.etat});
      x.lot=n; crees.push(n); }); });
  return crees; }
xmodal('lot-recep', n => { const d=docDe(n); initRecep(d);
  const blocs = lignesLot(d).map(i=>{ const l=d.lignes[i], a=artDe(l.a), p=P(l.a), R=d.lotsR[i].rows, c=commandeRestante(d,i), t=rnd(R.reduce((s,x)=>s+(+x.q||0),0)), sr=serie(l.a);
    return '<div class="card" style="padding:12px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>'+esc(a.d)+'</b> <span class="mini mono">'+esc(l.a)+'</span><div class="mini">Reçu sur la pièce : <b>'+FQ(l.q)+'</b> '+esc(a.u||'')+(c?' · commandé '+FQ(c.cmd)+' sur '+c.bc+', déjà reçu '+FQ(c.recu)+', reste '+FQ(c.reste):'')+'</div>'
      +'<div class="mini">'+(sr?'<b>Suivi par n° de série</b> : un n° par unité, quantité 1 · ':'')+(p.peremptionOblig?'Péremption obligatoire':'Péremption facultative')+(!sr&&p.lotFOblig?' · n° fournisseur obligatoire':'')+'</div></div>'
      +'<div class="mini" style="'+(t!==rnd(l.q)?'color:var(--danger);font-weight:600':'color:var(--ok)')+'">Total des lots : '+FQ(t)+' / '+FQ(l.q)+'</div></div>'
      +'<div class="tw" style="margin-top:8px"><table><thead><tr><th>Lot</th><th>'+(sr?'N° de série <span class="req">*</span>':'N° lot fournisseur')+'</th><th>Fabrication</th><th>Péremption</th><th class="r">Quantité</th><th>État à réception</th><th></th></tr></thead><tbody>'
      +R.map((x,j)=>'<tr><td>'+(sr?'<span class="mini">Nouveau n° interne (auto)</span>':'<select style="width:150px" onchange="lotRecSet('+qa(n)+','+i+','+j+',\'exist\',this.value)"><option value="">Nouveau lot (n° auto)</option>'
          +lotsArt(l.a).filter(z=>qTot(z)>0||z===x.exist).sort(ordreFefo).map(z=>'<option value="'+esc(z)+'"'+(x.exist===z?' selected':'')+'>Réalimenter '+esc(z)+(dlcLot(z)?' · '+fr(dlcLot(z)):'')+'</option>').join('')+'</select>')+'</td>'
        +'<td><input value="'+esc(x.lotF||'')+'" style="width:130px" placeholder="'+(sr?'N° de série':'Lot fournisseur')+'" onchange="lotRecSet('+qa(n)+','+i+','+j+',\'lotF\',this.value)"></td>'
        +'<td><input type="date" value="'+esc(x.dfab||'')+'" onchange="lotRecSet('+qa(n)+','+i+','+j+',\'dfab\',this.value)"></td>'
        +'<td><input type="date" value="'+esc(x.dlc||'')+'" onchange="lotRecSet('+qa(n)+','+i+','+j+',\'dlc\',this.value)"></td>'
        +'<td class="r">'+(sr?'1':'<input class="num" style="width:80px" value="'+(x.q||'')+'" onchange="lotRecSet('+qa(n)+','+i+','+j+',\'q\',this.value)">')+'</td>'
        +'<td><select onchange="lotRecSet('+qa(n)+','+i+','+j+',\'etat\',this.value)">'+['Disponible','Quarantaine','Contrôle qualité'].map(e=>'<option'+(x.etat===e?' selected':'')+'>'+e+'</option>').join('')+'</select></td>'
        +'<td>'+(!sr&&R.length>1?'<button class="b b-s b-sm" title="Retirer ce lot" onclick="lotRecDel('+qa(n)+','+i+','+j+')">✕</button>':'')+'</td></tr>').join('')
      +'</tbody></table></div>'+(sr?'':'<div style="margin-top:6px">'+xbtn('+ Autre lot pour cet article','lotRecAdd('+qa(n)+','+i+')','s',1)+'</div>')+'</div>'; }).join('');
  return {s:'xl', t:'Lots réceptionnés · '+d.n, b:xnote('Chaque lot reçu est enregistré séparément : numéro interne généré automatiquement ('+esc(CFG.prefixe)+'…), lot fournisseur, dates et quantité. Un lot en <b>quarantaine</b> ou en <b>contrôle qualité</b> n\'est pas vendable tant qu\'il n\'est pas libéré.','i')+blocs,
    f:xpied(0,'lotRecOk('+qa(n)+')','Enregistrer les lots et valider la réception')}; });
W.lotRecSet = (n,i,j,k,v) => { const d=docDe(n), x=d&&d.lotsR&&d.lotsR[i]&&d.lotsR[i].rows[j]; if(!x) return; x[k]=k==='q'?xnum(v):v; if(k==='q'||k==='exist') modal('lot-recep',n); };
W.lotRecAdd = (n,i) => { const d=docDe(n), R=d.lotsR[i].rows, l=d.lignes[i], t=R.reduce((s,x)=>s+(+x.q||0),0); R.push({lotF:'', dfab:'', dlc:'', q:Math.max(0,rnd(l.q-t)), etat:'Disponible'}); modal('lot-recep',n); };
W.lotRecDel = (n,i,j) => { const d=docDe(n); d.lotsR[i].rows.splice(j,1); modal('lot-recep',n); };
W.lotRecOk = n => { const d=docDe(n), E=erreursRecep(d); if(E.length) return ko('Saisie des lots incomplète', E.slice(0,3).join(' · ')+(E.length>3?' · +'+(E.length-3):''));
  d.lotsRok=true; closeModal(); if(d._rbc) W.validerReceptionBC(); else W.achatValider(n); };

{ const av0=W.achatValider;
  W.achatValider = function(n){ const d=docDe(n);
    if(!d || d.e!==1) return av0.apply(this, arguments);
    if(d.ty==='BRC' && lignesLot(d).length){
      initRecep(d); if(!d.lotsRok || erreursRecep(d).length) return modal('lot-recep', n);
      d._lots=true; const r=av0.apply(this, arguments); d._lots=false;
      if(d.e===2){ const c=creerLotsRecep(d); render(); toast('Lots enregistrés', c.length+' lot(s) : '+c.slice(0,4).join(', ')+(c.length>4?'…':''),'ok'); }
      return r; }
    if(d.ty==='BRF' && lignesLot(d).length){
      const pl=planRetourF(d); if(pl.err) return ko('Lots à retourner insuffisants', pl.err);
      const r=av0.apply(this, arguments);
      if(d.e===2){ pl.lignes.forEach(x=>mouv(x.lot, d.dep, -x.q, {type:'Retour fournisseur', cat:'retourF', doc:d.n, docTy:'BRF', tiers:d.t, etat:d.motif||'', orig:d.source||''})); d.lotsV=pl.lignes; render();
        ok('Lots retournés au fournisseur', d.n+' · '+pl.lignes.map(x=>x.lot+' ×'+FQ(x.q)).slice(0,4).join(', ')); }
      return r; }
    const r=av0.apply(this, arguments);
    if(d.e===2 && d.ty==='FA'){ const n2=[]; Object.keys(M.lot).forEach(l=>{ const m=M.lot[l]; if(m.docs && d.source && (m.docs.brc===d.source || m.docs.bc===d.source)){ m.docs.fa=d.n; n2.push(l); trace(l,'Facture fournisseur','facturé sur '+d.n,{doc:d.n,docTy:'FA',tiers:d.t,cat:'achat'}); } });
      if(n2.length) ok('Facture liée aux lots', d.n+' · '+n2.length+' lot(s)'); }
    return r; }; }
/* Retour fournisseur : lots de la chaîne d'origine (facture → réception → commande), puis du même fournisseur, puis FEFO ; tout statut accepté */
function lotsOrigineAchat(d){ const ch=[]; let s=d.source?docDe(d.source):null, k=0; while(s && k++<6){ ch.push(s.n); s=s.source?docDe(s.source):null; }
  const lien=Object.keys(M.lot).filter(l=>{ const x=M.lot[l].docs||{}; return ch.indexOf(x.fa)>=0||ch.indexOf(x.brc)>=0||ch.indexOf(x.bc)>=0; });
  const frn=Object.keys(M.lot).filter(l=>lien.indexOf(l)<0 && d.t && M.lot[l].fourn===d.t);
  return lien.sort(ordreFefo).concat(frn.sort(ordreFefo)); }
function planRetourF(d){ const pris={}, out=[], pref=lotsOrigineAchat(d);
  for(const i of lignesLot(d)){ const l=d.lignes[i], sel=d.lotsSel&&d.lotsSel[i];
    if(sel && sel.length){ const e=verifSel(l.a, d.dep, l.q, sel, '', true); if(e) return {err:artDe(l.a).d+' : '+e}; sel.forEach(x=>{ out.push({i:i,a:l.a,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); continue; }
    const A=allouer(l.a, d.dep, l.q, {tous:true, prefere:pref, pris:pris});
    if(A.manque>0) return {err:artDe(l.a).d+' : '+FQ(rnd(l.q-A.manque))+' en lots au '+d.dep+' pour '+FQ(l.q)};
    A.lignes.forEach(x=>{ out.push({i:i,a:l.a,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); }
  return {lignes:out}; }
W.lotPrevSet = (n,a,k,v) => { const d=docDe(n); if(!d) return; d.lotsPrev=d.lotsPrev||{}; d.lotsPrev[a]=d.lotsPrev[a]||{}; d.lotsPrev[a][k]=v; };

/* ══════════ VENTES ══════════ */
const srcDoc = d => d.source ? docDe(d.source) : null;
const resDocDe = d => { let s=srcDoc(d), n=0; while(s && n++<6){ if(s.ty==='BCV') return s.n; s=srcDoc(s); } return ''; };
const sortiePrecedente = d => { const s=srcDoc(d); return !!(s && s.ty==='BLV'); };     /* facture d'un BL : le stock est déjà sorti */
function planSortie(d){ const pris={}, out=[], rd=resDocDe(d);
  for(const i of lignesLot(d)){ const l=d.lignes[i], sel=d.lotsSel&&d.lotsSel[i];
    if(sel && sel.length){ const e=verifSel(l.a, d.dep, l.q, sel, rd); if(e) return {err:artDe(l.a).d+' : '+e}; sel.forEach(x=>{ out.push({i:i,a:l.a,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); continue; }
    const A=allouer(l.a, d.dep, l.q, {resDoc:rd, pris:pris});
    if(A.manque>0) return {err:artDe(l.a).d+' : '+FQ(rnd(l.q-A.manque))+' disponible(s) en lots valides au '+d.dep+' pour '+FQ(l.q)+exclus(l.a,d.dep)};
    A.lignes.forEach(x=>{ out.push({i:i,a:l.a,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); }
  return {lignes:out, rd:rd}; }
function lotsVendus(n){ let d=docDe(n); if(d && d.ty==='FV' && sortiePrecedente(d)) d=srcDoc(d); return d&&d.lotsV ? {doc:d.n, lignes:d.lotsV} : {doc:n, lignes:[]}; }
const dejaRetourne = (orig,lot) => L.mv.filter(m=>m.cat==='retour'&&m.orig===orig&&m.lot===lot).reduce((s,m)=>s+(m.retQ||0),0);

{ const dv0=W.docvValider;
  W.docvValider = function(n){ const d=docDe(n);
    if(!d || d.e!==1 || !lignesLot(d).length) return dv0.apply(this, arguments);
    if(d.ty==='BCV'){ const pris={};
      for(const i of lignesLot(d)){ const l=d.lignes[i]; if(!P(l.a).reservation) continue; const A=allouer(l.a,d.dep,l.q,{pris:pris});
        if(A.manque>0) return ko('Réservation impossible', artDe(l.a).d+' : '+FQ(rnd(l.q-A.manque))+' disponible(s) en lots valides au '+d.dep+' pour '+FQ(l.q)+exclus(l.a,d.dep));
        A.lignes.forEach(x=>{ pris[x.lot]=(pris[x.lot]||0)+x.q; }); }
      const r=dv0.apply(this, arguments);
      if(d.e===2){ let nb=0; lignesLot(d).forEach(i=>{ const l=d.lignes[i]; if(P(l.a).reservation) nb+=reserver(d.n,l.a,d.dep,l.q,d.t).lignes.length; }); render(); if(nb) ok('Lots réservés', d.n+' · '+nb+' réservation(s) par lot (FEFO)'); }
      return r; }
    if(d.ty==='BLV' || (d.ty==='FV' && !sortiePrecedente(d))){
      const pl=planSortie(d); if(pl.err) return ko('Lots insuffisants ou non vendables', pl.err);
      d._lots=true; const r=dv0.apply(this, arguments); d._lots=false;
      if(d.e===2){ pl.lignes.forEach(x=>{ const l=d.lignes[x.i]; mouv(x.lot, d.dep, -x.q, {type:d.ty==='BLV'?'Livraison client':'Vente (facture)', cat:'vente', doc:d.n, docTy:d.ty, tiers:d.t, emps:(l.emps||[]).map(e=>({c:e.c,q:+e.q||0}))}); });
        if(pl.rd) lignesLot(d).forEach(i=>{ const l=d.lignes[i]; consommer(pl.rd, l.a, d.dep, pl.lignes.filter(x=>x.i===i), l.q); });
        d.lotsV=pl.lignes; render(); ok('Lots sortis', d.n+' · '+pl.lignes.map(x=>x.lot+' ×'+FQ(x.q)).slice(0,4).join(', ')); }
      return r; }
    if(d.ty==='FRV'){
      if(!d.lotsRetOk) return modal('lot-retour', n);
      const r=dv0.apply(this, arguments);
      if(d.e===2) appliquerRetour(d);
      return r; }
    return dv0.apply(this, arguments); }; }

/* Annulation : réservations libérées, lots d'une livraison remis en stock */
if(typeof W.docAnnuler==='function'){ const an0=W.docAnnuler;
  W.docAnnuler = function(n){ const d=docDe(n), avant=d&&d.e; const r=an0.apply(this, arguments);
    if(d && d.e===7 && avant!==7){ const nb=libererDoc(n,'annulation de '+n);
      if(d.lotsV && d.lotsV.length && !d.lotsAnnules){ d.lotsV.forEach(x=>mouv(x.lot, d.dep, x.q, {type:'Annulation '+d.ty, cat:'entree', doc:n, docTy:d.ty, tiers:d.t})); d.lotsAnnules=true; }
      if(nb || d.lotsAnnules) { render(); ok('Lots mis à jour', n+(nb?' · '+nb+' réservation(s) libérée(s)':'')+(d.lotsAnnules?' · lots remis en stock':'')); } }
    return r; }; }

/* Retour client par lot d'origine */
function lignesRetour(d){ const s=srcDoc(d), V=s?lotsVendus(s.n):{doc:'',lignes:[]};
  return lignesLot(d).map(i=>{ const l=d.lignes[i], lots=V.lignes.filter(x=>x.a===l.a).reduce((acc,x)=>{ const e=acc.find(y=>y.lot===x.lot); if(e) e.q+=x.q; else acc.push({lot:x.lot,q:x.q}); return acc; },[]);
    return {i:i, l:l, orig:V.doc, lots:lots.map(x=>({lot:x.lot, vendu:x.q, ret:dejaRetourne(V.doc,x.lot)}))}; }); }
xmodal('lot-retour', n => { const d=docDe(n); d.lotsRet=d.lotsRet||{}; const G=lignesRetour(d), E=['Disponible','Quarantaine','Contrôle qualité','Non réintégrable'];
  const b=G.map(g=>{ const a=artDe(g.l.a), R=d.lotsRet[g.i]=d.lotsRet[g.i]||{};
    if(!g.lots.length) return '<div class="card" style="padding:12px;margin-bottom:10px"><b>'+esc(a.d)+'</b> · '+FQ(g.l.q)+'<div class="mini" style="color:var(--danger)">Aucun lot vendu retrouvé sur la pièce d\'origine'+(g.orig?' ('+esc(g.orig)+')':'')+' : retour par lot impossible pour cette ligne.</div></div>';
    return '<div class="card" style="padding:12px;margin-bottom:10px"><b>'+esc(a.d)+'</b> <span class="mini">· retour de '+FQ(g.l.q)+' · vendu sur '+esc(g.orig)+'</span>'
      +xtable(['Lot d\'origine','Péremption','>Vendu','>Déjà retourné','>Retourné','État des marchandises'], g.lots.map(x=>{ const v=R[x.lot]||{q:0,etat:CFG.retour};
        return ['<span class="mono">'+esc(x.lot)+'</span>', badgeDlc(x.lot), FQ(x.vendu), FQ(x.ret),
          '<input class="num" style="width:80px" value="'+(v.q||'')+'" onchange="lotRetSet('+qa(n)+','+g.i+','+qa(x.lot)+',\'q\',this.value)">',
          '<select onchange="lotRetSet('+qa(n)+','+g.i+','+qa(x.lot)+',\'etat\',this.value)">'+E.map(e=>'<option'+(v.etat===e?' selected':'')+'>'+e+'</option>').join('')+'</select>']; }))+'</div>'; }).join('');
  return {s:'l', t:'Retour client par lot · '+d.n, b:xnote('Le retour reprend le <b>lot d\'origine</b> (pas de nouveau lot). Disponible : remis en stock au '+esc(d.dep)+' · Quarantaine / contrôle qualité : dépôt '+esc(CFG.quar)+' · Non réintégrable : tracé, sans entrée en stock.','i')+b,
    f:xpied(0,'lotRetOk('+qa(n)+')','Enregistrer et valider le retour')}; });
W.lotRetSet = (n,i,lot,k,v) => { const d=docDe(n); d.lotsRet[i]=d.lotsRet[i]||{}; const R=d.lotsRet[i][lot]=d.lotsRet[i][lot]||{q:0,etat:CFG.retour}; R[k]=k==='q'?xnum(v):v; };
W.lotRetOk = n => { const d=docDe(n), G=lignesRetour(d);
  for(const g of G){ const R=d.lotsRet[g.i]||{}, a=artDe(g.l.a); if(!g.lots.length) return ko('Retour impossible', a.d+' : aucun lot vendu sur la pièce d\'origine');
    let t=0; for(const x of g.lots){ const v=R[x.lot]||{q:0}; if(v.q<0) return ko('Quantité invalide'); if(v.q>rnd(x.vendu-x.ret)) return ko('Retour supérieur au vendu', a.d+' · lot '+x.lot+' : '+FQ(rnd(x.vendu-x.ret))+' retournable(s)'); t=rnd(t+(+v.q||0)); }
    if(t!==rnd(g.l.q)) return ko('Répartition incomplète', a.d+' : '+FQ(t)+' réparti(s) sur les lots pour '+FQ(g.l.q)+' retourné(s)'); }
  d.lotsRetOk=true; closeModal(); W.docvValider(n); };
function appliquerRetour(d){ const G=lignesRetour(d); let nb=0;
  G.forEach(g=>{ const R=d.lotsRet[g.i]||{}; Object.keys(R).forEach(lot=>{ const v=R[lot]; if(!(v.q>0)) return; nb++;
    const base={type:'Retour client', cat:'retour', doc:d.n, docTy:'FRV', tiers:d.t, etat:v.etat, orig:g.orig};
    if(v.etat==='Non réintégrable'){ L.mv.unshift(Object.assign({d:now(), lot:lot, art:g.l.a, dep:'—', q:0, u:user(), retQ:v.q}, base, {etat:'Non réintégrable · '+FQ(v.q)+' hors stock'})); }
    else { mouv(lot, v.etat==='Disponible'?d.dep:CFG.quar, v.q, Object.assign({zone:v.etat==='Disponible'?null:'Quarantaine'}, base)); L.mv[0].retQ=v.q; } }); });
  render(); ok('Retour par lot enregistré', d.n+' · '+nb+' lot(s) · lien avec '+(G[0]&&G[0].orig||'la vente')+' conservé'); }

/* ══════════ CAISSE ══════════ */
function planCaisse(){ const dep=DB.depot, pris={}, out=[];
  for(const l of (S.cart||[])){ if(!gere(l.r)) continue; const A=allouer(l.r,dep,l.q,{pris:pris});
    if(A.manque>0) return {err:artDe(l.r).d+' : '+FQ(rnd(l.q-A.manque))+' disponible(s) en lots valides au '+dep+' pour '+FQ(l.q)+exclus(l.r,dep)};
    A.lignes.forEach(x=>{ out.push({r:l.r,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); }
  return {lignes:out}; }
if(typeof W.encaisser==='function'){ const en0=W.encaisser;
  W.encaisser = function(){ const pl=planCaisse(); if(pl.err) return ko('Vente impossible : lots insuffisants', pl.err);
    const n='TK-2026-00'+CAISSE.prochain, av=CAISSE.tickets, cl=nomTiers(S.client)||'Client comptoir';
    const r=en0.apply(this, arguments);
    if(CAISSE.tickets>av && pl.lignes.length){ pl.lignes.forEach(x=>mouv(x.lot, DB.depot, -x.q, {type:'Vente caisse', cat:'vente', doc:n, docTy:'TK', tiers:cl})); }
    return r; }; }
if(typeof W.renderPOS==='function'){ const rp0=W.renderPOS;
  W.renderPOS = function(){ const r=rp0.apply(this, arguments);
    try{ const C=document.querySelectorAll('#posRoot .cl'), pris={};
      (S.cart||[]).forEach((l,i)=>{ const el=C[i]; if(!el || !gere(l.r)) return; const A=allouer(l.r,DB.depot,l.q,{pris:pris}); A.lignes.forEach(x=>{ pris[x.lot]=(pris[x.lot]||0)+x.q; });
        const ex=lotsArt(l.r,DB.depot).filter(x=>statut(x)==='Expiré'||statut(x)==='Bloqué');
        const h='<div class="mini lot-pos" style="margin-top:2px;'+(A.manque>0?'color:var(--danger);font-weight:600':'color:var(--ink-3)')+'">'
          +(A.manque>0?'⚠ Lots valides insuffisants ('+FQ(rnd(l.q-A.manque))+' disponible(s))':'Lot '+A.lignes.map(x=>esc(x.lot)+(dlcLot(x.lot)?' · DLC '+fr(dlcLot(x.lot)):'')+(A.lignes.length>1?' ×'+FQ(x.q):'')).join(' + '))
          +(ex.length?' · <span style="color:var(--danger)">'+ex.length+' lot(s) expiré(s) ou bloqué(s) exclu(s)</span>':'')+'</div>';
        const t=el.firstElementChild||el; t.insertAdjacentHTML('beforeend', h); }); }catch(e){ console.error(e); }
    return r; }; }

/* ══════════ TRANSFERTS ══════════ */
const trCur = () => (X.tr||[]).find(t=>t.n===X.trEd);
function planTransfert(t){ const pris={}, out=[];
  for(let i=0;i<t.l.length;i++){ const l=t.l[i]; if(!gere(l.r) || !(l.q>0)) continue; const exp=t.vers===CFG.quar;
    if(l.lots && l.lots.length){ const e=verifSel(l.r, t.de, l.q, l.lots); if(e && !(exp && /expiré/.test(e))) return {err:artDe(l.r).d+' : '+e}; l.lots.forEach(x=>{ out.push({i:i,r:l.r,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); continue; }
    const A=allouer(l.r, t.de, l.q, {pris:pris, expire:exp});
    if(A.manque>0) return {err:artDe(l.r).d+' : '+FQ(rnd(l.q-A.manque))+' disponible(s) en lots au '+t.de+' pour '+FQ(l.q)+exclus(l.r,t.de)};
    A.lignes.forEach(x=>{ out.push({i:i,r:l.r,lot:x.lot,q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); }
  return {lignes:out}; }
if(typeof W.trValider==='function'){ const tv0=W.trValider;
  W.trValider = function(){ const t=trCur(); if(!t || t.st!==0) return tv0.apply(this, arguments);
    const pl=planTransfert(t); if(pl.err) return ko('Lots insuffisants au dépôt source', pl.err);
    const r=tv0.apply(this, arguments);
    if(t.st===1){ pl.lignes.forEach(x=>mouv(x.lot, t.de, -x.q, {type:'Transfert (sortie)', cat:'transfert', doc:t.n, docTy:'TR', tiers:t.de+' → '+t.vers, stock:false})); t.lotsT=pl.lignes; render(); }
    return r; }; }
if(typeof W.trDevalider==='function'){ const td0=W.trDevalider;
  W.trDevalider = function(){ const t=trCur(), av=t&&t.st; const r=td0.apply(this, arguments);
    if(t && av===1 && t.st===0 && t.lotsT){ t.lotsT.forEach(x=>mouv(x.lot, t.de, x.q, {type:'Annulation transfert', cat:'transfert', doc:t.n, docTy:'TR', stock:false})); delete t.lotsT; render(); }
    return r; }; }
if(typeof W.trReceptionner==='function'){ const tr0=W.trReceptionner;
  W.trReceptionner = function(){ const t=trCur(), av=t&&t.st; const r=tr0.apply(this, arguments);
    if(t && av===2 && t.st===3 && t.lotsT){ t.l.forEach((l,i)=>{ let recu=l.rc!=null?l.rc:l.q; t.lotsT.filter(x=>x.i===i).forEach(x=>{ const e=Math.min(recu,x.q); recu=rnd(recu-e); x.rc=e;
        if(e>0) mouv(x.lot, t.vers, e, {type:'Transfert (entrée)', cat:'transfert', doc:t.n, docTy:'TR', tiers:t.de+' → '+t.vers, stock:false});
        if(x.q>e) trace(x.lot,'Écart de transfert',FQ(rnd(x.q-e))+' non reçu(s) · '+(t.just||''),{dep:t.vers,q:-rnd(x.q-e),doc:t.n,docTy:'TR',cat:'transfert'}); }); }); render(); }
    return r; }; }

/* ══════════ INVENTAIRE : écart par lot ══════════ */
if(typeof W.invValider==='function'){ const iv0=W.invValider;
  W.invValider = function(){ const c=X.inv&&X.inv.list&&X.inv.list.find(x=>x.id===X.inv.sel), av=c&&c.st, adj=[];
    if(c) Object.keys(c.cmpt||{}).forEach(k=>{ const p=k.indexOf('|'); if(p<0 || c.cmpt[k]==null) return; const lot=k.slice(p+1); if(!M.lot[lot] || M.lot[lot].art!==k.slice(0,p)) return;   /* lot rattaché à l'article de la ligne uniquement */ const e=rnd(c.cmpt[k]-qd(lot,c.dep)); if(e) adj.push({lot:lot,q:e}); });
    const r=iv0.apply(this, arguments);
    if(c && av!=='Validée' && c.st==='Validée' && adj.length){ adj.forEach(x=>mouv(x.lot, c.dep, x.q, {type:'Inventaire (écart de lot)', cat:'inventaire', doc:c.id, docTy:'INV', stock:false})); render(); }
    return r; }; }

/* ══════════ RÉCEPTION SUR COMMANDE (/achats/reception-bc) ══════════
   L'écran valide la réception sans pièce : une pièce virtuelle « REC-<BC> » porte la saisie des lots
   (même fenêtre que la réception) ; à la validation, les lots sont créés et le stock entre au dépôt choisi. */
function pseudoRbc(R){ const bc=docDe(R.bc)||{}, n='REC-'+R.bc;
  const lignes=R.lignes.filter(l=>gere(l.r)&&l.reel>0).map(l=>{ const lb=(bc.lignes||[]).find(x=>x.a===l.r)||{}; return {a:l.r, q:l.reel, pu:lb.pu||artDe(l.r).cmup||0, emps:l.emp?[{c:l.emp,q:l.reel}]:[]}; });
  let p=L.docs[n]; if(!p) p=L.docs[n]={n:n, ty:'BRC', tyl:'Réception sur commande', _rbc:true, e:1, d:AUJFR, t:bc.t||'', tc:bc.tc||'', source:R.bc, cours:bc.dev ? DV_API.coursPropose(bc.dev, AUJFR)||bc.cours : 1, /* cours à la date de la réception */ lignes:[], lotsR:{}};
  const sig=JSON.stringify(lignes.map(l=>[l.a,l.q])); if(p._sig!==sig){ p.lignes=lignes; p.lotsR={}; p.lotsRok=false; p._sig=sig; }
  p.dep=R.dep||bc.dep||'DEP-RESERVE'; p.lignes.forEach((l,i)=>{ l.emps=lignes[i].emps; }); return p; }
if(typeof W.validerReceptionBC==='function'){ const vr0=W.validerReceptionBC;
  W.validerReceptionBC = function(){ const R=X.rbcs&&X.rbcs[X.rbcSel];
    if(!R || R.fait || !R.lignes.some(l=>gere(l.r)&&l.reel>0)) return vr0.apply(this, arguments);
    const p=pseudoRbc(R); initRecep(p); if(!p.lotsRok || erreursRecep(p).length) return modal('lot-recep', p.n);
    const r=vr0.apply(this, arguments);
    if(R.fait){ p.e=2; const c=creerLotsRecep(p); render(); ok('Lots enregistrés', R.bc+' · '+c.length+' lot(s) : '+c.slice(0,4).join(', ')+' · stock entré au '+p.dep); }
    return r; }; }

/* ══════════ ENTRÉES ET SORTIES DE STOCK (/stocks/entrees, /stocks/sorties) ══════════
   Entrée : lot obligatoire pour un article géré par lot — lot existant réalimenté ou nouveau lot (n° automatique).
   Sortie : lot choisi (un ou plusieurs), sinon FEFO automatique. Lots bloqués, en quarantaine ou expirés :
   uniquement avec le motif Péremption, Casse ou Démarque. Le module garde le stock article et dépôt ; les lots sont mouvementés ici. */
const sdCur = k => { const D=X.sd&&X.sd.docs&&X.sd.docs[k]; return D ? D.find(d=>d.n===X.sd.sel[k]) : null; };
const MOT_DESTR = ['Péremption','Casse','Démarque'];
const sdTous = (k,d) => k==='sorties' && MOT_DESTR.indexOf(d.motif)>=0;
/* lot expiré : sortie uniquement pour destruction (motif Péremption) ; Casse et Démarque acceptent bloqué / quarantaine, pas l'expiré */
const sdExpireOk = (k,d) => k==='sorties' && d.motif==='Péremption';
function planSd(k,d){ const out=[], pris={}, tous=sdTous(k,d), expOk=sdExpireOk(k,d);
  for(let i=0;i<d.lignes.length;i++){ const l=d.lignes[i], a=artDe(l.r); if(!gere(l.r) || !(l.q>0)) continue;
    if(k==='entrees'){ const p=P(l.r);
      if(l.lotNew){ if(p.peremption && p.peremptionOblig && !l.lotNew.dlc) return {err:a.d+' : date de péremption obligatoire pour le nouveau lot'};
        if(p.lotFOblig && !String(l.lotNew.lotF||'').trim()) return {err:a.d+' : n° de lot fournisseur obligatoire'}; out.push({i:i, neuf:l.lotNew, q:l.q}); }
      else if(l.lot && M.lot[l.lot] && M.lot[l.lot].art===l.r) out.push({i:i, lot:l.lot, q:l.q});
      else return {err:a.d+' : lot obligatoire — choisissez un lot existant ou « Nouveau lot » (carte Lots des lignes)'};
      continue; }
    const sel = l.lots&&l.lots.length ? l.lots : (l.lot ? [{lot:l.lot,q:l.q}] : null);
    if(sel){ const ex=sel.find(x=>expire(x.lot)); if(ex && !expOk) return {err:a.d+' : lot '+ex.lot+' expiré le '+fr(dlcLot(ex.lot))+' — sortie bloquée (seul le motif Péremption, pour destruction, l\'autorise)'};
      const e=verifSel(l.r, d.dep, l.q, sel, '', tous); if(e) return {err:a.d+' : '+e+(tous?'':' — un lot bloqué ou en quarantaine ne sort qu\'avec le motif Péremption, Casse ou Démarque')};
      sel.forEach(x=>{ out.push({i:i, lot:x.lot, q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); continue; }
    const A=allouer(l.r, d.dep, l.q, {pris:pris, tous:tous, sansExpire:!expOk});
    if(A.manque>0) return {err:a.d+' : '+FQ(rnd(l.q-A.manque))+' disponible(s) en lots au '+d.dep+' pour '+FQ(l.q)+(tous?'':exclus(l.r,d.dep))};
    A.lignes.forEach(x=>{ out.push({i:i, lot:x.lot, q:x.q}); pris[x.lot]=(pris[x.lot]||0)+x.q; }); }
  return {lignes:out}; }
/* le module existant ne mouvemente que le stock article / dépôt : le lot des lignes gérées par lot est masqué pendant son traitement */
function sansLot(d, fn){ const g=d.lignes.map(l=>gere(l.r)?l.lot:null); d.lignes.forEach(l=>{ if(gere(l.r)) l.lot=''; });
  try{ return fn(); } finally { d.lignes.forEach((l,i)=>{ if(g[i]!==null && !l.lot) l.lot=g[i]; }); } }
if(typeof W.sdValider==='function'){ const sv0=W.sdValider;
  W.sdValider = function(k){ const d=sdCur(k); if(!d || d.st!=='Brouillon' || !d.lignes.some(l=>gere(l.r))) return sv0.apply(this, arguments);
    /* entrée d'un article suivi par n° de série : une ligne par numéro, quantité 1 */
    const ns=k==='entrees' && d.lignes.find(l=>serie(l.r) && l.q!==1);
    if(ns) return ko('Suivi par n° de série', artDe(ns.r).d+' : une ligne par n° de série, quantité 1 (saisie '+FQ(ns.q)+').');
    const pl=planSd(k,d); if(pl.err) return ko(k==='entrees'?'Lot requis':'Lots insuffisants ou non sortables', pl.err);
    const self=this, args=arguments, r=sansLot(d, ()=>sv0.apply(self, args));
    if(d.st==='Validé'){ const sg=k==='entrees'?1:-1;
      pl.lignes.forEach(x=>{ const l=d.lignes[x.i]; let lot=x.lot;
        if(x.neuf){ lot=nouveauNo(); M.lot[lot]={art:l.r, dlc:x.neuf.dlc?dObj(x.neuf.dlc):null, statut:'Libre', recu:fr(d.date)||AUJFR, fourn:x.neuf.fourn||'', lotF:String(x.neuf.lotF||'').trim(), dfab:x.neuf.dfab||'',
            entree:d.date||AUJ, c:+l.cu||artDe(l.r).cmup||0, ini:x.q, docs:{bc:'',brc:'',fa:''}, origine:d.n}; normMaster(lot); l.lot=lot; l.lotNew=null; x.lot=lot; }
        else if(sg>0){ const m=M.lot[lot]; m.ini=rnd((m.ini||0)+x.q); }
        mouv(lot, d.dep, sg*x.q, {type:k==='entrees'?'Entrée de stock':'Sortie de stock', cat:k==='entrees'?'entree':'sortie', doc:d.n, docTy:k==='entrees'?'EN':'SOR', etat:d.motif, stock:false}); });
      d.lotsV=pl.lignes; render(); ok('Lots mouvementés', d.n+' · '+pl.lignes.map(x=>x.lot+' '+(sg>0?'+':'−')+FQ(x.q)).slice(0,4).join(', ')); }
    return r; }; }
if(typeof W.sdAnnulerOk==='function'){ const sa0=W.sdAnnulerOk;
  W.sdAnnulerOk = function(k){ const d=sdCur(k); if(!d || !d.lotsV) return sa0.apply(this, arguments);
    const self=this, args=arguments, r=sansLot(d, ()=>sa0.apply(self, args));
    if(d.st==='Annulé' && !d.lotsAnnules){ const sg=k==='entrees'?-1:1; d.lotsV.forEach(x=>mouv(x.lot, d.dep, sg*x.q, {type:'Annulation '+(k==='entrees'?'entrée':'sortie')+' de stock', cat:'ajust', doc:d.n, docTy:k==='entrees'?'EN':'SOR', stock:false})); d.lotsAnnules=true; render(); }
    return r; }; }
W.lotSdSet = (k,i,v) => { const d=sdCur(k), l=d&&d.lignes[i]; if(!l || d.st!=='Brouillon') return; if(v==='+new') return modal('lot-sd-new', k+'|'+i); l.lot=v; l.lotNew=null; l.lots=null; render(); };
xmodal('lot-sd-new', c => { const [k,i]=c.split('|'), d=sdCur(k), l=d.lignes[+i], v=l.lotNew||{}, p=P(l.r);
  return {s:'m', t:'Nouveau lot · '+esc(artDe(l.r).d), b:'<div class="mini" style="margin-bottom:8px">Numéro interne attribué à la validation de '+esc(d.n)+' ('+esc(CFG.prefixe)+'…) · quantité '+FQ(l.q)+' · dépôt '+esc(d.dep)+'</div>'
    +'<div class="frow fr2"><div class="f"><label>'+(serie(l.r)?'N° de série <span class="req">*</span>':'N° de lot fournisseur'+(p.lotFOblig?' <span class="req">*</span>':''))+'</label><input id="lsn-f" value="'+esc(v.lotF||'')+'"></div><div class="f"><label>Fournisseur / origine</label><input id="lsn-o" value="'+esc(v.fourn||'')+'" placeholder="facultatif"></div></div>'
    +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Date de fabrication</label><input id="lsn-fab" type="date" value="'+esc(v.dfab||'')+'"></div><div class="f"><label>Date de péremption'+(p.peremption&&p.peremptionOblig?' <span class="req">*</span>':'')+'</label><input id="lsn-dlc" type="date" value="'+esc(v.dlc||'')+'"></div></div>',
    f:xpied(0,'lotSdNewOk('+qa(c)+')','Enregistrer le nouveau lot')}; });
W.lotSdNewOk = c => { const [k,i]=c.split('|'), d=sdCur(k), l=d.lignes[+i], p=P(l.r), g=id=>document.getElementById(id).value, v={lotF:g('lsn-f').trim(), fourn:g('lsn-o').trim(), dfab:g('lsn-fab'), dlc:g('lsn-dlc')};
  if(p.peremption && p.peremptionOblig && !v.dlc) return ko('Péremption obligatoire','Paramètre de l\'article');
  if(serie(l.r) && !v.lotF) return ko('N° de série obligatoire','Article suivi par n° de série');
  if(p.lotFOblig && !v.lotF) return ko('N° de lot fournisseur obligatoire');
  if(v.dfab && v.dlc && v.dlc<=v.dfab) return ko('Dates incohérentes','La péremption doit suivre la fabrication');
  if(v.dfab && v.dfab>(d.date||AUJ)) return ko('Date de fabrication postérieure à l\'entrée');
  v.art=l.r; l.lotNew=v; l.lot=''; closeModal(); render(); ok('Nouveau lot préparé', 'Créé à la validation de '+d.n+(v.dlc?' · DLC '+fr(v.dlc):'')); };

/* Stocks › Réservations › Honorer (ext-stock-fusion.js) : article géré par lot → lot obligatoire, lots valides proposés
   du plus proche de sa péremption au plus lointain, lots expirés / bloqués / en quarantaine affichés mais non sélectionnables. */
if(MODALS['rsv-hon']){ const rh0=MODALS['rsv-hon'];
  MODALS['rsv-hon'] = function(i){ const o=rh0.apply(this, arguments), r=X.rsv&&X.rsv[i]; if(!o || !r || !gere(r.r)) return o;
    const L2=lotsArt(r.r, r.dep).sort(ordreFefo), ok2=L2.filter(l=>dispoLot(l,r.dep)>0), ko2=L2.filter(l=>dispoLot(l,r.dep)<=0);
    const sel='<select data-k="hl">'+(ok2.length?'':'<option value="">Aucun lot valide</option>')
      +ok2.map((l,k)=>'<option value="'+esc(l)+'"'+(k===0?' selected':'')+'>'+esc(l)+' · '+FQ(dispoLot(l,r.dep))+' · '+(dlcLot(l)?'DLC '+fr(dlcLot(l)):'sans date')+(k===0?' (FEFO)':'')+'</option>').join('')
      +ko2.map(l=>'<option value="'+esc(l)+'" disabled>'+esc(l)+' · '+(expire(l)?'expiré le '+fr(dlcLot(l)):statut(l).toLowerCase())+' · bloqué</option>').join('')+'</select>';
    o.b=o.b.replace(/<select data-k="hl">[\s\S]*?<\/select>/, sel).replace('Le lot le plus proche de sa date limite est proposé.','Article géré par lot : lot obligatoire. Le lot valide le plus proche de sa péremption est proposé ; les lots expirés ou bloqués ne peuvent pas sortir.');
    return o; }; }
if(typeof W.rsvHonOk==='function'){ const ro0=W.rsvHonOk;
  W.rsvHonOk = function(i){ const r=X.rsv&&X.rsv[i]; if(!r || !gere(r.r)) return ro0.apply(this, arguments);
    const m=mb(), lot=(m.querySelector('[data-k=hl]')||{}).value, q=xnum((m.querySelector('[data-k=hq]')||{}).value);
    if(!lot) return ko('Lot obligatoire', artDe(r.r).d+' est géré par lot : choisissez un lot valide.');
    if(!lotDe(lot, r.r)) return ko('Lot d\'un autre article', lot);
    if(expire(lot)) return ko('Lot expiré', 'Le lot '+lot+' a expiré le '+fr(dlcLot(lot))+' : sortie bloquée.');
    const d=dispoLot(lot, r.dep); if(q>d) return ko('Lot insuffisant', 'Le lot '+lot+' n\'a que '+FQ(d)+' disponible(s) au '+r.dep+' (statut '+statut(lot).toLowerCase()+').');
    return ro0.apply(this, arguments); }; }

/* Inventaire › comptage par scan : le lot choisi doit appartenir à l'article scanné.
   Lot d'un autre article → message explicite et choix du lot remis à « FEFO (auto) ». */
if(typeof W.invScan==='function'){ const is0=W.invScan;
  W.invScan = function(){ const r=is0.apply(this, arguments), x=X.inv&&X.inv.last;
    if(x && x.lotInconnu && x.hors){ const m=M.lot[x.lotInconnu];
      if(m && m.art!==x.hors.r){ X.inv.lot=''; render(); ko('Lot d\'un autre article', 'Le lot '+x.lotInconnu+' appartient à '+artDe(m.art).d+', pas à '+x.hors.d+' : choix du lot remis en FEFO, rescannez.'); } }
    return r; }; }
W.lotInvSet = v => { X.inv.lot=v; };

/* ══════════ CHOIX MANUEL DES LOTS (pièce de vente ou transfert) ══════════ */
function ctxChoix(c){ const p=c.split('|'); if(p[0]==='doc'){ const d=docDe(p[1]), i=+p[2], l=d.lignes[i], brf=d.ty==='BRF';
    return {r:l.a, q:l.q, dep:d.dep, resDoc:brf?'':resDocDe(d), sel:(d.lotsSel||{})[i]||null, save:v=>{ d.lotsSel=d.lotsSel||{}; d.lotsSel[i]=v; }, lib:d.n, tous:brf, prefere:brf?lotsOrigineAchat(d):null}; }
  if(p[0]==='sd'){ const k=p[1], d=(X.sd.docs[k]||[]).find(x=>x.n===p[2]), i=+p[3], l=d.lignes[i];
    return {r:l.r, q:l.q, dep:d.dep, resDoc:'', sel:l.lots&&l.lots.length?l.lots:(l.lot?[{lot:l.lot,q:l.q}]:null), save:v=>{ l.lots=v; l.lot=''; }, lib:d.n, tous:sdTous(k,d), sansExpire:!sdExpireOk(k,d)}; }
  const t=(X.tr||[]).find(x=>x.n===p[1]), i=+p[2], l=t.l[i]; return {r:l.r, q:l.q, dep:t.de, resDoc:'', sel:l.lots||null, save:v=>{ l.lots=v; }, lib:t.n, quar:t.vers===CFG.quar}; }
const CHX = {};
xmodal('lot-choix', c => { const x=ctxChoix(c), a=artDe(x.r);
  if(!CHX[c]){ const base = x.sel || allouer(x.r, x.dep, x.q, {resDoc:x.resDoc, tous:x.tous, sansExpire:x.sansExpire, prefere:x.prefere}).lignes; CHX[c]={}; base.forEach(y=>{ CHX[c][y.lot]=y.q; }); }
  const lots=lotsArt(x.r, x.dep).sort(ordreFefo), der=CFG.expireBloque===false || (P(x.r).venteExpire && can('LOT_DEROGATION')) || x.quar || (x.tous && !x.sansExpire);
  const t=rnd(Object.keys(CHX[c]).reduce((s,k)=>s+(+CHX[c][k]||0),0));
  return {s:'l', t:'Choix des lots · '+esc(a.d)+' · '+x.lib, b:
    '<div class="frow fr2" style="align-items:end"><div class="f"><label>Scanner ou saisir un n° de lot</label><input id="lc-scan" placeholder="N° de lot ou QR code" onkeydown="if(event.key===\'Enter\'){event.preventDefault();lotChoixScan('+qa(c)+',this.value)}"></div>'
    +'<div class="mini" style="padding-bottom:10px">À répartir : <b>'+FQ(x.q)+'</b> · réparti : <b style="'+(t!==rnd(x.q)?'color:var(--danger)':'color:var(--ok)')+'">'+FQ(t)+'</b> · ordre FEFO (péremption la plus proche d\'abord)</div></div>'
    +(x.tous?xnote('Lots bloqués ou en quarantaine acceptés ici (retour fournisseur, sortie pour péremption, casse ou démarque)'+(x.sansExpire?' ; un lot <b>expiré</b> reste bloqué (motif Péremption uniquement).':' ; lots expirés compris.'),'i'):'')
    +xtable(['Lot','Péremption','Statut','>Disponible','>Quantité'], lots.map(l=>{ const s=statut(l), exp=expire(l), dsp=dispoLot(l,x.dep,{resDoc:x.resDoc, expire:exp&&der&&!x.sansExpire, tous:x.tous, sansExpire:x.sansExpire}),
        bloq=x.tous ? (exp&&x.sansExpire) : ((s==='Bloqué'||s==='Quarantaine')||(exp&&!der));
      return ['<span class="mono">'+esc(l)+'</span>'+(M.lot[l].reprise?' <span class="mini">(reprise)</span>':''), badgeDlc(l), badgeSt(l), FQ(dsp),
        bloq?'<span class="mini" style="color:var(--danger)">'+(exp?'expiré le '+fr(dlcLot(l))+' · bloqué':'non sortable ('+s.toLowerCase()+')')+'</span>'
            :'<input class="num" style="width:80px" value="'+(CHX[c][l]||'')+'" onchange="lotChoixSet('+qa(c)+','+qa(l)+',this.value)">']; })),
    f:'<button class="b b-s" onclick="lotChoixFefo('+qa(c)+')">Revenir au FEFO automatique</button><div class="sp"><button class="b b-s" onclick="closeModal()">Annuler</button><button class="b b-p" onclick="lotChoixOk('+qa(c)+')">Enregistrer le choix</button></div>'}; });
W.lotChoix = c => { delete CHX[c]; const x=ctxChoix(c); if(!P(x.r).manuel) return ko('Sélection manuelle non autorisée','Paramètre de l\'article : affectation FEFO automatique'); modal('lot-choix', c); };
W.lotChoixSet = (c,l,v) => { CHX[c][l]=xnum(v); modal('lot-choix', c); };
W.lotChoixScan = (c,v) => { const x=ctxChoix(c), l=String(v||'').trim(); if(!M.lot[l] || M.lot[l].art!==x.r) return ko('Lot introuvable', l+' n\'est pas un lot de '+artDe(x.r).d);
  const t=Object.keys(CHX[c]).filter(k=>k!==l).reduce((s,k)=>s+(+CHX[c][k]||0),0); CHX[c][l]=Math.min(dispoLot(l,x.dep,{resDoc:x.resDoc, tous:x.tous}), Math.max(0,rnd(x.q-t))); modal('lot-choix', c); };
W.lotChoixFefo = c => { const x=ctxChoix(c); x.save(null); delete CHX[c]; closeModal(); render(); ok('Affectation FEFO', 'Les lots seront affectés automatiquement à la validation'); };
W.lotChoixOk = c => { const x=ctxChoix(c), sel=Object.keys(CHX[c]).filter(k=>CHX[c][k]>0).map(k=>({lot:k,q:rnd(CHX[c][k])}));
  const e=verifSel(x.r, x.dep, x.q, sel, x.resDoc, x.tous); if(e && !(x.quar && /expiré/.test(e))) return ko('Choix des lots incorrect', e);
  x.save(sel); delete CHX[c]; closeModal(); render(); ok('Lots choisis', sel.map(y=>y.lot+' ×'+FQ(y.q)).join(', ')); };

/* ══════════ FICHE LOT, ACTIONS, ÉTIQUETTES ══════════ */
const qrSvg = (t,px) => { try{ const q=qrcode(0,'M'); q.addData(String(t)); q.make(); return q.createSvgTag(px||3,2); }catch(e){ return ''; } };
const lienDoc = n => { if(!n) return '—'; if(docDe(n)) return '<a href="javascript:void(0)" onclick="closeModal();go(\'/document/'+esc(n)+'\')">'+esc(n)+'</a>';
  if((X.tr||[]).some(t=>t.n===n)) return '<a href="javascript:void(0)" onclick="closeModal();go(\'/stocks/transferts\');trOuvrir(\''+esc(n)+'\')">'+esc(n)+'</a>'; return esc(n); };
const sommeCat = (lot,cat) => rnd(Math.abs(L.mv.filter(m=>m.lot===lot&&m.cat===cat).reduce((s,m)=>s+(cat==='retour'?(m.retQ||m.q):m.q),0)));
const transfere = lot => rnd(L.mv.filter(m=>m.lot===lot&&m.type==='Transfert (entrée)').reduce((s,m)=>s+m.q,0));
const emplacements = (lot,dep) => { const lm=locMap(); return M.stk.filter(s=>s.lot===lot&&(!dep||lm[s.loc]===dep)).map(s=>s.loc+' ('+FQ(s.qte)+')'); };
xmodal('lot-fiche', lot => { const m=M.lot[lot]; if(!m) return {s:'s',t:'Lot introuvable',b:esc(lot),f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'};
  const a=artDe(m.art), g=can('STOCK_GESTION'), D=depsLot(lot), H=L.mv.filter(x=>x.lot===lot);
  const info = (l,v) => '<div><div class="mini">'+l+'</div><div style="font-weight:600">'+v+'</div></div>';
  return {s:'l', t:'Lot '+esc(lot)+' · '+esc(a.d), b:
    '<div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:280px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">'
      +info('Statut',badgeSt(lot)+(m.motif?' <span class="mini">'+esc(m.motif)+'</span>':''))+info('Article',esc(a.d)+' <span class="mini mono">'+esc(m.art)+'</span>')+info('Fournisseur',esc(m.fourn||'—'))
      +info('Lot fournisseur',esc(m.lotF||'—'))+info('Date d\'entrée',fr(m.entree)||'—')+info('Fabrication',fr(m.dfab)||'—')
      +info('Péremption',badgeDlc(lot))+info('Coût d\'achat unitaire',F(m.c||0)+' Ar')+info('Prix de vente applicable',F(a.pv||0)+' Ar HT')
      +info('Commande',lienDoc(m.docs&&m.docs.bc))+info('Réception',lienDoc(m.docs&&m.docs.brc))+info('Facture',lienDoc(m.docs&&m.docs.fa))
    +'</div><div style="text-align:center">'+qrSvg(lot,3)+'<div class="mono mini">'+esc(lot)+'</div></div></div>'
    +'<div class="grid" style="margin-top:12px">'+xkpi('Initiale',FQ(m.ini||0),a.u)+xkpi('Disponible',FQ(qTot(lot)),a.u)+xkpi('Réservée',FQ(resLot(lot)),a.u)+xkpi('Vendue',FQ(sommeCat(lot,'vente')),a.u)
      +xkpi('Transférée',FQ(transfere(lot)),a.u)+xkpi('Retournée',FQ(sommeCat(lot,'retour')),a.u)+'</div>'
    +'<h4 style="margin:12px 0 6px">Stock par dépôt</h4>'+xtable(['Dépôt','Emplacements','>Quantité','>Réservée','>Disponible'], D.map(x=>[esc(x.dep+' · '+depN(x.dep)), esc(emplacements(lot,x.dep).join(', ')||(wms(x.dep)?'hors emplacement':'—')), FQ(x.q), FQ(resLot(lot,x.dep)), FQ(dispoLot(lot,x.dep))]))
    +'<h4 style="margin:12px 0 6px">Historique des mouvements ('+H.length+')</h4><div style="max-height:220px;overflow:auto">'
    +xtable(['Date','Mouvement','Pièce','Dépôt','Tiers','>Quantité','Détail','Par'], H.map(x=>[esc(x.d), esc(x.type), lienDoc(x.doc), esc(x.dep), esc(x.tiers||''), x.q?(x.q>0?'+':'')+FQ(x.q):'—', esc(x.etat||''), esc(x.u||'')]))+'</div>',
    f:'<button class="b b-s" onclick="lotEtiquette('+qa(lot)+')">Imprimer l\'étiquette</button>'
      +(g?' <button class="b b-s" onclick="modal(\'lot-edit\','+qa(lot)+')">Modifier</button>'
        +' <button class="b b-s" onclick="modal(\'lot-statut\','+qa(lot)+')">'+(m.statut==='Libre'||!m.statut?'Bloquer / quarantaine':'Changer le statut')+'</button>'
        +' <button class="b b-s" onclick="modal(\'lot-transf\','+qa(lot)+')">Transférer</button>'
        +' <button class="b b-s" onclick="modal(\'lot-ajust\','+qa(lot)+')">Ajuster</button>':'')
      +'<div class="sp"><button class="b b-p" onclick="closeModal()">Fermer</button></div>'}; });
W.lotFiche = lot => modal('lot-fiche', lot);
xmodal('lot-statut', lot => { const m=M.lot[lot];
  return {s:'m', t:'Statut du lot '+esc(lot), b:'<div class="f"><label>Nouveau statut <span class="req">*</span></label><select id="ls-st">'
    +[['Libre','Disponible (libérer)'],['Bloqué','Bloqué'],['Quarantaine','Quarantaine']].map(o=>'<option value="'+o[0]+'"'+((m.statut||'Libre')===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></div>'
    +'<div class="f" style="margin-top:10px"><label>Motif <span class="req">*</span></label><textarea id="ls-m" rows="2">'+esc(m.motif||'')+'</textarea></div>'
    +'<div class="mini" style="margin-top:6px">Un lot bloqué ou en quarantaine n\'est proposé ni à la vente, ni aux transferts (sauf vers la quarantaine). Le statut est partagé avec le WMS.</div>',
    f:xpied(0,'lotStatutOk('+qa(lot)+')','Appliquer')}; });
W.lotStatutOk = lot => { if(!can('STOCK_GESTION')) return ko('Droit insuffisant'); const m=M.lot[lot], s=document.getElementById('ls-st').value, mo=document.getElementById('ls-m').value.trim();
  if(!mo) return ko('Motif obligatoire','Indiquez la raison du changement de statut');
  if(!confirm('Passer le lot '+lot+' en « '+(s==='Libre'?'Disponible':s)+' » ?')) return;
  const av=statut(lot); m.statut=s; m.motif=s==='Libre'?'':mo; trace(lot,'Changement de statut',av+' → '+statut(lot)+' · '+mo,{cat:'statut'}); modal('lot-fiche',lot); render(); ok('Statut du lot mis à jour', lot+' · '+statut(lot)); };
xmodal('lot-edit', lot => { const m=M.lot[lot];
  return {s:'m', t:'Modifier le lot '+esc(lot), b:'<div class="frow fr2"><div class="f"><label>N° de lot fournisseur</label><input id="le-f" value="'+esc(m.lotF||'')+'"></div><div class="f"><label>Date de fabrication</label><input id="le-fab" type="date" value="'+esc(m.dfab||'')+'"></div></div>'
    +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Date de péremption</label><input id="le-dlc" type="date" value="'+esc(dlcLot(lot))+'"><span class="hint">Toute modification est tracée dans l\'historique du lot.</span></div><div class="f"><label>Fournisseur</label><input value="'+esc(m.fourn||'')+'" readonly></div></div>'
    +'<div class="mini" style="margin-top:8px">La quantité ne se modifie pas ici : utilisez « Ajuster » (mouvement de stock) ou un inventaire.</div>', f:xpied(0,'lotEditOk('+qa(lot)+')','Enregistrer')}; });
W.lotEditOk = lot => { const m=M.lot[lot], f=document.getElementById('le-f').value.trim(), fab=document.getElementById('le-fab').value, dl=document.getElementById('le-dlc').value, ch=[];
  if(P(m.art).peremptionOblig && !dl && !m.reprise) return ko('Péremption obligatoire','Paramètre de l\'article');
  if(fab && dl && dl<=fab) return ko('Dates incohérentes','La péremption doit suivre la fabrication');
  if(f!==(m.lotF||'')) ch.push('lot fournisseur '+(m.lotF||'—')+' → '+(f||'—')); if(fab!==(m.dfab||'')) ch.push('fabrication '+(fr(m.dfab)||'—')+' → '+(fr(fab)||'—')); if(dl!==dlcLot(lot)) ch.push('péremption '+(fr(dlcLot(lot))||'—')+' → '+(fr(dl)||'—'));
  if(!ch.length){ closeModal(); return ok('Aucune modification'); }
  m.lotF=f; m.dfab=fab; m.dlc=dl?dObj(dl):null; trace(lot,'Modification du lot',ch.join(' · '),{cat:'info'}); modal('lot-fiche',lot); render(); ok('Lot modifié', ch.join(' · ')); };
xmodal('lot-ajust', lot => { const D=depsLot(lot), all=DB.depots.filter(d=>d.actif!==false);
  return {s:'m', t:'Ajuster le lot '+esc(lot), b:'<div class="frow fr2"><div class="f"><label>Dépôt <span class="req">*</span></label><select id="la-d">'+all.map(d=>'<option value="'+d.c+'"'+(D[0]&&D[0].dep===d.c?' selected':'')+'>'+esc(d.c+' · '+d.n)+' ('+FQ(qd(lot,d.c))+')</option>').join('')+'</select></div>'
    +'<div class="f"><label>Quantité comptée <span class="req">*</span></label><input id="la-q" class="num" value="'+(D[0]?D[0].q:'')+'"></div></div>'
    +'<div class="f" style="margin-top:10px"><label>Motif <span class="req">*</span></label><select id="la-m"><option>Casse</option><option>Perte</option><option>Destruction (lot périmé)</option><option>Erreur de saisie</option><option>Comptage tournant</option></select></div>'
    +'<div class="mini" style="margin-top:6px">L\'ajustement génère un mouvement de stock tracé (stock de l\'article et du dépôt mis à jour).</div>', f:xpied(0,'lotAjustOk('+qa(lot)+')','Ajuster')}; });
W.lotAjustOk = lot => { if(!can('STOCK_GESTION')) return ko('Droit insuffisant'); const dep=document.getElementById('la-d').value, v=document.getElementById('la-q').value, mo=document.getElementById('la-m').value;
  if(String(v).trim()==='') return ko('Quantité comptée obligatoire'); const q=xnum(v); if(q<0) return ko('Quantité invalide');
  const d=rnd(q-qd(lot,dep)); if(!d){ closeModal(); return ok('Aucun écart','Le lot est déjà à '+FQ(q)+' au '+dep); }
  if(!confirm('Ajuster le lot '+lot+' au '+dep+' de '+(d>0?'+':'')+FQ(d)+' ?')) return;
  mouv(lot, dep, d, {type:'Ajustement de lot', cat:'ajust', doc:'AJ-'+pad(++L.seq,4), etat:mo}); modal('lot-fiche',lot); render(); ok('Lot ajusté', lot+' · '+(d>0?'+':'')+FQ(d)+' · mouvement créé'); };
xmodal('lot-transf', lot => { const D=depsLot(lot), all=DB.depots.filter(d=>d.actif!==false);
  if(!D.length) return {s:'s', t:'Transférer', b:'Lot sans stock.', f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'};
  return {s:'m', t:'Transférer le lot '+esc(lot), b:'<div class="frow fr2"><div class="f"><label>Dépôt source</label><select id="lt-s">'+D.map(x=>'<option value="'+x.dep+'">'+esc(x.dep)+' ('+FQ(x.q)+')</option>').join('')+'</select></div>'
    +'<div class="f"><label>Dépôt destination</label><select id="lt-d">'+all.map(d=>'<option value="'+d.c+'">'+esc(d.c+' · '+d.n)+'</option>').join('')+'</select></div></div>'
    +'<div class="f" style="margin-top:10px"><label>Quantité</label><input id="lt-q" class="num" value="'+D[0].q+'"></div><div class="mini" style="margin-top:6px">Crée un transfert en brouillon avec ce lot (même numéro, mêmes dates) ; il suit ensuite le circuit Validé → En cours → Réceptionné.</div>',
    f:xpied(0,'lotTransfOk('+qa(lot)+')','Créer le transfert')}; });
W.lotTransfOk = lot => { const s=document.getElementById('lt-s').value, de=document.getElementById('lt-d').value, q=xnum(document.getElementById('lt-q').value), m=M.lot[lot];
  if(s===de) return ko('Dépôts identiques'); if(!(q>0) || q>qd(lot,s)) return ko('Quantité invalide', FQ(qd(lot,s))+' au '+s);
  if(typeof W.trNouveau!=='function') return ko('Module transferts absent'); closeModal(); go('/stocks/transferts'); W.trNouveau();
  const t=trCur(); if(!t) return; if(s===t.vers){ W.trSet('vers',de); W.trSet('de',s); } else { W.trSet('de',s); W.trSet('vers',de); }
  t.l=[]; W.trLigneAdd(); W.trLigne(0,'r',m.art); W.trLigne(0,'q',String(q)); t.l[0].lots=[{lot:lot,q:q}]; render(); ok('Transfert préparé', t.n+' · lot '+lot+' ×'+FQ(q)+' · '+s+' → '+de); };
W.lotEtiquette = (lot, tous) => { const L2=tous?tous:[lot]; const w=window.open('','_blank','width=520,height=640'); if(!w) return ko('Impression bloquée','Autorisez les fenêtres pour imprimer l\'étiquette');
  const et=L2.map(l=>{ const m=M.lot[l], a=artDe(m.art), D=depsLot(l); return '<div class="et"><div class="t">'+esc(a.d)+'</div><div class="r">'+esc(m.art)+'</div><div class="row"><div>'+qrSvg(l,4)+'</div><div><div class="lot">'+esc(l)+'</div>'
    +(m.lotF?'<div>Lot fourn. : '+esc(m.lotF)+'</div>':'')+'<div><b>DLC : '+(fr(dlcLot(l))||'—')+'</b></div>'+(m.dfab?'<div>Fabr. : '+fr(m.dfab)+'</div>':'')+'<div>Qté : '+FQ(qTot(l))+' '+esc(a.u||'')+'</div>'
    +'<div>'+esc(D.map(x=>x.dep+(emplacements(l,x.dep).length?' · '+emplacements(l,x.dep)[0].replace(/ \(.*\)/,''):'')).join(' / '))+'</div></div></div></div>'; }).join('');
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Étiquette lot</title><style>body{font-family:Arial,sans-serif;margin:10px}.et{border:1px dashed #999;padding:8px 10px;width:90mm;margin:0 0 8px;page-break-inside:avoid}.t{font-weight:700;font-size:15px}.r{font-size:11px;color:#555}.row{display:flex;gap:10px;align-items:center;margin-top:4px;font-size:12px}.lot{font-family:monospace;font-size:15px;font-weight:700}</style></head><body>'+et+'<script>setTimeout(function(){window.print()},300)<\/script></body></html>');
  w.document.close(); trace(L2[0],'Étiquette imprimée',L2.length>1?L2.length+' étiquettes':'',{cat:'info'}); };

/* ══════════ ÉCRAN STOCKS › LOTS ET PÉREMPTION ══════════ */
W.lotF = (k,v) => { L.f[k]=v; L.page=0; render(); };
W.lotPage = d => { L.page=Math.max(0,L.page+d); render(); };
W.lotScan = v => { const s=String(v||'').trim();
  if(M.lot[s] && L.f.art!=='*' && M.lot[s].art!==L.f.art) return ko('Lot d\'un autre article', 'Le lot '+s+' appartient à '+artDe(M.lot[s].art).d+', pas à '+artDe(L.f.art).d);
  if(M.lot[s]) return modal('lot-fiche', s); if(s===L.f.q) return; L.f.q=s; L.page=0; render(); };
W.lotTrace = v => { L.trace=String(v||'').trim(); render(); };
W.lotTraceArt = v => { L.traceArt=v; if(L.trace && M.lot[L.trace] && v!=='*' && M.lot[L.trace].art!==v) L.trace=''; render(); };
W.lotCfgSet = (k,v) => { if(!can('REFERENTIEL_GESTION')) return ko('Droit insuffisant','Paramétrage réservé'); CFG[k]=(k==='orange'||k==='jaune')?Math.max(0,Math.round(xnum(v))):(k==='expireBloque'?!!v:v); render(); ok('Paramètre enregistré'); };
W.lotArtSet = (r,k,v) => { if(!can('CATALOGUE_GESTION')) return ko('Droit insuffisant','Paramètres article réservés à la gestion du catalogue'); X.lotArt[r]=Object.assign({}, X.lotArt[r]||{}, {[k]:k==='ident'?v:!!v});
  if(k==='actif' && v) reprise(r,true);
  render(); ok('Paramètre article enregistré', artDe(r).d+' · '+(k==='ident'?'type d\'identité : '+(v==='serie'?'2-Série':'1-Lot'):k+' : '+(v?'oui':'non'))); };
W.lotResLib = doc => { if(!can('STOCK_GESTION')) return ko('Droit insuffisant'); if(!confirm('Libérer les réservations de lots de '+doc+' ?')) return; const n=libererDoc(doc,'libération manuelle'); render(); ok('Réservations libérées', doc+' · '+n); };
W.lotResFefo = doc => { if(!can('STOCK_GESTION')) return ko('Droit insuffisant'); const R=L.res.filter(x=>x.doc===doc), ag={};
  R.forEach(x=>{ const k=x.art+'|'+x.dep; ag[k]=ag[k]||{art:x.art,dep:x.dep,q:0,tiers:x.tiers}; ag[k].q=rnd(ag[k].q+x.q); });
  libererDoc(doc,'réaffectation FEFO'); let m=0; Object.keys(ag).forEach(k=>{ const g=ag[k]; m+=reserver(doc,g.art,g.dep,g.q,g.tiers).manque; });
  render(); m>0 ? ko('Réaffectation partielle', FQ(m)+' non réservable(s) en lots valides') : ok('Réservations réaffectées (FEFO)', doc); };

function lignesLots(){ const f=L.f, R=[];
  Object.keys(L.q).forEach(k=>{ const lot=klot(k), dep=kdep(k), m=M.lot[lot]; if(!m || !(L.q[k]>0)) return; const a=artDe(m.art), s=statut(lot), j=jours(lot);
    if(f.gere && !gere(m.art)) return; if(f.art!=='*' && m.art!==f.art) return; if(f.cat!=='*' && a.c!==f.cat) return; if(f.dep!=='*' && dep!==f.dep) return;
    if(f.frn!=='*' && (m.fourn||'')!==f.frn) return; if(f.st!=='*' && s!==f.st) return; if(f.rec && (m.entree||'')<f.rec) return;
    if(f.q && (lot+' '+(m.lotF||'')+' '+a.d+' '+m.art).toLowerCase().indexOf(f.q.toLowerCase())<0) return;
    if(f.per==='exp' && !(j!==null&&j<0)) return; if(f.per==='7' && !(j!==null&&j>=0&&j<=7)) return; if(f.per==='30' && !(j!==null&&j>=0&&j<=30)) return;
    if(f.per==='60' && !(j!==null&&j>=0&&j<=60)) return; if(f.per==='sans' && j!==null) return; if(f.per==='dispo' && s!=='Disponible') return;
    R.push({lot:lot, dep:dep, m:m, a:a, q:L.q[k], s:s}); });
  return R.sort((x,y)=>ordreFefo(x.lot,y.lot)||x.dep.localeCompare(y.dep)); }
function ongletLots(){ const f=L.f, R=lignesLots(), PG=15, np=Math.max(1,Math.ceil(R.length/PG)); if(L.page>=np) L.page=np-1; const V=R.slice(L.page*PG,(L.page+1)*PG);
  const arts=ARTS().filter(a=>a.q!==null), cats=[...new Set(arts.map(a=>a.c))], frns=[...new Set(Object.values(M.lot).map(m=>m.fourn).filter(Boolean))];
  const lab=(l,h)=>'<div class="f" style="margin:0"><label>'+l+'</label>'+h+'</div>';
  return '<div class="filters" style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:12px">'
    +lab('Lot / scan','<input value="'+esc(f.q)+'" placeholder="N° de lot, article…" style="width:190px" list="lot-f-list" onkeydown="if(event.key===\'Enter\'){lotScan(this.value)}" onchange="lotScan(this.value)"><datalist id="lot-f-list">'
      +Object.keys(M.lot).filter(l=>f.art!=='*' ? M.lot[l].art===f.art : (!f.gere || gere(M.lot[l].art))).sort(ordreFefo).slice(0,300).map(l=>'<option value="'+esc(l)+'">'+esc(artDe(M.lot[l].art).d)+'</option>').join('')+'</datalist>')
    +lab('Article',xsel([['*','Tous']].concat(arts.map(a=>[a.r,a.r+' · '+a.d])),f.art,"lotF('art',this.value)",'200px'))
    +lab('Famille',xsel([['*','Toutes']].concat(cats.map(c=>[c,c])),f.cat,"lotF('cat',this.value)",'130px'))
    +lab('Dépôt',xsel([['*','Tous']].concat(DB.depots.map(d=>[d.c,d.c])),f.dep,"lotF('dep',this.value)",'130px'))
    +lab('Fournisseur',xsel([['*','Tous']].concat(frns.map(x=>[x,x])),f.frn,"lotF('frn',this.value)",'160px'))
    +lab('Péremption',xsel([['*','Toutes'],['dispo','Lots disponibles'],['exp','Expirés'],['7','≤ 7 jours'],['30','≤ 30 jours'],['60','≤ 60 jours'],['sans','Sans date']],f.per,"lotF('per',this.value)",'140px'))
    +lab('Statut',xsel([['*','Tous']].concat(Object.keys(ST_K).filter(s=>s!=='En attente de réception').map(s=>[s,s])),f.st,"lotF('st',this.value)",'130px'))
    +lab('Reçu depuis','<input type="date" value="'+esc(f.rec)+'" onchange="lotF(\'rec\',this.value)">')
    +'<label style="display:flex;gap:6px;align-items:center;font-size:13px;padding-bottom:8px"><input type="checkbox"'+(f.gere?' checked':'')+' onchange="lotF(\'gere\',this.checked)"> Articles gérés par lot</label></div>'
    +xtable(['N° de lot','Article','Dépôt','Emplacement','Réception','Péremption','>Initiale','>Disponible','>Réservée','Statut',''], V.map(x=>[
      '<a href="javascript:void(0)" onclick="lotFiche('+qa(x.lot)+')"><b class="mono">'+esc(x.lot)+'</b></a>'+(x.m.reprise?'<div class="mini">reprise à l\'activation</div>':x.m.lotF?'<div class="mini">fourn. '+esc(x.m.lotF)+'</div>':''),
      esc(x.a.d)+'<div class="mini">'+esc(x.m.art)+'</div>', esc(x.dep), '<span class="mini">'+esc(emplacements(x.lot,x.dep).join(', ')||(wms(x.dep)?'hors emplacement':'—'))+'</span>',
      fr(x.m.entree)||'—', badgeDlc(x.lot), FQ(x.m.ini||0), FQ(x.q), FQ(resLot(x.lot,x.dep)), badgeSt(x.lot),
      '<div style="display:flex;gap:4px">'+xbtn('Fiche','lotFiche('+qa(x.lot)+')','s',1)+xbtn('Étiquette','lotEtiquette('+qa(x.lot)+')','s',1)+'</div>']),
      '<span>'+R.length+' ligne(s) lot / dépôt · page '+(L.page+1)+' / '+np+'</span><span>'+xbtn('‹','lotPage(-1)','s',1)+' '+xbtn('›','lotPage(1)','s',1)+' '
      +(V.length?xbtn('Étiquettes de la page','lotEtiquettesPage()','s',1):'')+'</span>'); }
W.lotEtiquettesPage = () => { const R=lignesLots(), V=R.slice(L.page*15,(L.page+1)*15).map(x=>x.lot); if(V.length) W.lotEtiquette(null, [...new Set(V)]); };
function ongletPeremption(){ const lots=Object.keys(M.lot).filter(l=>qTot(l)>0 && gere(M.lot[l].art)), j=l=>jours(l);
  const sel=c=>lots.filter(c), qte=A=>FQ(A.reduce((s,l)=>s+qTot(l),0)), val=A=>A.reduce((s,l)=>s+qTot(l)*(M.lot[l].c||0),0);
  const exp=sel(l=>j(l)!==null&&j(l)<0), auj=sel(l=>j(l)===0), s7=sel(l=>j(l)!==null&&j(l)>=0&&j(l)<=7), s30=sel(l=>j(l)!==null&&j(l)>=0&&j(l)<=30), s60=sel(l=>j(l)!==null&&j(l)>=0&&j(l)<=60), proche=sel(l=>j(l)!==null&&j(l)>=0&&j(l)<=CFG.jaune);
  const R=lots.filter(l=>j(l)!==null && j(l)<=Math.max(60,CFG.jaune)).sort(ordreFefo);
  return xnote('Seuils d\'alerte : <b style="color:#b42318">rouge</b> expiré · <b style="color:#c2410c">orange</b> ≤ '+CFG.orange+' j · <b style="color:#854d0e">jaune</b> ≤ '+CFG.jaune+' j (Paramètres). Un lot expiré n\'est jamais proposé par le FEFO'+(CFG.expireBloque?' et sa vente est bloquée sauf dérogation.':'.'),'i')
    +xgrid(xkpi('Lots expirés',exp.length,'',qte(exp)+' unités')+xkpi('Expirent aujourd\'hui',auj.length,'',qte(auj)+' unités')+xkpi('Sous 7 jours',s7.length,'',qte(s7)+' unités')+xkpi('Sous 30 jours',s30.length,'',qte(s30)+' unités')
      +xkpi('Sous 60 jours',s60.length,'',qte(s60)+' unités')+xkpi('Valeur proche de la péremption',F(val(proche)),'Ar','≤ '+CFG.jaune+' j · '+qte(proche)+' unités')+xkpi('Valeur expirée',F(val(exp)),'Ar','à détruire ou retourner')
      +xcard('Lots à surveiller',xtable(['Lot','Article','Péremption','Dépôts','>Quantité','>Valeur','Statut',''], R.map(l=>{ const m=M.lot[l]; return ['<a href="javascript:void(0)" onclick="lotFiche('+qa(l)+')"><b class="mono">'+esc(l)+'</b></a>', esc(artDe(m.art).d), badgeDlc(l),
        esc(depsLot(l).map(x=>x.dep).join(', ')), FQ(qTot(l)), F(qTot(l)*(m.c||0)), badgeSt(l), j(l)<0&&can('STOCK_GESTION')&&m.statut!=='Bloqué'?xbtn('Bloquer',"modal('lot-statut',"+qa(l)+")",'s',1):'']; }),
        '<span>'+R.length+' lot(s) · tri par date de péremption</span>'),'c12')); }
function ongletTrace(){ const t=L.trace, m=t&&M.lot[t], fa=L.traceArt||'*';
  const choix=Object.keys(M.lot).filter(l=>fa==='*' ? gere(M.lot[l].art) : M.lot[l].art===fa).sort(ordreFefo);
  const arts=ARTS().filter(a=>gere(a.r));
  const champ='<div style="display:flex;gap:10px;align-items:end;margin-bottom:12px;flex-wrap:wrap">'
    +'<div class="f" style="margin:0"><label>Article</label>'+xsel([['*','Tous les articles gérés par lot']].concat(arts.map(a=>[a.r,a.r+' · '+a.d])),fa,"lotTraceArt(this.value)",'260px')+'</div>'
    +'<div class="f" style="margin:0;min-width:260px"><label>N° de lot (saisie ou scan)</label><input value="'+esc(t)+'" placeholder="ex. L26-00412-A" list="lot-list" onkeydown="if(event.key===\'Enter\'){lotTrace(this.value)}" onchange="lotTrace(this.value)"><datalist id="lot-list">'
    +choix.slice(0,400).map(l=>'<option value="'+esc(l)+'">'+esc(artDe(M.lot[l].art).d)+'</option>').join('')+'</datalist></div>'+(m?xbtn('Ouvrir la fiche','lotFiche('+qa(t)+')','s'):'')+'</div>';
  if(!t) return champ+xnote('Choisissez l\'article puis saisissez ou scannez un de ses lots pour afficher tout son cycle de vie : achat, réception, transferts, ventes, clients et retours.','i');
  if(!m) return champ+xnote('Lot « '+esc(t)+' » introuvable.','w');
  if(fa!=='*' && m.art!==fa) return champ+xnote('Le lot « '+esc(t)+' » appartient à '+esc(artDe(m.art).d)+', pas à '+esc(artDe(fa).d)+'.','w');
  const H=L.mv.filter(x=>x.lot===t), V=H.filter(x=>x.cat==='vente'), Rt=H.filter(x=>x.cat==='retour'), Tr=H.filter(x=>x.cat==='transfert'), a=artDe(m.art);
  const clients=[...new Set(V.map(x=>x.tiers).filter(Boolean))];
  const retDe = x => { const d=docDe(x.doc); return Rt.filter(y=>y.orig===x.doc || (d && y.orig===d.n)).reduce((s,y)=>s+(y.retQ||0),0); };
  return champ+xgrid(
    xcard('Traçabilité ascendante · origine',xtable(['Élément','Valeur'],[['Article',esc(a.d)+' <span class="mini mono">'+esc(m.art)+'</span>'],['Fournisseur',esc(m.fourn||'—')],['Lot fournisseur',esc(m.lotF||'—')],['Commande fournisseur',lienDoc(m.docs&&m.docs.bc)],['Réception',lienDoc(m.docs&&m.docs.brc)],
      ['Facture fournisseur',lienDoc(m.docs&&m.docs.fa)],['Date d\'entrée',fr(m.entree)||'—'],['Péremption',badgeDlc(t)],['Dépôts actuels',esc(depsLot(t).map(x=>x.dep+' ('+FQ(x.q)+')').join(', ')||'épuisé')],
      ['Transferts',Tr.length?Tr.map(x=>esc(x.type)+' '+lienDoc(x.doc)+' '+esc(x.tiers||x.dep)+' '+FQ(x.q)).join('<br>'):'aucun']]),'c6')
    +xcard('Traçabilité descendante · clients',xtable(['Date','Pièce','Client','>Vendu','>Retourné'], V.map(x=>[esc(x.d), lienDoc(x.doc), esc(x.tiers||'—'), FQ(-x.q), FQ(retDe(x))])),
      'c6','<span class="mini">'+clients.length+' client(s) · '+FQ(rnd(-V.reduce((s,x)=>s+x.q,0)))+' vendu(s)</span>')
    +xcard('Cycle de vie complet',xtable(['Date','Mouvement','Pièce','Dépôt','Tiers','>Quantité','Détail'], H.map(x=>[esc(x.d), esc(x.type), lienDoc(x.doc), esc(x.dep), esc(x.tiers||''), x.q?(x.q>0?'+':'')+FQ(x.q):(x.retQ?FQ(x.retQ)+' hors stock':'—'), esc(x.etat||'')])),'c12')); }
function barres(items, unit){ const mx=Math.max(1,...items.map(x=>x.v)); return items.length ? items.map(x=>'<div style="margin:7px 0"><div style="display:flex;justify-content:space-between;font-size:12.5px"><span>'+esc(x.l)+'</span><b>'+FQ(Math.round(x.v*100)/100)+(unit?' '+unit:'')+'</b></div><div class="bar"><i style="width:'+(x.v/mx*100).toFixed(0)+'%"></i></div></div>').join('') : '<div class="mini">Aucune donnée</div>'; }
function ongletTableau(){ const fd=L.tb.dep, lots=Object.keys(M.lot).filter(l=>gere(M.lot[l].art)), q=l=>fd==='*'?qTot(l):qd(l,fd), act=lots.filter(l=>q(l)>0);
  const n=s=>act.filter(l=>statut(l)===s).length, val=act.reduce((s,l)=>s+q(l)*(M.lot[l].c||0),0);
  const parDep=DB.depots.map(d=>({l:d.c+' · '+d.n, v:lots.reduce((s,l)=>s+qd(l,d.c),0)})).filter(x=>x.v>0);
  const top={}; act.forEach(l=>{ const a=artDe(M.lot[l].art).d; top[a]=(top[a]||0)+1; });
  const mvT={}; L.mv.filter(m=>m.q && gere(m.art) && (fd==='*'||m.dep===fd)).forEach(m=>{ mvT[m.type]=(mvT[m.type]||0)+Math.abs(m.q); });
  const vend={}; L.mv.filter(m=>m.cat==='vente'&&(fd==='*'||m.dep===fd)).forEach(m=>{ vend[m.lot]=(vend[m.lot]||0)-m.q; });
  const hist=L.mv.filter(m=>(m.cat==='vente'||m.cat==='retour')&&(fd==='*'||m.dep===fd||m.dep==='—')).slice(0,15);
  return '<div class="filters" style="margin-bottom:12px"><div class="f" style="margin:0;max-width:240px"><label>Dépôt</label>'+xsel([['*','Tous les dépôts']].concat(DB.depots.map(d=>[d.c,d.c+' · '+d.n])),fd,"L_tb(this.value)",'240px')+'</div></div>'
    +xgrid(xkpi('Lots actifs',act.length,'',FQ(act.reduce((s,l)=>s+q(l),0))+' unités')+xkpi('Valeur du stock en lots',F(val),'Ar','au coût de chaque lot')+xkpi('Proches de la péremption',act.filter(l=>{ const j=jours(l); return j!==null&&j>=0&&j<=CFG.jaune; }).length,'','≤ '+CFG.jaune+' j')
      +xkpi('Expirés',n('Expiré'),'','')+xkpi('Bloqués',n('Bloqué'),'','')+xkpi('En quarantaine',n('Quarantaine'),'','')+xkpi('Réservations',L.res.length,'','sur '+[...new Set(L.res.map(x=>x.lot))].length+' lot(s)')
      +xkpi('Vendu par lot',FQ(rnd(Object.values(vend).reduce((s,v)=>s+v,0))),'u.','depuis l\'activation')
      +xcard('Répartition des lots par dépôt',barres(parDep,'u.'),'c6')+xcard('Top articles par nombre de lots',barres(Object.keys(top).map(k=>({l:k,v:top[k]})).sort((a,b)=>b.v-a.v).slice(0,8),'lot(s)'),'c6')
      +xcard('Mouvements des lots par type',barres(Object.keys(mvT).map(k=>({l:k,v:mvT[k]})).sort((a,b)=>b.v-a.v).slice(0,10),'u.'),'c6')
      +xcard('Quantité et valeur par lot',xtable(['Lot','Article','>Quantité','>Valeur','>Vendue'], act.slice().sort((a,b)=>q(b)*(M.lot[b].c||0)-q(a)*(M.lot[a].c||0)).slice(0,10).map(l=>['<a href="javascript:void(0)" onclick="lotFiche('+qa(l)+')" class="mono">'+esc(l)+'</a>', esc(artDe(M.lot[l].art).d), FQ(q(l)), F(q(l)*(M.lot[l].c||0)), FQ(vend[l]||0)])),'c6')
      +xcard('Historique des ventes et retours par lot',xtable(['Date','Mouvement','Lot','Pièce','Tiers','>Quantité'], hist.map(m=>[esc(m.d), esc(m.type), '<span class="mono">'+esc(m.lot)+'</span>', lienDoc(m.doc), esc(m.tiers||''), m.q?FQ(m.q):FQ(m.retQ||0)+' (hors stock)'])),'c12')); }
W.L_tb = v => { L.tb.dep=v; render(); };
function ongletRes(){ const docs=[...new Set(L.res.map(x=>x.doc))], g=can('STOCK_GESTION');
  return xnote('Réservations par lot créées à la validation des commandes clients (FEFO). Elles sont consommées par la livraison ou la facture, libérées à l\'annulation de la commande.','i')
    +xtable(['Commande','Client','Article','Lot','Péremption','Dépôt','>Réservé','Date'], L.res.map(x=>[lienDoc(x.doc), esc(x.tiers||'—'), esc(artDe(x.art).d), '<a href="javascript:void(0)" onclick="lotFiche('+qa(x.lot)+')" class="mono">'+esc(x.lot)+'</a>', badgeDlc(x.lot), esc(x.dep), FQ(x.q), esc(x.d)]),
      '<span>'+L.res.length+' réservation(s) · '+docs.length+' commande(s)</span>'+(g&&docs.length?'<span>'+docs.map(d=>xbtn('Réaffecter '+esc(d)+' (FEFO)','lotResFefo('+qa(d)+')','s',1)+' '+xbtn('Libérer '+esc(d),'lotResLib('+qa(d)+')','s',1)).join(' ')+'</span>':'')); }
function ongletParam(){ const g=can('REFERENTIEL_GESTION'), gc=can('CATALOGUE_GESTION'), dis=g?'':' disabled';
  const chk=(r,k)=>'<input type="checkbox"'+(P(r)[k]?' checked':'')+(gc?'':' disabled')+' onchange="lotArtSet('+qa(r)+',\''+k+'\',this.checked)">';
  return xgrid(xcard('Paramètres globaux',
    '<div class="frow fr2"><div class="f"><label>Préfixe de numérotation des lots</label><input value="'+esc(CFG.prefixe)+'"'+dis+' onchange="lotCfgSet(\'prefixe\',this.value)"><span class="hint">Prochain : '+esc(CFG.prefixe+pad(CFG.seq+1,3))+'</span></div>'
    +'<div class="f"><label>Règle d\'affectation</label><select disabled><option>FEFO (premier expiré, premier sorti), puis date d\'entrée</option></select></div></div>'
    +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Seuil orange (jours)</label><input class="num" value="'+CFG.orange+'"'+dis+' onchange="lotCfgSet(\'orange\',this.value)"></div><div class="f"><label>Seuil jaune (jours)</label><input class="num" value="'+CFG.jaune+'"'+dis+' onchange="lotCfgSet(\'jaune\',this.value)"></div></div>'
    +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Lots sans péremption</label><select'+dis+' onchange="lotCfgSet(\'sansDlc\',this.value)"><option value="apres"'+(CFG.sansDlc==='apres'?' selected':'')+'>Après les lots datés</option><option value="avant"'+(CFG.sansDlc==='avant'?' selected':'')+'>Avant les lots datés</option></select></div>'
    +'<div class="f"><label>État par défaut d\'un retour client</label><select'+dis+' onchange="lotCfgSet(\'retour\',this.value)">'+['Disponible','Quarantaine','Contrôle qualité','Non réintégrable'].map(e=>'<option'+(CFG.retour===e?' selected':'')+'>'+e+'</option>').join('')+'</select></div></div>'
    +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Dépôt de quarantaine</label><select'+dis+' onchange="lotCfgSet(\'quar\',this.value)">'+DB.depots.map(d=>'<option value="'+d.c+'"'+(CFG.quar===d.c?' selected':'')+'>'+esc(d.c+' · '+d.n)+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>Lot expiré</label><label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox"'+(CFG.expireBloque?' checked':'')+dis+' onchange="lotCfgSet(\'expireBloque\',this.checked)"> Bloqué à la vente (sauf dérogation)</label></div></div>'
    +'<div class="mini" style="margin-top:8px">Multi-dépôts : chaque lot garde son identité d\'un dépôt à l\'autre ; les dépôts gérés par le WMS reportent les lots sur leurs emplacements.</div>','c12')
    +xcard('Paramètres par article',xtable(['Article','Gestion par lot','Péremption','Péremption obligatoire','N° fournisseur obligatoire','Sortie FEFO auto','Sélection manuelle','Vente de lot expiré','Réservation par lot'],
      ARTS().filter(a=>a.q!==null).map(a=>['<b>'+esc(a.d)+'</b><div class="mini">'+esc(a.r)+'</div>', chk(a.r,'actif'), chk(a.r,'peremption'), chk(a.r,'peremptionOblig'), chk(a.r,'lotFOblig'), chk(a.r,'fefo'), chk(a.r,'manuel'), chk(a.r,'venteExpire'), chk(a.r,'reservation')]),
      '<span>Vente de lot expiré : exige aussi le droit « '+esc(PERM_LBL('LOT_DEROGATION'))+' »</span>'),'c12')); }
function ongletControle(){ const R=[];
  Object.keys(X.lotArt).filter(gere).forEach(r=>{ Object.keys(DB.stkDep[r]||{}).forEach(dep=>{ if(dep===CFG.quar) return; const re=DB.stkDep[r][dep].re, t=rnd(lotsArt(r,dep).reduce((s,l)=>s+qd(l,dep),0)); R.push({r:r,dep:dep,re:re,t:t,e:rnd(t-re)}); }); });
  const ec=R.filter(x=>x.e!==0);
  /* Rattachement lot ↔ article : chaque lot n'a qu'un article (fiche, emplacements, réservations, pièces) */
  const rat=[]; M.stk.forEach(r=>{ const m=M.lot[r.lot]; if(!m || m.art!==r.art) rat.push(['Emplacement '+r.loc, r.lot, m?m.art:'—', r.art]); });
  L.res.forEach(x=>{ if(!lotDe(x.lot,x.art)) rat.push(['Réservation '+x.doc, x.lot, (M.lot[x.lot]||{}).art||'—', x.art]); });
  (DB.docs||[]).concat(DB.achats||[]).forEach(d=>(d.lotsV||[]).forEach(x=>{ const a=x.a||(d.lignes[x.i]||{}).a; if(a && !lotDe(x.lot,a)) rat.push(['Pièce '+d.n, x.lot, (M.lot[x.lot]||{}).art||'—', a]); }));
  const nbRat=L.mv.filter(m=>m.type==='Rattachement à l\'article').length;
  return xcard('Rattachement lot ↔ article',rat.length?xtable(['Où','Lot','Article de la fiche lot','Article mouvementé'], rat.map(x=>x.map(esc)))
      :xnote('Chaque lot est rattaché à un seul article : fiches, emplacements, réservations et pièces concordent.'+(nbRat?' '+nbRat+' ligne(s) d\'emplacement rattachée(s) automatiquement à un lot propre à leur article (lot partagé par plusieurs articles).':''),'i'),'c12')
    +'<div style="height:12px"></div>'
    +xnote('Contrôle : pour chaque article géré par lot, la somme des lots d\'un dépôt est comparée au stock réel du dépôt. Un écart vient d\'un mouvement fait hors gestion par lot (stock négatif d\'origine, mouvement WMS ou de stock non rattaché à un lot…). Régularisez par un ajustement de lot ou un inventaire.',ec.length?'w':'i')
    +xtable(['Article','Dépôt','>Stock du dépôt','>Somme des lots','>Écart'], R.map(x=>[esc(artDe(x.r).d), esc(x.dep), FQ(x.re), FQ(x.t), x.e?'<b style="color:var(--danger)">'+(x.e>0?'+':'')+FQ(x.e)+'</b>':'<span style="color:var(--ok)">0</span>']), '<span>'+ec.length+' écart(s) sur '+R.length+' ligne(s)</span>'); }
xscr('/stocks/lots','Lots et péremption',['Stocks','Lots et péremption'],'STOCK_CONSULTATION',()=>{
  const t=xt('lots'), T=[ongletLots,ongletPeremption,ongletTrace,ongletTableau,ongletRes,ongletParam,ongletControle];
  return xtabs('lots',['Lots','Péremption','Traçabilité','Tableau de bord','Réservations ('+L.res.length+')','Paramètres','Contrôle de cohérence'])+'<div style="height:12px"></div>'+(T[t]||T[0])();
},{sub:'Lots de l\'achat à la vente : FEFO, péremption, réservations, traçabilité ascendante et descendante'});
{ const s=NAV.find(n=>n.id==='stocks'); if(s && !s.sub.some(x=>x[1]==='/stocks/lots')){ const i=s.sub.findIndex(x=>x[1]==='/stocks/historique'); s.sub.splice(i<0?s.sub.length:i,0,['Lots et péremption','/stocks/lots']); } }

/* ══════════ AFFICHAGE DANS LES ÉCRANS EXISTANTS ══════════ */
const lienLot = l => '<a href="javascript:void(0)" onclick="lotFiche('+qa(l)+')" class="mono">'+esc(l)+'</a>';
function carteDoc(d){ const I=lignesLot(d); if(!I.length) return ''; const a=i=>artDe(d.lignes[i].a), ed=d.e===1;
  if(d.ty==='BC') return xcard('Lots · commande fournisseur',xnote('Aucun stock n\'est créé à la commande. Les lots seront saisis à la réception ; vous pouvez indiquer ici les informations annoncées par le fournisseur (reprises à la réception).','i')
    +xtable(['Article','>Quantité','Gestion','Lot fournisseur annoncé','Péremption prévue'], I.map(i=>{ const l=d.lignes[i], p=P(l.a), v=(d.lotsPrev||{})[l.a]||{};
      return [esc(a(i).d), FQ(l.q), (p.peremptionOblig?'péremption obligatoire':'péremption facultative')+(p.lotFOblig?' · n° fourn. obligatoire':''),
        '<input value="'+esc(v.lotF||'')+'" style="width:140px" onchange="lotPrevSet('+qa(d.n)+','+qa(l.a)+',\'lotF\',this.value)">','<input type="date" value="'+esc(v.dlc||'')+'" onchange="lotPrevSet('+qa(d.n)+','+qa(l.a)+',\'dlc\',this.value)">']; })));
  if(d.ty==='BRC'){ if(ed) return xcard('Lots à réceptionner',xnote(I.length+' ligne(s) gérée(s) par lot : à la validation, la saisie des lots reçus s\'ouvre (plusieurs lots par ligne, péremption, quarantaine).','i')+xbtn('Saisir les lots maintenant',"modal('lot-recep',"+qa(d.n)+")",'s'));
    const C=Object.keys(M.lot).filter(l=>M.lot[l].docs&&M.lot[l].docs.brc===d.n);
    return xcard('Lots réceptionnés',xtable(['Lot','Article','Lot fournisseur','Fabrication','Péremption','>Quantité','Statut'], C.map(l=>{ const m=M.lot[l]; return [lienLot(l), esc(artDe(m.art).d), esc(m.lotF||'—'), fr(m.dfab)||'—', badgeDlc(l), FQ(m.ini), badgeSt(l)]; }))); }
  if(d.ty==='FA'){ const C=Object.keys(M.lot).filter(l=>{ const x=M.lot[l].docs; return x && (x.fa===d.n || (d.source && (x.brc===d.source||x.bc===d.source))); });
    return xcard('Lots facturés',xtable(['Lot','Article','Réception','>Quantité','>Coût unitaire','>Valeur'], C.map(l=>{ const m=M.lot[l]; return [lienLot(l), esc(artDe(m.art).d), lienDoc(m.docs.brc), FQ(m.ini), F(m.c), F(m.ini*m.c)]; }),
      C.length?'':'<span class="mini">Lien établi avec les lots de la réception d\'origine</span>')); }
  if(d.ty==='BCV'){ const R=L.res.filter(x=>x.doc===d.n);
    return xcard('Lots · réservation',ed?xnote('À la validation, les quantités sont réservées sur les lots selon la règle FEFO (lots valides, non bloqués, non expirés).','i')
      +xtable(['Article','>Quantité','Lots proposés (FEFO)'], I.map(i=>{ const l=d.lignes[i], A=allouer(l.a,d.dep,l.q); return [esc(a(i).d), FQ(l.q), A.manque>0?'<span style="color:var(--danger)">'+FQ(rnd(l.q-A.manque))+' disponible(s)'+esc(exclus(l.a,d.dep))+'</span>':A.lignes.map(x=>esc(x.lot)+' ×'+FQ(x.q)+' ('+(fr(dlcLot(x.lot))||'sans date')+')').join(', ')]; }))
      :xtable(['Article','Lot','Péremption','Dépôt','>Réservé'], R.map(x=>[esc(artDe(x.art).d), lienLot(x.lot), badgeDlc(x.lot), esc(x.dep), FQ(x.q)]), '<span>'+(R.length?R.length+' réservation(s) en cours':'Réservations consommées ou libérées')+'</span>')); }
  if(d.ty==='BLV' || d.ty==='FV'){ if(d.ty==='FV' && sortiePrecedente(d)) return xcard('Lots',xnote('Facture d\'un bon de livraison : les lots ont été sortis par '+lienDoc(d.source)+'.','i'));
    if(!ed) return xcard('Lots sortis',xtable(['Article','Lot','Péremption','>Quantité'], (d.lotsV||[]).map(x=>[esc(artDe(x.a).d), lienLot(x.lot), badgeDlc(x.lot), FQ(x.q)])));
    const rd=resDocDe(d), pris={};
    return xcard('Lots à sortir',xnote('Affectation automatique FEFO'+(rd?' (lots réservés par '+esc(rd)+' en priorité)':'')+' ; « Choisir » pour une sélection manuelle. Les lots expirés ou bloqués sont exclus.','i')
      +xtable(['Article','>Quantité','Lots','Mode',''], I.map(i=>{ const l=d.lignes[i], sel=(d.lotsSel||{})[i]; let txt;
        if(sel && sel.length) txt=sel.map(x=>esc(x.lot)+' ×'+FQ(x.q)).join(', ');
        else { const A=allouer(l.a,d.dep,l.q,{resDoc:rd,pris:pris}); A.lignes.forEach(x=>{ pris[x.lot]=(pris[x.lot]||0)+x.q; });
          txt=A.manque>0?'<span style="color:var(--danger)">'+FQ(rnd(l.q-A.manque))+' disponible(s)'+esc(exclus(l.a,d.dep))+'</span>':A.lignes.map(x=>esc(x.lot)+' ×'+FQ(x.q)+' <span class="mini">('+(fr(dlcLot(x.lot))||'sans date')+')</span>').join(', '); }
        return [esc(a(i).d), FQ(l.q), txt, sel&&sel.length?xb('Manuel','i'):xb('FEFO','o'), P(l.a).manuel?xbtn('Choisir',"lotChoix('doc|"+esc(d.n)+"|"+i+"')",'s',1):'']; }))); }
  if(d.ty==='FRV'){ if(ed) return xcard('Retour par lot',xnote('À la validation, choisissez les quantités retournées par lot d\'origine et l\'état des marchandises.','i')+xbtn('Saisir les retours par lot',"modal('lot-retour',"+qa(d.n)+")",'s'));
    const R=L.mv.filter(m=>m.cat==='retour'&&m.doc===d.n);
    return xcard('Lots retournés',xtable(['Lot','Article','État','Dépôt','>Quantité'], R.map(m=>[lienLot(m.lot), esc(artDe(m.art).d), esc(m.etat), esc(m.dep), FQ(m.retQ||m.q)]))); }
  if(d.ty==='BRF'){ if(!ed) return xcard('Lots retournés au fournisseur',xtable(['Article','Lot','Lot fournisseur','Péremption','>Quantité'], (d.lotsV||[]).map(x=>[esc(artDe(x.a).d), lienLot(x.lot), esc((M.lot[x.lot]||{}).lotF||'—'), badgeDlc(x.lot), FQ(x.q)])));
    const pl=planRetourF(Object.assign({}, d, {lotsSel:null})), pref=lotsOrigineAchat(d);
    return xcard('Lots à retourner',xnote('Proposition : lots de la pièce d\'origine'+(d.source?' ('+lienDoc(d.source)+')':'')+', puis du même fournisseur, puis FEFO. Tous les statuts sont acceptés (lot bloqué, en quarantaine ou expiré). « Choisir » pour une sélection manuelle.','i')
      +xtable(['Article','>Quantité','Lots','Mode',''], I.map(i=>{ const l=d.lignes[i], sel=(d.lotsSel||{})[i];
        const txt = sel&&sel.length ? sel.map(x=>esc(x.lot)+' ×'+FQ(x.q)).join(', ') : pl.err ? '<span style="color:var(--danger)">'+esc(pl.err)+'</span>'
          : pl.lignes.filter(x=>x.i===i).map(x=>esc(x.lot)+' ×'+FQ(x.q)+' <span class="mini">'+(pref.indexOf(x.lot)>=0?'(origine)':'')+' '+statut(x.lot)+'</span>').join(', ');
        return [esc(a(i).d), FQ(l.q), txt, sel&&sel.length?xb('Manuel','i'):xb('Auto','o'), xbtn('Choisir',"lotChoix('doc|"+esc(d.n)+"|"+i+"')",'s',1)]; }))); }
  return ''; }
function carteSd(k,d){ const I=d.lignes.map((l,i)=>i).filter(i=>gere(d.lignes[i].r)&&d.lignes[i].q>0); if(!I.length) return '';
  const a=i=>artDe(d.lignes[i].r);
  if(d.st!=='Brouillon') return xcard('Lots des lignes',xtable(['Article','Lot','Péremption','>Quantité'], (d.lotsV||[]).map(x=>[esc(artDe(d.lignes[x.i].r).d), lienLot(x.lot), badgeDlc(x.lot), (k==='entrees'?'+':'−')+FQ(x.q)])),'c12', d.st==='Annulé'?'<span class="mini">Document annulé : mouvements de lots inversés</span>':'');
  if(k==='entrees') return xcard('Lots des lignes',xnote('Article géré par lot : choisissez le lot réalimenté ou créez un <b>nouveau lot</b> (n° automatique, péremption, lot fournisseur). Validation refusée sans lot.','i')
    +xtable(['Article','>Quantité','Lot',''], I.map(i=>{ const l=d.lignes[i];
      return [esc(a(i).d), FQ(l.q), '<select style="min-width:240px" onchange="lotSdSet(\''+k+'\','+i+',this.value)"><option value="">— Lot obligatoire —</option><option value="+new"'+(l.lotNew?' selected':'')+'>'+(l.lotNew?'Nouveau lot'+(l.lotNew.dlc?' · DLC '+fr(l.lotNew.dlc):'')+(l.lotNew.lotF?' · fourn. '+esc(l.lotNew.lotF):''):'+ Nouveau lot…')+'</option>'
        +lotsArt(l.r).sort(ordreFefo).map(z=>'<option value="'+esc(z)+'"'+(!l.lotNew&&l.lot===z?' selected':'')+'>Réalimenter '+esc(z)+(dlcLot(z)?' · '+fr(dlcLot(z)):'')+' ('+FQ(qTot(z))+')</option>').join('')+'</select>',
        l.lotNew?xbtn('Modifier',"modal('lot-sd-new','"+k+"|"+i+"')",'s',1):(l.lot?xb('Réalimentation','i'):xb('À choisir','w'))]; })),'c12');
  const tous=sdTous(k,d), pris={};
  return xcard('Lots des lignes',xnote('Sans choix, affectation automatique <b>FEFO</b> à la validation (péremption la plus proche d\'abord, plusieurs lots si besoin). '+(tous?'Motif « '+esc(d.motif)+' » : lots bloqués, en quarantaine ou expirés acceptés.':'Lots bloqués, en quarantaine ou expirés exclus (acceptés seulement avec le motif Péremption, Casse ou Démarque).'),'i')
    +xtable(['Article','>Quantité','Lots','Mode',''], I.map(i=>{ const l=d.lignes[i], sel=l.lots&&l.lots.length?l.lots:(l.lot?[{lot:l.lot,q:l.q}]:null); let txt;
      if(sel) txt=sel.map(x=>esc(x.lot)+' ×'+FQ(x.q)).join(', ');
      else { const A=allouer(l.r,d.dep,l.q,{pris:pris,tous:tous}); A.lignes.forEach(x=>{ pris[x.lot]=(pris[x.lot]||0)+x.q; }); txt=A.manque>0?'<span style="color:var(--danger)">'+FQ(rnd(l.q-A.manque))+' disponible(s)'+esc(tous?'':exclus(l.r,d.dep))+'</span>':A.lignes.map(x=>esc(x.lot)+' ×'+FQ(x.q)+' <span class="mini">('+(fr(dlcLot(x.lot))||'sans date')+')</span>').join(', '); }
      return [esc(a(i).d), FQ(l.q), txt, sel?xb('Manuel','i'):xb('FEFO','o'), xbtn('Choisir',"lotChoix('sd|"+k+"|"+esc(d.n)+"|"+i+"')",'s',1)]; })),'c12'); }
function carteRbc(){ const R=X.rbcs&&X.rbcs[X.rbcSel]; if(!R || !R.lignes.some(l=>gere(l.r))) return '';
  const n='REC-'+R.bc;
  if(R.fait){ const C=Object.keys(M.lot).filter(l=>(M.lot[l].docs||{}).brc===n); if(!C.length) return '';
    return xcard('Lots réceptionnés',xtable(['Lot','Article','Lot fournisseur','Péremption','>Quantité','Statut'], C.map(l=>{ const m=M.lot[l]; return [lienLot(l), esc(artDe(m.art).d), esc(m.lotF||'—'), badgeDlc(l), FQ(m.ini), badgeSt(l)]; })),'c12'); }
  const p=L.docs[n], ok2=p && p.lotsRok && !erreursRecep(p).length;
  return xcard('Lots à réceptionner',xnote('Articles gérés par lot : à la validation, la saisie des lots reçus s\'ouvre (plusieurs lots par ligne, nouveau lot ou réalimentation, péremption, quarantaine) ; les lots sont créés et le stock entre au dépôt de réception.','i')
    +xtable(['Article','>Réel accepté','Lots'], R.lignes.filter(l=>gere(l.r)).map(l=>[esc(artDe(l.r).d), FQ(l.reel), ok2?xb('Saisis','o'):xb('À saisir','w')]))
    +'<div style="margin-top:8px">'+xbtn('Saisir les lots','lotRbcSaisir()','s',1)+'</div>','c12'); }
W.lotRbcSaisir = () => { const R=X.rbcs&&X.rbcs[X.rbcSel]; if(!R) return; const p=pseudoRbc(R); initRecep(p); p.lotsRok=false; modal('lot-recep', p.n); };
function carteTransfert(t){ const I=t.l.map((l,i)=>i).filter(i=>gere(t.l[i].r)&&t.l[i].q>0); if(!I.length) return '';
  if(t.st>0) return xcard('Lots transférés',xtable(['Article','Lot','Péremption','>Expédié','>Reçu'], (t.lotsT||[]).map(x=>[esc(artDe(x.r).d), lienLot(x.lot), badgeDlc(x.lot), FQ(x.q), x.rc!=null?FQ(x.rc):'<span class="mini">en transit</span>'])),'c12','<span class="mini">Même n° de lot et mêmes dates au dépôt destination</span>');
  const pris={};
  return xcard('Lots à transférer',xtable(['Article','>Quantité','Lots ('+esc(t.de)+')','Mode',''], I.map(i=>{ const l=t.l[i]; let txt;
    const dl = lot => ' <span class="mini">('+(dlcLot(lot)?'DLC '+fr(dlcLot(lot)):'sans date')+')</span>';
    if(l.lots && l.lots.length) txt=l.lots.map(x=>esc(x.lot)+' ×'+FQ(x.q)+dl(x.lot)).join(', ');
    else { const A=allouer(l.r,t.de,l.q,{pris:pris, expire:t.vers===CFG.quar}); A.lignes.forEach(x=>{ pris[x.lot]=(pris[x.lot]||0)+x.q; }); txt=A.manque>0?'<span style="color:var(--danger)">'+FQ(rnd(l.q-A.manque))+' disponible(s)'+esc(exclus(l.r,t.de))+'</span>':A.lignes.map(x=>esc(x.lot)+' ×'+FQ(x.q)+dl(x.lot)).join(', '); }
    return [esc(artDe(l.r).d), FQ(l.q), txt, l.lots&&l.lots.length?xb('Manuel','i'):xb('FEFO','o'), t.st===0?xbtn('Choisir',"lotChoix('tr|"+esc(t.n)+"|"+i+"')",'s',1):'']; })),'c12'); }
function carteArticle(r){ const p=P(r), gc=can('CATALOGUE_GESTION');
  const chk=(k,l)=>'<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox"'+(p[k]?' checked':'')+(gc?'':' disabled')+' onchange="lotArtSet('+qa(r)+',\''+k+'\',this.checked)"> '+l+'</label>';
  return '<div class="card pad0 lot-art-card" style="margin-top:10px"><div class="ch" style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center"><b>Gestion des lots</b>'+(gere(r)?xb('Article géré par lot','o'):xb('Sans lot','n'))+'</div><div style="padding:12px 14px">'
    +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px">'+chk('actif','Gestion par lot')+chk('peremption','Gestion de la péremption')+chk('peremptionOblig','Péremption obligatoire')+chk('lotFOblig','N° de lot fournisseur obligatoire')
      +chk('fefo','Sortie automatique FEFO')+chk('manuel','Sélection manuelle autorisée')+chk('venteExpire','Vente de lot expiré (dérogation)')+chk('reservation','Réservation par lot')+'</div>'
    /* Type d'identité (mode « lot / numéro de série ») : cases exclusives, conditionne la saisie à l'entrée en stock */
    +(gere(r)?'<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)"><label class="label-sm">TYPE D\'IDENTITÉ</label><div style="display:flex;gap:18px;margin-top:4px">'
      +[['lot','1-Lot'],['serie','2-Série']].map(o=>'<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox"'+(p.ident===o[0]?' checked':'')+(gc?'':' disabled')
        +' onchange="lotArtSet('+qa(r)+',\'ident\',\''+o[0]+'\')"> '+o[1]+'</label>').join('')+'</div>'
      +'<div class="mini" style="margin-top:4px">'+(p.ident==='serie'?'Entrée en stock : un n° de série par unité (quantité 1 par numéro).':'Entrée en stock : un n° de lot et sa quantité.')+'</div></div>':'')
    +'</div></div>'; }
/* Tableau des lots de l'article : carte pleine largeur en bas de la fiche (article géré par lot uniquement) */
function carteLotsArticle(r){ if(!gere(r)) return ''; const lots=lotsArt(r).filter(l=>qTot(l)>0).sort(ordreFefo);
  return '<div class="card pad0 lot-art-tab"><div class="ch" style="padding:10px 14px"><b>Lots en stock</b></div><div style="padding:12px 14px">'
    +xtable(['Lot','Péremption','Dépôts','>Quantité','Statut'], lots.slice(0,8).map(l=>[lienLot(l), badgeDlc(l), esc(depsLot(l).map(x=>x.dep+' '+FQ(x.q)).join(', ')), FQ(qTot(l)), badgeSt(l)]),
      '<span>'+lots.length+' lot(s) en stock</span><span><a href="javascript:void(0)" onclick="L_voir('+qa(r)+')">Voir tous les lots</a></span>')+'</div></div>'; }
W.L_voir = r => { L.f.art=r; L.f.gere=false; L.page=0; X.tab.lots=0; go('/stocks/lots'); };

function apres(){ const pg=document.getElementById('pg'); if(!pg) return; const rt=S.route||'';
  if(rt.indexOf('/document/')===0){ const d=docDe(decodeURIComponent(rt.slice(10))); if(d){ const h=carteDoc(d); if(h) pg.insertAdjacentHTML('beforeend','<div class="grid" style="margin-top:14px">'+h+'</div>'); } }
  else if((rt==='/stocks/entrees'||rt==='/stocks/sorties') && X.sd && X.sd.sel){ const k=rt.slice(8), d=sdCur(k); if(d){ const h=carteSd(k,d); if(h) pg.insertAdjacentHTML('beforeend','<div class="grid" style="margin-top:14px">'+h+'</div>'); } }
  else if(rt==='/stocks/inventaires'){
    /* champ libre « Lot » remplacé par une liste groupée par article : seuls les lots de chaque article, sous son nom */
    const inp=pg.querySelector('input[list="inv-lots"]'), dl=pg.querySelector('#inv-lots');
    if(inp && dl){ const lots=[...dl.options].map(o=>o.value).filter(l=>M.lot[l]), par={};
      lots.forEach(l=>{ const a=M.lot[l].art; (par[a]=par[a]||[]).push(l); });
      const cur=X.inv.lot||'';
      inp.insertAdjacentHTML('afterend','<select onchange="lotInvSet(this.value)" title="Lot de l\'article scanné"><option value="">FEFO (auto)</option>'
        +Object.keys(par).map(a=>'<optgroup label="'+esc(artDe(a).d)+'">'+par[a].sort(ordreFefo).map(l=>'<option value="'+esc(l)+'"'+(l===cur?' selected':'')+'>'+esc(l)+(dlcLot(l)?' · '+fr(dlcLot(l)):'')+'</option>').join('')+'</optgroup>').join('')+'</select>'
        +'<span class="hint">Lots groupés par article : le lot doit appartenir à l\'article scanné</span>');
      inp.remove(); dl.remove(); } }
  else if(rt==='/achats/reception-bc'){ const h=carteRbc(); if(h) pg.insertAdjacentHTML('beforeend','<div class="grid" style="margin-top:14px">'+h+'</div>'); }
  else if(rt==='/stocks/transferts' && X.trEd){ const t=trCur(); if(t){ const h=carteTransfert(t); if(h) pg.insertAdjacentHTML('beforeend','<div class="grid" style="margin-top:14px">'+h+'</div>'); } }
  else if(rt==='/catalogue/articles' && typeof ART!=='undefined' && ART.mode!=='list' && ART.cur && ART.tab==='fiche'){
    const s=document.getElementById('art-sec-stock');
    /* Gestion des lots : cases à cocher sous Stock et disponibilité ; tableau des lots en pleine largeur sous la ligne Classement / Prix / Stock */
    if(s && !pg.querySelector('.lot-art-card')) s.insertAdjacentHTML('afterend', carteArticle(ART.cur));
    if(s && !pg.querySelector('.lot-art-tab')){ const col=s.closest('.art-eq'), ligne=col&&col.parentNode, t=carteLotsArticle(ART.cur); if(t) (ligne||s).insertAdjacentHTML('afterend', t); }
    if(s){ const sel=[...s.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='lot')); if(sel){ if(gere(ART.cur)) sel.value='lot'; else if(sel.value==='lot') sel.value='cmup';
      if(can('CATALOGUE_GESTION') && ART.mode!=='view'){ sel.disabled=false; sel.onchange=function(){ W.lotArtSet(ART.cur,'actif',this.value==='lot'); }; } } }
    /* Fiche en consultation : les réglages de lots restent en lecture seule */
    if(ART.mode==='view') pg.querySelectorAll('.lot-art-card input,.lot-art-card select,.lot-art-tab input,.lot-art-tab select').forEach(x=>{ x.disabled=true; }); } }
/* Sélections de lots devenues invalides (article de la ligne modifié, ligne supprimée) : retirées, le FEFO reprend */
const lotDe = (lot,art) => !!(M.lot[lot] && M.lot[lot].art===art);
function purgerSelections(){ let n=0;
  (DB.docs||[]).concat(DB.achats||[]).forEach(d=>{ if(!d.lotsSel || d.e!==1) return;
    Object.keys(d.lotsSel).forEach(i=>{ const l=d.lignes&&d.lignes[i], s=d.lotsSel[i]; if(!s) return; if(!l || s.some(x=>!lotDe(x.lot,l.a))){ delete d.lotsSel[i]; n++; } }); });
  (X.tr||[]).forEach(t=>{ if(t.st!==0) return; t.l.forEach(l=>{ if(l.lots && l.lots.some(x=>!lotDe(x.lot,l.r))){ l.lots=null; n++; } }); });
  ['entrees','sorties'].forEach(k=>((X.sd&&X.sd.docs&&X.sd.docs[k])||[]).forEach(d=>{ if(d.st!=='Brouillon') return;
    d.lignes.forEach(l=>{ if(l.lots && l.lots.some(x=>!lotDe(x.lot,l.r))){ l.lots=null; n++; } if(l.lot && !lotDe(l.lot,l.r)){ l.lot=''; n++; } if(l.lotNew && l.lotNew.art && l.lotNew.art!==l.r){ l.lotNew=null; n++; } }); }));
  return n; }
const r0=W.render;
W.render = function(){ try{ sync(); pont(); purgerSelections(); }catch(e){ console.error(e); } const r=r0.apply(this, arguments); try{ apres(); }catch(e){ console.error(e); } return r; };

W.LOTS_API = {allouer:allouer, statut:statut, mouv:mouv, qd:qd, qTot:qTot, dispoLot:dispoLot, gere:gere, reserver:reserver, libererDoc:libererDoc, sync:sync, pont:pont, ordreFefo:ordreFefo, planCaisse:planCaisse};
render();
})();
