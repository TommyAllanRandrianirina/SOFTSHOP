/* ══════════════════════════════════════════════════════════════════
   STOCKS › RÉÉVALUATION DU STOCK
   Méthodes (D.mode) : 'hausse' → CMUP × (1 + taux %) · 'baisse' → CMUP × (1 − taux %)
                         taux = D.pctL[réf] (taux propre à la ligne) sinon D.pct (taux global de l'en-tête)
                       'unitaire' → valeur saisie par article (D.vu[réf]), CMUP actuel par défaut
                       'dpa' → dernier prix d'achat TTC de la fiche article (a.paTTC, mis à jour à chaque facture d'achat)
   Chaque lancement crée un DOSSIER de réévaluation (REV-AAAA-NNNN) :
     • critère de sélection : tous les articles stockés, des articles, des gammes ou des catégories ;
     • articles concernés repris automatiquement selon le critère (affectation conservée dans le dossier) ;
     • pour chaque article : stock, CMUP actuel, dernier prix d'achat (facture la plus récente, fiche article :
       a.paTTC / paTTCDate / paTTCSrc, pris TTC sans conversion), taux ou valeur saisis, nouvelle valeur, écart ;
     • Brouillon (modifiable : méthode, taux, valeurs, critère, sélection, exclusions, options) → Validé (CMUP = nouvelle valeur)
       → Annulé (CMUP d'avant rétabli). Historique des actions par dossier.
   Données : X.rev = [{n, date, st, crit, sel:[ids], opt:{sansStock}, excl:{réf:true}, lignes (figées à la
             validation), u, notes, h:[[action, date, utilisateur]]}]
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ST = ['Brouillon','Validé','Annulé'], STK = ['n','o','d'];
const CRIT = [['tous','Tous les articles stockés'],['articles','Articles'],['gammes','Gammes'],['categories','Catégories']];
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const now = () => (typeof heureNow==='function' ? heureNow() : aujourdhui);
const qs = s => "'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const stockes = () => ARTS().filter(a=>a.q!==null && a.q!==undefined);
const gammeDe = r => (typeof ART_EXT!=='undefined' && ART_EXT[r] && ART_EXT[r].gamme) || '';
const gammes = () => (typeof CAT_GAMMES!=='undefined' ? CAT_GAMMES : []);
const gLib = id => (gammes().find(g=>g.id===id)||{lib:id||'Sans gamme'}).lib;
const cats = () => [...new Set(stockes().map(a=>a.c).filter(Boolean))].sort((x,y)=>x.localeCompare(y,'fr'));
/* Stock total de l'article : somme des dépôts (hors quarantaine) si le détail existe, sinon quantité de la fiche */
const qStock = a => { const m=DB.stkDep&&DB.stkDep[a.r]; if(!m) return +a.q||0; return Object.keys(m).filter(d=>d!=='DEP-QUAR').reduce((s,d)=>s+(+m[d].re||0),0); };
/* Dernier prix d'achat TTC : repris tel quel de la fiche article (a.paTTC), mis à jour à chaque facture d'achat */
const dernierPA = a => a.paTTC>0 ? {ttc:+a.paTTC, date:a.paTTCDate||'', src:a.paTTCSrc||'Facture d\'achat'} : null;

/* Méthodes de réévaluation : [code, libellé, description] */
const MODES = [
  ['hausse','Réévaluation à la hausse (%)','Le CMUP est augmenté d\'un taux global, ajustable article par article.'],
  ['baisse','Réévaluation à la baisse (%)','Le CMUP est diminué d\'un taux global, ajustable article par article.'],
  ['unitaire','Valeur unitaire de l\'article','La nouvelle valeur unitaire est saisie article par article (CMUP actuel par défaut).'],
  ['dpa','Dernier prix d\'achat','Le CMUP est remplacé par le dernier prix d\'achat TTC de la fiche article.']];
const modeDe = D => D.mode || 'dpa';
const modeLib = D => (MODES.find(m=>m[0]===modeDe(D))||MODES[3])[1];
const pctTxt = p => String(+p||0).replace('.',',')+' %';
const nbTauxLigne = D => Object.keys(D.pctL||{}).length;
const methodeLib = D => { const m=modeDe(D); if(m!=='hausse'&&m!=='baisse') return modeLib(D);
  return (m==='hausse'?'Hausse':'Baisse')+(+D.pct>0?' de '+pctTxt(D.pct):'')+(nbTauxLigne(D)?' · '+nbTauxLigne(D)+' taux par article':''); };
/* Taux appliqué à un article : taux saisi sur la ligne, sinon taux global de l'en-tête */
const tauxDe = (D,r) => D.pctL && D.pctL[r]!=null ? +D.pctL[r] : +D.pct||0;

/* ── Critère de localisation : Site › Dépôt › Emplacement (par défaut tous) ──
   D.loc = {site, dep, emp} ('*' = tous). La quantité réévaluée est le stock de l'article dans ce périmètre :
   • tous les dépôts (d'un site ou de tous les sites) : somme des dépôts, hors quarantaine ;
   • un dépôt : son stock (DB.stkDep[réf][dépôt].re) ;
   • un emplacement : la quantité rangée à cet emplacement (X.emp = [dépôt, emplacement, libellé, réf, quantité]).
   Le CMUP reste commun à l'article : seule l'assiette (quantité, valeur) dépend du périmètre. */
