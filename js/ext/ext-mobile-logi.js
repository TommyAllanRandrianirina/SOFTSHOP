/* ══════════════════════════════════════════════════════════════════
   APPLICATION MOBILE SOFTSHOP — MODULES LOGISTIQUES
   Intégrés dans la même application que la vente en tournée (ext-mobile.js, Ventes › Tournée ›
   Application mobile). Les modules s'ouvrent selon les fonctions de l'utilisateur :
     • Chargement  (Chauffeur, Livreur, Responsable dépôt) : vagues à charger, scan du QR de chaque BL,
       articles cochés un à un, validation du BL puis du chargement de la vague (règles d'ext-chargement.js) ;
     • Sécurité    (Sécurité, Responsable dépôt) : scan du QR de la vague, contrôle des BL et des articles
       chargés, sortie validée ou bloquée avec motif (journal des sorties) ;
     • Encaissement (Livreur, Chauffeur, Recouvreur) : chaque facture n'est vue que par la personne concernée
       (livreur : ses encaissements à la livraison ; recouvreur : les factures de ses plans de recouvrement en
       cours). Le règlement est affecté à la facture dès l'encaissement (« Encaissé et lettré »), la remise en
       caisse se fait à la clôture caisse itinérante. Hors connexion : file d'attente, règlements créés à la synchronisation.
   Le chargement et la sécurité se font au dépôt : ils agissent directement sur la vague.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, MOB = W.MOB; if(!MOB || !X.tour) return;
const J = s => esc(String(s==null?'':s)).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
const M = () => X.mob, user = () => MOB.user();
const L = X.mobL = X.mobL || {charg:{ec:'vagues', tour:'', bl:''}, secu:{ec:'vagues', tour:'', bloc:false}, enc:{ec:'liste', sel:'', q:[], fa:''}};

/* ── Données logistiques (mêmes règles que Logistique › Chargement et sécurité) ── */
const livsT = T => X.liv.filter(l=>l.tour===T.id);
const tourId = id => X.tour.find(T=>T.id===id);
const vagueDe = T => T.vague || (livsT(T).find(l=>l.vague)||{}).vague || T.id;
const chauffeur = T => (X.veh.find(v=>v.im===T.veh)||{}).ch || '—';
const ck = (T,n,a) => !!(T.ck && T.ck[n+'|'+a]), sk = (T,n,a) => !!(T.sk && T.sk[n+'|'+a]);
const prepOk = l => !W.wmsEtat || l.pret || l.prepare || l.st>=2;
const prepT = l => W.wmsEtat ? wmsEtat(l) : {t:'—', k:'n'};
const kgT = T => livsT(T).reduce((s,l)=>s+(+l.kg||0),0);
const tourDeCode = c => X.tour.find(T=>T.id===c || vagueDe(T)===c);
const des = r => { try{ return artDe(r).d||r; }catch(e){ return r; } };
const carteTour = (T, onclick, extra) => '<button class="mb-carte mb-carte-b" style="border:1px solid var(--line)" onclick="'+onclick+'">'
  +'<b>Vague '+esc(vagueDe(T))+'</b><span class="mb-mini">'+esc(T.id)+' · '+esc(T.date)+' · '+esc(T.zone||'')+'</span>'
  +'<span class="mb-mini">Véhicule <b>'+esc(T.veh)+'</b> · chauffeur '+esc(chauffeur(T))+' · '+livsT(T).length+' BL · '+FQ(kgT(T))+' kg</span>'+(extra||'')+'</button>';
const ligneCk = (on, txt, sous, action, verrou) => '<label class="ml-ck'+(on?' on':'')+'"><input type="checkbox"'+(on?' checked':'')+(verrou?' disabled':'')+' onchange="'+action+'"><span><b>'+txt+'</b><span class="mb-mini">'+sous+'</span></span></label>';
const scanZone = (ph, act, codes) => '<div class="mb-titre">Scanner un QR code</div>'
  +'<input class="mb-in" id="ml-scan" placeholder="'+ph+'" onkeydown="if(event.key===\'Enter\')'+act+'(this.value)">'
  +'<button class="mb-btn plein" onclick="'+act+'(document.getElementById(\'ml-scan\').value)">Scanner</button>'
  +'<div class="mb-mini" style="margin:12px 0 6px">Maquette : appareil photo simulé, touchez un code.</div>'
  +'<div class="mb-liste">'+(codes.length?codes.map(c=>'<button class="mb-carte mb-carte-b" style="border:1px solid var(--line)" onclick="'+act+'(\''+J(c[0])+'\')"><b class="mono" style="font-size:13px">'+esc(c[0])+'</b><span class="mb-mini">'+esc(c[1])+'</span></button>').join('')
    :'<div class="mb-vide">Aucun code à scanner.</div>')+'</div>';

