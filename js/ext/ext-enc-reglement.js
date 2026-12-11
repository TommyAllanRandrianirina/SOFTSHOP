/* ══════════════════════════════════════════════════════════════════
   ENCAISSEMENT LIVREUR ET RECOUVREMENT : SAISIE PAR L'INTERFACE DES RÈGLEMENTS VENTE
   La somme encaissée se saisit dans la même interface que « Régler » depuis une facture de vente
   (Règlements › saisie, ext-reglements.js) : tiers et échéances repris de la facture, mode de règlement,
   compte, référence, montant, affectation aux échéances, accusé.
     • Encaissement livreur : « Encaisser », « Encaisser le solde » et « Saisir un encaissement »
       ouvrent la saisie sur la facture de l'encaissement (à défaut, sur le client : acompte non affecté).
       Le règlement validé est affecté à la facture : l'encaissement passe « Encaissé et lettré » (somme, mode,
       référence, n° de règlement). Plus de lettrage manuel à la facture.
     • Recouvrement : « Encaisser » et la relance « Paiement reçu » ouvrent la saisie sur la facture ;
       le reste dû et le résultat de la relance sont mis à jour ; la somme détenue est « Encaissé et lettré ».
     • La clôture caisse itinérante (ext-caisse-itinerante.js) les passe « Reçu en caisse ».
   Après validation (ou abandon), retour à l'écran d'origine.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window; if(!W.rgDepuisFacture || !W.rgNouveau || !X.enc) return;
const R_ENC='/logistique/encaissements', R_REC='/logistique/recouvrement';
const clientCode = nom => (CLIENTS().find(c=>c.n===nom)||{}).c || '';
const fvDe = n => DB.docs.find(d=>d.n===n && d.ty==='FV');
const nouvId = () => 'ENC-0'+(Math.max(108,...X.enc.map(x=>+String(x.id).slice(-4)||0))+1);
/* Statuts des encaissements itinérants (livraison et recouvrement) */
const ENC_LET = 'Encaissé et lettré', ENC_RECU = 'Reçu en caisse';
W.ENC_ST = {LET:ENC_LET, RECU:ENC_RECU};
/* Données reprises : « Validé » (reçu en caisse) et « Lettré » de l'ancien cycle → Reçu en caisse */
X.enc.forEach(e=>{ if(e.st==='Validé'||e.st==='Lettré') e.st=ENC_RECU; });

/* Factures du recouvrement absentes des documents de démonstration : créées pour pouvoir être réglées */
(()=>{ const m=DB.docs.find(d=>d.ty==='FV'&&d.rr>0); if(!m) return;
  (X.rec||[]).forEach(r=>{ if(fvDe(r.fa)) return; const tc=clientCode(r.cl);
    DB.docs.push(Object.assign({}, m, {n:r.fa, t:r.cl, tc:tc||m.tc, d:r.ech||m.d, ec:r.ech||m.ec, rr:r.reste, ttc:r.reste, m:r.reste, mt:r.reste, e:2, el:'Validé', ech:null})); }); })();

/* ── Règlement sans interface (application mobile) : mêmes règles que la saisie des règlements de vente ──
   Règlement client créé et affecté aux échéances ouvertes de la facture (les plus anciennes d'abord) ;
   la part non affectée reste en acompte client. Renvoie le règlement créé. */
