/* ══════════════════════════════════════════════════════════════════
   STOCKS › TRANSFERTS ENTRE SITES ET DÉPÔTS — workflow avec validation Manager
   Remplace la liste simple de /stocks/transferts (ext-prod-stock.js). Données : X.tr
   [{n, date, de, vers, st, wf, ref, motif, notes, veh, h:[[étape, date, utilisateur, commentaire]], obs:[[date, utilisateur, texte]],
     l:[{r, q, rc, qExp}], anom, just, partiel, orig, clos, rejet}]
   Workflow : Préparation → (soumission) En attente de validation → Validé (Manager) → Expédié → En cours de transfert
              → Réceptionné (complet, partiel avec reliquat, ou avec écart justifié) → Clôturé.
              Autres issues : Rejeté (commentaire obligatoire, modifiable puis resoumis), Annulé (motif obligatoire).
   Statut technique st (inchangé, utilisé par ext-lots.js) + étape de workflow wf (st = 0 uniquement) :
     st 0 · wf prep | attente | valide | rejete | annule → stock RÉSERVÉ à la source + ENTRÉE ATTENDUE à destination (sauf annulé)
     st 1 Expédié            → stock SORTI de la source (trValider) ; « Annuler l'expédition » (trDevalider) le remet.
     st 2 En cours           → réception ligne à ligne (trReceptionner).
     st 3 Réceptionné        → stock ENTRÉ à destination ; réception partielle = reliquat en transit sur un nouveau
                               transfert lié (mêmes lots) ; écart définitif = justification obligatoire ; puis clôture.
   Droits : préparation, expédition, annulation → STOCK_GESTION sur le site d'origine ; validation / rejet →
   TRANSFERT_VALIDATION (Manager) sur le site d'origine ; réception, clôture → STOCK_GESTION sur le site de destination.
   Liste limitée aux transferts dont l'origine ou la destination est sur le site actif (ext-sites-droits.js).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const MOTIFS = ['Réapprovisionnement du magasin','Équilibrage des stocks','Retour vers la réserve','Préparation de commande','Transfert inter-sites','Autre'];
X.trMotifs = MOTIFS;   /* repris par l'import Excel (ext-docs-import.js) */
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const now = () => (typeof heureNow==='function' ? heureNow() : aujourdhui);
const sdep = (r,d) => { DB.stkDep[r]=DB.stkDep[r]||{}; return DB.stkDep[r][d]=DB.stkDep[r][d]||{re:0,en:0,so:0,rs:0}; };
const dn = c => (DB.depots.find(d=>d.c===c)||{n:c}).n;
const qs = s => "'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const iso = d => { const m=/^(\d{2})\/(\d{2})(?:\/(\d{4}))?/.exec(d||''); return m ? (m[3]||'2026')+'-'+m[2]+'-'+m[1] : ''; };
const frd = s => s ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : '';
const siteDe = c => (DB.depots.find(d=>d.c===c)||{}).site||'';
const sitesTous = () => [...new Set(DB.depots.map(d=>d.site).filter(Boolean))];
const okSite = s => !W.SITES || W.SITES.ok(s);
const depsSite = s => DB.depots.filter(d=>d.actif!==false && d.site===s);

/* ── Statut affiché ── */
function etat(t){
  if(t.wf==='annule') return ['Annulé','n','annule'];
  if(t.st===0) return ({attente:['En attente de validation','w','attente'], valide:['Validé · à expédier','i','valide'], rejete:['Rejeté','d','rejete']})[t.wf] || ['Préparation','n','prep'];
  if(t.st===1) return ['Expédié','i','expedie'];
  if(t.st===2) return ['En cours de transfert','w','encours'];
  if(t.clos) return ['Clôturé','o','clos'];
  if(t.partiel) return ['Réception partielle','w','recu'];
  if(t.anom) return ['Réceptionné avec écart','d','recu'];
  return ['Réceptionné','o','recu']; }
const ONGLETS = [['*','Tous'],['prep','Préparation'],['attente','En attente'],['valide','Validés'],['rejete','Rejetés'],['expedie','Expédiés'],['encours','En cours'],['recu','Réceptionnés'],['clos','Clôturés'],['annule','Annulés']];
const badge = t => { const e=etat(t); return xb(e[0],e[1]); };
const modifiable = t => t.st===0 && (!t.wf || t.wf==='prep' || t.wf==='rejete');
W.trModifiable = modifiable;   /* lu par la fenêtre « Informations générales » (ext-doc-lieux.js) */