const LOC0 = () => ({site:'*', dep:'*', emp:'*'});
const locDe = D => D.loc || (D.loc = LOC0());
const sitesListe = () => [...new Set((DB.depots||[]).map(d=>d.site).filter(Boolean))];
const depotsDuSite = s => (DB.depots||[]).filter(d=>d.actif!==false && (s==='*'||d.site===s));
const emplsDuDepot = dep => [...new Set((X.emp||[]).filter(e=>e[0]===dep).map(e=>e[1]))].sort();
const emplLib = (dep,c) => ((X.emp||[]).find(e=>e[0]===dep&&e[1]===c)||[])[2] || c;
/* dépôts retenus par le périmètre (la quarantaine n'est comptée que si elle est choisie explicitement) */
const depotsLoc = D => { const L=locDe(D); return L.dep!=='*' ? [L.dep] : depotsDuSite(L.site).map(d=>d.c).filter(c=>c!=='DEP-QUAR'); };
const qLoc = (D,a) => { const L=locDe(D);
  if(L.dep!=='*' && L.emp!=='*') return (X.emp||[]).filter(e=>e[0]===L.dep&&e[1]===L.emp&&e[3]===a.r).reduce((s,e)=>s+(+e[4]||0),0);
  if(L.site==='*' && L.dep==='*') return qStock(a);
  const m=(DB.stkDep&&DB.stkDep[a.r])||{}; return depotsLoc(D).reduce((s,d)=>s+(+(m[d]||{}).re||0),0); };
/* l'article est-il présent dans le périmètre ? (tous les sites : tous les articles stockés) */
const presentLoc = (D,a) => { const L=locDe(D); if(L.site==='*' && L.dep==='*') return true;
  if(L.emp!=='*') return (X.emp||[]).some(e=>e[0]===L.dep&&e[1]===L.emp&&e[3]===a.r);
  const m=(DB.stkDep&&DB.stkDep[a.r])||{}; return depotsLoc(D).some(d=>m[d]); };
const locTxt = D => { const L=locDe(D); return L.site==='*'&&L.dep==='*' ? 'Tous les sites' :
  (L.site!=='*'?'Site '+L.site:'Tous les sites')+' · '+(L.dep!=='*'?L.dep:'tous les dépôts')+(L.dep!=='*'?' · '+(L.emp!=='*'?'emplacement '+L.emp:'tous les emplacements'):''); };

/* Articles concernés par le critère du dossier (et présents dans le périmètre Site › Dépôt › Emplacement) */
const concernes = D => { const A=stockes().filter(a=>presentLoc(D,a));
  if(D.crit==='tous') return A;
  if(D.crit==='articles') return A.filter(a=>D.sel.includes(a.r));
  if(D.crit==='gammes') return A.filter(a=>D.sel.includes(gammeDe(a.r)||'_aucune'));
  return A.filter(a=>D.sel.includes(a.c)); };
/* Nouvelle valeur unitaire selon la méthode du dossier ; motif renseigné si l'article ne peut pas être réévalué */
function nouvelleValeur(D, a, cmup){ const m=modeDe(D), p=tauxDe(D,a.r);
  if(m==='hausse') return !(p>0) ? {nv:cmup, p:p, motif:'Taux non saisi'} : !cmup ? {nv:cmup, p:p, motif:'CMUP nul'} : {nv:Math.round(cmup*(1+p/100)), p:p};
  if(m==='baisse') return !(p>0&&p<100) ? {nv:cmup, p:p, motif:'Taux non saisi'} : !cmup ? {nv:cmup, p:p, motif:'CMUP nul'} : {nv:Math.round(cmup*(1-p/100)), p:p};
  if(m==='unitaire'){ const v=(D.vu||{})[a.r]; return {nv:v==null||v===''?cmup:+v}; }   /* CMUP actuel par défaut */
  const pa=dernierPA(a); return pa ? {nv:pa.ttc} : {nv:cmup, motif:'Aucun prix d\'achat connu'}; }
/* Lignes calculées (brouillon) ou figées (validé / annulé) */
function lignes(D){
  if(D.st>0 && D.lignes) return D.lignes;
  return concernes(D).map(a=>{ const q=qLoc(D,a), cmup=+a.cmup||0, pa=dernierPA(a), V=nouvelleValeur(D,a,cmup), nv=V.nv, ec=nv-cmup;
    let motif=V.motif||'';
    if(!motif && D.opt.sansStock && q<=0) motif='Sans stock';
    else if(!motif && !ec) motif='Aucun écart';
    else if(!motif && D.excl[a.r]) motif='Exclu manuellement';
    return {r:a.r, d:a.d, c:a.c, g:gammeDe(a.r), u:a.u, q:q, cmup:cmup, pa:pa, nv:nv, ec:ec, val0:q*cmup, val1:q*nv, ecV:q*ec, retenu:!motif, motif:motif,
      exclMan:!!D.excl[a.r], calc:!V.motif, pct:V.p, pctLigne:!!(D.pctL&&D.pctL[a.r]!=null)}; }); }
const totaux = L => { const R=L.filter(l=>l.retenu); return {n:R.length, val0:R.reduce((s,l)=>s+l.val0,0), val1:R.reduce((s,l)=>s+l.val1,0),
  plus:R.filter(l=>l.ecV>0).reduce((s,l)=>s+l.ecV,0), moins:R.filter(l=>l.ecV<0).reduce((s,l)=>s+l.ecV,0)}; };

