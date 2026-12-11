/* ══════════════════════════════════════════════════════════════════
   DÉPÔT OBLIGATOIRE PAR ARTICLE (entrées, sorties, bons de livraison, transferts)
   Fiche article › onglet « Paramètres de dépôt » : pour chaque site, le dépôt où l'article doit obligatoirement
   entrer ou sortir (ou « libre »). Activation générale : Paramétrage › Organisation › Dépôts (interrupteur).
   Fonction active : dans un document d'entrée ou de sortie (ext-stock-docs.js) dont le site a un dépôt imposé
   pour l'article, le dépôt du document est forcé sur ce dépôt :
   - ajout d'une ligne : le dépôt du document est basculé ; conflit avec une autre ligne imposée refusé ;
   - changement de site ou de dépôt de l'en-tête : le dépôt imposé par les lignes est repris ;
   - validation : refusée si une ligne a un dépôt imposé différent de celui du document.
   Plusieurs affectations par article et par site (une ligne chacune : site, dépôt, date d'affectation, état).
   Règle d'application : sur un site, les affectations actives dont la date est atteinte (≤ date du jour) valent ;
   le dépôt du document est accepté s'il en fait partie, sinon le dépôt imposé est celui de l'affectation la plus récente.
   Réglages conservés dans localStorage['softshop.depot-impose.v1'] = {actif, aff:{réf:[{site, dep, dt:'AAAA-MM-JJ', on}]}, emp:{réf:{on, mode, oblig, def}}}
   (anciens réglages {art:{réf:{site:dépôt}}, dt, inact} repris en lignes au chargement).
   Chargé après ext-stock-docs, ext-depots et catalogue.js (enveloppes), avant ext-habil-persist.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, KEY = 'softshop.depot-impose.v1';
const DI = X.depImp = {actif:false, aff:{}, emp:{}};
/* reprise des anciens réglages (un dépôt par site) : une ligne par site, sans perte de la date ni de l'état */
const migrer = s => { const A={}; Object.keys(s.art||{}).forEach(r=>{ A[r]=Object.keys(s.art[r]).map(site=>({site:site, dep:s.art[r][site],
  dt:((s.dt||{})[r]||{})[site]||'', on:!((s.inact||{})[r]||{})[site]})); }); return A; };
try { const s=JSON.parse(localStorage.getItem(KEY)||'null'); if(s){ DI.actif=!!s.actif; DI.aff=s.aff||migrer(s); DI.emp=s.emp||{}; } } catch(e){ /* réglages illisibles : fonction désactivée */ }
const sauver = () => { Object.keys(DI.aff).forEach(r=>{ if(!DI.aff[r].length) delete DI.aff[r]; });
  try { localStorage.setItem(KEY, JSON.stringify({actif:DI.actif, aff:DI.aff, emp:DI.emp})); } catch(e){ /* stockage indisponible : réglages de la session */ } };
/* date du jour de la maquette (aujourdhui, ext-core.js) au format du champ date */
const jourIso = () => String(aujourdhui).split('/').reverse().join('-');
const frDate = v => v ? v.split('-').reverse().join('/') : '';

const depO = c => DB.depots.find(d=>d.c===c);
const siteDe = c => (depO(c)||{}).site || '';
const sitesTous = () => [...new Set(DB.depots.map(d=>d.site).filter(Boolean))];
const depsSite = s => DB.depots.filter(d=>d.actif!==false && d.site===s);
const libDep = c => { const d=depO(c); return d ? d.n+' ('+c+')' : c; };
const lignes = r => DI.aff[r] || [];
/* Affectations qui valent sur le site : actives, date atteinte, dépôt actif ; la plus récente en premier */
const valides = (r, site) => lignes(r).filter(a=>a.site===site && a.on!==false && (!a.dt || a.dt<=jourIso()) && depO(a.dep) && depO(a.dep).actif!==false)
  .sort((a,b)=>(b.dt||'').localeCompare(a.dt||''));