/* ── Effets sur le stock ── */
const resKey = t => 'TR:'+t.n;
function liberer(t){ (t.res||[]).forEach(x=>{ const m=sdep(x.r,x.dep); m[x.ch]=Math.max(0,m[x.ch]-x.q); }); t.res=[]; X.rsv=(X.rsv||[]).filter(x=>x.cle!==resKey(t)); }
/* st 0 : réservé à la source, attendu à destination. Expédié / en cours : attendu à destination seulement. Annulé : rien. */
function appliquerEtat(t){ liberer(t); if(t.st>=3 || t.wf==='annule') return; const ag={};
  t.l.forEach(l=>{ if(l.r && l.q>0) ag[l.r]=(ag[l.r]||0)+l.q; });
  Object.keys(ag).forEach(r=>{
    if(t.st===0){ sdep(r,t.de).rs+=ag[r]; t.res.push({r:r,dep:t.de,q:ag[r],ch:'rs'});
      (X.rsv=X.rsv||[]).unshift({id:'RSV-'+t.n,r:r,q:ag[r],dep:t.de,doc:'Transfert '+t.n+' vers '+t.vers+' ('+etat(t)[0].toLowerCase()+')',cre:now(),exp:'À l\'expédition',liv:0,mode:'livre',cle:resKey(t)}); }
    if(t.vers){ sdep(r,t.vers).en+=ag[r]; t.res.push({r:r,dep:t.vers,q:ag[r],ch:'en'}); } }); }
const sortir = (t, sens) => t.l.forEach(l=>{ if(!l.r||!(l.q>0)) return; sdep(l.r,t.de).re-=sens*l.q;
  X.mvt && X.mvt.unshift([now(), sens>0?'Transfert (sortie)':'Annulation transfert', t.n, t.de, l.r, -sens*l.q, user()]); });
const entrer = t => t.l.forEach(l=>{ if(!l.r) return; const q=l.rc!=null?l.rc:l.q; if(!q) return; sdep(l.r,t.vers).re+=q;
  X.mvt && X.mvt.unshift([now(), 'Transfert (entrée)', t.n, t.vers, l.r, q, user()]); });

/* ── Initialisation : documents existants (le stock des transferts déjà expédiés est réputé sorti) ── */
/* numéros uniques : un doublon des données de démonstration reçoit le numéro libre suivant */
(()=>{ const vus=new Set(); let m=Math.max(0,...X.tr.map(t=>parseInt(t.n.slice(-4),10)||0));
  X.tr.forEach(t=>{ if(vus.has(t.n)) t.n='TR-2026-'+String(++m).padStart(4,'0'); vus.add(t.n); }); })();
X.tr.forEach(t=>{ t.res=t.res||[]; t.date=t.date||((t.h[0]||[])[1]||aujourdhui).slice(0,5)+'/2026'; t.ref=t.ref||''; t.notes=t.notes||''; t.motif=t.motif||MOTIFS[0]; t.veh=t.veh||''; t.obs=t.obs||[];
  if(t.st===0 && !t.wf) t.wf='prep'; appliquerEtat(t); });
/* démonstration du circuit de validation : le premier brouillon est soumis au Manager */
{ const b=X.tr.find(t=>t.st===0 && t.wf==='prep' && t.l.length); if(b){ b.wf='attente'; b.h.push(['Soumis à validation', b.h[0]?b.h[0][1]:now(), (b.h[0]||[])[2]||'L. Andry', '']); appliquerEtat(b); } }
X.trf = X.trf || {st:'*', dep:'*', q:''};
X.trEd = X.trEd || null;
const cur = () => X.tr.find(t=>t.n===X.trEd);
const qtot = t => t.l.reduce((s,l)=>s+(+l.q||0),0);
const vtot = t => t.l.reduce((s,l)=>s+(+l.q||0)*(artDe(l.r).cmup||0),0);
const resPropre = (t,r) => (t.res||[]).filter(x=>x.r===r&&x.dep===t.de&&x.ch==='rs').reduce((s,x)=>s+x.q,0);
const dispo = (t,r) => { const m=sdep(r,t.de); return m.re-m.rs+resPropre(t,r); };
const etape = (t,lib,com) => t.h.push([lib, now(), user(), com||'']);
/* numéro : Paramétrage › Numérotation ; brouillon (provisoire si un préfixe provisoire est défini), def : reliquat créé déjà expédié */
const nouveauNo = def => def ? NUMEROT.def('TR', X.tr.map(t=>t.n)) : NUMEROT.brouillon('TR', X.tr.map(t=>t.n));
const ko = (t,d) => { toast(t,d||'','err'); return false; };
/* droits sur un transfert */
const droitOrig = t => can('STOCK_GESTION') ? (okSite(siteDe(t.de)) || ko('Site non autorisé','Le site d\'origine '+siteDe(t.de)+' n\'est pas dans votre périmètre')) : ko('Droit insuffisant','Cette action demande le droit de saisie de stock');
const droitDest = t => can('STOCK_GESTION') ? (okSite(siteDe(t.vers)) || ko('Site non autorisé','Le site de destination '+siteDe(t.vers)+' n\'est pas dans votre périmètre')) : ko('Droit insuffisant','Cette action demande le droit de saisie de stock');
const droitManager = t => can('TRANSFERT_VALIDATION') ? (okSite(siteDe(t.de)) || ko('Site non autorisé','Le site d\'origine '+siteDe(t.de)+' n\'est pas dans votre périmètre')) : ko('Validation réservée au Manager','Droit « Valider ou rejeter un transfert de stock » requis');
const visible = t => okSite(siteDe(t.de)) || okSite(siteDe(t.vers));
/* contrôle de stock (soumission, validation, expédition) */
function stockOk(t){
  if(!t.l.length) return ko('Aucune ligne','Ajoutez au moins un article');
  if(t.de===t.vers) return ko('Dépôts identiques','Choisissez deux dépôts différents');
  if(t.l.some(l=>!(l.q>0))) return ko('Quantité invalide','Chaque quantité doit être supérieure à 0');
  const ag={}; t.l.forEach(l=>{ ag[l.r]=(ag[l.r]||0)+l.q; });
  for(const r of Object.keys(ag)) if(ag[r]>dispo(t,r)) return ko('Stock insuffisant', artDe(r).d+' : '+FQ(dispo(t,r))+' disponible(s) à '+t.de+' pour '+FQ(ag[r])+' demandé(s)');
  return true; }