const numReg = () => { const max=DB.reglements.reduce((m,r)=>{ const x=/^ENC-2026-(\d+)$/.exec(r.ref||''); return x?Math.max(m,+x[1]):m; }, 890); return 'ENC-2026-'+String(max+1).padStart(6,'0'); };
function reglementAuto(fa, cl, mt, mode, ref, obs, origine){
  const d=fa&&fvDe(fa), tc=(d&&d.tc)||clientCode(cl); let reste=Math.round(mt); const imp=[];
  if(d && (+d.rr||0)>0){ if(!Array.isArray(d.ech)||!d.ech.length) d.ech=[{d:d.ec||d.d, m:d.ttc||d.rr, mode:mode, pay:0}];
    d.ech.forEach((e,i)=>{ if(reste<=0) return; const ouvert=Math.max(0,(+e.m||0)-(+e.pay||0)), v=Math.min(ouvert, reste, (+d.rr||0)-imp.reduce((s,x)=>s+x.montant,0)); if(v<=0) return;
      imp.push({facture:d.n, echeance:i, date:e.d, montant:v}); e.pay=(+e.pay||0)+v; reste-=v; });
    const t=imp.reduce((s,x)=>s+x.montant,0); d.rr=Math.max(0,Math.round((+d.rr||0)-t)); if(d.rr===0){ d.e=6; d.el='Réglé'; } }
  const ta=imp.reduce((s,x)=>s+x.montant,0);
  const reg={ref:numReg(), type:'C', date:(typeof AUJ!=='undefined'?AUJ:aujourdhui), client:cl, clientId:tc, facture:imp.length?d.n:'—', mode:mode, modes:[{mode:mode, montant:Math.round(mt), ref:ref||''}],
    devise:'MGA', cours:1, montantDevise:Math.round(mt), cpt:'', jnl:'', refBanque:ref||'', obs:obs||'', montant:Math.round(mt), impute:ta, nonAffecte:Math.round(mt)-ta,
    imputations:imp, etat:'Encaissé', echeance:imp.map(x=>x.date).join(', ')||'—', origine:origine||null};
  DB.reglements.push(reg); return reg; }
/* Encaissement itinérant saisi sur l'application : livraison (X.enc) ou facture d'un plan de recouvrement (X.rec) */
W.encAppliquer = (src, key, v, u) => {
  if(src==='enc'){ const e=X.enc.find(x=>x.id===key); if(!e || e.st!=='Saisi') return null;
    const fa=e.fa || ((typeof facClient==='function'?facClient(e.cl):[]).find(d=>d.rr>0)||{}).n || '';
    const reg=reglementAuto(fa, e.cl, v.enc, v.mode, v.ref, v.motif, {type:'MOB', n:e.id+' · '+(u||e.lv)});
    Object.assign(e, {enc:Math.min(v.enc,e.du), mode:v.mode, ref:v.ref, motif:v.enc<e.du?v.motif:'', reg:reg.ref, st:ENC_LET, lettre:reg.impute});
    if(!e.fa && reg.imputations.length) e.fa=reg.imputations[0].facture; return reg; }
  if(src==='rec'){ const r=(X.rec||[]).find(x=>x.fa===key); if(!r || !(r.reste>0)) return null;
    const reg=reglementAuto(key, r.cl, v.enc, v.mode, v.ref, v.motif, {type:'MOB', n:'recouvrement '+key+' · '+(u||r.rv)});
    r.reste=Math.max(0, r.reste-reg.impute); r.res='Paiement de '+F(reg.montant)+' Ar (règlement '+reg.ref+') · à remettre en caisse';
    X.encRec=X.encRec||[]; X.encRec.unshift({id:'RCE-'+String(X.encRec.length+1).padStart(4,'0'), fa:key, plan:r.plan||'', cl:r.cl, rv:u||r.rv, enc:reg.montant, mode:v.mode, ref:v.ref, reg:reg.ref, st:ENC_LET, h:heureNow()});
    return reg; }
  return null; };

/* ── Tableaux de la section Règlements : présentation compacte, sans défilement horizontal ── */
(()=>{ if(document.getElementById('rg-tab-css')) return; const s=document.createElement('style'); s.id='rg-tab-css';
  s.textContent='.rg-tab table{font-size:12.5px}'
    +'.rg-tab thead th{padding:8px 9px;font-size:10.5px;white-space:normal;line-height:1.25}'
    +'.rg-tab tbody td{padding:7px 9px;vertical-align:top}'
    +'.rg-tab td.n,.rg-tab th.r{white-space:nowrap}'
    +'.rg-tab td .mini{white-space:normal}'
    +'.rg-tab td.n .mini{white-space:nowrap}'
    +'.rg-tab .b-sm{padding:4px 8px}'
    +'.rg-tab .bg{white-space:nowrap}';
  document.head.appendChild(s); })();

