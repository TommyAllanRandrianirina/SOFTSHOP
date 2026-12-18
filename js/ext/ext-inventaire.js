/* ══════════════════════════════════════════════════════════════════
   CAMPAGNES D'INVENTAIRE (maquette enrichie avec l'application réelle SoftShop)
   Une campagne = un dépôt + une période + un périmètre (dépôt entier, catégorie ou articles choisis) + une
   date d'inventaire. Les lignes sont générées par article, et par lot pour les articles gérés par lot.
   Comptage : scan du code-barres (article ou conditionnement) ET saisie des quantités, toujours ensemble.
   La date d'inventaire peut être antérieure à la saisie : écarts calculés sur le stock reconstitué à cette
   date, mouvements « Inventaire » datés de l'inventaire.
   Cycle : Brouillon → Planifiée → En cours → Terminée (écarts à justifier, double signature) → Validée
   (ajustements appliqués) ; une campagne non validée peut être annulée ; un brouillon peut être supprimé.
   Remplace le gabarit de /stocks/inventaires (patrons.js).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W_ = window;
const AUJ = DATE_SYS.iso;                                     // date du jour de la maquette (ISO)
const ko = (t,d) => { toast(t,d||'','err'); };
const nf = v => String(Math.round(v*1000)/1000).replace('.',',');
const iso2fr = d => d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
const MOTIFS = ['Casse','Vol / démarque inconnue','Péremption','Erreur de réception','Erreur de saisie précédente','Autre'];
const ST = {B:'Brouillon',P:'Planifiée',C:'En cours',K:'Terminée',V:'Validée',A:'Annulée'};
const STB = {Brouillon:'n',Planifiée:'i',['En cours']:'w',Terminée:'o',Validée:'n',Annulée:'d'};
const SCOPES = {D:'Tout le dépôt',C:'Une catégorie',A:'Articles choisis'};
const LOTDEP = {'Magasin Analakely':'DEP-VENTE','Dépôt Ivato':'DEP-IVATO','Réserve centrale':'DEP-RESERVE'};
const ean = a => '6'+a.r.replace(/\D/g,'').padStart(11,'0').slice(-11)+'0';
const stocke = () => ARTS().filter(a=>a.q!==null);
const hhmm = () => { const d=new Date(); return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); };
const user = () => (ROLES[S.role]||{}).u||'Utilisateur';
const lotsDe = (c,r) => ((X.shop&&X.shop.lt)||[]).filter(l=>l.ref===r&&LOTDEP[l.dep]===c.dep).sort((x,y)=>jdn(x.dlc)-jdn(y.dlc));

/* ── Données ── */
const mk = (id,lib,dep,scope,o) => Object.assign({id:id,lib:lib,dep:dep,scope:scope,cat:'',arts:[],deb:AUJ,fin:AUJ,dateInv:AUJ,saisieLe:AUJ,st:ST.B,aveugle:false,
  com:'',cmpt:{},just:{},scans:[],resp:'L. Andry',sigC:'',sigR:'',valLe:null,valPar:''},o||{});
X.inv = {sel:null,qte:1,lot:'',last:null,cond:{},
  f:{q:'',st:'*',dep:'*',from:'',to:''}, lf:{q:'',cat:'*',ls:'*',lot:'*'},
  list:[
    mk('INV-2026-005','Inventaire Réserve centrale · fin de mois','DEP-RESERVE','D',{deb:'2026-08-17',fin:'2026-08-18',dateInv:'2026-08-17',saisieLe:'2026-08-14',st:ST.P}),
    mk('INV-2026-004','Inventaire tournant Épicerie · DEP-VENTE','DEP-VENTE','C',{cat:'Épicerie',deb:'2026-08-12',fin:'2026-08-16',dateInv:'2026-08-14',saisieLe:'2026-08-14',st:ST.C,cmpt:{'ART-00412':41,'ART-00087':58}}),
    mk('INV-2026-003','Inventaire complet DEP-VENTE','DEP-VENTE','D',{deb:'2026-08-12',fin:'2026-08-12',dateInv:'2026-08-12',saisieLe:'2026-08-12',st:ST.V,valLe:'2026-08-12',valPar:'L. Andry',sigC:'T. Randria',sigR:'L. Andry',fige:{ec:1,val:-118000,nb:19}}),
    mk('INV-2026-002','Inventaire boissons et épicerie sèche · Ivato','DEP-IVATO','A',{arts:['ART-00412','ART-00087','ART-01230'],deb:'2026-08-20',fin:'2026-08-21',dateInv:'2026-08-14',saisieLe:'2026-08-14'}),
    mk('INV-2026-001','Inventaire annulé (doublon)','DEP-RESERVE','D',{deb:'2026-08-05',fin:'2026-08-05',dateInv:'2026-08-05',saisieLe:'2026-08-04',st:ST.A})
  ]};
const C = () => X.inv.list.find(c=>c.id===X.inv.sel);
const modifiable = c => c.st===ST.C;
const articles = c => stocke().filter(a=>c.scope==='D'||(c.scope==='C'&&a.c===c.cat)||(c.scope==='A'&&c.arts.includes(a.r)));

/* Stock théorique du dépôt à la date de l'inventaire : stock réel − mouvements postérieurs à cette date */
const theoArt = (c,a) => { const cle=c.dateInv.slice(5,7)+c.dateInv.slice(8,10), re=stkLigne(a.r,c.dep).re;
  return re - X.mvt.filter(m=>m[3]===c.dep&&m[4]===a.r&&(m[0].slice(3,5)+m[0].slice(0,2))>cle).reduce((s,m)=>s+m[5],0); };
/* Lignes : une par article, ou une par lot pour les articles gérés par lot (clé = référence|lot) */
const lignes = c => { const L=[]; articles(c).forEach(a=>{ const lt=lotsDe(c,a.r);
  if(lt.length) lt.forEach(l=>L.push({k:a.r+'|'+l.lot,a:a,lot:l.lot,dlc:l.dlc,th:l.q})); else L.push({k:a.r,a:a,lot:'',dlc:'',th:theoArt(c,a)}); }); return L; };
const compte = (c,l) => c.cmpt[l.k];
const ecart = (c,l) => compte(c,l)==null?null:compte(c,l)-l.th;
const stLigne = (c,l) => compte(c,l)==null?'Non compté':ecart(c,l)===0?'Conforme':'Écart';
const stats = c => { if(c.fige) return {nb:c.fige.nb,cp:c.fige.nb,ec:c.fige.ec,val:c.fige.val,taux:0,prec:100,conf:c.fige.nb-c.fige.ec};
  const L=lignes(c), cp=L.filter(l=>compte(c,l)!=null), ec=cp.filter(l=>ecart(c,l)!==0), th=cp.reduce((s,l)=>s+l.th,0), ab=ec.reduce((s,l)=>s+Math.abs(ecart(c,l)),0);
  return {nb:L.length,cp:cp.length,ec:ec.length,conf:cp.length-ec.length,val:ec.reduce((s,l)=>s+ecart(c,l)*l.a.cmup,0),taux:th?Math.round(ab/th*1000)/10:0,prec:cp.length?Math.round((cp.length-ec.length)/cp.length*1000)/10:100}; };