/* ═══ MODULE CHARGEMENT ═══ */
const C = L.charg;
const aCharger = () => X.tour.filter(T=>T.st===0).sort((a,b)=>(chauffeur(b)===user())-(chauffeur(a)===user()));
function chVagues(){ const A=aCharger(), V=X.tour.filter(T=>T.st===1);
  return '<div class="mb-titre">Vagues à charger ('+A.length+')</div><div class="mb-liste">'
    +(A.length?A.map(T=>{ const n=livsT(T).filter(l=>T.ld.includes(l.n)).length;
      return carteTour(T,'mlcVague(\''+T.id+'\')','<span class="mb-mini"><b>'+n+' / '+livsT(T).length+'</b> BL chargé(s)'+(chauffeur(T)===user()?' · <b>mon véhicule</b>':'')+'</span>'); }).join('')
      :'<div class="mb-vide">Aucune vague à charger.</div>')+'</div>'
    +(V.length?'<div class="mb-titre" style="margin-top:14px">Chargées · en attente de la sécurité</div><div class="mb-liste">'+V.map(T=>'<div class="mb-carte"><b>Vague '+esc(vagueDe(T))+'</b><span class="mb-mini">'+esc(T.veh)+' · chargement validé'+(T.chgH?' à '+esc(T.chgH):'')+(T.chgBy?' par '+esc(T.chgBy):'')+'</span></div>').join('')+'</div>':''); }
function chVague(){ const T=tourId(C.tour); if(!T) return chVagues(); const Ls=livsT(T), n=Ls.filter(l=>T.ld.includes(l.n)).length, tout=n===Ls.length&&Ls.length>0;
  return '<button class="mb-lien" onclick="mlcRetour()">← Vagues</button>'
    +'<div class="mb-bloc" style="margin-top:4px"><b>Vague '+esc(vagueDe(T))+' · '+esc(T.id)+'</b><span class="mb-mini">Véhicule '+esc(T.veh)+' · chauffeur '+esc(chauffeur(T))+' · '+FQ(kgT(T))+' kg</span>'
    +'<span class="mb-mini"><b>'+n+' / '+Ls.length+'</b> BL chargé(s) et validé(s)</span></div>'
    +'<div class="mb-liste">'+Ls.map(l=>{ const e=prepT(l), fait=T.ld.includes(l.n), nb=l.l.filter(x=>ck(T,l.n,x[0])).length;
      return '<button class="mb-carte mb-carte-b" style="border:1px solid '+(fait?'var(--ok)':'var(--line)')+'" onclick="mlcBl(\''+l.n+'\')">'
        +'<b>'+(fait?'✔ ':'')+esc(l.n)+'</b><span class="mb-mini">'+esc(l.cl)+' · '+l.l.length+' article(s) · '+FQ(l.kg)+' kg</span>'
        +'<span class="mb-mini">'+(fait?'Chargé et validé':prepOk(l)?(nb?nb+' / '+l.l.length+' article(s) coché(s)':'Prêt à charger : scannez le QR du BL'):'Préparation WMS : '+esc(e.t)+' (pas encore chargeable)')+'</span></button>'; }).join('')+'</div>'
    +'<button class="mb-btn plein" style="margin-top:14px'+(tout?'':';opacity:.55')+'" onclick="mlcValiderVague(\''+T.id+'\')">Valider le chargement de la vague</button>'
    +'<div class="mb-mini" style="text-align:center;margin-top:6px">Tous les BL doivent être chargés · la sécurité contrôle ensuite la sortie</div>'; }
function chBl(){ const T=tourId(C.tour), l=T&&livDe(C.bl); if(!l) return chVague(); const fait=T.ld.includes(l.n), nb=l.l.filter(x=>ck(T,l.n,x[0])).length;
  return '<button class="mb-lien" onclick="mlcVague(\''+T.id+'\')">← Vague '+esc(vagueDe(T))+'</button>'
    +'<div class="mb-bloc" style="margin-top:4px"><b>'+esc(l.n)+'</b><span class="mb-mini">'+esc(l.cl)+' · livraison du '+esc(l.date)+' · '+FQ(l.kg)+' kg</span>'
    +'<span class="mb-mini">'+(fait?'BL déjà chargé et validé':'Cochez chaque article chargé dans le véhicule')+'</span></div>'
    +'<div class="mb-liste">'+l.l.map(x=>ligneCk(fait||ck(T,l.n,x[0]), esc(des(x[0])), esc(x[0])+' · '+FQ(x[1])+' à charger', 'mlcCk(\''+T.id+'\',\''+l.n+'\',\''+J(x[0])+'\',this.checked)', fait)).join('')+'</div>'
    +(fait?'':'<div class="mb-mini" style="margin:10px 0">'+nb+' / '+l.l.length+' article(s) chargé(s)</div>'
      +'<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button class="mb-btn" style="background:var(--neutral-100);color:var(--ink)" onclick="mlcTout(\''+T.id+'\',\''+l.n+'\')">Tout cocher</button>'
      +'<button class="mb-btn" onclick="mlcValiderBl(\''+T.id+'\',\''+l.n+'\')">Valider le BL</button></div>'); }
