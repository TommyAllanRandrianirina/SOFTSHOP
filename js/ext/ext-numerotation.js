/* ══════════════════════════════════════════════════════════════════
   NUMÉROTATION DES PIÈCES (Paramétrage › Numérotation)
   Registre unique des numéros de tous les documents : préfixe, préfixe provisoire, longueur du compteur.
   Format : PRÉFIXE-EXERCICE-COMPTEUR (ex. FV-2026-000143), compteur = plus grand numéro existant + 1.
   Ventes, achats et documents de stock (entrées, sorties, transferts, campagnes d'inventaire, réévaluations) :
   - documents de stock : le brouillon est numéroté par NUMEROT.brouillon (préfixe et longueur du paramétrage),
     champ « N° de pièce » de l'en-tête : NUMEROT.champ ;
   - « Numéro de pièce automatique » activé : un brouillon reçoit un numéro provisoire si un préfixe
     provisoire est défini, et son numéro définitif à la validation (pas de trou dans la série définitive) ;
   - désactivé : le numéro définitif est saisi à la validation (proposition, contrôle d'unicité).
   Chargé juste après ext-core.js : les modules appellent window.NUMEROT (NUM est déjà le parseur de nombres).
   Les validations sont enveloppées au DOMContentLoaded, donc après toutes les autres extensions.
   Réglages conservés dans localStorage['softshop.numerotation.v1'].
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, KEY = 'softshop.numerotation.v1', AN = DATE_SYS.annee;
/* val : groupe validé avec brouillon (numéro provisoire / saisie manuelle possibles) */
const GR = [
  {id:'ventes', lb:'Ventes', val:1, types:[['DV','Devis',6],['BCV','Commande client',6],['BLV','Bon de livraison',6],['FV','Facture',6],['FRV','Facture de retour',6],['AV','Facture d\'avoir',6]]},
  {id:'achats', lb:'Achats', val:1, types:[['DA','Demande d\'achat',6],['BC','Bon de commande',6],['BRC','Réception',6],['BRF','Bon de retour',6],['FA','Facture d\'achat',6]]},
  /* documents de stock : même fonctionnement que les ventes et les achats (provisoire, automatique ou saisi à la validation) */
  {id:'stock',  lb:'Documents de stock', val:1, types:[['EN','Entrées',4],['SOR','Sorties',4],['TR','Transfert',4],['INV','Campagne d\'inventaire',3],['REV','Réévaluation',4]]},
  {id:'regl',   lb:'Règlements', types:[['ENC','Encaissement',6],['DEC','Décaissement',6]]}
];
const BASE = {ENC:890, DEC:120};   /* derniers numéros des données reprises (ext-reglements) */
const TY = {}; GR.forEach(g=>g.types.forEach(t=>{ TY[t[0]] = {g:g, lb:t[1], lg:t[2]}; }));

/* ── Réglages ── */
const gDefaut = () => ({ventes:{auto:true}, achats:{auto:true}, stock:{auto:true, bonAuto:false, be:'BE000001', bs:'BS000001'}});
const C = {g:gDefaut(), t:{}};
Object.keys(TY).forEach(c=>{ C.t[c] = {pre:c, prov:'', lg:TY[c].lg}; });
try { const s = JSON.parse(STOCKAGE.getItem(KEY)||'null');
  if(s){ Object.keys(s.g||{}).forEach(k=>{ if(C.g[k]) Object.assign(C.g[k], s.g[k]); });
         Object.keys(s.t||{}).forEach(k=>{ if(C.t[k]) Object.assign(C.t[k], s.t[k]); }); } } catch(e){ /* réglages illisibles : valeurs par défaut */ }
const sauver = () => { try { STOCKAGE.setItem(KEY, JSON.stringify(C)); } catch(e){ /* stockage indisponible : réglages de la session seulement */ } };

