/* ══════════════════════════════════════════════════════════════════
   ENTRÉES ET SORTIES DE STOCK : DOCUMENTS (maquette enrichie avec l'application réelle SoftShop)
   Un document = un en-tête (date, dépôt, motif, référence, responsable) + plusieurs lignes (article ou lot,
   quantité, coût unitaire). Statuts : Brouillon → Validé → Annulé. La validation met à jour le stock du
   dépôt, le lot et l'historique des mouvements ; l'annulation d'un document validé remet le stock en l'état.
   Une sortie dont la valeur dépasse le seuil demande l'approbation du responsable. Export PDF et envoi
   par e-mail depuis le document. Les lignes historiques de X.es sont reprises comme documents validés.
   Remplace les listes à une ligne de /stocks/entrees et /stocks/sorties (ext-prod-stock.js).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W_ = window;
const AUJ = '2026-08-14', SEUIL = 500000;
const ko = (t,d) => { toast(t,d||'','err'); };
const nf = v => String(Math.round(v*1000)/1000).replace('.',',');
const fr = d => d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
const fr2iso = d => d.slice(6,10)+'-'+d.slice(3,5)+'-'+d.slice(0,2);
const exo = d => d.date.slice(0,4);   /* année d'exercice = année de la date du document */
const user = () => (ROLES[S.role]||{}).u||'Utilisateur';
const K = {entrees:{pre:'EN',lb:'Entrée',lbs:'Entrées',sg:1,t:'Entrées de stock',motifs:['Retour de production','Régularisation inventaire','Don ou échantillon reçu','Correction de saisie','Autre']},
           sorties:{pre:'SOR',lb:'Sortie',lbs:'Sorties',sg:-1,t:'Sorties de stock',motifs:['Casse','Consommation interne','Échantillon','Démarque','Péremption','Autre']}};
const SORT = k => K[k].sg<0;   /* sortie de stock : réservation en brouillon, contrôle du disponible, approbation */
const nvLib = k => 'Nouvelle '+K[k].lb.toLowerCase();
const siteDe = dep => (DB.depots.find(x=>x.c===dep)||{}).site||'';
const sitesOk = () => W_.SITES ? W_.SITES.autorises() : [...new Set(DB.depots.map(x=>x.site).filter(Boolean))];
const depsSite = s => DB.depots.filter(x=>x.actif!==false&&(!s||x.site===s));
const ST = {B:'Brouillon',V:'Validé',A:'Annulé'}, STB = {Brouillon:'n',Validé:'o',Annulé:'d'};
const LOTDEP = {'Magasin Analakely':'DEP-VENTE','Dépôt Ivato':'DEP-IVATO','Réserve centrale':'DEP-RESERVE'};
const stocke = () => ARTS().filter(a=>a.q!==null);
const lotsDe = (dep,r) => ((X.shop&&X.shop.lt)||[]).filter(l=>l.ref===r&&LOTDEP[l.dep]===dep);

/* ── Données : reprise de X.es en documents validés ── */
X.sd = {docs:{}, sel:{}, f:{}, mail:''};
X.sd.K = K;   /* types de document (préfixe, motifs) : repris par l'import Excel (ext-docs-import.js) */
Object.keys(K).forEach(k=>{ X.es[k]=X.es[k]||[]; X.sd.sel[k]=null; X.sd.f[k]={q:'',st:'*',site:'*',dep:'*'};
  X.sd.docs[k]=X.es[k].map(m=>({n:m[0],date:fr2iso(m[1]),site:siteDe(m[2]),dep:m[2],motif:m[5],ref:m[6]||'',u:m[7],st:ST.V,appr:false,notes:'',lignes:[{r:m[3],lot:'',q:m[4],cu:(artDe(m[3])||{}).cmup||0}]})); });
/* Type du mouvement dans Stocks › Historique des mouvements : « Entrée en stock » pour un document d'entrée */
const mvtType = (k,sens) => k==='entrees' ? (sens>0?'Entrée en stock':'Annulation entrée en stock') : (sens>0?K[k].lb:'Annulation sortie');
/* Entrées déjà validées (données reprises) : leur mouvement figure dans l'historique, à leur date */
(()=>{ if(!X.mvt) return; const cle=m=>m[0].slice(3,5)+m[0].slice(0,2)+m[0].slice(6);
  X.sd.docs.entrees.filter(d=>d.st===ST.V && !X.mvt.some(m=>m[2]===d.n)).forEach(d=>d.lignes.forEach(l=>
    X.mvt.push([d.date.slice(8,10)+'/'+d.date.slice(5,7)+' 08:00', 'Entrée en stock', d.n, d.dep, l.r, l.q, d.u])));
  X.mvt.sort((x,y)=>cle(y).localeCompare(cle(x))); })();