/* ── Actions ── */
W.trF = (k,v) => { X.trf[k]=v; render(); };
W.trOuvrir = n => { const t=X.tr.find(x=>x.n===n); if(t && !visible(t)) return toast('Accès refusé','Transfert hors de vos sites autorisés','err'); X.trEd=n; render(); window.scrollTo(0,0); };
W.trFermer = () => { X.trEd=null; render(); };
W.trNouveau = () => { if(!can('STOCK_GESTION')) return toast('Droit insuffisant','La création d\'un transfert demande le droit de saisie de stock','err');
  const L=depsSite(DB.site), de=(L.find(d=>d.type==='Réserve')||L[0]||DB.depots[0]).c, vers=((L.find(d=>d.c!==de))||DB.depots.find(d=>d.c!==de)).c;
  const t=X.trCreer({de:de, vers:vers}); X.trEd=t.n; render(); toast('Transfert créé', t.n+' · en préparation'); };
/* Transfert en préparation enregistré (champs o : en-tête et lignes {r, q}) puis réservé ; repris par l'import Excel des documents (ext-imports.js) */
X.trCreer = o => { const t=Object.assign({n:nouveauNo(), date:aujourdhui, de:'', vers:'', st:0, wf:'prep', ref:'', motif:MOTIFS[0], notes:'', veh:'', h:[['Préparation',now(),user(),'']], obs:[], l:[], res:[]}, o);
  X.tr.unshift(t); appliquerEtat(t); return t; };
X.trDispo = dispo;   /* disponible au dépôt d'origine : contrôle de l'import Excel */
W.trSet = (k,v) => { const t=cur(); if(!t) return;
  const libre = ['ref','notes','veh'];               /* modifiables aussi après expédition */
  if(!modifiable(t) && !(t.st===1 && libre.includes(k))) return toast('Modification impossible','Le document n\'est plus modifiable à l\'étape « '+etat(t)[0]+' »','err');
  if(k==='date'){ v=frd(v); VALIDITE.refus(v); }
  if(k==='sde'||k==='svers'){ const L=depsSite(v), autre=k==='sde'?t.vers:t.de, d=L.find(x=>x.c!==autre);
    if(k==='sde' && !okSite(v)) return toast('Site non autorisé','Le site d\'origine doit faire partie de vos sites','err');
    if(!d) return toast('Aucun dépôt disponible','Le site '+v+' n\'a pas d\'autre dépôt actif','err');
    k=k==='sde'?'de':'vers'; v=d.c; }
  if(k==='de' && !okSite(siteDe(v))) return toast('Site non autorisé','Le dépôt d\'origine doit être sur un de vos sites','err');
  if((k==='de'||k==='vers') && v===(k==='de'?t.vers:t.de)) return toast('Dépôts identiques','Le dépôt source et le dépôt destination doivent être différents','err');
  t[k]=v; if(k==='de'||k==='vers'){ if(siteDe(t.de)!==siteDe(t.vers) && t.motif===MOTIFS[0]) t.motif='Transfert inter-sites'; appliquerEtat(t); } render(); };
W.trLigneAdd = () => { const t=cur(); if(!t||!modifiable(t)) return; const a=ARTS().find(x=>x.q!==null && !t.l.some(l=>l.r===x.r)) || ARTS().find(x=>x.q!==null);
  t.l.push({r:a.r, q:1, rc:null}); appliquerEtat(t); render(); };
W.trLigneDel = i => { const t=cur(); if(!t||!modifiable(t)) return; t.l.splice(i,1); appliquerEtat(t); render(); };
W.trLigne = (i,k,v) => { const t=cur(), l=t&&t.l[i]; if(!l||!modifiable(t)) return;
  if(k==='r') l.r=v; else { const q=xnum(v); if(!(q>0)) return toast('Quantité invalide','La quantité doit être supérieure à 0','err'); l.q=q; }
  appliquerEtat(t); if(l.q>dispo(t,l.r)) toast('Stock insuffisant au dépôt source', artDe(l.r).d+' : '+FQ(dispo(t,l.r))+' disponible(s) pour '+FQ(l.q)+' · la soumission sera refusée','warn'); render(); };