/* ── Calcul des numéros ── */
const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const pad = (n,l) => String(n).padStart(l,'0');
const sd = k => (X.sd && X.sd.docs && X.sd.docs[k]) || [];
/* Numéros existants d'un type : toutes les sources de la maquette (les préfixes distinguent les types) */
function existants(c){ try {
  const g = TY[c].g.id;
  if(g==='ventes' || g==='achats') return DB.docs.concat(DB.achats||[]).map(x=>x.n);
  if(c==='EN') return sd('entrees').map(d=>d.n);
  if(c==='SOR') return sd('sorties').map(d=>d.n);
  if(c==='TR') return (X.tr||[]).map(t=>t.n);
  if(c==='INV') return ((X.inv&&X.inv.list)||[]).map(x=>x.id);
  if(c==='REV') return (X.rev||[]).map(x=>x.n);
  return (DB.reglements||[]).map(r=>r.ref);
} catch(e){ return []; } }
const maxDe = (pre, nums, base) => { const re = new RegExp('^'+reEsc(pre)+'-'+AN+'-(\\d+)$');
  return (nums||[]).reduce((m,n)=>{ const x=re.exec(n||''); return x ? Math.max(m,+x[1]) : m; }, base||0); };
const tc = c => C.t[c] || {pre:c, prov:'', lg:6};
/* Numéro définitif suivant */
const def = (c, nums) => { const t=tc(c); return t.pre+'-'+AN+'-'+pad(maxDe(t.pre, nums||existants(c), BASE[c])+1, t.lg); };
/* Numéro d'un nouveau brouillon : provisoire si un préfixe provisoire est défini */
const brouillon = (c, nums) => { const t=tc(c); if(!t.prov || !TY[c] || !TY[c].g.val) return def(c, nums);
  return t.prov+'-'+AN+'-'+pad(maxDe(t.prov, nums||existants(c))+1, t.lg); };
const estProv = (c, n) => { const t=tc(c); return !!t.prov && new RegExp('^'+reEsc(t.prov)+'-'+AN+'-\\d+$').test(n||''); };
const incr = s => /\d/.test(s) ? s.replace(/(\d+)(?!.*\d)/, m=>pad(+m+1, m.length)) : s+'1';
/* Champ « N° de pièce » de l'en-tête (présentation des pièces de vente et d'achat) : lecture seule,
   provisoire tant que la pièce est en brouillon, définitif ensuite */
const champ = (n, brou) => '<div class="f"><label>N° de pièce</label><input value="'+esc(n)+'" readonly><span class="hint">'+(brou?'Numéro provisoire':'Numéro définitif')+'</span></div>';
W.NUMEROT = {def:def, brouillon:brouillon, estProv:estProv, cfg:C, AN:AN, incr:incr, champ:champ};

/* ── Renommage d'un brouillon (avant validation) : liens, route, saisie en cours, réservations ── */
function route(a,b){ if(S.route==='/document/'+a){ S.route='/document/'+b; try { history.replaceState(null,'','#'+S.route); } catch(e){} } }
function renPiece(d,a,b){ if(a===b) return; d.n=b;
  DB.docs.concat(DB.achats||[]).forEach(x=>{ if(Array.isArray(x.liens)) x.liens=x.liens.map(v=>v===a?b:v); if(x.source===a) x.source=b; });
  ['dvEdit','acEdit'].forEach(e=>{ if(X[e] && X[e].n===a) X[e].n=b; }); route(a,b); }
function renStock(k,d,a,b){ if(a===b) return; d.n=b; if(X.sd.sel[k]===a) X.sd.sel[k]=b;
  if(X.sd.add && X.sd.add[a]){ X.sd.add[b]=X.sd.add[a]; delete X.sd.add[a]; }
  renRsv('SD:',a,b); }
/* réservations de stock attachées à la pièce (clé « SD:n° » ou « TR:n° ») */
const renRsv = (p,a,b) => (X.rsv||[]).forEach(r=>{ if(r.cle===p+a){ r.cle=p+b; r.id='RSV-'+b; r.doc=String(r.doc).replace(a,b); } });