const D = k => X.sd.docs[k], cur = k => D(k).find(d=>d.n===X.sd.sel[k]);
const qtot = d => d.lignes.reduce((s,l)=>s+l.q,0), vtot = d => d.lignes.reduce((s,l)=>s+l.q*l.cu,0);
/* numéro du brouillon : Paramétrage › Numérotation (préfixe, préfixe provisoire, longueur) */
const numSuivant = k => NUMEROT.brouillon(K[k].pre, D(k).map(d=>d.n));
/* ── Brouillon : réservation, pas de mouvement ──
   Une sortie en brouillon RÉSERVE le stock du dépôt (DB.stkDep[r][dépôt].rs, ligne dans Stocks › Réservations) ;
   une entrée en brouillon est comptée en ENTRÉE ATTENDUE (…en). Aucun mouvement de stock n'est fait :
   à la validation, la réservation est libérée et l'entrée ou la sortie réelle est passée (…re, historique). */
const sdep = (r,dep) => { DB.stkDep[r]=DB.stkDep[r]||{}; return DB.stkDep[r][dep]=DB.stkDep[r][dep]||{re:0,en:0,so:0,rs:0}; };
const heure = () => (typeof aujourdhui!=='undefined'?aujourdhui:'14/08/2026')+' '+new Date().toTimeString().slice(0,5);
function liberer(d){ (d.res||[]).forEach(x=>{ const m=sdep(x.r,x.dep); m[x.ch]=Math.max(0,m[x.ch]-x.q); }); d.res=[];
  X.rsv=(X.rsv||[]).filter(x=>x.cle!=='SD:'+d.n); }
function reserver(k,d){ liberer(d); if(d.st!==ST.B) return; const ch=SORT(k)?'rs':'en', ag={};
  d.lignes.forEach(l=>{ if(l.q>0) ag[l.r]=(ag[l.r]||0)+l.q; });
  Object.keys(ag).forEach(r=>{ sdep(r,d.dep)[ch]+=ag[r]; d.res.push({r:r,dep:d.dep,q:ag[r],ch:ch});
    if(ch==='rs') (X.rsv=X.rsv||[]).unshift({id:'RSV-'+d.n,r:r,q:ag[r],dep:d.dep,doc:K[k].lb+' '+d.n+' (brouillon) · '+d.motif,cre:heure(),exp:'À la validation',liv:0,mode:'livre',cle:'SD:'+d.n}); }); }
/* Disponible pour une ligne : réel − réservé, en rendant ce que le document lui-même réserve */
const resPropre = (d,r) => (d.res||[]).filter(x=>x.r===r&&x.dep===d.dep&&x.ch==='rs').reduce((s,x)=>s+x.q,0);
const dispo = (d,l) => { if(l.lot) return (lotsDe(d.dep,l.r).find(x=>x.lot===l.lot)||{q:0}).q; const t=stkLigne(l.r,d.dep); return t.re-t.rs+resPropre(d,l.r); };

/* ── Actions ── */
W_.sdOuvrir = (k,n) => { X.sd.sel[k]=n; render(); };
W_.sdRetour = k => { X.sd.sel[k]=null; render(); };
W_.sdFiltre = (k,f,v) => { const F_=X.sd.f[k]; F_[f]=v; if(f==='site'&&F_.dep!=='*'&&v!=='*'&&siteDe(F_.dep)!==v) F_.dep='*'; render(); };
W_.sdNouveau = k => { const S_=sitesOk(), site=S_.indexOf(DB.site)>=0?DB.site:(S_[0]||''), L=depsSite(site);
  if(!L.length) return ko('Aucun dépôt','Aucun dépôt actif sur le site '+site+'.');
  const dep=L.some(x=>x.c===DB.depot)?DB.depot:L.some(x=>x.c==='DEP-VENTE')?'DEP-VENTE':L[0].c;
  const d=X.sd.creer(k,{site:site,dep:dep}); X.sd.sel[k]=d.n; render(); toast('Document créé',d.n+' · en brouillon'); };
/* Brouillon enregistré (champs o : en-tête et lignes) puis réservé ; repris par l'import Excel des documents (ext-imports.js) */
X.sd.creer = (k,o) => { const d=Object.assign({n:numSuivant(k),date:AUJ,site:'',dep:'',motif:K[k].motifs[0],ref:'',u:user(),st:ST.B,appr:false,notes:'',lignes:[],res:[]},o);
  D(k).unshift(d); reserver(k,d); return d; };
X.sd.lotsDe = lotsDe; X.sd.dispo = dispo;   /* lots du dépôt et disponible d'une ligne : contrôles de l'import Excel */
/* Site et dépôt liés : changer de site reprend le premier dépôt du site si le dépôt choisi n'en fait pas partie */
W_.sdEntete = (k,f,v) => { const d=cur(k); if(!d||d.st!==ST.B) return;
  if(f==='site'){ if(siteDe(d.dep)===v) { d.site=v; return render(); } const L=depsSite(v); if(!L.length) return ko('Aucun dépôt','Aucun dépôt actif sur le site '+v+'.'); d.site=v; f='dep'; v=L[0].c; }
  if(f==='date') VALIDITE.refus(v);
  d[f]=v; if(f==='dep'){ d.site=siteDe(v); d.lignes.forEach(l=>{ l.lot=''; }); } if(f==='dep'||f==='motif') reserver(k,d);
  /* Référence = n° de BC : quantité commandée reprise sur les lignes qui n'en ont pas */
  if(f==='ref') sdMajQc(k,d);
  render(); };