W.trRecu = (i,v) => { const t=cur(); if(!t||t.st!==2) return; t.l[i].rcSaisie=Math.max(0,xnum(v)); render(); };
/* Préparation → En attente de validation */
W.trSoumettre = () => { const t=cur(); if(!t||!modifiable(t)) return; if(!droitOrig(t) || VALIDITE.refus(t.date) || !stockOk(t)) return;
  t.wf='attente'; delete t.rejet; appliquerEtat(t); etape(t,'Soumis à validation'); render();
  toast('Transfert soumis', t.n+' · en attente de validation par un Manager'); };
W.trApprouver = () => { const t=cur(); if(!t||t.st!==0||t.wf!=='attente') return; if(!droitManager(t) || !stockOk(t)) return;
  t.wf='valide'; appliquerEtat(t); etape(t,'Validé par le Manager'); render(); toast('Transfert validé', t.n+' · prêt à être expédié'); };
W.trRejeter = () => { const t=cur(); if(!t||t.st!==0||t.wf!=='attente') return; if(!droitManager(t)) return; modal('tr-rejet', t.n); };
xmodal('tr-rejet', n => ({s:'s', t:'Rejeter le transfert '+esc(n), b:'<div class="f"><label>Motif du rejet <span class="req">*</span></label><textarea id="tr-rejet-c" rows="3" placeholder="Expliquez ce qui doit être corrigé"></textarea></div>',
  f:xpied(1,"trRejeterOk("+qs(n)+")",'Rejeter')}));
W.trRejeterOk = n => { const t=X.tr.find(x=>x.n===n), c=((document.getElementById('tr-rejet-c')||{}).value||'').trim();
  if(!c) return toast('Commentaire obligatoire','Indiquez le motif du rejet','err');
  t.wf='rejete'; t.rejet=c; appliquerEtat(t); etape(t,'Rejeté par le Manager',c); closeModal(); render(); toast('Transfert rejeté', n+' · renvoyé au préparateur pour correction','warn'); };
/* En attente / Validé → Préparation (retrait de la soumission ou modification après validation) */
W.trRetirer = () => { const t=cur(); if(!t||t.st!==0||(t.wf!=='attente'&&t.wf!=='valide')) return; if(!droitOrig(t)) return;
  const av=t.wf; t.wf='prep'; etape(t,av==='valide'?'Repassé en préparation (nouvelle validation requise)':'Soumission retirée'); render(); toast('Transfert en préparation', t.n+' · de nouveau modifiable'); };
/* Validé → Expédié : sortie du stock (les lots sont affectés par ext-lots.js autour de cette fonction) */
W.trValider = () => { const t=cur(); if(!t||t.st!==0) return;
  if(t.wf!=='valide') return toast('Validation requise','Le transfert doit être validé par un Manager avant l\'expédition','err');
  if(!droitOrig(t) || !stockOk(t)) return;
  liberer(t); t.st=1; t.l.forEach(l=>{ l.qExp=l.q; }); sortir(t,1); appliquerEtat(t); etape(t,'Expédié'); render();
  toast('Transfert expédié', t.n+' · '+FQ(qtot(t))+' unité(s) sorties de '+t.de+' et en transit vers '+t.vers); };
W.trDevalider = () => { const t=cur(); if(!t||t.st!==1) return; if(!droitOrig(t)) return;
  sortir(t,-1); t.st=0; t.wf='valide'; appliquerEtat(t); etape(t,'Expédition annulée'); render();
  toast('Expédition annulée', t.n+' · stock remis à '+t.de+' et de nouveau réservé'); };
W.trDepart = () => { const t=cur(); if(!t||t.st!==1) return; if(!droitOrig(t)) return;
  t.st=2; etape(t,'En cours de transfert'); t.l.forEach(l=>l.rcSaisie=l.q); render(); toast('Départ du transfert', t.n+' · en route vers '+t.vers); };