function chScan(){ const codes=[]; aCharger().forEach(T=>livsT(T).forEach(l=>codes.push(['SOFTSHOP/BL/'+l.n, l.cl+' · vague '+vagueDe(T)+(prepOk(l)?'':' · préparation non terminée')])));
  return scanZone('SOFTSHOP/BL/BLV-…','mlcScanner',codes); }
MOB.mods.push({id:'charg', lib:'Chargement', ic:'🚚', fonctions:['Chauffeur','Livreur','Responsable dépôt'],
  sous:()=>{ const T=tourId(C.tour); return T?'Vague '+esc(vagueDe(T))+' · '+esc(T.veh):aCharger().length+' vague(s) à charger'; },
  corps:()=> C.ec==='scan' ? chScan() : C.ec==='bl' ? chBl() : C.ec==='vague' ? chVague() : chVagues(),
  nav:()=>[['mlcRetour()','Vagues','🚚',aCharger().length,C.ec!=='scan'],['mlcEc(\'scan\')','Scanner','⌖','',C.ec==='scan']]});
W.mlcEc = e => { C.ec=e; render(); };
W.mlcRetour = () => { C.ec='vagues'; C.tour=''; C.bl=''; render(); };
W.mlcVague = id => { C.tour=id; C.bl=''; C.ec='vague'; render(); };
W.mlcBl = n => { const l=livDe(n), T=tourId(C.tour); if(!l||!T) return;
  if(T.ld.includes(n)){ C.bl=n; C.ec='bl'; return render(); }
  if(!prepOk(l)) return toast('Préparation WMS non terminée', n+' : le BL n\'est pas encore disponible au chargement','err');
  C.bl=n; C.ec='bl'; render(); };
W.mlcCk = (tid,n,a,v) => { const T=tourId(tid); T.ck=T.ck||{}; T.ck[n+'|'+a]=!!v; render(); };
W.mlcTout = (tid,n) => { const T=tourId(tid), l=livDe(n); T.ck=T.ck||{}; l.l.forEach(x=>T.ck[n+'|'+x[0]]=true); render(); };
W.mlcValiderBl = (tid,n) => { const T=tourId(tid); chBlOk(tid,n); if(T.ld.includes(n)){ C.ec='vague'; C.bl=''; render(); } };
/* validation de la vague : règles de validerDepart ; le message nomme l'utilisateur connecté à l'application */
W.mlcValiderVague = id => { const T=tourId(id), t0=W.toast, msgs=[]; W.toast=function(){ msgs.push(arguments); };
  try{ validerDepart(id); } finally { W.toast=t0; }
  if(T.st===1){ T.chgBy=user(); C.ec='vagues'; C.tour=''; render(); toast('Chargement validé par '+user(), vagueDe(T)+' · '+livsT(T).length+' BL conformes · en attente du contrôle sécurité','ok'); }
  else msgs.forEach(a=>t0.apply(W,a)); };
W.mlcScanner = c => { c=String(c||'').trim(); const m=/^SOFTSHOP\/BL\/(.+)$/i.exec(c), l=m&&livDe(m[1]);
  if(!l||!l.tour) return toast('QR non reconnu', (c||'Aucun contenu')+' · scannez le QR d\'un BL planifié','err');
  const T=tourId(l.tour); if(T.st!==0) return toast('Vague déjà chargée', l.n+' · vague '+vagueDe(T)+' : '+(T.st===1?'en attente de la sécurité':'sortie'),'warn');
  C.tour=T.id; mlcBl(l.n); };

/* ═══ MODULE SÉCURITÉ ═══ */
const S_ = L.secu;
const aControler = () => X.tour.filter(T=>T.st===1);
function seVagues(){ const A=aControler();
  return '<div class="mb-titre">Véhicules en attente de sortie ('+A.length+')</div><div class="mb-liste">'
    +(A.length?A.map(T=>{ const Ls=livsT(T), ok=Ls.filter(l=>l.l.every(x=>sk(T,l.n,x[0]))).length;
      return carteTour(T,'mlsVague(\''+T.id+'\')','<span class="mb-mini"><b>'+ok+' / '+Ls.length+'</b> BL contrôlé(s) · chargé'+(T.chgBy?' par '+esc(T.chgBy):'')+'</span>'); }).join('')
      :'<div class="mb-vide">Aucun véhicule chargé en attente de contrôle.</div>')+'</div>'
    +'<div class="mb-titre" style="margin-top:14px">Dernières décisions</div><div class="mb-liste">'
    +(X.secuLog||[]).slice(0,4).map(r=>'<div class="mb-carte"><b>'+esc(r[3])+' · '+esc(r[1])+'</b><span class="mb-mini">'+esc(r[0])+' · '+esc(r[2])+' · '+esc(r[4])+'</span></div>').join('')+'</div>'; }