/* ── Données ── */
X.rev = X.rev || [];
X.revF = X.revF || {st:'*', q:''};
X.revEd = X.revEd || null;
const cur = () => X.rev.find(d=>d.n===X.revEd);
const hist = (D,a) => D.h.unshift([a, now(), user()]);
const critLib = D => (CRIT.find(c=>c[0]===D.crit)||CRIT[0])[1]
  + (D.crit==='tous' ? '' : ' : '+(D.sel.length ? D.sel.map(s=>D.crit==='gammes'?gLib(s==='_aucune'?'':s):s).join(', ') : 'aucune sélection'))
  + ' · ' + locTxt(D);
/* Dossier de démonstration déjà validé (historique) */
if(!X.rev.length){
  X.rev.push({n:'REV-2026-0001', date:'31/07/2026', st:1, mode:'dpa', pct:0, vu:{}, crit:'gammes', sel:['GAM-003'], opt:{sansStock:true}, excl:{}, u:'F. Rasoa', notes:'Clôture mensuelle de juillet',
    lignes:[{r:'ART-01455', d:'Eau Cristalline 1,5 L', c:'Boissons', g:'GAM-003', u:'U', q:2252, cmup:1420, pa:{ttc:1450, date:'29/07/2026', src:'FA-2026-000061'}, nv:1450, ec:30, val0:2252*1420, val1:2252*1450, ecV:2252*30, retenu:true, motif:''}],
    h:[['Dossier validé · CMUP mis à jour pour 1 article','31/07 17:40','F. Rasoa'],['Dossier créé · critère Gammes','31/07 17:20','F. Rasoa']]});
}

/* ── Historique des mouvements (Stocks › Historique) : la réévaluation est un type de mouvement ──
   Mouvement de VALEUR : quantité 0 (n'affecte ni le stock ni sa reconstitution), dépôt « — » (le CMUP est commun
   à tous les dépôts), 8e élément = détail {cmup0, cmup1, ecV (écart de valeur), annul (annulation du dossier)} */
const mvtRev = (D, l, annul, date, u) => { if(!X.mvt) return; const c0=annul?l.cmupApres:l.cmupAvant, c1=annul?l.cmupAvant:l.cmupApres;
  X.mvt.unshift([date||now(), 'Réévaluation', D.n, (D.loc&&D.loc.dep!=='*'?D.loc.dep:'—'), l.r, 0, u||user(), {cmup0:c0, cmup1:c1, ecV:(c1-c0)*(+l.q||0), annul:!!annul}]); };
/* dossiers déjà validés au chargement : leurs mouvements sont repris dans l'historique, à leur date */
X.rev.filter(D=>D.st>=1 && D.lignes).forEach(D=>{ if((X.mvt||[]).some(m=>m[1]==='Réévaluation'&&m[2]===D.n)) return;
  const hv=D.h.find(h=>/^Dossier validé/.test(h[0]))||[], k=m=>m[0].slice(3,5)+m[0].slice(0,2)+m[0].slice(6);
  D.lignes.filter(l=>l.retenu).forEach(l=>{ if(l.cmupAvant==null){ l.cmupAvant=l.cmup; l.cmupApres=l.nv; }
    X.mvt.push([hv[1]||D.date.slice(0,5), 'Réévaluation', D.n, '—', l.r, 0, hv[2]||D.u, {cmup0:l.cmupAvant, cmup1:l.cmupApres, ecV:(l.cmupApres-l.cmupAvant)*(+l.q||0), annul:false}]); });
  X.mvt.sort((x,y)=>k(y).localeCompare(k(x))); });

/* ── Actions ── */
W.revF = (k,v) => { X.revF[k]=v; render(); };
W.revOuvrir = n => { X.revEd=n; X.tab.rev=0; render(); window.scrollTo(0,0); };
W.revFermer = () => { X.revEd=null; render(); };
/* numéro du dossier : Paramétrage › Numérotation (provisoire jusqu'à la validation si un préfixe provisoire est défini) */
W.revLancer = () => {
  const D={n:NUMEROT.brouillon('REV', X.rev.map(d=>d.n)),date:aujourdhui, st:0, mode:'dpa', pct:0, vu:{}, loc:LOC0(), crit:'tous', sel:[], opt:{sansStock:true}, excl:{}, u:user(), notes:'', lignes:null, h:[]};
  hist(D,'Dossier de réévaluation créé'); X.rev.unshift(D); X.revEd=D.n; X.tab.rev=0; render(); toast('Dossier de réévaluation créé', D.n+' · choisissez la méthode, le critère et les éléments concernés'); };
W.revMode = m => { const D=cur(); if(!D||D.st||D.mode===m) return; D.mode=m; hist(D,'Méthode : '+modeLib(D)); render(); };
/* Contrôle d'un taux saisi ; renvoie le taux, '' (champ vidé) ou null (invalide, message affiché) */
const lireTaux = (D,v) => { if(String(v).trim()==='') return ''; const p=xnum(v);
  if(!(p>0) || (modeDe(D)==='baisse' && p>=100)) { toast('Taux invalide', modeDe(D)==='baisse'?'Le taux de baisse doit être compris entre 0 et 100 %':'Le taux de hausse doit être supérieur à 0 %','err'); return null; }
  return p; };