/* Dépôt imposé pour l'article sur le site (null : libre ou fonction inactive).
   dep (facultatif) : dépôt du document, retourné tel quel s'il fait partie des dépôts affectés au site. */
const impose = (r, site, dep) => { if(!DI.actif || !site) return null; const V=valides(r, site); if(!V.length) return null;
  return dep && V.some(a=>a.dep===dep) ? dep : V[0].dep; };
/* Dépôts imposés par les lignes d'un document : {dépôt: [articles]} */
const imposesDoc = d => { const o={}; (d.lignes||[]).forEach(l=>{ const c=impose(l.r, d.site, d.dep); if(c) (o[c]=o[c]||[]).push(l.r); }); return o; };
const nomArt = r => (artDe(r)||{}).d || r;
W.DEPOT_IMPOSE = {impose:impose, cfg:DI};

/* ── Documents d'entrée et de sortie ── */
const sdCur = k => ((X.sd&&X.sd.docs&&X.sd.docs[k])||[]).find(x=>x.n===X.sd.sel[k]);
{ const o=W.sdAddOk; if(typeof o==='function') W.sdAddOk = function(k){ const d=sdCur(k), el=document.getElementById('sd-add-a'), r=el&&el.value;
    if(!d || d.st!=='Brouillon' || !r) return o.apply(this, arguments);
    const c=impose(r, d.site, d.dep); if(!c || c===d.dep) return o.apply(this, arguments);
    const i=(X.sd.add[d.n]||{}).i, autres=d.lignes.filter((l,j)=>j!==i);
    const bloque=autres.find(l=>{ const x=impose(l.r, d.site, c); return x && x!==c; });
    if(bloque) return toast('Dépôt obligatoire', nomArt(r)+' doit passer par '+libDep(c)+' sur '+d.site+', mais '+nomArt(bloque.r)+' impose '+libDep(impose(bloque.r,d.site))+' : saisissez-le dans un document distinct.','err');
    /* lignes déjà saisies sans dépôt imposé : elles suivent le document sur le dépôt imposé (lots du dépôt à reprendre) */
    d.dep=c; d.lignes.forEach(l=>{ l.lot=''; });
    toast('Dépôt imposé par l\'article', nomArt(r)+' · '+d.site+' → '+libDep(c),'ok');
    return o.apply(this, arguments); }; }
{ const o=W.sdEntete; if(typeof o==='function') W.sdEntete = function(k,f,v){ const d=sdCur(k); const r=o.apply(this, arguments);
    if(!d || d.st!=='Brouillon' || (f!=='site' && f!=='dep')) return r;
    const I=imposesDoc(d), cs=Object.keys(I);
    if(cs.length===1 && cs[0]!==d.dep){ const c=cs[0]; o.call(this, k, 'dep', c);
      toast('Dépôt obligatoire', 'Sur '+d.site+', '+I[c].map(nomArt).join(', ')+' impose '+libDep(c)+' : dépôt du document rétabli.','warn'); }
    else if(cs.length>1) toast('Dépôts obligatoires incompatibles', 'Sur '+d.site+', les lignes imposent '+cs.map(libDep).join(' et ')+' : répartissez-les dans des documents distincts.','err');
    return r; }; }
{ const o=W.sdValider; if(typeof o==='function') W.sdValider = function(k){ const d=sdCur(k);
    if(d && d.st==='Brouillon'){ const I=imposesDoc(d), c=Object.keys(I).find(x=>x!==d.dep);
      if(c) return toast('Dépôt obligatoire', I[c].map(nomArt).join(', ')+' : sur '+d.site+', le mouvement doit se faire dans '+libDep(c)+' (document sur '+libDep(d.dep)+').','err'); }
    return o.apply(this, arguments); }; }

/* ── Pièces de vente et d'achat qui mouvementent le stock (site et dépôt d'en-tête, ext-doc-lieux.js) :
   bon de livraison (BLV), facture (FV), avoir (AV), réception (BRC), bon de retour (BRF) ── */