/* ── Ouverture de la saisie du règlement avec son contexte ── */
function ouvrir(ctx, facture, tc, montant){
  /* facture de démonstration créée par copie : le code client doit être celui du client nommé sur la facture */
  const d=facture&&fvDe(facture); if(d && ctx.cl && d.t===ctx.cl){ const c=clientCode(ctx.cl); if(c && d.tc!==c) d.tc=c; }
  if(facture && fvDe(facture) && (+fvDe(facture).rr||0)>0) rgDepuisFacture(facture);
  else if(tc) rgNouveau('C', tc, null, true);
  else return toast('Client introuvable','Aucune fiche client pour « '+(ctx.cl||'')+' » : le règlement ne peut pas être saisi','err');
  if(!X.rgS) return;
  X.rgS.ctx=ctx; X.rgS.retour=ctx.retour;
  if(montant>0){ rgSet('montant', montant); render(); }
}
/* Encaissement livreur existant (statut Saisi) */
W.encRegler = i => { const e=X.enc[i]; if(!e) return; if(e.st!=='Saisi') return toast('Encaissement '+e.st.toLowerCase(),'Seul un encaissement « Saisi » peut être encaissé','warn');
  const fa = e.fa || ((typeof facClient==='function'?facClient(e.cl):[]).find(d=>d.rr>0)||{}).n || '';
  /* montant proposé : la somme déclarée par le livreur (application mobile), sinon le dû */
  const base = (+e.enc||0)>0 ? +e.enc : e.du;
  ouvrir({src:'enc', id:e.id, cl:e.cl, retour:R_ENC}, fa, clientCode(e.cl), Math.min(base, fa&&fvDe(fa)?fvDe(fa).rr:base)); };
/* Nouvel encaissement livreur : choix de la facture et du livreur, puis saisie du règlement */
xmodal('enc-pre',()=>{ const L=typeof facOuvertes==='function'?facOuvertes():[];
  /* livreurs et chauffeurs actifs du référentiel (Paramétrage › Collaborateurs) */
  const liv=window.collabNoms?collabNoms(['Livreur','Chauffeur']):[...new Set((X.veh||[]).map(v=>v.ch).filter(c=>c&&c!=='—'))];
  return {s:'m',t:'Saisir un encaissement livreur',b:xnote('La somme encaissée se saisit ensuite dans l\'interface des règlements de vente, sur la facture choisie.','i')
    +'<div class="f" style="margin-top:10px"><label>Facture <span class="req">*</span></label>'+(L.length?'<select data-k="pf">'+L.map(x=>'<option value="'+x.n+'">'+x.n+' · '+esc(x.t||'')+' · reste '+F(facReste(x))+' Ar</option>').join('')+'</select>':'<input readonly value="Aucune facture ouverte">')+'</div>'
    +'<div class="f" style="margin-top:10px"><label>Livreur / encaisseur <span class="req">*</span></label><select data-k="pl">'+liv.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></div>',
    f:'<button class="b b-s" onclick="closeModal()">Annuler</button> '+(L.length?'<button class="b b-p" onclick="encPreOk()">Continuer vers la saisie du règlement</button>':'')}; });
W.encPreOk = () => { const m=document.querySelector('#overlay .mod'), fa=m.querySelector('[data-k=pf]').value, lv=m.querySelector('[data-k=pl]').value, d=fvDe(fa); closeModal();
  if(!d) return; ouvrir({src:'enc', nouveau:true, lv:lv, fa:fa, cl:d.t, du:facReste(d), retour:R_ENC}, fa, d.tc, facReste(d)); };
/* Recouvrement : encaisser une facture */
W.rpEncaisser = fa => { const r=(X.rec||[]).find(x=>x.fa===fa); if(!r) return; if(!(r.reste>0)) return toast('Facture soldée', fa+' : aucun reste dû','warn');
  ouvrir({src:'rec', fa:fa, cl:r.cl, retour:R_REC}, fa, clientCode(r.cl), Math.min(r.reste, fvDe(fa)?fvDe(fa).rr:r.reste)); };

/* Les anciennes fenêtres de saisie ouvrent désormais l'interface des règlements */
const modal0 = W.modal;
W.modal = function(k, arg){
  if(k==='enc-edit') return encRegler(arg);
  if(k==='enc-new') return modal0.call(this, 'enc-pre');
  return modal0.apply(this, arguments); };