/* Taux global de l'en-tête : s'applique à toutes les lignes sans taux propre */
W.revPct = v => { const D=cur(); if(!D||D.st) return; const p=lireTaux(D,v); if(p===null) return render();
  D.pct=p===''?0:p; hist(D,'Taux global : '+(D.pct?pctTxt(D.pct):'aucun')); render(); };
/* Taux d'une ligne : vidé ou égal au taux global → la ligne reprend le taux global */
W.revPctL = (r,v) => { const D=cur(); if(!D||D.st) return; D.pctL=D.pctL||{}; const p=lireTaux(D,v); if(p===null) return render();
  if(p==='' || p===+D.pct) delete D.pctL[r]; else D.pctL[r]=p; render(); };
W.revPctGlobal = () => { const D=cur(); if(!D||D.st) return; const n=nbTauxLigne(D); D.pctL={};
  hist(D,'Taux global appliqué à toutes les lignes'); render(); toast('Taux global appliqué', n+' taux par article remplacé(s) par '+pctTxt(D.pct)); };
/* Valeur unitaire : vidée ou égale au CMUP → la ligne reprend le CMUP actuel */
W.revVu = (r,v) => { const D=cur(); if(!D||D.st) return; D.vu=D.vu||{};
  if(String(v).trim()===''){ delete D.vu[r]; return render(); }
  const n=xnum(v); if(!(n>0)) { toast('Valeur invalide','La valeur unitaire doit être supérieure à 0','err'); return render(); }
  if(Math.round(n)===(+artDe(r).cmup||0)) delete D.vu[r]; else D.vu[r]=Math.round(n); render(); };
W.revVuDpa = () => { const D=cur(); if(!D||D.st) return; D.vu=D.vu||{}; let n=0;
  concernes(D).forEach(a=>{ const pa=dernierPA(a); if(pa && D.vu[a.r]==null){ D.vu[a.r]=pa.ttc; n++; } });
  render(); toast('Valeurs pré-remplies', n+' article(s) repris au dernier prix d\'achat TTC · modifiables avant validation'); };
W.revVuCmup = () => { const D=cur(); if(!D||D.st) return; D.vu={}; render(); toast('Valeurs rétablies','Toutes les lignes reprennent le CMUP actuel'); };
/* Site › Dépôt › Emplacement : changer un niveau remet les niveaux inférieurs à « tous » */
W.revLoc = (k,v) => { const D=cur(); if(!D||D.st) return; const L=locDe(D); L[k]=v;
  if(k==='site'){ L.dep='*'; L.emp='*'; } if(k==='dep'){ L.emp='*'; if(v!=='*'){ const d=DB.depots.find(x=>x.c===v); if(d) L.site=d.site; } }
  hist(D,'Périmètre : '+locTxt(D)); render(); };
W.revCrit = c => { const D=cur(); if(!D||D.st) return; D.crit=c; D.sel=[]; hist(D,'Critère : '+(CRIT.find(x=>x[0]===c)||[])[1]); render(); };
W.revSel = (id,on) => { const D=cur(); if(!D||D.st) return; D.sel = on ? [...new Set(D.sel.concat([id]))] : D.sel.filter(x=>x!==id); render(); };
W.revSelTous = on => { const D=cur(); if(!D||D.st) return;
  D.sel = on ? (D.crit==='articles'?stockes().map(a=>a.r):D.crit==='gammes'?gammes().map(g=>g.id).concat(['_aucune']):cats()) : []; render(); };
W.revOpt = (k,v) => { const D=cur(); if(!D||D.st) return; D.opt[k] = k==='sansStock' ? !!v : v; render(); };
W.revSet = (k,v) => { const D=cur(); if(!D||D.st) return; D[k]=v; };
W.revExcl = (r,on) => { const D=cur(); if(!D||D.st) return; if(on) D.excl[r]=true; else delete D.excl[r]; render(); };
W.revValider = () => { const D=cur(); if(!D||D.st) return;
  if(!can('STOCK_GESTION')) return toast('Droit insuffisant','La réévaluation du stock demande le droit de gestion du stock','err');
  if(D.crit!=='tous' && !D.sel.length) return toast('Sélection vide','Choisissez au moins un élément pour le critère « '+(CRIT.find(c=>c[0]===D.crit)||[])[1]+' »','err');
  if((modeDe(D)==='hausse'||modeDe(D)==='baisse') && !(+D.pct>0) && !nbTauxLigne(D)) return toast('Taux non saisi','Saisissez un taux global ou un taux par article','err');
  const L=lignes(D), T=totaux(L); if(!T.n) return toast('Aucun article à réévaluer','Aucun article retenu : vérifiez la méthode, la sélection et les options','err');
  L.forEach(l=>{ if(!l.retenu) return; const a=artDe(l.r); l.cmupAvant=a.cmup; a.cmup=l.nv; l.cmupApres=a.cmup; mvtRev(D, l, false); });
  D.lignes=L; D.st=1; hist(D,'Dossier validé · '+methodeLib(D)+' · CMUP mis à jour pour '+T.n+' article(s) · écart de valeur '+(T.val1-T.val0>=0?'+':'')+F(T.val1-T.val0)+' Ar');
  render(); toast('Réévaluation validée', D.n+' · '+methodeLib(D)+' · '+T.n+' article(s) revalorisé(s) · '+(T.val1-T.val0>=0?'+':'')+F(T.val1-T.val0)+' Ar'); };