/* Ligne de saisie : état par document {r, lot, q, cu, i = n° de la ligne en modification} */
X.sd.add = X.sd.add || {};
const addDe = d => X.sd.add[d.n] = X.sd.add[d.n] || {};
/* qc : quantité commandée (entrée de stock, facultative) ; champ vide → null, champ masqué → undefined */
const lireQ = () => { const q=document.getElementById('sd-add-q'), c=document.getElementById('sd-add-cu'), qc=document.getElementById('sd-add-qc');
  return {q:xnum(q?q.value:0), cu:Math.max(0,xnum(c?c.value:0)), qc:qc ? (qc.value.trim()==='' ? null : Math.max(0,xnum(qc.value))) : undefined}; };
/* Quantité commandée proposée : quantité origine de l'article dans le BC des Informations générales (d.pieces.BC,
   ext-doc-lieux.js), à défaut dans le BC saisi en « Référence » (DV_API.qOrig) */
const bcDe = d => { const n=String((d.pieces&&d.pieces.BC)||d.ref||'').trim().toUpperCase(); return n && W_.DV_API ? DB.achats.find(x=>x.ty==='BC'&&x.n===n) : null; };
const qcBC = (d,r) => { const bc=bcDe(d); if(!bc) return null;
  const L=(Array.isArray(bc.lignes)?bc.lignes:(typeof lignesDemo==='function'?lignesDemo(bc):[])).filter(l=>l.a===r);
  return L.length ? L.reduce((s,l)=>s+(DV_API.qOrig(bc,l)||0),0) : null; };
/* BC changé (Référence ou Informations générales) : quantité commandée reproposée, sauf valeur saisie à la main */
W_.sdMajQc = (k,d) => { if(k==='entrees' && d) d.lignes.forEach(l=>{ if(!l.qcM) l.qc=qcBC(d,l.r); }); };
/* article ou lot changé : quantité et coût tapés conservés, le coût repart du CMUP et la quantité commandée du BC au changement d'article */
W_.sdAddSet = (k,f,v) => { const d=cur(k); if(!d||d.st!==ST.B) return; const A=addDe(d), s=lireQ(), co=document.getElementById('sd-add-co'); A.q=s.q||1; A.cu=s.cu; A.qc=s.qc; if(co) A.conso=co.value;
  if(f==='r'){ A.r=v; A.lot=''; A.cu=null; A.qc=undefined; } else A.lot=v; render(); };
W_.sdAddPrev = () => { const s=lireQ(), v=document.getElementById('sd-add-v'); if(v) v.value=F(s.q*s.cu); };
W_.sdAddOk = k => { const d=cur(k); if(!d||d.st!==ST.B) return; const A=addDe(d), s=lireQ(), r=(document.getElementById('sd-add-a')||{}).value;
  if(!r) return ko('Article obligatoire','Choisissez l\'article de la ligne.');
  if(!(s.q>0)) return ko('Quantité invalide','La quantité doit être supérieure à 0.');
  const cu=k==='entrees'?s.cu:(artDe(r).cmup||0), co=document.getElementById('sd-add-co'), ln={r:r, lot:A.lot||'', q:s.q, cu:cu}, i=A.i;
  if(co) ln.conso = co.value;
  /* qcM : quantité commandée saisie à la main (différente de la proposition du BC), conservée au changement de BC */
  if(k==='entrees'){ const p=qcBC(d,r); if(s.qc!==undefined){ ln.qc=s.qc; ln.qcM=s.qc!==p; } else if(i==null){ ln.qc=p; ln.qcM=false; } }
  if(i!=null && d.lignes[i]){ const o=d.lignes[i]; if(o.r!==r){ o.lots=null; o.lotNew=null; } Object.assign(o,ln); } else d.lignes.push(ln);
  X.sd.add[d.n]={r:r}; reserver(k,d);
  const l=i!=null?d.lignes[i]:d.lignes[d.lignes.length-1];
  if(SORT(k)&&l.q>dispo(d,l)) toast('Stock insuffisant pour la réservation',artDe(l.r).d+' : '+FQ(dispo(d,l))+' disponible(s) pour '+FQ(l.q)+' · la validation sera refusée','warn');
  render(); const q=document.getElementById('sd-add-q'); if(q){ q.focus(); q.select(); } };