/* Réception : complète, partielle (reliquat en transit sur un transfert lié) ou avec écart définitif justifié */
W.trReceptionner = () => { const t=cur(); if(!t||t.st!==2) return; if(!droitDest(t)) return;
  const j=((document.getElementById('tr-just')||{}).value||'').trim(), part=!!(document.getElementById('tr-part')||{}).checked;
  const rc=t.l.map(l=>l.rcSaisie!=null?l.rcSaisie:l.q), bad=t.l.findIndex((l,k)=>rc[k]>l.q);
  if(bad>=0) return toast('Quantité reçue invalide', artDe(t.l[bad].r).d+' : la quantité reçue ne peut pas dépasser la quantité expédiée','err');
  let ec=t.l.filter((l,k)=>rc[k]!==l.q).length;
  if(part && !ec) return toast('Réception complète','Toutes les quantités sont reçues : décochez « réception partielle »','err');
  if(part && rc.every(q=>!q)) return toast('Rien de reçu','Une réception partielle porte sur au moins une quantité reçue','err');
  if(ec && !part && !j) return toast('Justification obligatoire', ec+' ligne(s) en écart : justifiez l\'écart, ou cochez « réception partielle » si le reliquat arrive plus tard','err');
  let reliq=null;
  if(part){ /* reliquat : nouveau transfert en cours, mêmes dépôts ; les lots non reçus le suivent */
    const idx={}; reliq={n:nouveauNo(1),date:aujourdhui, de:t.de, vers:t.vers, st:2, wf:'valide', ref:t.ref, motif:t.motif, notes:'Reliquat du transfert '+t.n, veh:t.veh, orig:t.n,
      h:[['Reliquat de '+t.n, now(), user(), ''],['En cours de transfert', now(), user(), '']], obs:[], l:[], res:[]};
    t.l.forEach((l,k)=>{ const reste=l.q-rc[k]; if(reste>0){ idx[k]=reliq.l.length; reliq.l.push({r:l.r, q:reste, qExp:reste, rc:null, rcSaisie:reste}); } l.qExp=l.qExp||l.q; l.q=rc[k]; });
    if(t.lotsT){ const garde=[], suit=[]; t.l.forEach((l,k)=>{ let recu=rc[k]; t.lotsT.filter(x=>x.i===k).forEach(x=>{ const e=Math.min(recu,x.q); recu-=e;
        if(e>0) garde.push(Object.assign({},x,{q:e})); if(x.q>e) suit.push(Object.assign({},x,{q:x.q-e,i:idx[k]})); }); });
      t.lotsT=garde; reliq.lotsT=suit; }
    X.tr.unshift(reliq); appliquerEtat(reliq); ec=0; t.partiel=reliq.n; }
  liberer(t); t.l.forEach((l,k)=>{ l.rc=part?l.q:rc[k]; delete l.rcSaisie; }); t.st=3; t.anom=ec>0; t.just=j; entrer(t);
  etape(t, part?'Réception partielle · reliquat '+reliq.n:'Réceptionné'+(ec?' avec écart':''), j);
  render(); toast(part?'Réception partielle':ec?'Réceptionné avec écart':'Transfert réceptionné', t.n+' · stock entré à '+t.vers+(part?' · reliquat en transit sur '+reliq.n:ec?' · '+ec+' ligne(s) en écart':''), ec||part?'warn':'ok'); };
W.trCloturer = () => { const t=cur(); if(!t||t.st!==3||t.clos) return; if(!(can('TRANSFERT_VALIDATION') && okSite(siteDe(t.vers))) && !droitDest(t)) return;
  t.clos=true; liberer(t); etape(t,'Clôturé'); render(); toast('Transfert clôturé', t.n+' · document archivé'); };
/* Annulation : avant expédition (préparateur ou Manager) ; expédié non parti : Manager seulement, stock remis */
W.trAnnuler = () => { const t=cur(); if(!t||t.wf==='annule') return;
  if(t.st>=2) return toast('Annulation impossible','Le stock est en transit ou reçu : réceptionnez le transfert (avec écart si besoin)','err');
  if(t.st===1 || t.wf==='valide'){ if(!droitManager(t)) return; } else if(!droitOrig(t)) return;
  modal('tr-annul', t.n); };
xmodal('tr-annul', n => { const t=X.tr.find(x=>x.n===n);
  return {s:'s', t:'Annuler le transfert '+esc(n), b:(t&&t.st===1?xnote('Le transfert est expédié : le stock sera remis au dépôt '+esc(t.de)+'.','w'):'')
    +'<div class="f"><label>Motif de l\'annulation <span class="req">*</span></label><textarea id="tr-annul-c" rows="3"></textarea></div>', f:xpied(1,"trAnnulerOk("+qs(n)+")",'Annuler le transfert')}; });
W.trAnnulerOk = n => { const t=X.tr.find(x=>x.n===n), c=((document.getElementById('tr-annul-c')||{}).value||'').trim();
  if(!c) return toast('Motif obligatoire','Indiquez le motif de l\'annulation','err');
  if(t.st===1){ X.trEd=t.n; W.trDevalider(); if(t.st!==0) return; }
  t.wf='annule'; liberer(t); etape(t,'Annulé',c); closeModal(); render(); toast('Transfert annulé', n+' · réservations libérées','warn'); };
W.trSupprimer = () => { const t=cur(); if(!t||!modifiable(t)) return toast('Suppression impossible','Seul un transfert en préparation peut être supprimé','err');
  liberer(t); X.tr.splice(X.tr.indexOf(t),1); X.trEd=null; render(); toast('Brouillon supprimé', t.n+' · réservation libérée'); };
W.trObs = () => { const t=cur(), i=document.getElementById('tr-obs'), v=(i&&i.value||'').trim(); if(!t||!v) return;
  t.obs.unshift([now(), user(), v]); render(); toast('Observation ajoutée', t.n); };
W.trPdf = () => { const t=cur(); toast('Export PDF', t.n+' · bon de transfert'+(t.st===0?' (mention « '+etat(t)[0].toLowerCase()+' »)':'')+' généré'); };