W.revAnnuler = () => { const D=cur(); if(!D||D.st!==1) return; let n=0; const modif=[];
  D.lignes.forEach(l=>{ if(!l.retenu || l.cmupAvant==null) return; const a=artDe(l.r); if(a.cmup!==l.cmupApres) modif.push(a.d); else { a.cmup=l.cmupAvant; n++; mvtRev(D, l, true); } });
  D.st=2; hist(D,'Dossier annulé · CMUP rétabli pour '+n+' article(s)'+(modif.length?' · non rétabli (CMUP modifié depuis) : '+modif.join(', '):''));
  render(); toast('Réévaluation annulée', D.n+' · CMUP rétabli pour '+n+' article(s)'+(modif.length?' · '+modif.length+' article(s) modifié(s) depuis, non rétabli(s)':''), modif.length?'warn':'ok'); };
W.revSupprimer = () => { const D=cur(); if(!D||D.st) return toast('Suppression impossible','Seul un dossier en brouillon peut être supprimé','err');
  X.rev.splice(X.rev.indexOf(D),1); X.revEd=null; render(); toast('Dossier supprimé', D.n); };
W.revPdf = () => { const D=cur(); toast('État de réévaluation', D.n+' · fichier PDF généré'); };

/* ── Fiche dossier ── */
function selection(D){ const ed=!D.st;
  const radios = '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px">'+CRIT.map(c=>'<label style="display:flex;align-items:center;gap:6px;font-weight:600;cursor:'+(ed?'pointer':'default')+'"><input type="radio" name="rev-crit"'+(D.crit===c[0]?' checked':'')+(ed?'':' disabled')+' onchange="revCrit(\''+c[0]+'\')"> '+c[1]+'</label>').join('')+'</div>';
  let items=[];
  if(D.crit==='articles') items=stockes().map(a=>[a.r, a.r+' · '+a.d, a.c]);
  else if(D.crit==='gammes') items=gammes().map(g=>[g.id, g.lib, stockes().filter(a=>gammeDe(a.r)===g.id).length+' article(s)'+(g.actif===false?' · inactive':'')]).concat([['_aucune','Sans gamme', stockes().filter(a=>!gammeDe(a.r)).length+' article(s)']]);
  else if(D.crit==='categories') items=cats().map(c=>[c, c, stockes().filter(a=>a.c===c).length+' article(s)']);
  const liste = D.crit==='tous' ? xnote('Tous les articles gérés en stock sont concernés ('+stockes().length+').','i')
    : '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span class="mini">'+D.sel.length+' / '+items.length+' sélectionné(s)</span>'
      +(ed?'<span>'+xbtn('Tout sélectionner','revSelTous(1)','s',1)+' '+xbtn('Tout désélectionner','revSelTous(0)','s',1)+'</span>':'')+'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px;max-height:260px;overflow:auto;padding:2px">'
      +items.map(x=>'<label style="display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid '+(D.sel.includes(x[0])?'var(--navy-700)':'var(--line)')+';border-radius:8px;background:'+(D.sel.includes(x[0])?'var(--accent-soft)':'var(--surface)')+';cursor:'+(ed?'pointer':'default')+'">'
        +'<input type="checkbox"'+(D.sel.includes(x[0])?' checked':'')+(ed?'':' disabled')+' onchange="revSel('+qs(x[0])+',this.checked)"><span><b style="font-size:13px">'+esc(x[1])+'</b><br><span class="mini">'+esc(x[2]||'')+'</span></span></label>').join('')+'</div>';
  const opts = '<div style="margin-top:12px"><label class="perm"><input type="checkbox"'+(D.opt.sansStock?' checked':'')+(ed?'':' disabled')+' onchange="revOpt(\'sansStock\',this.checked)"> <span>Ignorer les articles sans stock</span></label></div>';
  const L=locDe(D), ro=v=>'<input readonly value="'+esc(v)+'">';
  const empls = L.dep!=='*' ? emplsDuDepot(L.dep) : [];
  const loc = '<div class="frow fr3" style="margin-bottom:14px;align-items:end">'
    +'<div class="f"><label>Site</label>'+(ed?xsel([['*','Tous les sites']].concat(sitesListe()),L.site,"revLoc('site',this.value)",'100%'):ro(L.site==='*'?'Tous les sites':L.site))+'</div>'
    +'<div class="f"><label>Dépôt</label>'+(ed?xsel([['*','Tous les dépôts']].concat(depotsDuSite(L.site).map(d=>[d.c,d.c+' · '+d.n])),L.dep,"revLoc('dep',this.value)",'100%'):ro(L.dep==='*'?'Tous les dépôts':L.dep))+'</div>'
    +'<div class="f"><label>Emplacement</label>'+(ed?(L.dep==='*'
        ? '<select disabled style="width:100%"><option>Tous les emplacements</option></select><span class="hint">Choisissez un dépôt pour cibler un emplacement</span>'
        : xsel([['*','Tous les emplacements']].concat(empls.map(c=>[c,c+' · '+emplLib(L.dep,c).split(' · ').slice(0,2).join(' · ')])),L.emp,"revLoc('emp',this.value)",'100%'))
      :ro(L.emp==='*'?'Tous les emplacements':L.emp))+'</div></div>';
  return xcard('Critère et articles concernés', loc+radios+liste+opts
    +'<div class="mini" style="margin-top:8px">La quantité réévaluée est le stock de l\'article dans le périmètre choisi ('+esc(locTxt(D))+'). Le CMUP reste commun à l\'article.</div>', 'c12'); }