W_.sdLigneEdit = (k,i) => { const d=cur(k), l=d&&d.lignes[i]; if(!l||d.st!==ST.B) return; X.sd.add[d.n]={r:l.r, lot:l.lot||'', q:l.q, cu:l.cu, qc:l.qc==null?null:l.qc, conso:l.conso, i:i}; render(); };
W_.sdAddAnnuler = k => { const d=cur(k); if(!d) return; X.sd.add[d.n]={r:addDe(d).r}; render(); };
W_.sdLigneDel = (k,i) => { const d=cur(k); if(!d||d.st!==ST.B) return; d.lignes.splice(i,1); X.sd.add[d.n]={r:addDe(d).r}; reserver(k,d); render(); };
W_.sdSupprimer = (k,n) => { const d=D(k).find(x=>x.n===n); if(!d||d.st!==ST.B) return ko('Suppression impossible','Seul un document en brouillon peut être supprimé.'); modal('sd-del',k+'|'+n); };
W_.sdSupprimerOk = a => { const [k,n]=a.split('|'), d=D(k).find(x=>x.n===n); if(d) liberer(d); X.sd.docs[k]=D(k).filter(d=>d.n!==n); X.sd.sel[k]=null; closeModal(); render(); toast('Brouillon supprimé',n+(SORT(k)?' · stock réservé libéré':' · entrée attendue retirée')); };
function appliquer(k,d,sens){ const dj=d.date.slice(8,10)+'/'+d.date.slice(5,7)+' '+(new Date().toTimeString().slice(0,5));
  d.lignes.forEach(l=>{ const a=artDe(l.r), q=sens*K[k].sg*l.q; a.q+=q; const m=DB.stkDep[l.r]&&DB.stkDep[l.r][d.dep]; if(m) m.re+=q;
    if(l.lot){ const lt=lotsDe(d.dep,l.r).find(x=>x.lot===l.lot); if(lt) lt.q+=q; }
    X.mvt.unshift([dj,mvtType(k,sens),d.n,d.dep,l.r,q,user()]); }); }
W_.sdValider = k => { const d=cur(k); if(!d||d.st!==ST.B) return;
  if(!can('STOCK_GESTION')) return ko('Droit insuffisant','La validation d\'un document de stock demande le droit de saisie de stock.');
  if(!d.lignes.length) return ko('Aucune ligne','Ajoutez au moins une ligne avant de valider.');
  if(!d.motif) return ko('Motif obligatoire','Choisissez le motif du mouvement.');
  if(SORT(k)&&W_.collabChamp&&!d.collab) return ko('Consommateur obligatoire','Choisissez le consommateur qui reçoit ou emporte les articles.');
  if(SORT(k)&&W_.collabChamp&&!collabInfo(d.collab).svc) return ko('Service obligatoire','Le consommateur « '+d.collab+' » n\'a pas de service : renseignez-le dans Paramétrage › Consommateurs.');
  if(X.refObl&&!d.ref.trim()) return ko('Référence obligatoire','Le paramétrage impose une référence sur les entrées et sorties.');
  if(d.date>AUJ) return ko('Date impossible','Le document ne peut pas être daté dans le futur.');
  if(VALIDITE.refus(d.date)) return;   /* antidatage : Paramétrage › Validité */
  if(SORT(k)){ for(const l of d.lignes){ const t=dispo(d,l); if(l.q>t) return ko('Stock insuffisant',artDe(l.r).d+(l.lot?' · lot '+l.lot:'')+' : '+FQ(t)+' disponible(s) pour '+FQ(l.q)+' demandé(s).'); }
    if(vtot(d)>=SEUIL&&!d.appr) return ko('Approbation du responsable requise','La valeur de la sortie ('+F(vtot(d))+' Ar) dépasse '+F(SEUIL)+' Ar : cochez l\'approbation du responsable.'); }
  liberer(d); appliquer(k,d,1); X.es[k].unshift([d.n,fr(d.date),d.dep,d.lignes[0].r,qtot(d),d.motif,d.ref,d.u]); d.st=ST.V; render();
  toast('Document validé',d.n+' · '+d.lignes.length+' ligne(s) · '+(k==='entrees'?'entrée attendue transformée en entrée réelle : stock augmenté':'réservation levée, sortie réelle : stock diminué')+' de '+FQ(qtot(d))); };
W_.sdAnnuler = k => { const d=cur(k); if(!d||d.st!==ST.V) return; modal('sd-ann',k); };
W_.sdAnnulerOk = k => { const d=cur(k); appliquer(k,d,-1); d.st=ST.A; closeModal(); render(); toast('Document annulé',d.n+' · stock remis en l\'état par un mouvement d\'annulation'); };
W_.sdPdf = k => { const d=cur(k); toast('Export PDF',d.n+' · document exporté'+(d.st===ST.B?' (mention « brouillon »)':'')); };
W_.sdMail = () => { const v=mb().querySelector('[data-k=sdm]').value.trim(); if(!/^\S+@\S+\.\S+$/.test(v)) return ko('Adresse invalide','Saisissez une adresse e-mail valide.'); X.sd.mail=v; closeModal(); toast('E-mail envoyé','Document transmis à '+v); };