/* ── Saisie manuelle du numéro (numérotation automatique désactivée) ── */
const PEND = {};
xmodal('num-man', () => { const p=PEND.p; if(!p) return {s:'m', t:'Numéro de pièce', b:''};
  return {s:'m', t:'Numéro de la pièce '+p.n, b:'<p>La numérotation automatique est désactivée pour « '+esc(TY[p.c].g.lb)+' » : saisissez le numéro définitif de la pièce.</p>'
    +'<div class="f"><label for="num-man">Numéro définitif <span class="req">*</span></label><input id="num-man" value="'+esc(p.prop)+'" onkeydown="if(event.key===\'Enter\')numManOk()"><span class="hint">Proposition : prochain numéro de la série '+esc(tc(p.c).pre)+'</span></div>',
    f:xpied('numManOk()','Valider la pièce')}; });
W.numManOk = () => { const p=PEND.p, el=document.getElementById('num-man'), v=(el?el.value:'').trim(); if(!p) return closeModal();
  if(!v) return toast('Numéro requis','Saisissez le numéro de la pièce','err');
  if(!/^[A-Za-z0-9][A-Za-z0-9\-\/_.]{0,29}$/.test(v)) return toast('Numéro invalide','Lettres, chiffres et - / _ . uniquement (30 caractères au plus)','err');
  if(v!==p.n && p.nums().includes(v)) return toast('Numéro déjà utilisé', v+' existe déjà','err');
  p.d._numMan=v; PEND.p=null; closeModal(); p.relance(); };

/* Numéro à donner à la validation : null = rien à faire, false = saisie manuelle ouverte */
/* n : numéro actuel de la pièce (d.n par défaut ; d.id pour une campagne d'inventaire) */
function cible(d, c, nums, relance, n){ n=n||d.n;
  const g=TY[c]&&TY[c].g; if(!g || !g.val || d.numDef) return null;
  if(C.g[g.id].auto) return estProv(c, n) ? def(c, nums()) : null;
  if(d._numMan) return d._numMan;
  PEND.p={d:d, c:c, n:n, prop:estProv(c,n)?def(c,nums()):n, nums:nums, relance:relance}; modal('num-man'); return false;
}

/* ── Enveloppe des validations (après toutes les extensions) ── */
const ALIAS = {};   /* n° définitif essayé → n° du brouillon (une fenêtre de lots a pu être ouverte avec le premier) */
function envPiece(fn){ const o=W[fn]; if(typeof o!=='function') return;
  W[fn] = function(n){ const tout=()=>DB.docs.concat(DB.achats||[]), de=x=>tout().find(d=>d.n===x);
    if(!de(n) && ALIAS[n] && de(ALIAS[n])) n=ALIAS[n];
    const d=de(n); if(!d || d.e!==1) return o.apply(this, arguments);
    const T=cible(d, d.ty, ()=>tout().filter(x=>x!==d).map(x=>x.n), ()=>W[fn](n));
    if(T===false) return; if(!T || T===n){ const r=o.call(this, n); if(d.e!==1){ d.numDef=true; delete d._numMan; } return r; }
    renPiece(d, n, T); const r=o.call(this, T);
    if(d.e===1){ renPiece(d, T, n); ALIAS[T]=n; render(); }
    else { d.numDef=true; delete d._numMan; toast('Numéro définitif attribué', n+' → '+T, 'ok'); }
    return r; }; }
const SK = {entrees:'EN', sorties:'SOR'};
function envStock(){ const o=W.sdValider; if(typeof o!=='function') return;
  W.sdValider = function(k){ const d=sd(k).find(x=>x.n===X.sd.sel[k]); if(!d || d.st!=='Brouillon' || !SK[k]) return o.apply(this, arguments);
    const n=d.n, T=cible(d, SK[k], ()=>sd(k).filter(x=>x!==d).map(x=>x.n), ()=>{ X.sd.sel[k]=d.n; W.sdValider(k); });
    if(T===false) return; if(T) renStock(k, d, n, T);
    const r=o.call(this, k);
    if(d.st==='Brouillon'){ if(T){ renStock(k, d, T, n); render(); } return r; }
    d.numDef=true; delete d._numMan;
    if(T && T!==n) toast('Numérotation', n+' → '+T, 'ok');
    return r; }; }