/* ── Fiche document ── */
function fiche(t){
  const ed=modifiable(t), lib=ed||t.st===1, E=etat(t);
  const depsDe = s => depsSite(s).map(d=>[d.c, d.c+' · '+d.n]), arts=ARTS().filter(a=>a.q!==null).map(a=>[a.r, a.r+' · '+a.d]);
  const sitesO = sitesTous().filter(okSite), interSite = siteDe(t.de)!==siteDe(t.vers);
  const ro = v => '<input value="'+esc(v||'')+'" readonly>';
  const mgr = can('TRANSFERT_VALIDATION');
  const barre = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+xbtn('← Transferts','trFermer()','s')
    /* Informations générales (fenêtre commune des pièces : ext-doc-lieux.js) : premier bouton d'action */
    +xbtn('Informations générales',"docInfos('tr','"+t.n+"')",'s')
    +(ed ? xbtn(t.wf==='rejete'?'Soumettre à nouveau':'Soumettre à validation','trSoumettre()','p')+xbtn('Supprimer','trSupprimer()','s') : '')
    +(t.st===0&&t.wf==='attente' ? (mgr?xbtn('Valider le transfert','trApprouver()','p')+xbtn('Rejeter','trRejeter()','s'):'')+xbtn('Retirer la soumission','trRetirer()','s') : '')
    +(t.st===0&&t.wf==='valide' ? xbtn('Expédier','trValider()','p')+xbtn('Modifier (nouvelle validation)','trRetirer()','s') : '')
    +(t.st===1 ? xbtn('Départ du transfert','trDepart()','p')+xbtn('Annuler l\'expédition','trDevalider()','s') : '')
    +(t.st===2 ? xbtn('Valider la réception','trReceptionner()','p') : '')
    +(t.st===3&&!t.clos ? xbtn('Clôturer','trCloturer()','p') : '')
    +(t.st<=1&&t.wf!=='annule' ? xbtn('Annuler le transfert','trAnnuler()','s') : '')
    +xbtn('Exporter en PDF','trPdf()','s')+'</div>';
  const info = ({prep:'Préparation : tout est modifiable. Les quantités sont <b>réservées</b> au dépôt source et comptées en <b>entrée attendue</b> à destination ; aucun mouvement de stock. Soumettez le transfert à un Manager.',
    rejete:'Rejeté par le Manager : <b>'+esc(t.rejet||'')+'</b>. Corrigez le transfert puis soumettez-le à nouveau.',
    attente:'En attente de validation : le transfert n\'est plus modifiable. Un Manager du site d\'origine le valide ou le rejette (commentaire obligatoire).',
    valide:'Validé : le transfert peut être expédié. L\'expédition contrôle le stock disponible et le fait <b>sortir</b> du dépôt source.',
    expedie:'Expédié : le stock est <b>sorti</b> du dépôt source (en transit). Référence, notes et véhicule restent modifiables ; « Annuler l\'expédition » remet le stock.',
    encours:'En cours de transfert : saisissez les quantités reçues. Écart : cochez « réception partielle » si le reliquat arrive plus tard (nouveau transfert lié), sinon justifiez l\'écart.',
    recu:'Réceptionné : le stock est <b>entré</b> au dépôt destination'+(t.partiel?' ; reliquat en transit sur <b>'+esc(t.partiel)+'</b>':'')+'. Clôturez le transfert pour l\'archiver.',
    clos:'Clôturé : document en consultation seule.', annule:'Annulé : aucune réservation ni mouvement de stock.'})[E[2]];
  const entete = xcard('Transfert '+(interSite?'inter-sites':'entre dépôts')+' · <span class="mono">'+t.n+'</span> '+badge(t)+(t.anom?' '+xb('Écart de réception','d'):'')+(t.orig?' <span class="mini">reliquat de <a href="javascript:void 0" onclick="trOuvrir('+qs(t.orig)+')">'+esc(t.orig)+'</a></span>':''),
    '<div class="frow fr4" style="align-items:end">'
    +'<div class="f"><label>Site d\'origine <span class="req">*</span></label>'+(ed?xsel(sitesO,siteDe(t.de),"trSet('sde',this.value)",'100%'):ro(siteDe(t.de)))+'</div>'
    +'<div class="f"><label>Dépôt d\'origine <span class="req">*</span></label>'+(ed?xsel(depsDe(siteDe(t.de)),t.de,"trSet('de',this.value)",'100%'):ro(t.de+' · '+dn(t.de)))+'</div>'
    +'<div class="f"><label>Site de destination <span class="req">*</span></label>'+(ed?xsel(sitesTous(),siteDe(t.vers),"trSet('svers',this.value)",'100%'):ro(siteDe(t.vers)))+'</div>'
    +'<div class="f"><label>Dépôt de destination <span class="req">*</span></label>'+(ed?xsel(depsDe(siteDe(t.vers)).filter(d=>d[0]!==t.de),t.vers,"trSet('vers',this.value)",'100%'):ro(t.vers+' · '+dn(t.vers)))+'</div></div>'
    +'<div class="frow fr4" style="margin-top:10px;align-items:end">'
    +'<div class="f"><label>Date <span class="req">*</span></label>'+(ed?'<input type="date" value="'+iso(t.date)+'" min="'+VALIDITE.min()+'" onchange="trSet(\'date\',this.value)">':ro(t.date))+'</div>'
    +'<div class="f"><label>Motif</label>'+(ed?xsel(MOTIFS,t.motif,"trSet('motif',this.value)",'100%'):ro(t.motif))+'</div>'
    +'<div class="f"><label>Référence</label>'+(lib?'<input value="'+esc(t.ref)+'" placeholder="Bon interne, commande…" onchange="trSet(\'ref\',this.value)">':ro(t.ref||'—'))+'</div>'
    +'<div class="f"><label>Véhicule</label>'+(lib?'<input value="'+esc(t.veh)+'" placeholder="Immatriculation" onchange="trSet(\'veh\',this.value)">':ro(t.veh||'—'))+'</div></div>'
    +'<div class="frow fr3" style="margin-top:10px;align-items:start">'+NUMEROT.champ(t.n, t.st===0)
    +'<div class="f"><label>Créé par</label>'+ro((t.h[0]||[])[2])+'</div>'
    +'<div class="f"><label>Notes</label>'+(lib?'<input value="'+esc(t.notes)+'" onchange="trSet(\'notes\',this.value)">':ro(t.notes||'—'))+'</div></div>','c12');
  const cols = ['Article'].concat(t.st===0?['>Disponible à la source']:[]).concat(['>Quantité','>Valeur (CMUP)']).concat(t.st>=2?['>Quantité reçue','>Écart']:[]).concat(ed?['']:[]);
  const lignes = xcard('Lignes du document', (t.l.length ? xtable(cols, t.l.map((l,i)=>{ const a=artDe(l.r), rc=t.st===3?l.rc:l.rcSaisie, ec=rc!=null?rc-l.q:0;
      return [ed ? xsel(arts,l.r,'trLigne('+i+',\'r\',this.value)','280px') : '<b>'+esc(a.d)+'</b><div class="mini">'+esc(l.r)+(l.qExp&&l.qExp!==l.q?' · expédié '+FQ(l.qExp):'')+'</div>']
        .concat(t.st===0?['<span style="color:'+(l.q>dispo(t,l.r)?'var(--danger)':'inherit')+'">'+FQ(dispo(t,l.r))+'</span>']:[])
        .concat([ed?'<input class="num" style="width:90px" value="'+l.q+'" onchange="trLigne('+i+',\'q\',this.value)">':FQ(l.q), F(l.q*(a.cmup||0))])
        .concat(t.st>=2?[t.st===2?'<input class="num" style="width:90px" value="'+(rc!=null?rc:l.q)+'" onchange="trRecu('+i+',this.value)">':FQ(rc),
          ec?'<b style="color:var(--danger)">'+(ec>0?'+':'')+FQ(ec)+'</b>':'—']:[])
        .concat(ed?['<button class="b b-s b-sm" onclick="trLigneDel('+i+')">Retirer</button>']:[]); }),
      '<span>'+t.l.length+' ligne(s)</span><span>Quantité totale <b>'+FQ(qtot(t))+'</b></span><span>Valeur <b>'+F(vtot(t))+' Ar</b></span>')
    : '<div class="empty" style="padding:22px"><h4>Aucune ligne</h4><p>Ajoutez les articles à transférer.</p></div>')
    +(ed?'<div style="margin-top:10px">'+xbtn('+ Ajouter une ligne','trLigneAdd()','s')+'</div>':'')
    +(t.st===2?'<label class="perm" style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="tr-part"> <span><b>Réception partielle</b> : le reliquat reste en transit et sera réceptionné plus tard (nouveau transfert lié)</span></label>'
      +'<div class="f" style="margin-top:10px"><label>Justification de l\'écart</label><input id="tr-just" placeholder="Obligatoire si une quantité reçue diffère sans réception partielle"></div>':'')
    +(t.st===3&&t.just?'<div class="mini" style="margin-top:10px"><b>Justification de l\'écart :</b> '+esc(t.just)+'</div>':''),'c12');
  const obs = xcard('Commentaires et observations ('+t.obs.length+')', '<div style="display:flex;gap:8px;margin-bottom:10px"><input id="tr-obs" placeholder="Ajouter une observation (état de la marchandise, consigne de livraison…)" style="flex:1">'+xbtn('Ajouter','trObs()','s')+'</div>'
    +(t.obs.length?xtable(['Date','Utilisateur','Observation'],t.obs.map(o=>[esc(o[0]),esc(o[1]),esc(o[2])])):'<div class="mini">Aucune observation.</div>'),'c12');
  const parcours = xcard('Historique des opérations', xtable(['Étape','Date et heure','Utilisateur','Commentaire'], t.h.map(h=>[esc(h[0]), esc(h[1]), esc(h[2]), esc(h[3]||'')])),'c12');
  return barre+xnote(info, E[1]==='d'||E[1]==='w'?'w':'i')+xgrid(entete)+'<div style="height:14px"></div>'+xgrid(lignes)+'<div style="height:14px"></div>'+xgrid(obs)+'<div style="height:14px"></div>'+xgrid(parcours); }