const PIECES = {BLV:'le bon de livraison', FV:'la facture', AV:"l'avoir", BRC:'la réception', BRF:'le bon de retour'}, ACH = {BRC:1, BRF:1};
const piece = (n, achat) => ((achat?DB.achats:DB.docs)||[]).find(x=>x.n===n && PIECES[x.ty] && !!ACH[x.ty]===!!achat);
const imposesL = (d, k) => { const o={}; (d.lignes||[]).forEach(l=>{ const c=impose(l[k], d.site, d.dep); if(c) (o[c]=o[c]||[]).push(l[k]); }); return o; };
/* Pièce en brouillon : le dépôt imposé par ses lignes est repris (emplacements à répartir de nouveau) */
function ajusterPiece(d, quoi){ if(!d || d.e!==1) return; const I=imposesL(d,'a'), cs=Object.keys(I);
  if(cs.length>1) return toast('Dépôts obligatoires incompatibles', 'Sur '+d.site+', les lignes imposent '+cs.map(libDep).join(' et ')+' : répartissez-les dans des pièces distinctes.','err');
  if(cs.length===1 && cs[0]!==d.dep){ d.dep=cs[0]; d.lignes.forEach(l=>{ l.emps=null; l.emp=''; }); render();
    toast(quoi==='ligne'?'Dépôt imposé par l\'article':'Dépôt obligatoire', I[cs[0]].map(nomArt).join(', ')+' · '+d.site+' → '+libDep(cs[0]), quoi==='ligne'?'ok':'warn'); } }
const refusPiece = d => { if(!d || d.e!==1) return null; const I=imposesL(d,'a'), c=Object.keys(I).find(x=>x!==d.dep);
  return c ? I[c].map(nomArt).join(', ')+' : sur '+d.site+', '+PIECES[d.ty]+' doit se faire dans '+libDep(c)+' (pièce sur '+libDep(d.dep||'—')+').' : null; };
[['docvAdd',0],['acAdd',1]].forEach(([f,ach])=>{ const o=W[f]; if(typeof o==='function') W[f] = function(n){ const r=o.apply(this, arguments); ajusterPiece(piece(n,ach),'ligne'); return r; }; });
['lieuxSite','lieuxDep'].forEach(f=>{ const o=W[f]; if(typeof o==='function') W[f] = function(k,n){ const r=o.apply(this, arguments); ajusterPiece(piece(n,k==='a'),'entete'); return r; }; });
[['docvValider',0],['achatValider',1]].forEach(([f,ach])=>{ const o=W[f]; if(typeof o==='function') W[f] = function(n){ const e=refusPiece(piece(n,ach));
  if(e) return toast('Dépôt obligatoire', e, 'err'); return o.apply(this, arguments); }; });
/* Réception depuis le bon de commande (ext-prod-stock.js, X.rbcs) : même contrôle sur son site et son dépôt */
{ const o=W.validerReceptionBC; if(typeof o==='function') W.validerReceptionBC = function(){ const R=X.rbcs&&X.rbcs[X.rbcSel];
    if(R && !R.fait){ const l=(R.lignes||[]).find(x=>{ const c=impose(x.r, R.site, R.dep); return c && c!==R.dep; });
      if(l) return toast('Dépôt obligatoire', nomArt(l.r)+' : sur '+R.site+', la réception doit se faire dans '+libDep(impose(l.r,R.site))+' (réception sur '+libDep(R.dep||'—')+').','err'); }
    return o.apply(this, arguments); }; }

/* ── Transferts : source = dépôt imposé sur le site d'origine, destination = dépôt imposé sur le site d'arrivée.
   Un transfert interne au site VERS le dépôt imposé reste permis (remise en place du stock). ── */
const trCur = () => (X.tr||[]).find(t=>t.n===X.trEd);
function erreurTr(t){ if(!t) return null;
  const sD=siteDe(t.de), sV=siteDe(t.vers);
  for(const l of (t.l||[])){ if(!l.r) continue;
    const cD=impose(l.r, sD, t.de); if(cD && t.de!==cD && !(sD===sV && impose(l.r, sV, t.vers)===t.vers)) return nomArt(l.r)+' : sur '+sD+', il doit sortir de '+libDep(cD)+' (transfert depuis '+libDep(t.de)+').';
    const cV=impose(l.r, sV, t.vers); if(cV && t.vers!==cV) return nomArt(l.r)+' : sur '+sV+', il doit entrer dans '+libDep(cV)+' (transfert vers '+libDep(t.vers)+').'; }
  return null; }