/* Transferts, campagnes d'inventaire et réévaluations : même règle que les entrées / sorties.
   fn : validation qui rend le numéro définitif ; cur : pièce ouverte ; cle : champ du numéro ; brou : pièce encore en brouillon ;
   sel : numéro de la pièce ouverte (écran) ; rsv : préfixe des réservations liées à la pièce */
const DOCS = {
  TR:  {fn:'trValider',  liste:()=>X.tr||[], cle:'n', cur:()=>(X.tr||[]).find(t=>t.n===X.trEd), brou:t=>t.st===0, sel:v=>{ X.trEd=v; }, rsv:'TR:'},
  INV: {fn:'invValider', liste:()=>(X.inv&&X.inv.list)||[], cle:'id', cur:()=>((X.inv&&X.inv.list)||[]).find(c=>c.id===X.inv.sel), brou:c=>c.st!=='Validée'&&c.st!=='Annulée', sel:v=>{ X.inv.sel=v; }},
  REV: {fn:'revValider', liste:()=>X.rev||[], cle:'n', cur:()=>(X.rev||[]).find(x=>x.n===X.revEd), brou:x=>!x.st, sel:v=>{ X.revEd=v; }}
};
function envDoc(c){ const o=DOCS[c], f=W[o.fn]; if(typeof f!=='function') return;
  const ren = (d,a,b) => { if(a===b) return; d[o.cle]=b; o.sel(b); if(o.rsv) renRsv(o.rsv,a,b); };
  W[o.fn] = function(){ const d=o.cur(), args=arguments; if(!d || !o.brou(d)) return f.apply(this, args);
    const n=d[o.cle], T=cible(d, c, ()=>o.liste().filter(x=>x!==d).map(x=>x[o.cle]), ()=>{ o.sel(d[o.cle]); W[o.fn].apply(null, args); }, n);
    if(T===false) return; if(T) ren(d, n, T);
    const r=f.apply(this, args);
    if(o.brou(d)){ if(T){ ren(d, T, n); render(); } return r; }
    d.numDef=true; delete d._numMan;
    if(T && T!==n) toast('Numérotation', n+' → '+T, 'ok');
    return r; }; }
document.addEventListener('DOMContentLoaded', () => { envPiece('docvValider'); envPiece('achatValider'); envStock(); Object.keys(DOCS).forEach(envDoc); });

/* ── Écran Paramétrage › Numérotation (présentation de la capture : interrupteurs + préfixes) ── */
const st = document.createElement('style');
st.textContent = '.nsw{position:relative;display:inline-block;width:34px;height:18px;vertical-align:middle;cursor:pointer}.nsw input{position:absolute;opacity:0;width:0;height:0}'
  +'.nsw i{position:absolute;inset:0;background:var(--line,#ccc);border-radius:18px;transition:.15s}.nsw i:before{content:"";position:absolute;width:14px;height:14px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}'
  +'.nsw input:checked+i{background:var(--accent,#2f6fed)}.nsw input:checked+i:before{transform:translateX(16px)}.nsw input:focus-visible+i{outline:2px solid var(--accent,#2f6fed);outline-offset:2px}'
  +'.numf{display:grid;grid-template-columns:230px 200px;gap:8px 16px;align-items:center;margin-bottom:12px}.numf label{font-size:12.5px;color:var(--ink-2)}.numf input{width:100%}';