/* Choix de la méthode de réévaluation */
function methode(D){ const ed=!D.st, m=modeDe(D);
  const cartes = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px">'+MODES.map(x=>{ const on=m===x[0];
    return '<label style="display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border:1px solid '+(on?'var(--navy-700)':'var(--line)')+';border-radius:8px;background:'+(on?'var(--accent-soft)':'var(--surface)')+';cursor:'+(ed?'pointer':'default')+'">'
      +'<input type="radio" name="rev-mode"'+(on?' checked':'')+(ed?'':' disabled')+' onchange="revMode(\''+x[0]+'\')"><span><b style="font-size:13px">'+x[1]+'</b><br><span class="mini">'+x[2]+'</span></span></label>'; }).join('')+'</div>';
  let param = '';
  if(m==='hausse'||m==='baisse')
    param = '<div class="frow fr3" style="margin-top:14px;align-items:end"><div class="f"><label>Taux global de '+(m==='hausse'?'hausse':'baisse')+' (%)</label>'
      +(ed?'<input class="num" value="'+(+D.pct||'')+'" placeholder="Ex. 5" onchange="revPct(this.value)">':'<input readonly value="'+(+D.pct?pctTxt(D.pct):'—')+'">')
      +'<span class="hint">Appliqué à toutes les lignes sans taux propre · nouvelle valeur = CMUP × (1 '+(m==='hausse'?'+':'−')+' taux)</span></div>'
      +'<div class="f" style="grid-column:span 2"><span class="mini">Le taux peut être ajusté article par article dans la colonne « Taux (%) » du tableau'+(nbTauxLigne(D)?' · <b>'+nbTauxLigne(D)+' taux par article</b>':'')+'.</span>'
      +(ed&&nbTauxLigne(D)?'<div style="margin-top:6px">'+xbtn('Appliquer le taux global à toutes les lignes','revPctGlobal()','s',1)+'</div>':'')+'</div></div>';
  else if(m==='unitaire')
    param = '<div style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="mini">Saisissez la nouvelle valeur unitaire dans la colonne « Nouvelle valeur unitaire » du tableau. Par défaut, le champ reprend le <b>CMUP actuel</b> (article non réévalué tant que la valeur n\'est pas modifiée).</span>'
      +(ed?xbtn('Pré-remplir avec le dernier prix d\'achat TTC','revVuDpa()','s',1)+xbtn('Rétablir le CMUP actuel','revVuCmup()','s',1):'')+'</div>';
  else param = '<div class="mini" style="margin-top:12px">Dernier prix d\'achat TTC repris de la fiche article, mis à jour à chaque nouvelle facture d\'achat.</div>';
  return xcard('Méthode de réévaluation', cartes+param, 'c12'); }

function ligneTable(D, L){ const ed=!D.st, m=modeDe(D), dpa=m==='dpa', uni=m==='unitaire', pc=m==='hausse'||m==='baisse';
  /* le dernier prix d'achat reste affiché en méthode « valeur unitaire » comme repère de saisie */
  /* Tableau compact (9 colonnes au plus) : gamme et catégorie sous l'article, source sous le prix d'achat,
     écart unitaire sous la nouvelle valeur unitaire, écart de valeur sous la nouvelle valeur */
  const voirPA = dpa||uni;
  const cols = ['','Article','>Stock','>CMUP actuel'].concat(pc?['>Taux (%)']:[]).concat(voirPA?['>Dernier PA TTC']:[])
    .concat(['>Nouv. valeur unit.','>Valeur actuelle','>Nouvelle valeur','État']);
  const ecart = (v, pct) => v ? '<div class="mini" style="color:'+(v>0?'var(--warn)':'var(--ok)')+';font-weight:600">'+(v>0?'+':'')+F(v)+(pct!=null?' ('+pct.toFixed(1).replace('.',',')+' %)':'')+'</div>' : '';
  const pied = dpa ? 'Dernier prix d\'achat TTC de la fiche article, mis à jour à chaque facture d\'achat'
    : uni ? 'Valeur par défaut = CMUP actuel · le dernier prix d\'achat TTC est affiché à titre indicatif'
    : 'Nouvelle valeur unitaire = CMUP × (1 '+(m==='hausse'?'+':'−')+' taux) · taux de la ligne, sinon taux global'+(+D.pct?' ('+pctTxt(D.pct)+')':'');
  const champTaux = l => ed
    ? '<input class="num" style="width:64px'+(l.pctLigne?';border-color:var(--navy-700);font-weight:700':'')+'" value="'+(l.pct||'')+'" placeholder="'+(+D.pct||'—')+'" title="'+(l.pctLigne?'Taux propre à l\'article':'Taux global')+'" onchange="revPctL('+qs(l.r)+',this.value)">'
      +(l.pctLigne?'<div class="mini">propre</div>':'')
    : (l.pct?pctTxt(l.pct):'—');
  const tab = xtable(cols,
    L.map(l=>[ ed&&l.calc ? '<input type="checkbox" title="Inclure dans la réévaluation"'+(!l.exclMan?' checked':'')+' onchange="revExcl('+qs(l.r)+',!this.checked)">' : '',
      '<b>'+esc(l.d)+'</b><div class="mini">'+esc(l.r)+' · '+esc(gLib(l.g))+' · '+esc(l.c||'—')+'</div>',
      FQ(l.q)+' <span class="mini">'+esc(l.u||'')+'</span>', F(l.cmupAvant!=null?l.cmupAvant:l.cmup)]
      .concat(pc?[champTaux(l)]:[])
      .concat(voirPA?[l.pa?'<b>'+F(l.pa.ttc)+'</b>'+(dpa?'<div class="mini" title="'+esc(l.pa.src)+'">'+esc(String(l.pa.src).split(' · ')[0])+(l.pa.date?'<br>'+esc(l.pa.date):'')+'</div>':''):'—']:[])
      .concat([ (uni&&ed ? '<input class="num" style="width:92px'+(D.vu&&D.vu[l.r]!=null?';border-color:var(--navy-700);font-weight:700':'')+'" value="'+l.nv+'" onchange="revVu('+qs(l.r)+',this.value)">' : '<b>'+F(l.nv)+'</b>')
        + ecart(l.ec, l.cmup ? l.ec/l.cmup*100 : null),
      F(l.val0), F(l.val1)+ecart(l.ecV),
      l.retenu ? xb(D.st===1?'Réévalué':D.st===2?'Annulé':'Retenu', D.st===2?'d':'o') : xb(l.motif,'n')])),
    '<span>'+L.length+' article(s) concerné(s) · <b>'+L.filter(l=>l.retenu).length+'</b> retenu(s)</span><span class="mini">'+pied+'</span>');
  return xcard('Articles et valorisation', '<div class="rev-tab">'+tab+'</div>', 'c12'); }