['trSoumettre','trApprouver','trValider'].forEach(f=>{ const o=W[f]; if(typeof o==='function') W[f] = function(){ const e=erreurTr(trCur());
  if(e) return toast('Dépôt obligatoire', e, 'err'); return o.apply(this, arguments); }; });
['trSet','trLigne','trLigneAdd'].forEach(f=>{ const o=W[f]; if(typeof o==='function') W[f] = function(){ const r=o.apply(this, arguments); const t=trCur();
  if(t && t.st===0){ const e=erreurTr(t); if(e) toast('Dépôt obligatoire', e+' Le transfert ne pourra pas être soumis ni expédié.', 'warn'); } return r; }; });
W.DEPOT_IMPOSE.erreurTr = erreurTr;

/* ── Fiche article : onglet « Paramètres de dépôt » ──
   Une ligne par affectation : site, dépôt, date d'affectation, état (Actif / Inactif : conservée mais non appliquée).
   Un même site peut avoir plusieurs lignes, sur des dépôts différents : un couple site + dépôt déjà affecté est refusé
   (création ou changement de dépôt d'une ligne), quels que soient la date et l'état ; changer la date reste libre.
   Lignes repérées par leur position dans DI.aff[réf] ; le tableau les affiche triées par site puis par date. */
const droitOk = () => can('CATALOGUE_GESTION') || (toast('Droit insuffisant','La modification de la fiche article demande le droit de gestion du catalogue','err'), false);
/* Autre ligne de l'article sur le même site et le même dépôt (date et état indifférents) */
const doublon = (r, a, i) => lignes(r).find((x,j)=>j!==i && x.site===a.site && x.dep===a.dep);
const libLigne = a => a.site+' : '+libDep(a.dep)+(a.dt?' depuis le '+frDate(a.dt):'');
const dejaAffecte = (r, x) => toast('Déjà affecté', nomArt(r)+' est déjà affecté au dépôt '+libDep(x.dep)+' sur le site '+x.site
  +(x.dt?' (depuis le '+frDate(x.dt)+(x.on===false?', inactive':'')+')':'')+' : modifiez cette ligne (action « Modifier » du tableau).','err');
W.diLigneSuppr = (r, i) => { if(!droitOk()) return; const L=lignes(r), a=L[i]; if(!a) return;
  L.splice(i,1); sauver(); render();
  toast('Affectation retirée', nomArt(r)+' · '+libLigne(a), 'ok', ()=>{ (DI.aff[r]=DI.aff[r]||[]).splice(i,0,a); sauver(); render(); }); };
/* Fenêtre d'affectation : site, dépôt du site, date d'affectation (jour par défaut), état.
   arg = réf. (nouvelle affectation), « réf.|ligne|v » (consultation, lecture seule) ou « réf.|ligne|m » (modification, pré-remplie) */
const optsDep = (s, c) => '<option value="">— Sélectionner un dépôt —</option>'+depsSite(s).map(x=>'<option value="'+esc(x.c)+'"'+(x.c===c?' selected':'')+'>'+esc(x.n+' ('+x.c+')')+'</option>').join('')
  +(c && !depsSite(s).some(x=>x.c===c) ? '<option value="'+esc(c)+'" selected>'+esc(libDep(c))+' (inactif)</option>' : '');