xmodal('sd-del',a=>({s:'m',t:'Supprimer le brouillon '+a.split('|')[1]+' ?',b:'<p>Ce brouillon sera supprimé définitivement. Seuls les documents en brouillon peuvent l\'être.</p>',f:'<button class="b b-s" onclick="closeModal()">Retour</button> <button class="b b-d" onclick="sdSupprimerOk(\''+a+'\')">Supprimer</button>'}));
xmodal('sd-ann',k=>({s:'m',t:'Annuler le document '+cur(k).n+' ?',b:'<p>Le stock sera remis en l\'état par des mouvements d\'annulation. Le document reste consultable avec le statut « Annulé ». Cette action est définitive.</p>',f:'<button class="b b-s" onclick="closeModal()">Retour</button> <button class="b b-d" onclick="sdAnnulerOk(\''+k+'\')">Annuler le document</button>'}));
xmodal('sd-mail',()=>({s:'m',t:'Envoyer le document par e-mail',b:'<div class="f"><label>Adresse e-mail <span class="req">*</span></label><input data-k="sdm" value="'+esc(X.sd.mail)+'" placeholder="destinataire@exemple.mg"></div>',f:'<button class="b b-s" onclick="closeModal()">Annuler</button> <button class="b b-p" onclick="sdMail()">Envoyer</button>'}));

/* ── Écrans ── */
const stBg = s => xb(s,STB[s]);
const so = (opts,cur,ev,w) => xsel(opts,cur,ev,w);
const colLib = n => W_.collabLibelle ? collabLibelle(n) : n||'';
const colCell = n => n ? esc(colLib(n))+(W_.collabInfo&&collabInfo(n).type?'<div class="mini">'+esc(collabInfo(n).type)+'</div>':'') : '<span class="mini">—</span>';
function liste(k){ const F_=X.sd.f[k], all=D(k), sel=all.filter(d=>(F_.st==='*'||d.st===F_.st)&&(F_.site==='*'||(d.site||siteDe(d.dep))===F_.site)&&(F_.dep==='*'||d.dep===F_.dep)&&(!F_.q||sansAccent((d.n+' '+d.motif+' '+d.ref+' '+colLib(d.collab)).toLowerCase()).indexOf(sansAccent(F_.q.toLowerCase()))>=0));
  const tabs=[['*','Tous']].concat(Object.keys(ST).map(x=>[ST[x],ST[x]]));
  const val=all.filter(d=>d.st===ST.V).reduce((s,d)=>s+vtot(d),0);
  return '<div class="tabsl">'+tabs.map(t=>'<button class="tabl'+(F_.st===t[0]?' on':'')+'" onclick="sdFiltre(\''+k+'\',\'st\',\''+t[0]+'\')">'+t[1]+' <span class="mini">'+(t[0]==='*'?all.length:all.filter(d=>d.st===t[0]).length)+'</span></button>').join('')+'</div>'
   +'<div class="filters"><div class="f"><label>Recherche</label><input value="'+esc(F_.q)+'" placeholder="'+(SORT(k)?'N°, motif, référence, collaborateur':'N°, motif ou référence')+'" onchange="sdFiltre(\''+k+'\',\'q\',this.value)" style="width:220px"></div>'
   +'<div class="f"><label>Site</label>'+so([['*','Tous les sites']].concat(sitesOk().map(s=>[s,s])),F_.site,"sdFiltre('"+k+"','site',this.value)",'170px')+'</div>'
   +'<div class="f"><label>Dépôt</label>'+so([['*','Tous les dépôts']].concat(DB.depots.filter(d=>F_.site==='*'||d.site===F_.site).map(d=>[d.c,d.c+' · '+d.n])),F_.dep,"sdFiltre('"+k+"','dep',this.value)",'210px')+'</div></div>'
   +xgrid(xkpi('Documents',all.length,'','tous statuts')+xkpi('En brouillon',all.filter(d=>d.st===ST.B).length,'','à valider')+xkpi('Validés',all.filter(d=>d.st===ST.V).length,'','stock mis à jour')+xkpi('Valeur validée',F(val),'Ar','au coût unitaire'))
   +'<div style="height:16px"></div>'
   /* sorties : code, nom et type du consommateur */
   +(sel.length?xtable(['N°','Date','Site','Dépôt'].concat(SORT(k)?['Collaborateur']:[],['Motif','Référence','>Lignes','>Quantité','>Valeur','Statut','Utilisateur','']),sel.map(d=>['<span class="mono">'+d.n+'</span>',fr(d.date),esc(d.site||siteDe(d.dep)||'—'),d.dep].concat(SORT(k)?[colCell(d.collab)]:[],[esc(d.motif),esc(d.ref||'—'),d.lignes.length,FQ(qtot(d)),F(vtot(d)),stBg(d.st),esc(d.u),
     '<div style="display:flex;gap:6px;white-space:nowrap"><button class="b b-s b-sm" onclick="sdOuvrir(\''+k+'\',\''+d.n+'\')">'+(d.st===ST.B?'Modifier':'Ouvrir')+'</button>'+(d.st===ST.B?' <button class="b b-s b-sm" onclick="sdSupprimer(\''+k+'\',\''+d.n+'\')">Supprimer</button>':'')+'</div>'])),'<span>'+sel.length+' document(s)</span>'):xnote('Aucun document ne correspond aux filtres.','i')); }