/* Relance « Paiement reçu » : saisie du règlement ; Promesse et Litige : enregistrement inchangé */
const relance0 = W.validerRelance;
if(relance0) W.validerRelance = function(i){ const m=document.querySelector('#overlay .mod'), res=m&&m.querySelector('select').value;
  if(res==='Paiement reçu'){ const r=X.rec[i]; closeModal(); return rpEncaisser(r.fa); }
  return relance0.apply(this, arguments); };

/* ── Validation du règlement : mise à jour de l'encaissement livreur ou du recouvrement ── */
const valider0 = W.rgValider;
W.rgValider = function(){ const S_=X.rgS, ctx=S_&&S_.ctx, n0=DB.reglements.length;
  const out = valider0.apply(this, arguments);
  if(!ctx || DB.reglements.length===n0) return out;          /* règlement refusé (contrôles) : rien à mettre à jour */
  const reg=DB.reglements[DB.reglements.length-1], mt=+reg.montant||0, mode=(reg.modes&&reg.modes[0]&&reg.modes[0].mode)||reg.mode, ref=reg.refBanque||'';
  const surFa = fa => (reg.imputations||[]).filter(x=>x.facture===fa).reduce((s,x)=>s+x.montant,0);
  if(ctx.src==='enc'){
    if(ctx.nouveau){ X.enc.unshift({id:nouvId(), fa:ctx.fa, cl:ctx.cl, lv:ctx.lv, du:ctx.du, enc:mt, st:ENC_LET, h:heureNow(), mode:mode, ref:ref, reg:reg.ref, lettre:surFa(ctx.fa)}); }
    else { const e=X.enc.find(x=>x.id===ctx.id); if(e){ e.enc=Math.min(mt, e.du); e.mode=mode; e.ref=ref; e.reg=reg.ref; if(!e.fa && reg.imputations.length) e.fa=reg.imputations[0].facture;
      e.lettre=e.fa?surFa(e.fa):0; e.motif = e.enc<e.du ? (reg.obs||'Paiement partiel') : ''; e.st=ENC_LET; } }
    toast('Encaissement livreur encaissé et lettré', reg.ref+' · '+F(mt)+' Ar · à remettre en caisse (clôture caisse itinérante)','ok'); }
  if(ctx.src==='rec'){ const r=(X.rec||[]).find(x=>x.fa===ctx.fa), imp=surFa(ctx.fa);
    if(r){ r.reste=Math.max(0, r.reste-imp); r.res='Paiement de '+F(mt)+' Ar (règlement '+reg.ref+') · à remettre en caisse'; }
    /* somme détenue par le recouvreur : à remettre en caisse (Règlements › Encaissement itinérant › Clôture caisse itinérante) */
    X.encRec=X.encRec||[]; X.encRec.unshift({id:'RCE-'+String(X.encRec.length+1).padStart(4,'0'), fa:ctx.fa, plan:(r&&r.plan)||'', cl:ctx.cl, rv:r?r.rv:'', enc:mt, mode:mode, ref:ref, reg:reg.ref, st:ENC_LET, h:heureNow()});
    toast('Recouvrement mis à jour', ctx.fa+' · '+F(imp)+' Ar imputés · reste dû '+F(r?r.reste:0)+' Ar','ok'); }
  render(); return out; };

/* ── Écran Encaissement livreur ──
   Cycle : Saisi (somme à encaisser) → Encaissé et lettré (règlement saisi et affecté à la facture)
   → Reçu en caisse (clôture caisse itinérante). Plus de lettrage manuel ni de validation « reçu en caisse » ici. */