/* Mise en page compacte du tableau « Articles et valorisation » : tient sur un seul écran sans défilement horizontal */
(()=>{ if(document.getElementById('rev-tab-css')) return; const s=document.createElement('style'); s.id='rev-tab-css';
  s.textContent='.rev-tab table{font-size:12.5px;table-layout:auto}'
    +'.rev-tab thead th{padding:8px 8px;font-size:10.5px;white-space:normal;line-height:1.25}'
    +'.rev-tab tbody td{padding:7px 8px;vertical-align:top}'
    +'.rev-tab td.n,.rev-tab th.r{white-space:nowrap}'
    +'.rev-tab td.n .mini{white-space:normal;min-width:80px;max-width:130px;margin-left:auto;line-height:1.3}'
    +'.rev-tab tbody td:nth-child(2){min-width:150px;max-width:240px}'
    +'.rev-tab tbody td:nth-child(2) .mini{white-space:normal}'
    +'.rev-tab td:first-child,.rev-tab th:first-child{width:28px;padding-left:10px;padding-right:2px}'
    +'.rev-tab td:last-child{max-width:120px}'
    +'.rev-tab td:last-child .bg{white-space:normal;line-height:1.25;display:inline-block}'
    +'.rev-tab input.num{padding:5px 7px;height:auto}';
  document.head.appendChild(s); })();

function fiche(D){ const L=lignes(D), T=totaux(L), ec=T.val1-T.val0, t=xt('rev');
  const barre = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+xbtn('← Réévaluations','revFermer()','s')
    /* Informations générales (fenêtre commune des pièces : ext-doc-lieux.js) : premier bouton d'action */
    +xbtn('Informations générales',"docInfos('rev','"+D.n+"')",'s')
    +(D.st===0?xbtn('Valider la réévaluation','revValider()','p')+xbtn('Supprimer','revSupprimer()','s'):'')
    +(D.st===1?xbtn('Annuler la réévaluation','revAnnuler()','s'):'')+xbtn('État de réévaluation (PDF)','revPdf()','s')+'</div>';
  const info = [xnote('<b>Brouillon</b> : choisissez la méthode (hausse ou baisse en %, valeur unitaire saisie, dernier prix d\'achat), le critère (tous les articles, articles, gammes ou catégories) et les éléments concernés. Les valeurs sont recalculées à chaque modification, sans effet sur le stock tant que le dossier n\'est pas validé.','i'),
    xnote('<b>Validé</b> : le CMUP des articles retenus a été remplacé par la nouvelle valeur unitaire (méthode : '+esc(methodeLib(D))+'). Les valeurs du dossier sont figées.','o'),
    xnote('<b>Annulé</b> : le CMUP d\'avant la réévaluation a été rétabli (sauf pour un article dont le CMUP a changé depuis).','w')][D.st];
  const tete = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0;font-family:var(--display);font-size:20px">'+esc(D.n)+'</h2>'+xb(ST[D.st],STK[D.st])
    +'<span class="mini"><b>'+esc(methodeLib(D))+'</b> · '+esc(critLib(D))+' · créé le '+esc(D.date)+' par '+esc(D.u)+'</span></div>';
  /* en-tête de la pièce : N° de pièce (Paramétrage › Numérotation), date et auteur */
  const piece = '<div class="frow fr3" style="align-items:start;margin-bottom:14px">'+NUMEROT.champ(D.n, D.st===0)
    +'<div class="f"><label>Date du dossier</label><input value="'+esc(D.date)+'" readonly></div><div class="f"><label>Créé par</label><input value="'+esc(D.u)+'" readonly></div></div>';
  const kpis = xgrid(xkpi('Articles retenus', T.n, '', L.length+' concerné(s)')+xkpi('Valeur actuelle', F(T.val0), 'Ar', 'au CMUP')
    +xkpi('Nouvelle valeur', F(T.val1), 'Ar', methodeLib(D).toLowerCase())+xkpi('Écart de réévaluation', (ec>=0?'+':'')+F(ec), 'Ar', 'hausses +'+F(T.plus)+' · baisses '+F(T.moins)));
  const notes = '<div class="f" style="margin-top:10px"><label>Notes du dossier</label><input value="'+esc(D.notes)+'"'+(D.st?' readonly':' onchange="revSet(\'notes\',this.value)"')+' placeholder="Motif de la réévaluation (clôture, inventaire, hausse des prix fournisseurs…)"></div>';
  const corps = t===0 ? methode(D)+'<div style="height:14px"></div>'+selection(D)+'<div style="height:14px"></div>'+ligneTable(D, L)+notes
    : xcard('Historique du dossier', xtable(['Action','Date et heure','Utilisateur'], D.h.map(h=>[esc(h[0]), esc(h[1]), esc(h[2])])), 'c12');
  return barre+tete+info+piece+kpis+'<div style="height:16px"></div>'+xtabs('rev',['Dossier','Historique ('+D.h.length+')'])+'<div style="height:16px"></div><div class="grid">'+corps+'</div>'; }