/* ── Liste : transferts du site actif (origine ou destination) ── */
function liste(){ const f=X.trf, q=sansAccent(f.q||'').toLowerCase();
  const perim=X.tr.filter(t=>visible(t) && (siteDe(t.de)===DB.site || siteDe(t.vers)===DB.site));
  const rows=perim.filter(t=>(f.st==='*'||etat(t)[2]===f.st)&&(f.dep==='*'||t.de===f.dep||t.vers===f.dep)
    &&(!q||sansAccent(t.n+' '+t.ref+' '+t.motif+' '+t.l.map(l=>artDe(l.r).d).join(' ')).toLowerCase().includes(q)));
  const nb=k=>perim.filter(t=>etat(t)[2]===k).length;
  return xnote('<b>Workflow :</b> Préparation → En attente de validation → Validé (Manager) → Expédié → En cours de transfert → Réceptionné → Clôturé. '
      +'La préparation <b>réserve</b> le stock du dépôt source ; l\'expédition le fait <b>sortir</b> (en transit) ; la réception le fait <b>entrer</b> à destination (réception partielle avec reliquat, ou écart justifié). '
      +'Rejet et annulation avec commentaire obligatoire. Transferts du site <b>'+esc(DB.site)+'</b> (origine ou destination).','i')
    +'<div class="tabsl">'+ONGLETS.map(o=>[o[0],o[1],o[0]==='*'?perim.length:nb(o[0])]).map(x=>'<button class="tabl'+(f.st===x[0]?' on':'')+'" onclick="trF(\'st\',\''+x[0]+'\')">'+x[1]+' <span class="mini">'+x[2]+'</span></button>').join('')+'</div>'
    +'<div class="filters" style="margin-top:12px"><div class="f"><label>Recherche</label><input value="'+esc(f.q)+'" placeholder="N°, référence, motif, article" style="width:240px" onchange="trF(\'q\',this.value)"></div>'
    +'<div class="f"><label>Dépôt (source ou destination)</label>'+xsel([['*','Tous les dépôts']].concat(DB.depots.map(d=>[d.c,d.c+' · '+d.n+' ('+d.site+')'])),f.dep,"trF('dep',this.value)",'260px')+'</div></div>'
    +xgrid(xkpi('À valider',nb('attente'),'',can('TRANSFERT_VALIDATION')?'en attente de votre décision':'en attente du Manager')+xkpi('À expédier',nb('valide'),'','validés')
      +xkpi('En transit',nb('expedie')+nb('encours'),'','expédiés ou en cours')+xkpi('Écarts',perim.filter(t=>t.anom).length,'',perim.filter(t=>t.partiel).length+' réception(s) partielle(s)'))
    +'<div style="height:16px"></div>'
    +(rows.length?xtable(['N°','Date','Origine','Destination','Lignes','>Quantité','Statut','Dernière étape',''],rows.map(t=>{ const h=t.h[t.h.length-1]||[], k=etat(t)[2];
        return ['<a href="javascript:void 0" onclick="trOuvrir('+qs(t.n)+')"><b class="mono">'+t.n+'</b></a>'+(t.orig?'<div class="mini">reliquat de '+esc(t.orig)+'</div>':''), esc(t.date),
          esc(t.de)+'<div class="mini">'+esc(siteDe(t.de))+'</div>', esc(t.vers)+'<div class="mini">'+esc(siteDe(t.vers))+'</div>',
          t.l.map(l=>esc(artDe(l.r).d)+' × '+FQ(l.q)+(l.rc!=null&&l.rc!==l.q?' <b style="color:var(--danger)">(reçu '+FQ(l.rc)+')</b>':'')).join('<br>'),
          FQ(qtot(t)), badge(t)+(t.anom?' '+xb('Écart','d'):''), '<span class="mini">'+esc(h[0]||'')+' · '+esc(h[1]||'')+' · '+esc(h[2]||'')+'</span>',
          xbtn(k==='prep'||k==='rejete'?'Modifier':k==='attente'&&can('TRANSFERT_VALIDATION')?'Valider / rejeter':k==='valide'?'Expédier':k==='encours'?'Réceptionner':k==='recu'?'Clôturer':'Consulter','trOuvrir('+qs(t.n)+')',['encours','attente','valide'].includes(k)?'p':'s',1)]; }),'<span>'+rows.length+' transfert(s)</span>')
     :xnote('Aucun transfert ne correspond aux filtres.','i')); }

xscr('/stocks/transferts','Transferts de stock',['Stocks','Transferts'],'STOCK_GESTION',()=>{
  if(X.trEd && cur() && visible(cur())) return fiche(cur());
  X.trEd=null; return liste();
},{sub:'Entre dépôts et entre sites · préparation, validation Manager, expédition, réception et clôture',acts:()=>X.trEd&&cur()?'':xbtn('Nouveau transfert','trNouveau()','p')});
})();