const jour = c => iso2fr(c.dateInv);
const retro = c => c.dateInv<c.saisieLe;
const periode = c => c.deb===c.fin?iso2fr(c.deb):iso2fr(c.deb).slice(0,5)+' – '+iso2fr(c.fin);
const refoc = () => setTimeout(()=>{ const i=document.getElementById('inv-scan'); if(i){ i.value=''; i.focus(); } },30);
const lib = k => { const p=k.split('|'); return artDe(p[0]).d+(p[1]?' · lot '+p[1]:''); };

/* ── Codes-barres de la fiche article (Catalogue) ──
   • code-barres de l'article : ART_EXT[réf].cb → 1 unité par scan
   • code-barres de conditionnement : ART_EXT[réf].conds [{enumId, qteVente, cb}] et .conditionnements [{enumId, lib, cb, qte}]
     → quantité du conditionnement par scan
   Fonctions globales réutilisées par le self-scan et la saisie par conditionnement. */
const extDe = r => (typeof ART_EXT!=='undefined' && ART_EXT[r]) || {};
const libEnum = id => { for(const u of (typeof CAT_UNITES!=='undefined'?CAT_UNITES:[])){ const x=(u.enum||[]).find(y=>y.id===id); if(x) return x.lib; } return id||'Conditionnement'; };
window.condListe = () => { const out=[];
  Object.keys(typeof ART_EXT!=='undefined'?ART_EXT:{}).forEach(r=>{ const e=ART_EXT[r]||{};
    (e.conds||[]).forEach(c=>out.push({id:r+'|'+c.enumId, art:r, lib:libEnum(c.enumId), qte:+c.qteVente||1, ean:String(c.cb||'').trim(), on:true}));
    (e.conditionnements||[]).forEach((c,i)=>out.push({id:r+'|'+(c.enumId||'C'+i), art:r, lib:c.lib||libEnum(c.enumId), qte:+c.qte||1, ean:String(c.cb||'').trim(), on:true})); });
  return out.filter((k,i)=>k.qte>0 && out.findIndex(x=>x.id===k.id)===i); };
window.condParEan = code => { code=String(code||'').trim(); return code ? condListe().find(k=>k.ean && k.ean===code) || null : null; };
window.cbArticle = r => String(extDe(r).cb||'').trim();
/* code à simuler pour un article : son code-barres de fiche, sinon l'EAN de démonstration */
const cbScan = a => cbArticle(a.r) || ean(a);

/* ── Code GS1 (étiquette GS1-128 ou DataMatrix lue par le scanner) ──
   (01)/(02) GTIN de l'article ou du conditionnement, (10) lot, (21) n° de série, (17) péremption AAMMJJ,
   (30)/(37) quantité lue. Forme lisible « (01)…(10)… » ou forme brute du scanner : champs de longueur fixe
   enchaînés, champs variables terminés par le séparateur GS (ou « | » si le scanner ne le transmet pas).
   Renvoie {gtin (13 chiffres), lot, serie, dlc (ISO), q} ou null si le code n'est pas un code GS1. */