const argAff = (r, i, m) => '\''+esc(r+'|'+i+'|'+m)+'\'';
xmodal('di-affect', arg => { const [r, i, m]=String(arg).split('|'), a=i!=null ? lignes(r)[+i] : null, vu=m==='v', ro=vu?' disabled':'';
  const x=a || {site:'', dep:'', dt:jourIso(), on:true};
  return {s:'m', t:(vu?'Affectation':a?'Modifier l\'affectation':'Nouvelle affectation')+' · '+esc(nomArt(r)), b:
  '<div class="frow fr2"><div class="f"><label>Site <span class="req">*</span></label><select id="di-s"'+ro+' onchange="diAffSite(this.value)"><option value="">— Sélectionner un site —</option>'
    +sitesTous().map(s=>'<option'+(s===x.site?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></div>'
  +'<div class="f"><label>Dépôt <span class="req">*</span></label><select id="di-c"'+(vu||!x.site?' disabled':'')+'>'+optsDep(x.site, x.dep)+'</select>'
    +'<span class="hint">Dépôts actifs du site choisi (Paramétrage › Dépôts)</span></div></div>'
  +'<div class="frow fr2"><div class="f"><label>Date d\'affectation <span class="req">*</span></label><input type="date" id="di-d"'+ro+' value="'+esc(x.dt||'')+'"></div>'
  +'<div class="f"><label>État</label><select id="di-e"'+ro+'><option>Actif</option><option'+(x.on===false?' selected':'')+'>Inactif</option></select></div></div>'
  +(vu ? '<div style="margin-top:10px">Application : '+badge(r, a)+'</div>'
       : '<span class="hint">'+(a?'Un dépôt déjà affecté sur ce site par une autre ligne est refusé ; la date et l\'état restent libres.'
         :'La nouvelle affectation s\'ajoute en une ligne : les affectations déjà enregistrées sont conservées. Un dépôt déjà affecté sur ce site est refusé.')+'</span>'),
  f: vu ? '<button class="b b-s" onclick="closeModal()">Fermer</button>'+(can('CATALOGUE_GESTION') && ART.mode!=='view' ? '<div class="sp">'+xbtn('Modifier','modal(\'di-affect\','+argAff(r,i,'m')+')','p')+'</div>' : '')
       : xpied(1,'diAffecter(\''+esc(r)+'\''+(a?','+i:'')+')', a?'Enregistrer':'Ajouter')}; });
W.diAffSite = s => { const e=document.getElementById('di-c'); if(!e) return; e.innerHTML=optsDep(s); e.disabled=!s; };
/* i : ligne modifiée (absente : nouvelle ligne) ; contrôle doublon site + dépôt sur les autres lignes */
W.diAffecter = (r, i) => { if(!droitOk()) return;
  const v=id=>(document.getElementById(id)||{}).value||'', s=v('di-s'), c=v('di-c'), d=v('di-d'), off=v('di-e')==='Inactif', n=i==null ? -1 : +i;
  if(!s || !c || !d) return toast('Saisie incomplète','Site, dépôt et date d\'affectation sont obligatoires.','err');
  if(siteDe(c)!==s) return toast('Dépôt invalide', libDep(c)+' n\'appartient pas au site '+s,'err');
  const a={site:s, dep:c, dt:d, on:!off};
  const x=doublon(r, a, n); if(x) return dejaAffecte(r, x);
  if(n<0) (DI.aff[r]=DI.aff[r]||[]).push(a); else lignes(r)[n]=a;
  sauver(); xfin([n<0?'Affectation ajoutée':'Affectation modifiée', nomArt(r)+' · '+libLigne(a)+(off?' · inactive':'')]); };
/* État d'une ligne : inactive, à venir (date pas encore atteinte), appliquée (dépôt retenu sur le site) ou autorisée */
const badge = (r, a) => a.on===false ? xb('Inactive (non appliquée)','w')
  : a.dt && a.dt>jourIso() ? xb('À venir','i')
  : !DI.actif ? xb('Imposé (fonction inactive)','n')
  : (valides(r, a.site)[0]||{})===a ? xb('Imposé','o') : xb('Autorisé','o');
/* Onglet « Paramètres de dépôt » : sous-onglets « Dépôt » (affectations, emplacements) et « Seuil de stock » */
function ongletDepot(r){ return xtabs('artDep',['Dépôt','Seuil de stock'])+'<div style="height:14px"></div>'+(xt('artDep')===1 ? ongletSeuil(r) : ongletAff(r)); }
/* Seuil de stock : tableau « Paramétrage min / max » de Stocks › Seuils et réappro. (tabMinMax, ext-prod-stock.js),
   une ligne par dépôt affecté à l'article (affectations du sous-onglet Dépôt, dédoublonnées) ; seuils propres au dépôt */
function ongletSeuil(r){ const ed=can('CATALOGUE_GESTION') && ART.mode!=='view';
  const deps=[...new Set(lignes(r).map(a=>a.dep))];
  const L=deps.map(c=>{ const A=lignes(r).filter(a=>a.dep===c), on=A.some(a=>a.on!==false);
    return ['<b>'+esc(libDep(c))+'</b><div class="mini">'+esc([...new Set(A.map(a=>a.site))].join(', '))+' · '+(on?'Actif':'Inactif')+'</div>', r, c]; });
  return '<div class="card"><div class="ch"><h3>Seuil de stock par dépôt</h3></div>'
    +xnote('Mêmes seuils que <a href="#/stocks/seuils">Stocks › Seuils et réappro.</a> (onglet « Calcul par dépôt ») : une valeur saisie ici vaut pour ce dépôt ; non saisie, la valeur de l\'article (Paramétrage min / max) s\'applique.','i')
    +'<div style="height:10px"></div>'
    +(L.length && W.tabMinMax ? tabMinMax('Dépôt', L, !ed)
      : '<div class="mini">Aucun dépôt affecté à l\'article : créez une affectation dans le sous-onglet « Dépôt » (« Nouvelle affectation »).</div>')+'</div>'; }
function ongletAff(r){ const ed=can('CATALOGUE_GESTION') && ART.mode!=='view', q=s=>'\''+esc(s)+'\'';
  const L=lignes(r).map((a,i)=>[a,i]).sort((x,y)=>x[0].site.localeCompare(y[0].site)||(x[0].dt||'').localeCompare(y[0].dt||''));
  /* Actions standard (prmActs, icônes alignées) : consultation, modification (même fenêtre, pré-remplie), suppression annulable */
  const rows=L.map(([a,i])=>['<b>'+esc(a.site)+'</b>', esc(libDep(a.dep)), esc(frDate(a.dt)||'—'),
      (a.on===false?'Inactif':'Actif')+' '+badge(r, a),
      prmActs([['eye','Consulter l\'affectation','modal(\'di-affect\','+argAff(r,i,'v')+')']].concat(ed ? [['edit','Modifier l\'affectation','modal(\'di-affect\','+argAff(r,i,'m')+')'],
        ['trash','Supprimer l\'affectation','diLigneSuppr('+q(r)+','+i+')']] : []))]);
  return '<div class="card"><div class="ch"><h3>Paramètres de dépôt obligatoire</h3>'
    +(ed ? '<span style="margin-left:auto">'+xbtn('+ Nouvelle affectation','modal(\'di-affect\',\''+esc(r)+'\')','p',1)+'</span>' : '')+'</div>'
    +(DI.actif ? xnote('Pour les <b>entrées et sorties de stock, bons de livraison, factures, avoirs, réceptions, bons de retour et transferts</b>, un mouvement sur un site ci-dessous se fait obligatoirement dans le dépôt indiqué.','i')
               : xnote('La fonction est <b>désactivée</b> : les dépôts saisis ici ne sont pas appliqués. Activez-la dans <a href="#/parametrage/depots">Paramétrage › Organisation › Dépôts</a>.','w'))
    +'<div style="height:10px"></div>'+(rows.length ? xtable(['Site','Dépôt obligatoire','Date d\'affectation','État','Actions'], rows)
      : '<div class="mini">Aucune affectation : l\'article est libre sur tous les sites. '+(ed?'Ajoutez-en une avec « Nouvelle affectation ».':'')+'</div>')+'</div>'
    +'<div style="height:14px"></div>'+carteEmp(r, ed);
}

/* ── Gérer avec emplacements : assistant en 2 étapes (même présentation que l'assistant Imports, classes imp-st / imp-n) ──
   1 Autoriser la gestion par emplacements sur l'article ; 2 Comment la gérer (affichée une fois l'étape 1 cochée) :
   mode de rangement, emplacement obligatoire en entrée / sortie, emplacement par défaut par dépôt (emplacements existants des dépôts).
   Réglages conservés avec les affectations : DI.emp[réf] = {on, mode, oblig, def:{dépôt:emplacement}}. */
const EMP_MODES = [['fixe','Emplacement fixe (toujours le même par dépôt)'],['libre','Emplacement libre (choisi à chaque mouvement)'],['premier','Premier emplacement disponible']];
const empDe = r => Object.assign({on:false, mode:'fixe', oblig:false, def:{}}, DI.emp[r]||{});
/* emplacements d'un dépôt : structure des dépôts (LIEUX.empls, ext-doc-lieux.js, celle des documents), sinon X.emp */
const emplsDep = c => W.LIEUX ? (LIEUX.empls(c)||[]).filter(e=>!e.bloque).map(e=>[e.code, e.code+(e.zone?' · '+e.zone:'')])
  : (X.emp||[]).filter(x=>x[0]===c).map(x=>[x[1], x[1]+' · '+x[2]]);
const depsEmp = () => DB.depots.filter(d=>d.actif!==false && emplsDep(d.c).length).map(d=>d.c);
let empEt = 1;
W.diEmpEt = n => { empEt = n; render(); };
W.diEmp = (r, k, v) => { if(!droitOk()) return render(); const e=DI.emp[r]=empDe(r);
  if(k==='on'){ e.on=!!v; empEt = v ? 2 : 1; } else if(k==='mode') e.mode=v; else if(k==='oblig') e.oblig=!!v; else e.def[k.slice(4)]=v;   /* k = 'def:DÉPÔT' */
  sauver(); render(); toast('Gestion par emplacements', nomArt(r)+' · '+(k==='on'?(v?'autorisée':'non autorisée'):'réglage enregistré'), 'ok'); };
function carteEmp(r, ed){ const e=empDe(r), et=e.on ? empEt : 1, dis=ed?'':' disabled', q='\''+esc(r)+'\'';
  const steps='<div class="imp-st">'+[[1,'Autoriser'],[2,'Mode de gestion']].map(([n,l])=>{ const dispo=n===1||e.on;
    return '<button class="b b-s'+(et===n?' on':dispo?' ok':'')+'"'+(dispo?'':' disabled')+' onclick="diEmpEt('+n+')"><span class="imp-n">'+n+'</span>'+l+'</button>'; }).join('')+'</div>';
  const e1='<div style="display:flex;align-items:center;gap:14px"><label class="nsw" title="Gestion par emplacements"><input type="checkbox" aria-label="Autoriser la gestion par emplacements"'+(e.on?' checked':'')+dis
      +' onchange="diEmp('+q+',\'on\',this.checked)"><i></i></label><div><b>Autoriser la gestion par emplacements sur l\'article</b>'
      +'<div class="mini">'+(e.on?'Autorisée : précisez à l\'étape 2 comment l\'article est rangé.':'Non autorisée : l\'article est suivi au niveau du dépôt, sans emplacement.')+'</div></div></div>'
    +(e.on?'<div class="imp-ft"><span></span>'+xbtn('Suivant →','diEmpEt(2)','p')+'</div>':'');
  const e2='<div class="frow fr2"><div class="f"><label>Mode de rangement</label><select'+dis+' onchange="diEmp('+q+',\'mode\',this.value)">'
      +EMP_MODES.map(m=>'<option value="'+m[0]+'"'+(e.mode===m[0]?' selected':'')+'>'+m[1]+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>&nbsp;</label><label class="perm"><input type="checkbox"'+(e.oblig?' checked':'')+dis+' onchange="diEmp('+q+',\'oblig\',this.checked)"> <span>Emplacement obligatoire en entrée et en sortie</span></label></div></div>'
    +'<div style="height:10px"></div>'
    +xtable(['Dépôt','Emplacement par défaut'], depsEmp().map(c=>[esc(libDep(c)),
      ed ? xsel([['','— Aucun —']].concat(emplsDep(c)), e.def[c]||'','diEmp('+q+',\'def:'+esc(c)+'\',this.value)', '300px')
         : esc(e.def[c]||'—')]))
    +'<div class="imp-ft">'+xbtn('← Précédent','diEmpEt(1)','s')+'<span class="mini">Emplacements existants des dépôts (Stocks › Dépôts et emplacements)</span></div>';
  return '<div class="card"><div class="ch"><h3>Gérer avec emplacements</h3>'+(e.on?xb('Autorisée','o'):xb('Non autorisée','n'))+'</div>'+steps+(et===1?e1:e2)+'</div>'; }
{ const A=SCR['/catalogue/articles']; if(A){ const r0=A.r;
  A.r = function(){ const h=r0.apply(this, arguments);
    if(typeof h!=='string' || typeof ART==='undefined' || ART.mode==='list' || !ART.cur) return h;
    const fin='Taxe et comptabilité</button></div>', p=h.indexOf(fin); if(p<0) return h;   /* barre d'onglets introuvable : fiche inchangée */
    const sty=t=>{ const x=new RegExp('<button onclick="artTab\\(\''+t+'\'\\)" style="([^"]*)"').exec(h); return x?x[1]:''; };
    const surDep=ART.tab==='depot', actif=sty('fiche'), inactif=sty(ART.tab==='taxe'?'logistique':'taxe');
    const n=lignes(ART.cur).length;
    const btn='<button onclick="artTab(\'depot\')" style="'+(surDep?actif:inactif)+'">Paramètres de dépôt'
      +(n?' <span style="background:var(--primary);color:#fff;font-size:11px;font-weight:700;padding:1px 6px;border-radius:10px;margin-left:4px">'+n+'</span>':'')+'</button>';
    const at=p+fin.length-'</div>'.length;
    if(!surDep) return h.slice(0,at)+btn+h.slice(at);
    /* onglet « Paramètres de dépôt » : la fiche n'est plus l'onglet actif, son contenu est remplacé */
    const nav=h.slice(0,at).replace('<button onclick="artTab(\'fiche\')" style="'+actif+'"', '<button onclick="artTab(\'fiche\')" style="'+inactif+'"');
    return nav+btn+'</div>'+ongletDepot(ART.cur)+'</div>'; }; } }

/* ── Paramétrage › Organisation › Dépôts : interrupteur d'activation ── */
W.diActif = on => { if(!can('REFERENTIEL_GESTION')) return toast('Droit insuffisant','','err');
  DI.actif=!!on; sauver(); render(); toast('Dépôt obligatoire par article', on?'Activé : entrées, sorties, livraisons, factures, avoirs, réceptions, retours et transferts':'Désactivé : dépôt libre','ok'); };
{ const P=SCR['/parametrage/depots']; if(P){ const r0=P.r;
  P.r = function(){ const h=r0.apply(this, arguments); if(typeof h!=='string') return h;
    const n=Object.keys(DI.aff).length;
    return '<div class="card" style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">'
      +'<label class="nsw" title="Dépôt obligatoire par article"><input type="checkbox" aria-label="Activer le dépôt obligatoire par article"'+(DI.actif?' checked':'')+' onchange="diActif(this.checked)"><i></i></label>'
      +'<div><b>Dépôt obligatoire par article</b> <span class="mini">· '+(DI.actif?'activé':'désactivé')+'</span>'
      +'<div class="mini">Entrées, sorties de stock, bons de livraison, factures, avoirs, réceptions, bons de retour et transferts : sur un site paramétré dans la fiche article (onglet « Paramètres de dépôt »), le mouvement se fait obligatoirement dans le dépôt indiqué. '+n+' article(s) paramétré(s).</div></div></div></div>'+h; }; } }
})();