function seVague(){ const T=tourId(S_.tour); if(!T) return seVagues(); const Ls=livsT(T), en=T.st===1;
  const tot=Ls.reduce((s,l)=>s+l.l.length,0), ok=Ls.reduce((s,l)=>s+l.l.filter(x=>sk(T,l.n,x[0])).length,0);
  return '<button class="mb-lien" onclick="mlsRetour()">← Véhicules</button>'
    +'<div class="mb-bloc" style="margin-top:4px"><b>Vague '+esc(vagueDe(T))+' · '+esc(T.id)+'</b><span class="mb-mini">Véhicule <b>'+esc(T.veh)+'</b> · chauffeur '+esc(chauffeur(T))+'</span>'
    +'<span class="mb-mini">'+(en?'<b>'+ok+' / '+tot+'</b> article(s) conforme(s)':T.st===2?'Sortie validée':T.st===3?'Sortie bloquée':'Chargement non validé par le chauffeur')+'</span></div>'
    +Ls.map(l=>{ const fait=l.l.every(x=>sk(T,l.n,x[0]));
      return '<div class="mb-bloc"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>'+(fait?'✔ ':'')+esc(l.n)+'</b><span class="mb-mini">'+esc(l.cl)+'</span></span>'
        +(en&&!fait?'<button class="mb-btn" style="min-height:38px;padding:0 12px;font-size:13px" onclick="mlsBl(\''+T.id+'\',\''+l.n+'\')">Scanner le BL</button>':'')+'</div>'
        +l.l.map(x=>ligneCk(sk(T,l.n,x[0])||T.st===2, esc(des(x[0])), esc(x[0])+' · '+FQ(x[1])+' · '+(ck(T,l.n,x[0])||T.st>=1?'chargé':'non chargé'), 'mlsCk(\''+T.id+'\',\''+l.n+'\',\''+J(x[0])+'\',this.checked)', !en)).join('')+'</div>'; }).join('')
    +(en ? (S_.bloc
        ? '<div class="mb-bloc"><b>Bloquer la sortie</b><textarea id="ml-motif" class="mb-in" style="min-height:80px" placeholder="Écart de chargement, document manquant, scellé…"></textarea>'
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="mb-btn" style="background:var(--neutral-100);color:var(--ink)" onclick="X.mobL.secu.bloc=false;render()">Annuler</button>'
          +'<button class="mb-btn" style="background:var(--danger)" onclick="mlsBloquer(\''+T.id+'\')">Bloquer</button></div></div>'
        : '<button class="mb-btn plein" style="margin-top:6px'+(ok===tot&&tot?'':';opacity:.55')+'" onclick="mlsValider(\''+T.id+'\')">Valider la sortie</button>'
          +'<button class="mb-btn plein" style="margin-top:8px;background:var(--danger)" onclick="X.mobL.secu.bloc=true;render()">Bloquer la sortie</button>') : ''); }
function seScan(){ const codes=aControler().map(T=>['SOFTSHOP/VAGUE/'+vagueDe(T), 'Véhicule '+T.veh+' · '+livsT(T).length+' BL']);
  return scanZone('SOFTSHOP/VAGUE/…','mlsScanner',codes); }
MOB.mods.push({id:'secu', lib:'Sécurité', ic:'🛡', fonctions:['Sécurité','Responsable dépôt'],
  sous:()=>{ const T=tourId(S_.tour); return T?'Vague '+esc(vagueDe(T))+' · '+esc(T.veh):aControler().length+' véhicule(s) à contrôler'; },
  corps:()=> S_.ec==='scan' ? seScan() : S_.ec==='vague' ? seVague() : seVagues(),
  nav:()=>[['mlsRetour()','Véhicules','🛡',aControler().length,S_.ec!=='scan'],['mlsEc(\'scan\')','Scanner la vague','⌖','',S_.ec==='scan']]});