/* En-tête : date, site, dépôt, motif, référence ; en sortie, consommateur avec son type et son service */
function entete(k,d,ed){ const ev=f=>'sdEntete(\''+k+'\',\''+f+'\',this.value)', fi=(lb,h,req)=>'<div class="f"><label>'+lb+(req?' <span class="req">*</span>':'')+'</label>'+h+'</div>';
  const ro=v=>'<input value="'+esc(v)+'" readonly>', ip=(f,ph)=>'<input value="'+esc(d[f]||'')+'" '+(ed?'onchange="'+ev(f)+'"'+(ph?' placeholder="'+ph+'"':''):'readonly')+'>';
  const site=d.site||siteDe(d.dep), Ss=sitesOk();
  const date=fi('Date','<input type="date" value="'+d.date+'" min="'+VALIDITE.min()+'" max="'+AUJ+'" '+(ed?'onchange="'+ev('date')+'"':'readonly')+'>',1),
    fSite=fi('Site',ed?so((Ss.indexOf(site)<0?[site]:[]).concat(Ss).map(s=>[s,s]),site,ev('site'),'100%'):ro(site||'—'),1),
    fDep=fi('Dépôt',ed?so(depsSite(site).map(x=>[x.c,x.c+' · '+x.n]),d.dep,ev('dep'),'100%'):ro(d.dep),1),
    fMot=fi('Motif',ed?so(K[k].motifs,d.motif,ev('motif'),'100%'):ro(d.motif),1),
    fRef=fi('Référence',ip('ref','Bon, constat, ordre de fabrication…'),X.refObl),
    fResp=fi('Responsable',ro(d.u)),
    /* Sortie et document interne : consommateur obligatoire (Paramétrage › Consommateurs) ; un externe se crée depuis le document.
       Son type et son service sont repris de sa fiche, en lecture seule. */
    ci=W_.collabInfo?collabInfo(d.collab||''):{type:'',svc:''},
    fCol=SORT(k)&&W_.collabChamp?collabChamp('Consommateur',null,d.collab||'',ev('collab'),ed,{externe:true,saisie:true,req:1,hint:'Personne qui reçoit ou emporte les articles'})
      +fi('Type de consommateur',ro(ci.type))+fi('Service',ro(ci.svc),1):'';
  const row=(c,cl,mt,st)=>'<div class="frow '+cl+'" style="'+(st||'')+'align-items:'+(mt?'start;margin-top:10px':'end')+'">'+c+'</div>';
  /* Notes : pleine largeur, après l'approbation du responsable (notesHtml, dans detail) */
  /* N° de pièce (Paramétrage › Numérotation) en tête de la seconde ligne, avec le responsable : la ligne du haut garde ses 5 champs */
  const fNo=NUMEROT.champ(d.n,ed);
  return row(date+fSite+fDep+fMot+fRef,'fr4',0,'grid-template-columns:repeat(5,1fr);')+(fCol?row(fNo+fResp+fCol,'fr4',1,'grid-template-columns:repeat(5,1fr);'):row(fNo+fResp,'fr4',1));
}
const chV = c => !!(W_.DV_API && DV_API.voir('stock', c));   /* champ facultatif affiché dans les lignes (⚙ Champs affichés) */
const qcV = k => k==='entrees' && chV('qcde');   /* « Quantité commandée » : entrées de stock seulement */
W_.sdLigneConso = (k,i,v) => { const d=cur(k), l=d&&d.lignes[i]; if(!l||d.st!==ST.B) return; l.conso=v; render(); };
const notesHtml = (k,d,ed) => '<div class="f" style="margin-top:10px"><label>Notes <span class="mini" style="font-weight:400">(facultatif)</span></label><input value="'+esc(d.notes||'')+'" '+(ed?'onchange="sdEntete(\''+k+'\',\'notes\',this.value)"':'readonly')+'></div>';