/* ── Liste des dossiers ── */
function liste(){ const f=X.revF, q=sansAccent(f.q||'').toLowerCase();
  const rows=X.rev.filter(D=>(f.st==='*'||String(D.st)===f.st)&&(!q||sansAccent(D.n+' '+critLib(D)+' '+D.notes).toLowerCase().includes(q)));
  const val=X.rev.filter(D=>D.st===1).map(D=>totaux(lignes(D))), impact=val.reduce((s,T)=>s+T.val1-T.val0,0);
  return xnote('La <b>réévaluation</b> revalorise le stock selon quatre méthodes : <b>à la hausse (%)</b>, <b>à la baisse (%)</b>, <b>valeur unitaire</b> saisie par article, ou <b>dernier prix d\'achat TTC</b> (repris de la fiche article, mis à jour à chaque facture d\'achat). Chaque lancement crée un <b>dossier</b> qui conserve la méthode, le critère choisi (tous les articles, articles, gammes ou catégories), les articles concernés, les valeurs avant / après et l\'historique.','i')
    +'<div class="tabsl">'+[['*','Tous',X.rev.length]].concat(ST.map((s,i)=>[String(i),s,X.rev.filter(D=>D.st===i).length])).map(x=>'<button class="tabl'+(f.st===x[0]?' on':'')+'" onclick="revF(\'st\',\''+x[0]+'\')">'+x[1]+' <span class="mini">'+x[2]+'</span></button>').join('')+'</div>'
    +'<div class="filters" style="margin-top:12px"><div class="f"><label>Recherche</label><input value="'+esc(f.q)+'" placeholder="N°, critère, notes" style="width:260px" onchange="revF(\'q\',this.value)"></div></div>'
    +xgrid(xkpi('Dossiers',X.rev.length,'','tous statuts')+xkpi('En brouillon',X.rev.filter(D=>D.st===0).length,'','à valider')+xkpi('Validés',val.length,'',val.reduce((s,T)=>s+T.n,0)+' article(s) réévalué(s)')
      +xkpi('Impact des réévaluations', (impact>=0?'+':'')+F(impact), 'Ar', 'dossiers validés'))
    +'<div style="height:16px"></div>'
    +(rows.length?xtable(['N°','Date','Méthode','Critère','>Articles retenus','>Valeur avant','>Valeur après','>Écart','Statut','Utilisateur',''],rows.map(D=>{ const T=totaux(lignes(D)), e=T.val1-T.val0;
        return ['<a href="javascript:void 0" onclick="revOuvrir('+qs(D.n)+')"><b class="mono">'+D.n+'</b></a>', esc(D.date), esc(methodeLib(D)), esc(critLib(D)), T.n, F(T.val0), F(T.val1),
          '<b style="color:'+(e>0?'var(--warn)':e<0?'var(--ok)':'inherit')+'">'+(e>=0?'+':'')+F(e)+'</b>', xb(ST[D.st],STK[D.st]), esc(D.u), xbtn(D.st===0?'Modifier':'Consulter','revOuvrir('+qs(D.n)+')','s',1)]; }),'<span>'+rows.length+' dossier(s)</span>')
     :xnote('Aucun dossier ne correspond aux filtres.','i')); }

xscr('/stocks/reevaluation','Réévaluation du stock',['Stocks','Réévaluation'],'STOCK_GESTION',()=>{
  if(X.revEd && cur()) return fiche(cur());
  X.revEd=null; return liste();
},{sub:'Hausse ou baisse en %, valeur unitaire ou dernier prix d\'achat · un dossier par lancement, par articles, gammes ou catégories',acts:()=>X.revEd&&cur()?'':xbtn('Lancer une réévaluation','revLancer()','p')});

/* Menu Stocks : après « Transferts » (si l'entrée n'est pas déjà dans navigation.js) */
(()=>{ const g=(typeof NAV!=='undefined'?NAV:[]).find(n=>n.id==='stocks'); if(!g||g.sub.some(s=>s[1]==='/stocks/reevaluation')) return;
  const i=g.sub.findIndex(s=>s[1]==='/stocks/transferts'); g.sub.splice(i>=0?i+1:g.sub.length, 0, ['Réévaluation','/stocks/reevaluation']); })();
})();