W.mlsEc = e => { S_.ec=e; render(); };
W.mlsRetour = () => { S_.ec='vagues'; S_.tour=''; S_.bloc=false; render(); };
W.mlsVague = id => { S_.tour=id; S_.ec='vague'; S_.bloc=false; render(); };
W.mlsCk = (tid,n,a,v) => ctlCk(tid,n,a,v);
W.mlsBl = (tid,n) => ctlBl(tid,n);
W.mlsScanner = c => { c=String(c||'').trim(); const m=/^SOFTSHOP\/(VAGUE|BL)\/(.+)$/i.exec(c);
  if(!m) return toast('QR non reconnu', c||'Aucun contenu','err');
  const T = m[1].toUpperCase()==='VAGUE' ? tourDeCode(m[2]) : (livDe(m[2])&&tourId(livDe(m[2]).tour));
  if(!T) return toast('Vague inconnue', m[2],'err');
  if(T.st===0) return toast('Chargement non validé', 'Vague '+vagueDe(T)+' : le chauffeur n\'a pas encore validé le chargement','warn');
  mlsVague(T.id); };
W.mlsValider = id => { const T=tourId(id), av=T.st; validerSortie(id);
  if(T.st===2 && av!==2){ const r=(X.secuLog||[])[0]; if(r&&r[1]===id) r[2]=user(); S_.ec='vagues'; S_.tour=''; render(); } };
W.mlsBloquer = id => { const m=((document.getElementById('ml-motif')||{}).value||'').trim();
  if(!m) return toast('Motif obligatoire','Précisez la raison du blocage','err');
  const T=tourId(id); T.st=3; X.secuLog.unshift([heureNow(), id, user(), 'Sortie bloquée', m]);
  DB.alertes.unshift({l:3, t:'Logistique : sortie bloquée', m:id+' · '+m+' (application mobile)', a:'à l\'instant', r:'/logistique/picking', u:1});
  S_.bloc=false; S_.ec='vagues'; S_.tour=''; render(); toast('Sortie bloquée', id+' · tracé dans le journal des sorties','warn'); };

/* ═══ MODULE ENCAISSEMENT ═══
   Chaque facture n'est vue que par la personne concernée :
     • livreur / chauffeur : ses encaissements sur livraison (X.enc dont le livreur est l'utilisateur) ;
     • recouvreur : les factures de ses plans de recouvrement en cours (Règlements › Recouvrement, X.rp).
   Même règle que les règlements de vente : le règlement est affecté à la facture dès l'encaissement
   (statut « Encaissé et lettré », encAppliquer d'ext-enc-reglement.js) ; la remise en caisse est validée
   par la clôture caisse itinérante (« Reçu en caisse »). Hors connexion : saisies mises en file,
   règlements créés à la synchronisation. */
const E = L.enc, MODES_ = (typeof MODES!=='undefined'&&Array.isArray(MODES)) ? MODES : ['Espèces','Mobile money','Chèque','Virement'];
const ST_ = () => W.ENC_ST || {LET:'Encaissé et lettré', RECU:'Reçu en caisse'};
E.q = E.q || []; if(!E.ec || E.ec==='liste' || E.ec==='nouveau') E.ec='';
const fonctionsU = () => { const c=(X.col||[]).find(c=>c.n===user()); if(c) return c.f; return (X.veh||[]).some(v=>v.ch===user()) ? ['Chauffeur','Livreur'] : []; };
const estLivreur = () => fonctionsU().some(f=>f==='Livreur'||f==='Chauffeur');
const estRecouvreur = () => fonctionsU().includes('Recouvreur');
const mesLiv = () => estLivreur() ? X.enc.filter(e=>e.lv===user() && e.st!=='Rejeté') : [];
const mesPlans = () => estRecouvreur() ? ((X.rp&&X.rp.list)||[]).filter(P=>P.st===1 && P.rv===user()) : [];
const enFile = (src,key) => E.q.filter(o=>o.src===src && o.key===key);
const resteRec = r => Math.max(0, r.reste - enFile('rec', r.fa).reduce((s,o)=>s+o.data.enc,0));
const aEncLiv = () => mesLiv().filter(e=>e.st==='Saisi' && !enFile('enc',e.id).length);
const aEncRec = () => mesPlans().reduce((n,P)=>n+P.fa.filter(fa=>{ const r=(X.rec||[]).find(x=>x.fa===fa); return r && resteRec(r)>0; }).length, 0);
/* onglet actif : celui choisi s'il correspond aux fonctions de l'utilisateur connecté, sinon le premier autorisé */
const ongletDef = () => (E.ec==='liv'&&estLivreur()) || (E.ec==='rec'&&estRecouvreur()) ? E.ec : (estLivreur() ? 'liv' : 'rec');
const LIB_ST = st => st==='Saisi' ? 'À encaisser' : st===ST_().LET ? 'Encaissé et lettré · à remettre en caisse' : st;