function detail(k){ const d=cur(k), ed=d.st===ST.B, v=vtot(d), besoin=SORT(k)&&v>=SEUIL;
  return '<div style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap">'+xbtn('← '+K[k].lbs,"sdRetour('"+k+"')",'s')
    /* Informations générales (fenêtre commune aux pièces de vente, d'achat et de stock : ext-doc-lieux.js) : premier bouton d'action */
    +xbtn('Informations générales',"docInfos('"+k+"','"+d.n+"')",'s')
    +(ed?xbtn('Valider le document',"sdValider('"+k+"')",'p')+xbtn('Supprimer',"sdSupprimer('"+k+"','"+d.n+"')",'s'):'')+(d.st===ST.V?xbtn('Annuler le document',"sdAnnuler('"+k+"')",'s'):'')
    +xbtn('Exporter en PDF',"sdPdf('"+k+"')",'s')+xbtn('Envoyer par e-mail',"modal('sd-mail')",'s')+'</div>'
   +(ed?xnote(SORT(k)?'<b>Brouillon</b> : les quantités sont <b>réservées</b> dans le stock du dépôt (Stocks › Réservations), sans sortie. La sortie réelle est passée à la validation.'
        :'<b>Brouillon</b> : les quantités sont comptées en <b>entrées attendues</b> du dépôt, sans entrée en stock. L\'entrée réelle est passée à la validation.','i'):xnote(d.st===ST.V?'Document validé : le stock a été mis à jour. Il n\'est plus modifiable ; seule l\'annulation est possible.':'Document annulé : le stock a été remis en l\'état. Il reste consultable.','i'))
   +xgrid(xcard(K[k].lb+' de stock'+' · <span class="mono">'+d.n+'</span> '+stBg(d.st),entete(k,d,ed)
     +(SORT(k)?'<div style="margin-top:10px"><label class="perm"><input type="checkbox" '+(d.appr?'checked':'')+' '+(ed?'onchange="sdEntete(\''+k+'\',\'appr\',this.checked)"':'disabled')+'> <span>Approbation du responsable'+(besoin?' <b style="color:var(--danger)">requise</b>':'')+'</span></label><div class="mini">Obligatoire pour une sortie dont la valeur atteint '+F(SEUIL)+' Ar.</div></div>':'')+notesHtml(k,d,ed),'c12'))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Lignes du document',
     (ed?saisieBar(k,d):'')
     /* champs facultatifs (⚙ Champs affichés, domaine « stock ») : Réf. secondaire, Dépôt, Emplacement, Consommateur, Service */
     +(d.lignes.length?xtable(['Article'].concat(chV('ref2')?['Réf. secondaire']:[],chV('dep')?['Dépôt']:[],chV('emp')?['Emplacement']:[],chV('conso')?['Consommateur']:[],chV('svc')?['Service']:[],
         chV('lot')?['Lot / série']:[],['>Disponible','>Quantité'],qcV(k)?['>Quantité commandée']:[],['>Coût unitaire','>Valeur','Année d\'exercice','']),d.lignes.map((l,i)=>[
         '<b>'+esc(artDe(l.r).d)+'</b><br><span class="mini">'+l.r+'</span>'].concat(
         chV('ref2')?['<span class="mono mini">'+esc(DV_API.ref2De(l.r)||'—')+'</span>']:[],
         chV('dep')?['<span class="mono mini">'+esc(d.dep)+'</span>']:[],
         chV('emp')?['<span class="mono mini">'+esc(l.emp||'—')+'</span>']:[],
         chV('conso')?[ed&&W_.DV_API?DV_API.consoSel('',l.conso||'',"sdLigneConso('"+k+"',"+i+",this.value)"):esc(W_.collabLibelle?collabLibelle(l.conso)||'—':l.conso||'—')]:[],
         chV('svc')?['<span class="mini">'+esc((W_.DV_API&&DV_API.consoSvc(l.conso))||'—')+'</span>']:[],
         chV('lot')?[W_.lotsLigneHtml?lotsLigneHtml(d,i):(l.lot?'<span class="mono mini">'+esc(l.lot)+'</span>':'<span class="mini">Article</span>')]:[],[
         FQ(dispo(d,l)),FQ(l.q)],qcV(k)?['<span style="white-space:nowrap">'+DV_API.qEcart(l.qc,l.q)+'</span>']:[],[F(l.cu),F(l.q*l.cu),'<span style="display:block;background:#eef0f3;color:#6b7280;padding:4px 10px;border-radius:6px;text-align:center">'+exo(d)+'</span>',
         ed?'<div style="display:flex;gap:6px;white-space:nowrap">'+xbtn(addDe(d).i===i?'En modification':'Modifier',"sdLigneEdit('"+k+"',"+i+")",'s',1)+xbtn('Retirer',"sdLigneDel('"+k+"',"+i+")",'s',1)+'</div>':''])),
       '<span>'+d.lignes.length+' ligne(s)</span><span>Quantité totale <b>'+FQ(qtot(d))+'</b></span><span>Valeur totale <b>'+F(v)+' Ar</b></span>')
     :'<div class="empty" style="padding:22px"><h4>Aucune ligne</h4><p>'+(ed?'Choisissez l\'article, saisissez la quantité puis « Ajouter » (ou Entrée).':'Aucun article sur ce document.')+'</p></div>'),'c12',W_.DV_API?DV_API.btnChamps('stock'):''));
}
/* ── Saisie des lignes comme sur les pièces de vente : une ligne de saisie au-dessus du tableau
   (article, lot, disponible, quantité, coût, valeur) ; « Ajouter » ou Entrée ajoute la ligne, « Modifier » la recharge ici. ── */