document.head.appendChild(st);
const sw = W.xsw = (on, fn, lb) => '<label class="nsw" title="'+esc(lb)+'"><input type="checkbox" aria-label="'+esc(lb)+'"'+(on?' checked':'')+' onchange="'+fn+'"><i></i></label>';
const PREF = /^[A-Z][A-Z0-9]{0,7}$/;
W.numSetG = (g,f,v) => { C.g[g][f]=v; sauver(); render(); toast('Numérotation enregistrée', GR.find(x=>x.id===g).lb, 'ok'); };
W.numSetT = (c,f,v) => { const t=C.t[c]; v=String(v).trim();
  if(f==='lg'){ v=Math.round(+v); if(!(v>=3 && v<=10)){ render(); return toast('Longueur invalide','Entre 3 et 10 chiffres','err'); } }
  else { v=v.toUpperCase();
    if((f==='pre' || v) && !PREF.test(v)){ render(); return toast('Préfixe invalide','1 à 8 lettres ou chiffres, commençant par une lettre','err'); }
    /* un préfixe ne sert qu'à une seule série (définitive ou provisoire) */
    const pris=v && Object.keys(C.t).some(k=>((k!==c||f!=='pre') && C.t[k].pre===v) || ((k!==c||f!=='prov') && C.t[k].prov===v));
    if(pris){ render(); return toast('Préfixe déjà utilisé', v+' sert déjà à une autre série','err'); } }
  t[f]=v; sauver(); render(); toast('Numérotation enregistrée', TY[c].lb+' · prochain n° '+def(c), 'ok'); };
W.numDefaut = () => { if(!confirm('Revenir à la numérotation d\'origine ? Les pièces déjà numérotées ne changent pas.')) return;
  Object.keys(TY).forEach(c=>{ C.t[c]={pre:c, prov:'', lg:TY[c].lg}; }); C.g=gDefaut(); sauver(); render(); toast('Numérotation réinitialisée','','ok'); };

function carte(g){
  const G=C.g[g.id]||{}, inp=(c,f)=>'<input value="'+esc(C.t[c][f]||'')+'" style="width:90px" aria-label="'+(f==='pre'?'Préfixe':'Préfixe provisoire')+' '+esc(TY[c].lb)+'" onchange="numSetT(\''+c+'\',\''+f+'\',this.value)">';
  const tete = g.val ? '<div class="numf"><label>Numéro de pièce automatique</label><div>'+sw(G.auto,"numSetG('"+g.id+"','auto',this.checked)",'Numéro de pièce automatique')
      +' <span class="mini">'+(G.auto?'attribué par le système':'saisi à la validation')+'</span></div></div>' : '';
  const cols = ['Document','Préfixe'].concat(g.val?['Préfixe provisoire']:[],['>Longueur','#Prochain numéro'], g.val?['#Prochain brouillon']:[]);
  const rows = g.types.map(t=>{ const c=t[0]; return ['<b>'+esc(t[1])+'</b>', inp(c,'pre')].concat(g.val?[inp(c,'prov')]:[],
    ['<input type="number" min="3" max="10" value="'+C.t[c].lg+'" style="width:60px" aria-label="Longueur du compteur '+esc(t[1])+'" onchange="numSetT(\''+c+'\',\'lg\',this.value)">', esc(def(c))],
    g.val?[esc(brouillon(c))+(C.t[c].prov?' <span class="mini">provisoire</span>':'')]:[]); });
  return xcard(g.lb, tete+xtable(cols, rows), 'c12');
}
xscr('/parametrage/numerotation', 'Numérotation des pièces', ['Paramétrage','Numérotation'], 'REFERENTIEL_GESTION',
  () => xnote('Format des numéros : <b>PRÉFIXE-'+AN+'-COMPTEUR</b>. Le compteur reprend après le plus grand numéro existant de la série. '
      +'Avec un préfixe provisoire, le brouillon porte un numéro provisoire et reçoit son numéro définitif à la validation : la série définitive reste continue. '
      +'Numérotation automatique désactivée : le numéro définitif est saisi à la validation.','i')
    +'<div style="height:12px"></div>'+xgrid(GR.map(carte).join('')),
  {sub:'Préfixes, numéros provisoires, numérotation automatique ou manuelle', acts:()=>xbtn('Revenir aux réglages d\'origine','numDefaut()','s')});
})();