const champsEnc = (du, mt, mode, ref, motif, motifReq) => '<label class="mb-mini">Somme encaissée (Ar)</label><input class="mb-in" id="ml-mt" inputmode="numeric" value="'+esc(mt)+'">'
  +'<button class="mb-lien" onclick="document.getElementById(\'ml-mt\').value=\''+du+'\'">Encaissé en totalité ('+F(du)+' Ar)</button>'
  +'<label class="mb-mini" style="margin-top:8px">Mode de règlement</label><div class="mb-seg" id="ml-modes" style="margin-bottom:10px">'
  +MODES_.map(m=>'<button type="button" class="'+(m===mode?'on':'')+'" data-m="'+esc(m)+'" onclick="this.parentNode.querySelectorAll(\'button\').forEach(b=>b.classList.remove(\'on\'));this.classList.add(\'on\')">'+esc(m)+'</button>').join('')+'</div>'
  +'<label class="mb-mini">Référence (n° chèque, transaction…)</label><input class="mb-in" id="ml-ref" value="'+esc(ref||'')+'">'
  +'<label class="mb-mini">'+(motifReq?'Motif de l\'écart (obligatoire si inférieur au dû)':'Observation')+'</label><input class="mb-in" id="ml-mo" value="'+esc(motif||'')+'" placeholder="Paiement partiel, client absent, promesse…">';
const lireEnc = (du, motifReq) => { const g=id=>((document.getElementById(id)||{}).value||'').trim(), mt=Math.round(xnum(g('ml-mt'))), b=document.querySelector('#ml-modes button.on');
  if(isNaN(mt)||mt<=0){ toast('Somme invalide','Saisissez la somme encaissée','err'); return null; }
  if(mt>du){ toast('Somme supérieure au dû','Maximum '+F(du)+' Ar','err'); return null; }
  if(motifReq && mt<du && !g('ml-mo')){ toast('Motif obligatoire','Précisez le motif de l\'écart (paiement partiel, client absent…)','err'); return null; }
  return {enc:mt, mode:b?b.getAttribute('data-m'):MODES_[0], ref:g('ml-ref'), motif:g('ml-mo')}; };

/* ── Livraisons : encaissements dont l'utilisateur est le livreur ── */
function enLiv(){ const A=mesLiv(), aS=A.filter(e=>e.st==='Saisi'), let_=A.filter(e=>e.st===ST_().LET), recu=A.filter(e=>e.st===ST_().RECU);
  const carte = e => { const f=enFile('enc',e.id)[0];
    return '<button class="mb-carte mb-carte-b" style="border:1px solid '+(f?'var(--warn)':'var(--line)')+'" onclick="mleOuvrir(\'enc\',\''+J(e.id)+'\')">'
      +'<b>'+esc(e.cl)+'</b><span class="mb-mini">'+esc(e.fa||e.liv)+' · '+esc(e.id)+'</span>'
      +'<span class="mb-mini">Dû <b>'+F(e.du)+' Ar</b>'+(f?' · saisi <b>'+F(f.data.enc)+' Ar</b> ('+esc(f.data.mode)+')':'')+'</span>'
      +(f?'<span class="mb-mini" style="color:var(--warn)">Saisi sur l\'appareil · règlement créé à la synchronisation</span>':'')+'</button>'; };
  return '<div class="mb-titre">Mes encaissements à la livraison ('+aS.length+')</div><div class="mb-liste">'+(aS.length?aS.map(carte).join(''):'<div class="mb-vide">Aucun encaissement à saisir.</div>')+'</div>'
    +(let_.length?'<div class="mb-titre" style="margin-top:14px">À remettre en caisse ('+let_.length+' · '+F(let_.reduce((s,e)=>s+e.enc,0))+' Ar)</div><div class="mb-liste">'
      +let_.map(e=>'<div class="mb-carte"><b>'+esc(e.cl)+'</b><span class="mb-mini">'+esc(e.fa||e.liv)+' · '+F(e.enc)+' Ar · '+esc(e.mode||'')+' · '+esc(e.reg||'')+'</span><span class="mb-mini">Encaissé et lettré · à remettre à la clôture caisse itinérante</span></div>').join('')+'</div>':'')
    +(recu.length?'<div class="mb-titre" style="margin-top:14px">Reçus en caisse</div><div class="mb-liste">'
      +recu.slice(0,5).map(e=>'<div class="mb-carte"><b>'+esc(e.cl)+'</b><span class="mb-mini">'+esc(e.fa||e.liv)+' · '+F(e.enc)+' Ar · '+esc(e.cci||'Reçu en caisse')+'</span></div>').join('')+'</div>':''); }