const GS1_FIXE = {'01':14,'02':14,'11':6,'15':6,'17':6};
const GS1_CHAMP = {'01':'gtin','02':'gtin','10':'lot','21':'serie','17':'dlc','30':'q','37':'q'};
function lireGs1(code){ const o={}; let m, s=code;
  if(code[0]==='('){ const re=/\((\d{2})\)([^(]*)/g; while((m=re.exec(code))) if(GS1_CHAMP[m[1]]) o[GS1_CHAMP[m[1]]]=m[2].trim(); }
  else if(/^0[12]\d{14}/.test(code)) while(s.length>2){ const ai=s.slice(0,2), n=GS1_FIXE[ai]; let v;
    if(n){ v=s.slice(2,2+n); s=s.slice(2+n); } else { const g=s.search(/[\u001d|]/); v=g<0?s.slice(2):s.slice(2,g); s=g<0?'':s.slice(g+1); }
    if(GS1_CHAMP[ai]) o[GS1_CHAMP[ai]]=v; else if(!n) break; }
  if(!o.gtin) return null;
  o.gtin=o.gtin.length===14&&o.gtin[0]==='0'?o.gtin.slice(1):o.gtin;
  if(o.dlc) o.dlc=/^\d{6}$/.test(o.dlc)?'20'+o.dlc.slice(0,2)+'-'+o.dlc.slice(2,4)+'-'+o.dlc.slice(4,6):'';
  if(o.q) o.q=xnum(o.q)||1;
  return o; }

/* ── Résolution d'un code scanné : article, EAN, GS1, QR (SOFTSHOP/ART/…, URL /a/, JSON) ou conditionnement ──
   Renvoie {a, mult (unités par scan selon le type de code), lib, type:'article'|'cond', gs1 (code GS1 : lot, série, péremption, quantité)} */
function resoudre(code){ code=String(code||'').trim(); if(!code) return null; let ref=code, m;
  const g=lireGs1(code); if(g){ const r=resoudre(g.gtin); return r?Object.assign(r,{gs1:g}):null; }
  if(code[0]==='{'){ try{ ref=JSON.parse(code).ref||code; }catch(e){} }
  else if((m=code.match(/SOFTSHOP\/ART\/([^|?\s]+)/))) ref=m[1];
  else if((m=code.match(/\/a\/([^?|\s]+)/))) ref=m[1];
  const cd=condParEan(ref);
  if(cd){ const a=ARTS().find(x=>x.r===cd.art); return a?{a:a,mult:cd.qte,lib:cd.lib,type:'cond'}:null; }
  const a=ARTS().find(x=>x.r.toLowerCase()===ref.toLowerCase()||(cbArticle(x.r)&&cbArticle(x.r)===ref)||ean(x)===ref);
  return a?{a:a,mult:1,lib:'Unité',type:'article'}:null; }
/* Libellé du paramètre appliqué à la quantité par scan */
/* Résolution partagée avec Stocks › Inventaire à date (comptage par scanner) */
window.invResoudre = resoudre;
const qteSource = () => X.inv.qteMan ? 'saisie manuelle' : X.inv.qteSrc || 'automatique selon le code scanné';

/* ── Actions : liste ── */
W_.invOuvrir = id => { X.inv.sel=id; X.inv.last=null; X.inv.lf={q:'',cat:'*',ls:'*',lot:'*'}; X.tab.inv=0; render(); refoc(); };
W_.invRetour = () => { X.inv.sel=null; render(); };
W_.invFiltre = (k,v) => { X.inv.f[k]=v; render(); };
W_.invLf = (k,v) => { X.inv.lf[k]=v; render(); };
W_.invSupprimer = id => { const c=X.inv.list.find(x=>x.id===id); if(!c||c.st!==ST.B) return ko('Suppression impossible','Seule une campagne en brouillon peut être supprimée.'); modal('inv-del',id); };
W_.invSupprimerOk = id => { X.inv.list=X.inv.list.filter(c=>c.id!==id); closeModal(); X.inv.sel=null; render(); toast('Campagne supprimée',id); };
W_.invAnnuler = id => { const c=X.inv.list.find(x=>x.id===id); if(!c||[ST.V,ST.A].includes(c.st)) return ko('Annulation impossible','Une campagne validée ou déjà annulée ne peut plus être annulée.'); modal('inv-ann',id); };
W_.invAnnulerOk = id => { const c=X.inv.list.find(x=>x.id===id); c.st=ST.A; closeModal(); render(); toast('Campagne annulée',id+' · aucun mouvement de stock créé'); };

/* ── Actions : création / modification ── */
W_.invScopeUi = v => { const m=mb(); m.querySelector('#inv-sc-c').style.display=v==='C'?'':'none'; m.querySelector('#inv-sc-a').style.display=v==='A'?'':'none'; };
W_.invPickFiltre = v => { v=sansAccent(v).toLowerCase(); mb().querySelectorAll('.inv-pk').forEach(r=>{ r.style.display=sansAccent(r.textContent).toLowerCase().indexOf(v)>=0?'':'none'; }); };
W_.invSave = (id,planifier) => { const m=mb(), g=k=>m.querySelector('[data-k='+k+']'), lb=g('ilib').value.trim(), deb=g('ideb').value, fin=g('ifin').value, dt=g('idt').value, sc=g('isc').value;
  if(!lb) return ko('Libellé obligatoire');
  if(!deb||!fin) return ko('Période obligatoire','Indiquez le début et la fin de la campagne.'); if(fin<deb) return ko('Période invalide','La fin de la campagne ne peut pas précéder son début.');
  if(!dt) return ko('Date obligatoire','Indiquez la date à laquelle l\'inventaire est ou sera réalisé.');
  if(dt!==(X.inv.list.find(x=>x.id===id)||{}).dateInv && VALIDITE.refus(dt)) return;   /* antidatage : Paramétrage › Validité (date choisie ou changée) */
  const arts=[...m.querySelectorAll('[data-art]:checked')].map(x=>x.getAttribute('data-art'));
  if(sc==='C'&&!g('icat').value) return ko('Catégorie obligatoire'); if(sc==='A'&&!arts.length) return ko('Articles obligatoires','Sélectionnez au moins un article pour ce périmètre.');
  const o={lib:lb,dep:g('idep').value,scope:sc,cat:sc==='C'?g('icat').value:'',arts:sc==='A'?arts:[],deb:deb,fin:fin,dateInv:dt>AUJ?AUJ:dt,aveugle:g('iav').checked,com:g('icom').value.trim()};
  let c=id?X.inv.list.find(x=>x.id===id):null;
  /* numéro de la campagne : Paramétrage › Numérotation (provisoire jusqu'à la validation si un préfixe provisoire est défini) */
  if(c){ Object.assign(c,o); } else { c=mk(NUMEROT.brouillon('INV', X.inv.list.map(x=>x.id)),lb,o.dep,sc,Object.assign(o,{saisieLe:AUJ,resp:user()})); X.inv.list.unshift(c); }
  if(planifier){ if(!lignes(c).length) return ko('Aucune ligne','Le périmètre choisi ne contient aucun article stocké dans ce dépôt.'); c.st=ST.P; }
  closeModal(); X.inv.sel=c.id; X.tab.inv=0; render();
  toast(planifier?'Campagne planifiée':'Brouillon enregistré',c.id+' · '+lignes(c).length+' ligne(s)'+(retro(c)?' · saisie rétroactive au '+jour(c):'')); };
W_.invDemarrer = () => { const c=C(); if(!c||c.st!==ST.P) return; c.st=ST.C; render(); refoc(); toast('Comptage ouvert',c.id+' · scan et saisie disponibles'); };
W_.invPlanifier = () => { const c=C(); if(!c||c.st!==ST.B) return; if(!lignes(c).length) return ko('Aucune ligne','Le périmètre ne contient aucun article.'); c.st=ST.P; render(); toast('Campagne planifiée',c.id+' · '+lignes(c).length+' ligne(s) générée(s)'); };
W_.invDate = v => { const c=C(); if(!c||![ST.B,ST.P,ST.C].includes(c.st)||!v) return; if(v>c.saisieLe) return ko('Date impossible','La date d\'inventaire ne peut pas être postérieure à la date de saisie.'); if(VALIDITE.refus(v)) return render(); c.dateInv=v; render();
  toast('Date d\'inventaire modifiée','Écarts recalculés sur le stock au '+jour(c)); };

/* ── Actions : comptage ── */
W_.invScan = (code,q) => { const c=C(); if(!c||!modifiable(c)) return; code=String(code||'').trim(); if(!code) return;
  const r=resoudre(code);
  if(!r){ X.inv.last={code:code,err:true}; render(); refoc(); return ko('Code inconnu',code+' ne correspond à aucun article ni conditionnement.'); }
  const L=lignes(c).filter(l=>l.a.r===r.a.r);
  if(!L.length){ X.inv.last={code:code,err:true,hors:r.a}; render(); refoc(); return ko('Hors périmètre',r.a.d+' n\'appartient pas à cette campagne.'); }
  let l=L[0], auto=false;
  if(L[0].lot){ const sel=(X.inv.lot||'').trim(); l=sel?L.find(x=>x.lot.toLowerCase()===sel.toLowerCase()):L[0]; auto=!sel;
    if(!l){ X.inv.last={code:code,err:true,lotInconnu:sel,hors:r.a}; render(); refoc(); return ko('Lot inconnu','Le lot '+sel+' n\'existe pas pour '+r.a.d+' dans ce dépôt.'); } }
  /* Quantité par scan : automatique selon le type de code (article = 1, conditionnement = sa quantité),
     sauf si l'utilisateur l'a saisie à la main pour ce scan */
  const man=!!X.inv.qteMan, n=man ? (X.inv.qte>0?X.inv.qte:1) : r.mult; c.cmpt[l.k]=(c.cmpt[l.k]||0)+n;
  c.scans.unshift({h:hhmm(),src:'Scan',code:code,k:l.k,d:lib(l.k),q:n,cond:(r.type==='cond'?r.lib+' ×'+r.mult:'Code-barres article')+(man?' · qté manuelle':''),u:user()});
  X.inv.qte=r.mult; X.inv.qteMan=false; X.inv.qteSrc=r.type==='cond'?'conditionnement '+r.lib+' ×'+r.mult:'code-barres article';
  X.inv.last={code:code,k:l.k,n:n,lib:r.lib,mult:r.mult,type:r.type,man:man,auto:auto&&!!l.lot}; render(); refoc(); };
/* Lecture du code en cours de saisie : la quantité par scan se met à jour avant validation (Entrée) */
W_.invCodeVu = v => { if(X.inv.qteMan) return; const r=resoudre(v), q=document.getElementById('inv-qte'), s=document.getElementById('inv-qte-src');
  if(!r||!q) return; q.value=r.mult; X.inv.qte=r.mult; X.inv.qteSrc=r.type==='cond'?'conditionnement '+r.lib+' ×'+r.mult:'code-barres article'; if(s) s.textContent=qteSource(); };
W_.invQteMan = v => { const q=Math.max(1,xnum(v)||1); X.inv.qte=q; X.inv.qteMan=true; const s=document.getElementById('inv-qte-src'); if(s) s.textContent=qteSource(); refoc(); };
W_.invQteAuto = () => { X.inv.qteMan=false; X.inv.qte=1; X.inv.qteSrc=''; render(); refoc(); };
W_.invScanAnnuler = () => { const c=C(), s=c&&c.scans.find(x=>x.src==='Scan'); if(!c||!modifiable(c)||!s) return; c.scans.splice(c.scans.indexOf(s),1);
  c.cmpt[s.k]=Math.max(0,(c.cmpt[s.k]||0)-s.q); X.inv.last=null; render(); refoc(); toast('Dernier scan annulé',s.d+' · −'+FQ(s.q)); };
W_.invSaisie = (k,v,cd) => { const c=C(); if(!c||!modifiable(c)) return; v=String(v).trim();
  if(v===''){ delete c.cmpt[k]; c.scans.unshift({h:hhmm(),src:'Saisie',code:'—',k:k,d:lib(k),q:0,cond:'comptage effacé',u:user()}); render(); return; }
  const q=xnum(v); if(q<0) return ko('Quantité invalide','La quantité comptée ne peut pas être négative.');
  let mult=1, lb='Unité';
  if(cd&&cd!=='U'){ const x=condListe().find(y=>y.id===cd); if(x){ mult=x.qte; lb=x.lib+' ×'+x.qte; } }
  const tot=q*mult; c.cmpt[k]=tot; c.scans.unshift({h:hhmm(),src:'Saisie',code:'—',k:k,d:lib(k),q:tot,cond:lb,u:user()}); render(); };
W_.invSaisieU = (k,sel) => { X.inv.cond[k]=sel.value; const v=sel.closest('tr').querySelector('input.num').value; if(v!=='') invSaisie(k,v,sel.value); else render(); };
W_.invJust = (k,v) => { const c=C(); if(c) c.just[k]=v; };
W_.invSig = (k,v) => { const c=C(); if(c) c[k]=v; };
W_.invTousSaisis = () => { const c=C(); if(!c||!modifiable(c)) return; let n=0;
  lignes(c).forEach(l=>{ if(c.cmpt[l.k]==null){ c.cmpt[l.k]=l.th; c.scans.unshift({h:hhmm(),src:'Saisie',code:'—',k:l.k,d:lib(l.k),q:l.th,cond:'repris du théorique',u:user()}); n++; } });
  render(); toast('Non comptés repris au théorique',n+' ligne(s) sans écart'); };
W_.invRecompter = k => { const c=C(); if(!c||![ST.C,ST.K].includes(c.st)) return; delete c.cmpt[k]; delete c.just[k]; c.scans.unshift({h:hhmm(),src:'Saisie',code:'—',k:k,d:lib(k),q:0,cond:'à recompter',u:user()});
  if(c.st===ST.K){ c.st=ST.C; X.tab.inv=0; } render(); toast('Ligne à recompter',lib(k)+' · comptage remis à zéro'); };
W_.invCloturer = () => { const c=C(), s=stats(c); if(!can('STOCK_GESTION')) return ko('Droit insuffisant','La clôture du comptage demande le droit de saisie de stock.');
  if(!s.cp) return ko('Aucun comptage','Comptez au moins une ligne avant de clôturer.'); if(s.cp<s.nb) return modal('inv-clot');
  c.st=ST.K; X.tab.inv=1; render(); toast('Comptage terminé',c.id+' · '+s.ec+' écart(s) à justifier avant validation'); };
W_.invCloturerOk = () => { const c=C(); c.st=ST.K; closeModal(); X.tab.inv=1; render(); toast('Comptage terminé',c.id+' · lignes non comptées laissées inchangées'); };
W_.invRouvrir = () => { const c=C(); if(c.st!==ST.K) return; c.st=ST.C; X.tab.inv=0; render(); toast('Comptage rouvert',c.id); };
W_.invValider = () => { const c=C(), L=lignes(c);
  if(!can('STOCK_INVENTAIRE_VALIDATION')) return ko('Droit insuffisant','La validation d\'un inventaire demande le droit « Valider un inventaire ».');
  const sans=L.filter(l=>ecart(c,l)&&!(c.just[l.k]||'').trim()); if(sans.length) return ko('Justification obligatoire',sans.length+' écart(s) sans justification : régularisation refusée.');
  if(!(c.sigC||'').trim()||!(c.sigR||'').trim()) return ko('Signatures obligatoires','Le compteur et le responsable doivent signer avant la validation.');
  const k=c.dateInv.slice(8,10)+'/'+c.dateInv.slice(5,7)+' 23:59', cumul={}; let nb=0;
  L.forEach(l=>{ const e=ecart(c,l); if(e) cumul[l.a.r]=(cumul[l.a.r]||0)+e; });
  Object.keys(cumul).forEach(r=>{ const e=cumul[r], a=artDe(r); nb++; X.mvt.push([k,'Inventaire',c.id,c.dep,r,e,user()]); a.q+=e; const m=DB.stkDep[r]&&DB.stkDep[r][c.dep]; if(m) m.re+=e; });
  const cl=m=>m[0].slice(3,5)+m[0].slice(0,2)+m[0].slice(6); X.mvt.sort((x,y)=>cl(y).localeCompare(cl(x)));
  c.st=ST.V; c.valLe=AUJ; c.valPar=user(); X.tab.inv=1; render(); toast('Inventaire validé',nb+' mouvement(s) d\'inventaire créé(s)'+(retro(c)?' à la date du '+jour(c):'')+' · stock régularisé'); };
W_.invExport = () => { const c=C(); toast('Export',c.id+' · feuille de comptage et écarts exportés (CSV)'); };
W_.invImprimer = () => { const c=C(); toast('Feuille de comptage',c.id+' · feuille d\'inventaire imprimée'+(c.aveugle?' sans stock théorique':'')); };

/* ── Fenêtres ── */
xmodal('inv-new',id=>{ const c=id?X.inv.list.find(x=>x.id===id):null, v=c||{lib:'',dep:'DEP-VENTE',scope:'D',cat:'',arts:[],deb:AUJ,fin:AUJ,dateInv:AUJ,aveugle:false,com:''};
  const so=(k,opts,cur,ev)=>'<select data-k="'+k+'"'+(ev?' onchange="'+ev+'"':'')+'>'+opts.map(o=>'<option value="'+(Array.isArray(o)?o[0]:o)+'"'+((Array.isArray(o)?o[0]:o)===cur?' selected':'')+'>'+(Array.isArray(o)?o[1]:o)+'</option>').join('')+'</select>';
  const cats=[...new Set(stocke().map(a=>a.c))], ia=id?'\''+id+'\'':'null';
  return {s:'m',t:c?'Modifier la campagne · '+c.id:'Nouvelle campagne d\'inventaire',b:
   '<div class="f"><label>Libellé <span class="req">*</span></label><input data-k="ilib" value="'+esc(v.lib)+'" placeholder="ex. Inventaire de fin de mois · DEP-VENTE"></div>'
   +'<div class="frow fr3" style="margin-top:10px"><div class="f"><label>Dépôt <span class="req">*</span></label>'+so('idep',DB.depots.map(d=>[d.c,d.c+' · '+d.n]),v.dep)+'</div>'
   +'<div class="f"><label>Début de la campagne <span class="req">*</span></label><input type="date" data-k="ideb" value="'+v.deb+'"></div>'
   +'<div class="f"><label>Fin de la campagne <span class="req">*</span></label><input type="date" data-k="ifin" value="'+v.fin+'"></div></div>'
   +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Date de l\'inventaire <span class="req">*</span></label><input type="date" data-k="idt" value="'+v.dateInv+'" min="'+VALIDITE.min()+'" max="'+AUJ+'"><span class="hint">Jour du comptage physique. Antérieure à aujourd\'hui : saisie rétroactive, écarts calculés sur le stock de cette date.</span></div>'
   +'<div class="f"><label>Périmètre <span class="req">*</span></label>'+so('isc',Object.keys(SCOPES).map(k=>[k,SCOPES[k]]),v.scope,'invScopeUi(this.value)')+'<span class="hint">Tout le dépôt, une catégorie ou des articles choisis. Les articles gérés par lot sont comptés lot par lot.</span></div></div>'
   +'<div class="f" id="inv-sc-c" style="margin-top:10px;display:'+(v.scope==='C'?'':'none')+'"><label>Catégorie</label>'+so('icat',[['','Choisir une catégorie…']].concat(cats),v.cat)+'</div>'
   +'<div id="inv-sc-a" style="margin-top:10px;display:'+(v.scope==='A'?'':'none')+'"><div class="f"><label>Articles du périmètre</label><input placeholder="Rechercher un article…" oninput="invPickFiltre(this.value)"></div>'
   +'<div style="max-height:170px;overflow:auto;border:1px solid var(--line);border-radius:8px;margin-top:6px">'+stocke().map(a=>'<label class="perm inv-pk" style="display:flex;padding:6px 10px;border-bottom:1px solid var(--line)"><input type="checkbox" data-art="'+a.r+'"'+(v.arts.includes(a.r)?' checked':'')+'> <span><b>'+esc(a.d)+'</b> <span class="mini">'+a.r+' · '+esc(a.c)+'</span></span></label>').join('')+'</div></div>'
   +'<div class="f" style="margin-top:10px"><label>Commentaire</label><textarea data-k="icom" rows="2">'+esc(v.com||'')+'</textarea></div>'
   +'<div style="margin-top:10px"><label class="perm"><input type="checkbox" data-k="iav"'+(v.aveugle?' checked':'')+'> <span>Comptage à l\'aveugle : le stock théorique est masqué pendant le comptage</span></label></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button> <button class="b b-s" onclick="invSave('+ia+',false)">Enregistrer en brouillon</button> <button class="b b-p" onclick="invSave('+ia+',true)">Générer et planifier</button>'}; });
xmodal('inv-clot',()=>{ const c=C(), s=stats(c); return {s:'m',t:'Terminer avec des lignes non comptées ?',b:'<p><b>'+(s.nb-s.cp)+'</b> ligne(s) sur '+s.nb+' n\'ont pas été comptées. Elles resteront inchangées : aucun mouvement d\'inventaire ne sera créé pour elles.</p><p class="mini">Vous pouvez aussi les reprendre au stock théorique avant de terminer.</p>',f:xpied(0,'invCloturerOk()')}; });
xmodal('inv-ann',id=>({s:'m',t:'Annuler la campagne '+id+' ?',b:'<p>La campagne sera marquée « Annulée ». Les comptages saisis sont conservés pour consultation mais <b>aucun ajustement de stock</b> ne sera créé. Cette action est définitive.</p>',f:'<button class="b b-s" onclick="closeModal()">Retour</button> <button class="b b-d" onclick="invAnnulerOk(\''+id+'\')">Annuler la campagne</button>'}));
xmodal('inv-del',id=>({s:'m',t:'Supprimer le brouillon '+id+' ?',b:'<p>Ce brouillon sera supprimé définitivement. Seules les campagnes en brouillon peuvent être supprimées.</p>',f:'<button class="b b-s" onclick="closeModal()">Retour</button> <button class="b b-d" onclick="invSupprimerOk(\''+id+'\')">Supprimer</button>'}));

/* ── Écrans ── */
const stBg = s => xb(s,STB[s]||'n');
const barre = p => '<span style="display:block;height:5px;background:var(--line);border-radius:3px;margin-top:4px;min-width:90px"><span style="display:block;height:5px;width:'+p+'%;background:var(--accent);border-radius:3px"></span></span>';
function liste(){ const F_=X.inv.f, all=X.inv.list;
  const tabs=[['*','Toutes']].concat(Object.keys(ST).map(k=>[ST[k],ST[k]]));
  const sel=all.filter(c=>(F_.st==='*'||c.st===F_.st)&&(F_.dep==='*'||c.dep===F_.dep)&&(!F_.from||c.fin>=F_.from)&&(!F_.to||c.deb<=F_.to)&&(!F_.q||sansAccent((c.lib+' '+c.id).toLowerCase()).indexOf(sansAccent(F_.q.toLowerCase()))>=0));
  const ouv=all.filter(c=>c.st===ST.C).length, val=all.filter(c=>c.st===ST.K).length, ret=all.filter(c=>![ST.V,ST.A].includes(c.st)&&retro(c)).length;
  return '<div class="tabsl">'+tabs.map(t=>'<button class="tabl'+(F_.st===t[0]?' on':'')+'" onclick="invFiltre(\'st\',\''+t[0]+'\')">'+t[1]+' <span class="mini">'+(t[0]==='*'?all.length:all.filter(c=>c.st===t[0]).length)+'</span></button>').join('')+'</div>'
   +'<div class="filters"><div class="f"><label>Recherche</label><input value="'+esc(F_.q)+'" placeholder="Libellé ou référence" onchange="invFiltre(\'q\',this.value)" style="width:200px"></div>'
   +'<div class="f"><label>Dépôt</label>'+xsel([['*','Tous les dépôts']].concat(DB.depots.map(d=>[d.c,d.c+' · '+d.n])),F_.dep,"invFiltre('dep',this.value)",'210px')+'</div>'
   +'<div class="f"><label>Période du</label><input type="date" value="'+F_.from+'" onchange="invFiltre(\'from\',this.value)"></div><div class="f"><label>au</label><input type="date" value="'+F_.to+'" onchange="invFiltre(\'to\',this.value)"></div></div>'
   +xgrid(xkpi('En cours',ouv,'','comptage ouvert')+xkpi('À valider',val,'','comptage terminé')+xkpi('Saisies rétroactives',ret,'','date d\'inventaire antérieure')+xkpi('Validées',all.filter(c=>c.st===ST.V).length,'','stock régularisé'))
   +'<div style="height:16px"></div>'
   +(sel.length?xtable(['Campagne','Dépôt','Période','Date d\'inventaire','Statut','Avancement','>Taux d\'écart',''],sel.map(c=>{ const s=stats(c), p=s.nb?Math.round(s.cp/s.nb*100):0;
     return ['<b>'+esc(c.lib)+'</b><br><span class="mini mono">'+c.id+' · '+SCOPES[c.scope].toLowerCase()+(c.scope==='C'?' · '+esc(c.cat):c.scope==='A'?' · '+c.arts.length+' article(s)':'')+'</span>',c.dep,periode(c),jour(c)+(retro(c)&&![ST.V,ST.A].includes(c.st)?' <span class="bg bg-w">rétroactif</span>':''),stBg(c.st),
       c.st===ST.B||c.st===ST.A?'<span class="mini">—</span>':'<span class="mini">'+(c.fige?'inventaire complet':FQ(s.cp)+' / '+FQ(s.nb)+' lignes')+'</span>'+barre(p),
       c.st===ST.B||c.st===ST.A||c.st===ST.P?'—':nf(s.taux)+' %',
       '<div style="display:flex;gap:6px;white-space:nowrap"><button class="b b-s b-sm" onclick="invOuvrir(\''+c.id+'\')">'+(c.st===ST.C?'Compter':'Voir')+'</button>'+(c.st===ST.B?' <button class="b b-s b-sm" onclick="modal(\'inv-new\',\''+c.id+'\')">Modifier</button> <button class="b b-s b-sm" onclick="invSupprimer(\''+c.id+'\')">Supprimer</button>':'')+'</div>']; }),
     '<span>'+sel.length+' campagne(s)</span>'):xnote('Aucune campagne ne correspond aux filtres.','i')); }

function entete(c){ const s=stats(c), ar=c.scope==='A'?c.arts.length+' article(s)':c.scope==='C'?c.cat:'Tous les articles';
  const act=(c.st===ST.B?xbtn('Générer et planifier',"invPlanifier()",'p')+xbtn('Modifier',"modal('inv-new','"+c.id+"')",'s')+xbtn('Supprimer',"invSupprimer('"+c.id+"')",'s'):'')
    +(c.st===ST.P?xbtn('Démarrer le comptage',"invDemarrer()",'p'):'')+([ST.B,ST.P,ST.C,ST.K].includes(c.st)?xbtn('Annuler la campagne',"invAnnuler('"+c.id+"')",'s'):'');
  return '<div style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap">'+xbtn('← Campagnes',"invRetour()",'s')+act+'</div>'
   +(retro(c)&&![ST.V,ST.A].includes(c.st)?'<div class="note note-w"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg><div><b>Saisie rétroactive.</b> Inventaire réalisé le <b>'+jour(c)+'</b>, saisi le '+iso2fr(c.saisieLe)+'. Les écarts sont calculés sur le stock reconstitué au '+jour(c)+' ; à la validation, les mouvements d\'inventaire sont datés du '+jour(c)+' et les mouvements postérieurs sont conservés.</div></div>':'')
   +xgrid(xcard(esc(c.lib)+' · <span class="mono">'+c.id+'</span> '+stBg(c.st),
     '<div class="frow fr4" style="align-items:start;grid-template-columns:repeat(5,1fr)">'+NUMEROT.champ(c.id, ![ST.V,ST.A].includes(c.st))+'<div class="f"><label>Dépôt</label><input value="'+c.dep+'" readonly></div><div class="f"><label>Périmètre</label><input value="'+esc(SCOPES[c.scope]+' · '+ar)+'" readonly></div>'
     +'<div class="f"><label>Période</label><input value="'+periode(c)+'" readonly></div>'
     +'<div class="f"><label>Date de l\'inventaire</label><input type="date" value="'+c.dateInv+'" min="'+VALIDITE.min()+'" max="'+c.saisieLe+'" '+([ST.B,ST.P,ST.C].includes(c.st)?'onchange="invDate(this.value)"':'readonly')+'></div></div>'
     +(c.com?'<div class="mini" style="margin-top:8px">'+esc(c.com)+'</div>':'')
     +'<div class="mini" style="margin-top:8px">Responsable '+esc(c.resp)+' · '+(c.aveugle&&modifiable(c)?'comptage à l\'aveugle : stock théorique masqué · ':'')+(c.fige?'campagne historique.':FQ(s.cp)+' ligne(s) comptées sur '+FQ(s.nb)+' · '+FQ(s.ec)+' écart(s) · taux d\'écart '+nf(s.taux)+' %')+'</div>','c12')); }

function blocScan(c){ const L=X.inv.last, ok=modifiable(c), LL=lignes(c);
  const carte = !L?'<div class="empty" style="padding:24px"><h4>En attente d\'un scan</h4><p>Scannez le code-barres d\'un article ou d\'un conditionnement. Chaque scan s\'ajoute au comptage de la ligne.</p></div>'
    : L.err?'<div class="note note-d"><div><b>'+(L.lotInconnu?'Lot inconnu':L.hors?'Hors périmètre':'Code inconnu')+'</b><br><span class="mono">'+esc(L.code)+'</span>'+(L.hors?'<br>'+esc(L.hors.d):'')+'</div></div>'
    : (()=>{ const p=L.k.split('|'), a=artDe(p[0]), lot=p[1]; return '<div style="text-align:center;padding:10px 0"><div class="mini">Dernier scan</div><div style="font-size:19px;font-weight:700;margin:4px 0">'+esc(a.d)+'</div><div class="mono mini">'+p[0]+' · '+esc(L.code)+(lot?' · lot '+esc(lot)+(L.auto?' (FEFO)':''):'')+'</div>'
      +'<div style="font-size:40px;font-weight:800;margin:8px 0;color:var(--accent)">'+FQ(c.cmpt[L.k]||0)+' <span style="font-size:15px;font-weight:600;color:var(--ink-3)">'+esc(a.u)+' comptés</span></div>'
      +'<div class="mini">+'+FQ(L.n)+' '+(L.type==='cond'?'(code-barres de conditionnement '+esc(L.lib)+' ×'+L.mult+')':'(code-barres article)')+(L.man?' · quantité saisie à la main':'')+'</div></div>'; })();
  const P=[...new Set(LL.map(l=>l.a.r))].map(r=>artDe(r));
  const simu=P.slice(0,8).map(a=>'<button class="b b-s b-sm" onclick="invScan(\''+cbScan(a)+'\')" title="'+esc(a.d)+' · code-barres article '+cbScan(a)+'">'+esc(a.d.length>22?a.d.slice(0,22)+'…':a.d)+'</button>').join(' ')
    +condListe().filter(k=>k.ean&&P.some(a=>a.r===k.art)).slice(0,6).map(k=>' <button class="b b-s b-sm" onclick="invScan(\''+k.ean+'\')" title="'+esc(artDe(k.art).d)+' · code-barres de conditionnement '+k.ean+'">'+esc(k.lib)+' ×'+k.qte+'</button>').join('');
  const lots=[...new Set(LL.filter(l=>l.lot).map(l=>l.lot))];
  return xcard('Comptage par scan',
    '<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start"><div style="flex:1 1 360px;min-width:0">'
    +(ok?'<div class="frow" style="display:grid;grid-template-columns:1fr 110px 130px;gap:10px;align-items:start"><div class="f"><label>Code-barres (article, conditionnement ou QR)</label><input id="inv-scan" placeholder="Scanner puis Entrée" oninput="invCodeVu(this.value)" onkeydown="if(event.key===\'Enter\'){invScan(this.value)}" style="font-size:16px"></div>'
      +'<div class="f"><label>Qté par scan</label><input id="inv-qte" class="num" value="'+X.inv.qte+'" title="Automatique : 1 pour le code-barres de l\'article, quantité du conditionnement pour un code-barres de conditionnement" onchange="invQteMan(this.value)"'+(X.inv.qteMan?' style="border-color:var(--navy-700);font-weight:700"':'')+'>'
      +'<span class="hint" id="inv-qte-src">'+esc(qteSource())+'</span>'+(X.inv.qteMan?'<a href="javascript:void 0" class="mini" onclick="invQteAuto()">revenir en automatique</a>':'')+'</div>'
      +'<div class="f"><label>Lot (FEFO si vide)</label><input list="inv-lots" value="'+esc(X.inv.lot)+'" onchange="X.inv.lot=this.value" placeholder="auto"><datalist id="inv-lots">'+lots.map(l=>'<option value="'+l+'">').join('')+'</datalist></div></div>'
      +'<div style="margin:8px 0 12px">'+xbtn('Annuler le dernier scan',"invScanAnnuler()",'s')+'</div>'
      +'<div class="mini" style="margin-bottom:6px">Simuler un scan (maquette) : douchette laser, caméra ou application mobile hors ligne</div>'+simu
      :'<div class="note note-i"><div>'+(c.st===ST.B||c.st===ST.P?'Comptage non ouvert : '+(c.st===ST.B?'planifiez':'démarrez')+' la campagne pour compter.':'Comptage '+(c.st===ST.V?'validé':c.st===ST.A?'annulé':'terminé')+' : le scan et la saisie ne sont plus disponibles.')+'</div></div>')
    +'</div><div style="flex:1 1 260px;min-width:0">'+carte+'</div></div>','c12'); }

function ongletSaisie(c){ const ok=modifiable(c), masque=c.aveugle&&ok, F_=X.inv.lf, LL=lignes(c);
  const conds=r=>(window.condListe?condListe().filter(k=>k.art===r&&k.on!==false):[]);
  const cats=[...new Set(LL.map(l=>l.a.c))], lotsL=[...new Set(LL.filter(l=>l.lot).map(l=>l.lot))];
  const L=LL.filter(l=>(F_.cat==='*'||l.a.c===F_.cat)&&(F_.ls==='*'||stLigne(c,l)===F_.ls)&&(F_.lot==='*'||l.lot===F_.lot)&&(!F_.q||sansAccent((l.a.d+' '+l.a.r+' '+l.lot).toLowerCase()).indexOf(sansAccent(F_.q.toLowerCase()))>=0));
  const s=stats(c);
  return (ok?'<div class="note note-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg><div>'
      +(retro(c)?'Saisie d\'un inventaire du <b>'+jour(c)+'</b> : saisissez les quantités constatées ce jour-là. ':'')+'Chaque scan s\'ajoute au comptage et la saisie le <b>remplace</b> : les deux se combinent sur la même ligne. Choisissez le conditionnement pour saisir en cartons, sacs, palettes…</div></div>':'')
   +xgrid(xkpi('Lignes comptées',FQ(s.cp)+' / '+FQ(s.nb),'','')+xkpi('Conformes',FQ(s.conf),'','sans écart')+xkpi('Écarts',FQ(s.ec),'','à justifier')+xkpi('Avancement',s.nb?Math.round(s.cp/s.nb*100):0,'%',''))
   +'<div style="height:12px"></div>'
   +'<div class="filters"><div class="f"><label>Recherche</label><input value="'+esc(F_.q)+'" placeholder="Article, référence ou lot" onchange="invLf(\'q\',this.value)" style="width:210px"></div>'
   +'<div class="f"><label>Catégorie</label>'+xsel([['*','Toutes les catégories']].concat(cats),F_.cat,"invLf('cat',this.value)",'190px')+'</div>'
   +'<div class="f"><label>Statut de la ligne</label>'+xsel([['*','Tous les statuts'],'Non compté','Conforme','Écart'],F_.ls,"invLf('ls',this.value)",'170px')+'</div>'
   +(lotsL.length?'<div class="f"><label>Lot</label>'+xsel([['*','Tous les lots']].concat(lotsL),F_.lot,"invLf('lot',this.value)",'150px')+'</div>':'')+'</div>'
   +'<div style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap">'+(ok?xbtn('Reprendre les non comptés au théorique',"invTousSaisis()",'s')+xbtn('Imprimer la feuille de comptage',"invImprimer()",'s'):'')+xbtn('Exporter',"invExport()",'s')+'</div>'
   +(L.length?xtable(['Référence','Désignation','Lot','Unité'].concat(masque?[]:['>Théorique au '+jour(c).slice(0,5)]).concat(['Unité de saisie','>Quantité saisie','>Total compté']).concat(masque?[]:['>Écart']),
     L.map(l=>{ const a=l.a, cc=conds(a.r), cur=X.inv.cond[l.k]||'U', v=compte(c,l), e=ecart(c,l), kd=cc.find(x=>x.id===cur), sv=v==null?'':(kd?v/kd.qte:v);
       const sel=cc.length&&ok?'<select onchange="invSaisieU(\''+l.k+'\',this)"><option value="U">Unité ('+esc(a.u)+')</option>'+cc.map(x=>'<option value="'+x.id+'"'+(x.id===cur?' selected':'')+'>'+esc(x.lib)+' ×'+x.qte+'</option>').join('')+'</select>':'<span class="mini">Unité ('+esc(a.u)+')</span>';
       return ['<span class="mini">'+a.r+'</span>','<b>'+esc(a.d)+'</b>'+(X.inv.last&&X.inv.last.k===l.k?' <span class="bg bg-i">dernier scan</span>':''),l.lot?'<span class="mono mini">'+esc(l.lot)+'</span><br><span class="mini">DLC '+l.dlc+'</span>':'<span class="mini">—</span>',esc(a.u)].concat(masque?[]:[FQ(l.th)]).concat([sel,
         ok?'<input class="num" style="width:90px" value="'+(sv===''?'':nf(sv))+'" onchange="invSaisie(\''+l.k+'\',this.value,\''+cur+'\')">':(sv===''?'—':nf(sv)),
         v==null?'—':'<b>'+FQ(v)+'</b>']).concat(masque?[]:[e==null?'—':'<b style="color:'+(e?'var(--danger)':'var(--ok)')+'">'+(e>0?'+':'')+FQ(e)+'</b>']); }),
     '<span>'+L.length+' ligne(s) affichée(s) sur '+LL.length+'</span>'):xnote('Aucune ligne ne correspond aux filtres.','i')); }

function ongletComptage(c){ return xgrid(blocScan(c))+'<div style="height:14px"></div>'+ongletSaisie(c); }

function ongletEcarts(c){ const LL=lignes(c), s=stats(c), rows=LL.filter(l=>compte(c,l)!=null), ec=rows.filter(l=>ecart(c,l)!==0);
  if(c.fige) return xnote('Campagne historique : écarts régularisés le '+iso2fr(c.valLe)+' ('+c.fige.ec+' écart, '+F(Math.abs(c.fige.val))+' Ar) · signée par '+esc(c.sigC)+' et '+esc(c.sigR)+'. Mouvement '+c.id+' consultable dans l\'historique des mouvements.');
  const edit=c.st===ST.K;
  return xgrid(xkpi('Lignes comptées',FQ(s.cp)+' / '+FQ(s.nb),'','')+xkpi('Écarts',s.ec,'','lignes différentes du théorique')+xkpi('Valeur des écarts',(s.val>0?'+':'')+F(s.val),'Ar','au CMUP')+xkpi('Taux d\'écart',nf(s.taux),'%','objectif < 1 %'))
   +'<div style="height:16px"></div>'
   +(rows.length?xtable(['Article','Lot','>Théorique au '+jour(c).slice(0,5),'>Compté','>Écart','>Coût unitaire','>Valeur de l\'écart','Justification',''],ec.concat(rows.filter(l=>ecart(c,l)===0)).map(l=>{ const e=ecart(c,l);
     return ['<b>'+esc(l.a.d)+'</b><br><span class="mini">'+l.a.r+'</span>',l.lot?'<span class="mono mini">'+esc(l.lot)+'</span>':'—',FQ(l.th),FQ(compte(c,l)),e===0?'<span style="color:var(--ok)">0</span>':'<b style="color:var(--danger)">'+(e>0?'+':'')+FQ(e)+'</b>',F(l.a.cmup),e?F(e*l.a.cmup):'—',
       e?(edit?'<input list="inv-mot" style="width:200px" placeholder="Justification obligatoire" value="'+esc(c.just[l.k]||'')+'" onchange="invJust(\''+l.k+'\',this.value)"><datalist id="inv-mot">'+MOTIFS.map(m=>'<option value="'+m+'">').join('')+'</datalist>':esc(c.just[l.k]||'—')):'',
       [ST.C,ST.K].includes(c.st)?'<button class="b b-s b-sm" onclick="invRecompter(\''+l.k+'\')">Recompter</button>':'']; }),
     '<span>'+ec.length+' écart(s) · '+(rows.length-ec.length)+' conforme(s) · '+(LL.length-rows.length)+' non compté(s)</span>'):xnote('Aucune ligne comptée pour le moment.','i'))
   +(c.st===ST.K||c.st===ST.V?'<div style="height:14px"></div>'+xgrid(xcard('Validation et signatures',
     '<div class="frow fr2"><div class="f"><label>Compteur (signature) <span class="req">*</span></label><input value="'+esc(c.sigC)+'" '+(edit?'onchange="invSig(\'sigC\',this.value)" placeholder="Nom du compteur"':'readonly')+'></div>'
     +'<div class="f"><label>Responsable (signature) <span class="req">*</span></label><input value="'+esc(c.sigR)+'" '+(edit?'onchange="invSig(\'sigR\',this.value)" placeholder="Nom du responsable"':'readonly')+'></div></div>'
     +(c.st===ST.V?'<div class="mini" style="margin-top:8px">Validée le '+iso2fr(c.valLe)+' par '+esc(c.valPar)+' · ajustements appliqués.</div>':'<div class="mini" style="margin-top:8px">Chaque écart doit être justifié et les deux signatures renseignées avant de valider.</div>'),'c12')):'')
   +'<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">'
   +(c.st===ST.C?xbtn('Terminer le comptage',"invCloturer()",'p'):'')
   +(c.st===ST.K?xbtn('Valider et régulariser le stock',"invValider()",'p')+xbtn('Rouvrir le comptage',"invRouvrir()",'s'):'')
   +xbtn('Exporter',"invExport()",'s')+'</div>'
   +'<div class="mini" style="margin-top:8px">'+(c.st===ST.V?'Mouvements « Inventaire » créés'+(retro(c)?' à la date du '+jour(c):'')+'.':'La validation crée un mouvement « Inventaire » par article en écart'+(retro(c)?', daté du '+jour(c)+',':'')+' et ajuste le stock. Droit requis : valider un inventaire.')+'</div>'; }

function ongletJournal(c){ return xtable(['Heure','Source','Code','Ligne','>Quantité','Conditionnement','Utilisateur'],c.scans.map(s=>[s.h,xb(s.src,s.src==='Scan'?'i':'n'),'<span class="mono mini">'+esc(s.code)+'</span>','<b>'+esc(s.d)+'</b>',FQ(s.q),esc(s.cond),esc(s.u)]),
  '<span>'+c.scans.length+' opération(s) enregistrée(s)</span>'); }

function detail(c){ const t=xt('inv');
  return entete(c)+'<div style="height:12px"></div>'+xtabs('inv',['Comptage : scan et saisie','Écarts et validation','Journal'])
    +(t===0?ongletComptage(c):t===1?ongletEcarts(c):ongletJournal(c)); }

xscr('/stocks/inventaires',"Campagnes d'inventaire",['Stocks','Inventaires'],'STOCK_CONSULTATION',()=>X.inv.sel&&C()?detail(C()):liste(),
  {sub:'Campagnes par dépôt, période et périmètre · comptage par scan et saisie ensemble · saisie à la date réelle de l\'inventaire',
   acts:()=>X.inv.sel&&C()?'':xbtn('Nouvelle campagne',"modal('inv-new')",'p')});
})();