const ST_K = {'Saisi':'w', [ENC_LET]:'i', [ENC_RECU]:'o', 'Rejeté':'d'};
xscr(R_ENC,'Encaissements des livreurs',['Règlements','Encaissement livreur'],'REGLEMENT_GESTION',()=>{
  const par={}; X.enc.forEach(e=>{ if(e.st==='Rejeté') return; const p=par[e.lv]=par[e.lv]||{du:0,enc:0,cai:0}; p.du+=e.du; p.enc+=e.enc; if(e.st===ENC_LET) p.cai+=e.enc; });
  const n=st=>X.enc.filter(e=>e.st===st), som=L=>L.reduce((a,e)=>a+(+e.enc||0),0);
  return xnote('<b>Encaisser</b> : la somme est saisie dans l\'interface des règlements de vente, sur la facture (peut être inférieure au dû) ; le règlement est <b>affecté à la facture</b> dès l\'encaissement (statut <b>Encaissé et lettré</b>). '
      +'<b>Remise en caisse</b> : validée par la <a href="#/reglements/caisse-itinerante">clôture caisse itinérante</a> (statut <b>Reçu en caisse</b>). Un <b>écart de paiement</b> reste à encaisser (« Encaisser le solde »).','i')
   +xgrid(xkpi('À encaisser',n('Saisi').length,'','statut Saisi')+xkpi('Encaissés et lettrés',F(som(n(ENC_LET))),'Ar',n(ENC_LET).length+' à remettre en caisse')
    +xkpi('Reçus en caisse',F(som(n(ENC_RECU))),'Ar',n(ENC_RECU).length+' encaissement(s)')
    +xkpi('Écarts à reprendre',F(X.enc.filter(e=>e.st!=='Rejeté'&&e.st!=='Saisi'&&!e.repris).reduce((a,e)=>a+Math.max(0,e.du-e.enc),0)),'Ar','à encaisser à la prochaine livraison'))
   +'<div style="height:16px"></div>'
   /* Tableau compact (8 colonnes) : n° sous la pièce, livreur sous le client, règlement sous le mode, écart sous l'encaissé */
   +'<div class="rg-tab">'+xtable(['Facture / BL','Client · livreur','Mode · règlement','>Dû','>Encaissé · écart','Statut','Saisi le',''],X.enc.map((e,i)=>[
     '<b class="mono">'+esc(e.fa||e.liv||'')+'</b><div class="mini mono">'+e.id+'</div>', esc(e.cl)+'<div class="mini">'+esc(e.lv||'—')+'</div>',
     esc(e.mode||'—')+(e.reg?'<div class="mini mono">'+esc(e.reg)+'</div>':'')+(e.cci?'<div class="mini mono">'+esc(e.cci)+'</div>':''), F(e.du),
     F(e.enc)+(e.st==='Saisi'?'<div class="mini">déclaré</div>':'')
       +(e.repris?'<div class="mini">reporté sur '+e.repris+'</div>':e.st==='Saisi'?'':'<div class="mini" style="font-weight:600;color:'+(e.du-e.enc?'var(--danger)':'var(--ok)')+'">écart '+F(e.du-e.enc)+'</div>')
       +(e.reprend&&e.reprend.length?'<div class="mini">inclut '+e.reprend.join(', ')+'</div>':'')+(e.motif?'<div class="mini">'+esc(e.motif)+'</div>':''),
     xb(e.st, ST_K[e.st]||'n'), esc(e.h||''),
     e.st==='Saisi' ? '<button class="b b-p b-sm" onclick="encRegler('+i+')">Encaisser (règlement)</button>'
       : (e.st!=='Rejeté'&&!e.repris&&e.du-e.enc>0 ? '<button class="b b-s b-sm" onclick="soldeEnc('+i+')">Encaisser le solde</button>' : '')]),
     '<span>'+X.enc.length+' encaissements</span>')+'</div>'
   +'<div style="height:16px"></div>'+xcard('Suivi par livreur',xtable(['Livreur','>Dû','>Encaissé','>À remettre en caisse','>Écart'],Object.keys(par).map(k=>[esc(k),F(par[k].du),F(par[k].enc),F(par[k].cai),'<b>'+F(par[k].du-par[k].enc)+'</b>'])),'c12');
},{sub:'Saisie de la somme encaissée par le règlement de la facture · Saisi → Encaissé et lettré → Reçu en caisse (clôture caisse itinérante)',
   acts:()=>xbtn('Saisir un encaissement',"modal('enc-new')",'p')+(W.mobOuvrir?' '+xbtn('📱 Application mobile','mobOuvrir(\'enc\')','s'):'')});
})();