/* ── Recouvrement : factures des plans en cours dont l'utilisateur est le recouvreur ── */
function enRec(){ const Ps=mesPlans();
  if(!Ps.length) return '<div class="mb-vide">Aucun plan de recouvrement en cours à votre nom.<br><span class="mb-mini">Les factures sont affectées par Règlements › Encaissement itinérant › Recouvrement.</span></div>';
  return Ps.map(P=>'<div class="mb-titre">Plan '+esc(P.n)+' <span class="mb-mini" style="display:inline">'+esc(P.deb)+' → '+esc(P.fin)+'</span></div><div class="mb-liste" style="margin-bottom:14px">'
    +P.fa.map(fa=>{ const r=(X.rec||[]).find(x=>x.fa===fa); if(!r) return ''; const rest=resteRec(r), f=enFile('rec',fa);
      return '<button class="mb-carte mb-carte-b" style="border:1px solid '+(f.length?'var(--warn)':rest>0?'var(--line)':'var(--ok)')+'"'+(rest>0?' onclick="mleOuvrir(\'rec\',\''+J(fa)+'\')"':'')+'>'
        +'<b>'+esc(r.cl)+'</b><span class="mb-mini">'+esc(fa)+' · échéance '+esc(r.ech||'—')+(r.jr?' · <span style="color:var(--danger)">'+r.jr+' j de retard</span>':'')+'</span>'
        +'<span class="mb-mini">Reste dû <b>'+F(rest)+' Ar</b>'+(rest>0?'':' · soldée')+'</span>'
        +(r.res?'<span class="mb-mini">'+esc(r.res)+'</span>':'')
        +(f.length?'<span class="mb-mini" style="color:var(--warn)">'+F(f.reduce((s,o)=>s+o.data.enc,0))+' Ar saisis sur l\'appareil · règlement créé à la synchronisation</span>':'')+'</button>'; }).join('')+'</div>').join(''); }
function enSaisie(){ const s=E.sel||{};
  if(s.src==='enc'){ const e=X.enc.find(x=>x.id===s.key); if(!e) return enLiv();
    return '<button class="mb-lien" onclick="mleEc(\'liv\')">← Livraisons</button>'
      +'<div class="mb-bloc" style="margin-top:4px"><b>'+esc(e.cl)+'</b><span class="mb-mini">'+(e.fa?'Facture ':'Bon de livraison ')+esc(e.fa||e.liv)+' · '+esc(e.id)+'</span><span class="mb-mini">Dû <b>'+F(e.du)+' Ar</b></span></div>'
      +champsEnc(e.du, (+e.enc||0)>0?e.enc:e.du, e.mode||MODES_[0], e.ref, e.motif, true)
      +'<button class="mb-btn plein" onclick="mleEnregistrer()">Encaisser'+(M().online?'':' (hors connexion)')+'</button>'
      +'<div class="mb-mini" style="text-align:center;margin-top:6px">Règlement affecté à la facture · à remettre en caisse</div>'; }
  if(s.src==='rec'){ const r=(X.rec||[]).find(x=>x.fa===s.key); if(!r) return enRec(); const rest=resteRec(r);
    return '<button class="mb-lien" onclick="mleEc(\'rec\')">← Recouvrement</button>'
      +'<div class="mb-bloc" style="margin-top:4px"><b>'+esc(r.cl)+'</b><span class="mb-mini">Facture '+esc(r.fa)+' · plan '+esc(r.plan||'—')+'</span><span class="mb-mini">Reste dû <b>'+F(rest)+' Ar</b></span></div>'
      +champsEnc(rest, rest, MODES_[0], '', '', false)
      +'<button class="mb-btn plein" onclick="mleEnregistrer()">Encaisser'+(M().online?'':' (hors connexion)')+'</button>'
      +'<div class="mb-mini" style="text-align:center;margin-top:6px">Règlement affecté à la facture · à remettre en caisse</div>'; }
  return ongletDef()==='rec' ? enRec() : enLiv(); }
MOB.mods.push({id:'enc', lib:'Encaissement', ic:'💰', fonctions:['Livreur','Chauffeur','Recouvreur'],
  sous:()=>[estLivreur()?aEncLiv().length+' livraison(s) à encaisser':'', estRecouvreur()?aEncRec()+' facture(s) en recouvrement':''].filter(Boolean).join(' · '),
  corps:()=> { /* saisie ouverte par un autre utilisateur : retour à la liste */
    if(E.ec==='saisie'){ const s=E.sel||{}, ok = s.src==='enc' ? (X.enc.find(x=>x.id===s.key)||{}).lv===user() : mesPlans().some(P=>P.fa.includes(s.key));
      if(ok) return enSaisie(); E.ec=''; E.sel=null; }
    return ongletDef()==='rec' ? enRec() : enLiv(); },
  nav:()=>[].concat(estLivreur()?[['mleEc(\'liv\')','Livraisons','🚚',aEncLiv().length,ongletDef()==='liv'&&E.ec!=='saisie'||(E.ec==='saisie'&&(E.sel||{}).src==='enc')]]:[])
    .concat(estRecouvreur()?[['mleEc(\'rec\')','Recouvrement','📋',aEncRec(),ongletDef()==='rec'&&E.ec!=='saisie'||(E.ec==='saisie'&&(E.sel||{}).src==='rec')]]:[])});