function saisieBar(k,d){ const A=addDe(d), arts=stocke(), r=A.r||(arts[0]||{}).r, a=artDe(r)||{}, lots=lotsDe(d.dep,r);
  const l={r:r, lot:A.lot||''}, dp=dispo(d,l), q=A.q!=null?A.q:1, cu=A.cu!=null&&k==='entrees'?A.cu:(a.cmup||0), qc=A.qc!==undefined?A.qc:qcBC(d,r);
  const kd='onkeydown="if(event.key===\'Enter\'){event.preventDefault();sdAddOk(\''+k+'\');}"', gris='background:var(--neutral-100);color:var(--neutral-600)';
  const f=(w,lab,h)=>'<div class="f" style="'+w+'"><label>'+lab+'</label>'+h+'</div>';
  return (A.i!=null?'<div class="note note-w" style="margin:0 0 8px"><div><b>Modification de la ligne '+(A.i+1)+'</b> : changez les champs puis « Enregistrer ».</div></div>':'')
    +'<div class="sd-saisie" style="display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end;margin-bottom:10px">'
    +'<style>.sd-saisie .f{margin:0}.sd-saisie label{white-space:nowrap;font-size:12.5px}.sd-saisie input,.sd-saisie select{min-width:0;width:100%;font-size:13px;padding-left:8px;padding-right:8px}</style>'
    +f('flex:1 1 240px;min-width:200px','Article','<select id="sd-add-a" onchange="sdAddSet(\''+k+'\',\'r\',this.value)">'+arts.map(x=>'<option value="'+esc(x.r)+'"'+(x.r===r?' selected':'')+'>'+esc(x.r+' — '+x.d)+'</option>').join('')+'</select>')
    +(chV('dep')?f('width:110px','Dépôt','<input value="'+esc(d.dep)+'" disabled style="'+gris+'" title="Dépôt du document (en-tête)">'):'')
    +(chV('conso')?f('width:170px','Consommateur',DV_API.consoSel('sd-add-co', A.conso!=null?A.conso:(SORT(k)?d.collab||'':''), "dvSaisieConso('sd',this.value)")):'')
    +(chV('svc')?f('width:130px','Service','<input id="sd-add-svc" value="'+esc(DV_API.consoSvc(A.conso!=null?A.conso:(SORT(k)?d.collab:''))||'—')+'" disabled style="'+gris+'">'):'')
    +(lots.length?f('width:200px','Lot','<select id="sd-add-l" onchange="sdAddSet(\''+k+'\',\'lot\',this.value)"><option value="">Article (sans lot)</option>'+lots.map(x=>'<option value="'+esc(x.lot)+'"'+(x.lot===l.lot?' selected':'')+'>'+esc(x.lot+' · DLC '+x.dlc)+'</option>').join('')+'</select>'):'')
    +f('width:96px','Disponible','<input class="num" value="'+FQ(dp)+'" disabled style="'+gris+'">')
    +f('width:84px','Quantité','<input id="sd-add-q" class="num" value="'+nf(q)+'" oninput="sdAddPrev()" '+kd+'>')
    +(qcV(k)?f('width:130px','Quantité commandée','<input id="sd-add-qc" class="num" value="'+(qc==null?'':nf(qc))+'"'+(bcDe(d)?' title="Quantité de l\'article dans '+esc(bcDe(d).n)+' ; modifiable"':'')+' '+kd+'>'):'')
    +f('width:112px','Coût unitaire',k==='entrees'?'<input id="sd-add-cu" class="num" value="'+nf(cu)+'" oninput="sdAddPrev()" '+kd+'>':'<input id="sd-add-cu" class="num" value="'+nf(cu)+'" disabled style="'+gris+'" title="Coût moyen pondéré de l\'article">')
    +f('width:120px','Valeur','<input id="sd-add-v" class="num" value="'+F(q*cu)+'" disabled style="'+gris+'">')
    +'<div style="display:flex;gap:6px;margin-left:auto">'+(A.i!=null?'<button class="b b-s" onclick="sdAddAnnuler(\''+k+'\')" title="Annuler la modification">✕</button><button class="b b-p" onclick="sdAddOk(\''+k+'\')">Enregistrer</button>'
      :'<button class="b b-p" onclick="sdAddOk(\''+k+'\')">Ajouter</button>')+'</div></div>'; }

Object.keys(K).forEach(k=>{
  xscr('/stocks/'+k,K[k].t,['Stocks',K[k].lbs],'STOCK_GESTION',()=>X.sd.sel[k]&&cur(k)?detail(k):liste(k),
    {sub:K[k].lbs+' par document : plusieurs lignes, lots, validation, annulation, export PDF et e-mail',acts:()=>X.sd.sel[k]&&cur(k)?'':xbtn(nvLib(k),"sdNouveau('"+k+"')",'p')});
});
})();