W.mleEc = e => { E.ec=e; E.sel=null; render(); };
W.mleOuvrir = (src,key) => {
  if(src==='enc'){ const e=X.enc.find(x=>x.id===key); if(!e||e.lv!==user()) return toast('Accès refusé','Cet encaissement n\'est pas à votre nom','err');
    if(e.st!=='Saisi') return toast(LIB_ST(e.st),'Seul un encaissement « à encaisser » se saisit sur l\'appareil','warn');
    if(enFile('enc',key).length) return toast('Déjà saisi','Encaissement saisi sur l\'appareil, en attente de synchronisation','warn'); }
  if(src==='rec'){ const r=(X.rec||[]).find(x=>x.fa===key), P=r&&mesPlans().find(p=>p.fa.includes(key));
    if(!P) return toast('Accès refusé','Cette facture n\'appartient à aucun de vos plans de recouvrement en cours','err');
    if(!(resteRec(r)>0)) return toast('Facture soldée', key,'warn'); }
  E.sel={src:src, key:key}; E.ec='saisie'; render(); };
W.mleEnregistrer = () => { const s=E.sel||{};
  const du = s.src==='enc' ? (X.enc.find(x=>x.id===s.key)||{}).du : resteRec((X.rec||[]).find(x=>x.fa===s.key)||{reste:0, fa:''});
  const v=lireEnc(du, s.src==='enc'); if(!v) return;
  if(M().online){ const reg=W.encAppliquer&&encAppliquer(s.src, s.key, v, user()); if(!reg) return toast('Encaissement impossible','Pièce introuvable ou déjà encaissée','err');
    toast('Encaissé et lettré', reg.ref+' · '+F(v.enc)+' Ar affectés à '+(reg.facture||'la facture')+' · à remettre en caisse','ok'); }
  else { E.q.push({src:s.src, key:s.key, data:v, h:heureNow(), u:user()}); toast('Enregistré sur l\'appareil', s.key+' · '+F(v.enc)+' Ar · règlement créé à la prochaine synchronisation','ok'); }
  E.ec=s.src==='rec'?'rec':'liv'; E.sel=null; render(); };
/* synchronisation : les saisies hors connexion deviennent des règlements affectés aux factures */
MOB.attente.push(()=>E.q.length);
MOB.syncs.push(()=>{ if(!E.q.length) return ''; let n=0; E.q.forEach(o=>{ if(W.encAppliquer && encAppliquer(o.src, o.key, o.data, o.u)) n++; }); E.q=[];
  return n+' encaissement(s) transmis (règlements affectés aux factures)'; });
MOB.panneaux = (MOB.panneaux||[]).concat([()=> E.q.length ? xcard('Encaissements en attente de synchronisation ('+E.q.length+')',
  xtable(['Source','Pièce','Client','>Somme','Mode','Saisi par','Saisi le'], E.q.map(o=>{ const x=o.src==='enc'?X.enc.find(e=>e.id===o.key)||{}:(X.rec||[]).find(r=>r.fa===o.key)||{};
    return [o.src==='enc'?'Livraison':'Recouvrement', esc(o.src==='enc'?(x.fa||x.liv||o.key):o.key), esc(x.cl||''), F(o.data.enc), esc(o.data.mode), esc(o.u||''), esc(o.h)]; })),'c12') : '']);

/* ── Styles propres aux modules logistiques ── */
MOB.css += '.ml-ck{display:flex;gap:12px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:12px;cursor:pointer;min-height:56px}'
  +'.ml-ck input{width:26px;height:26px;flex:0 0 26px}.ml-ck b{display:block;font-size:14.5px}.ml-ck.on{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 8%,transparent)}'
  +'.mb-bloc .ml-ck{margin-top:6px}';

/* ── Accès depuis la Logistique : ouvrir l'application sur le bon module ── */
W.mobOuvrir = mod => { const u=(X.col||[]).find(c=>c.f.includes(mod==='secu'?'Sécurité':mod==='enc'?'Livreur':'Chauffeur'));
  if(u){ X.mob.user=u.n; } X.mob.mod=mod; go('/ventes/commande-mobile'); };
[['/logistique/picking','charg'],['/logistique/controle','secu'],['/logistique/encaissements','enc']].forEach(([r,mod])=>{ const s=SCR[r]; if(!s) return;
  const a0=s.acts; s.acts=()=>(typeof a0==='function'?a0():(a0||''))+' '+xbtn('📱 Application mobile','mobOuvrir(\''+mod+'\')','s'); });
})();
