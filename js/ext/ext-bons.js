/* ══════════════════════════════════════════════════════════════════
   VENTES — BONS D'ACHAT ET PAIEMENT PAR POINTS DE FIDÉLITÉ
   • Bons d'achat créés à l'avance : numéro, montant, validité, client (facultatif), QR code du numéro.
   • Paiement par bon d'achat (numéro saisi ou scanné) ou par points de fidélité (correspondance de
     Ventes › Fidélisation › Fidélité client), sur une facture de vente et au point de vente.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, FID = () => W.FID_API;
const jour = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? Date.UTC(+m[3],+m[2]-1,+m[1]) : NaN; };
const AUJ = '14/08/2026';
const B = X.bons = [
  {n:'BA-2026-0001', m:50000, cl:'', emis:'01/08/2026', valid:'31/12/2026', st:'Émis', usage:''},
  {n:'BA-2026-0002', m:20000, cl:'BOUTIQUE TANA CENTRE', emis:'05/08/2026', valid:'30/09/2026', st:'Émis', usage:''},
  {n:'BA-2026-0003', m:10000, cl:'', emis:'15/07/2026', valid:'31/07/2026', st:'Émis', usage:''},
  {n:'BA-2026-0004', m:15000, cl:'', emis:'01/07/2026', valid:'31/12/2026', st:'Utilisé', usage:'TK-2026-00412'}];
const qrSvg = (txt, px) => { try{ const q=qrcode(0,'M'); q.addData(String(txt)); q.make(); return q.createSvgTag(px||3, 2); }catch(e){ return ''; } };
const etat = b => b.st!=='Émis' ? b.st : (jour(b.valid)<jour(AUJ) ? 'Expiré' : 'Valide');
{ const v = NAV.find(n=>n.id==='ventes'); if(v && !v.sub.some(s=>s[1]==='/ventes/bons-achat')) v.sub.push(['Bons d\'achat','/ventes/bons-achat']); }

X.baF = X.baF || {m:'', valid:'31/12/2026', cl:'', nb:1};
xscr('/ventes/bons-achat','Bons d\'achat',['Ventes','Bons d\'achat'],'DOCUMENTS_VENTE_GESTION',()=>{
  const f=X.baF;
  return xgrid(xcard('Créer des bons d\'achat',
      '<div class="frow fr3"><div class="f"><label>Montant du bon (Ar) *</label><input class="num" value="'+esc(f.m)+'" oninput="X.baF.m=this.value"></div>'
      +'<div class="f"><label>Valable jusqu\'au *</label><input value="'+esc(f.valid)+'" oninput="X.baF.valid=this.value" placeholder="jj/mm/aaaa"></div>'
      +'<div class="f"><label>Nombre de bons</label><input class="num" value="'+esc(f.nb)+'" oninput="X.baF.nb=this.value"></div></div>'
      +'<div class="frow fr2"><div class="f"><label>Réservé au client (facultatif)</label>'+xsel([['','Tout client']].concat(CLIENTS().map(c=>c.n)), f.cl, 'X.baF.cl=this.value')+'</div></div>'
      +'<div style="display:flex;justify-content:flex-end;margin-top:10px">'+xbtn('Créer les bons','baCreer()','p')+'</div>','c12')
    +xcard('Bons d\'achat ('+B.length+')', xtable(['QR','N° du bon','>Montant','Client','Émis le','Valable jusqu\'au','État',''], B.map((b,i)=>{ const e=etat(b);
        return ['<div style="width:56px">'+qrSvg(b.n,2)+'</div>', '<b class="mono">'+b.n+'</b>', F(b.m), esc(b.cl||'Tout client'), b.emis, b.valid,
          xb(e+(b.usage?' · '+b.usage:''), e==='Valide'?'o':e==='Utilisé'?'i':'w'),
          '<span style="white-space:nowrap">'+xbtn('Imprimer','baImprimer('+i+')','s',1)+(b.st==='Émis'?' '+xbtn('Annuler','baAnnuler('+i+')','s',1):'')+'</span>']; }),
      '<span>Le QR code porte le numéro du bon : il est scanné au paiement (facture ou point de vente)</span>'),'c12'));
},{sub:'Bons créés à l\'avance avec numéro et QR code, acceptés en paiement'});
W.baCreer = () => { const f=X.baF, m=xnum(f.m), nb=Math.max(1,Math.round(xnum(f.nb)||1));
  if(!(m>0)) return toast('Montant invalide','Saisissez le montant du bon','err');
  if(isNaN(jour(f.valid)) || jour(f.valid)<jour(AUJ)) return toast('Validité invalide','Date jj/mm/aaaa postérieure au '+AUJ,'err');
  const crees=[]; for(let k=0;k<nb;k++){ const n='BA-2026-'+String(Math.max(0,...B.map(b=>+b.n.slice(-4)))+1).padStart(4,'0');
    B.unshift({n:n, m:m, cl:f.cl, emis:AUJ, valid:f.valid, st:'Émis', usage:''}); crees.push(n); }
  X.baF={m:'', valid:f.valid, cl:'', nb:1}; render(); toast(nb+' bon(s) d\'achat créé(s)', crees.join(', ')+' · '+F(m)+' Ar','ok'); };
W.baAnnuler = i => { B[i].st='Annulé'; render(); toast('Bon annulé', B[i].n,'ok'); };
W.baImprimer = i => { const b=B[i], w=window.open('','_blank'); if(!w) return toast('Impression bloquée','Autorisez les fenêtres surgissantes','err');
  w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>'+b.n+'</title></head><body style="font-family:Arial;text-align:center;padding:30px">'
    +'<div style="display:inline-block;border:2px dashed #243569;border-radius:14px;padding:22px 30px"><div style="font-size:13px;color:#555">SOFTMARKET SARL</div><h2 style="margin:6px 0">BON D\'ACHAT</h2>'
    +'<div style="font-size:30px;font-weight:700">'+F(b.m)+' Ar</div>'+qrSvg(b.n,6)+'<div style="font-family:monospace;font-size:18px">'+b.n+'</div>'
    +'<div style="font-size:12px;margin-top:6px">Valable jusqu\'au '+b.valid+(b.cl?' · réservé à '+esc(b.cl):'')+'</div></div><script>window.onload=function(){window.print();}<\/script></body></html>');
  w.document.close(); };

/* ── Fenêtre de paiement par points / bon d'achat ── */
const clientCode = nom => { const c=CLIENTS().find(x=>x.n===nom); return c?c.c:''; };
const compte = nom => { const c=clientCode(nom); return c && X.pts && X.pts[c] ? X.pts[c] : null; };
const contexte = a => { if(a && a.doc){ const d=DB.docs.find(x=>x.n===a.doc); return {d:d, cl:d.t, du:d.rr}; }
  const brut=Math.round(S.cart.reduce((s,l)=>s+l.q*l.pv,0)*1.2), deja=(S.deduc||[]).reduce((s,x)=>s+x.m,0); return {cl:S.client||'', du:Math.max(0,brut-deja), brut:brut}; };
const valeurPoints = (pts, du) => { const P=FID().P, v=FID().valeurPts(pts); return P.conv.mode==='montant' ? v : Math.round(du*v/100); };
const argJ = a => JSON.stringify(a||{}).replace(/"/g,'&quot;');
/* Modes rattachés (Paramétrage › Modes de paiement : Bon d'achat, Points de fidélité) : actifs, et ouverts à la caisse au point de vente */
const actif = (lien, a) => typeof W.PM_LIEN_ACTIF!=='function' || W.PM_LIEN_ACTIF(lien, !(a && a.doc));
xmodal('paiement-fid', a => { const C=contexte(a), P=FID().P, cp=compte(C.cl), solde=cp?cp.solde:0;
  const deja=(S.deduc||[]).filter(x=>x.type==='points').reduce((s,x)=>s+x.pts,0), dispo=a&&a.doc?solde:solde-deja, prop=dispo>=P.seuil?Math.floor(dispo/P.conv.pts)*P.conv.pts:0;
  return {s:'m', t:'Payer par points de fidélité ou bon d\'achat', b:
    '<div class="tr big"><span>Montant dû</span><b>'+F(C.du)+' Ar</b></div>'
    +(actif('pts',a) ? '<div class="ch" style="margin-top:10px"><h3>Points de fidélité</h3><span class="mini">'+esc(P.conv.pts+' points = '+(P.conv.mode==='montant'?F(P.conv.val)+' Ar':P.conv.val+' % de remise'))+' · seuil '+P.seuil+' points</span></div>'
    +(C.cl ? '<div class="mini" style="margin-bottom:6px">'+esc(C.cl)+' : <b>'+dispo+'</b> point(s) disponible(s)</div>'
        +'<div style="display:flex;gap:8px;align-items:flex-end"><div class="f" style="width:160px"><label>Points à utiliser</label><input id="pf-pts" class="num" value="'+prop+'" oninput="pfMaj()"></div>'
        +'<div class="f" style="flex:1"><label>Montant correspondant</label><input id="pf-val" disabled value="'+F(Math.min(C.du, valeurPoints(prop, C.du)))+' Ar"></div>'
        +xbtn('Utiliser les points','pfPoints('+argJ(a)+')','p')+'</div>'
      : '<div class="mini">Choisissez d\'abord un client (F2) : les points sont rattachés au client.</div>') : '')
    +(actif('bon',a) ? '<div class="ch" style="margin-top:16px"><h3>Bon d\'achat</h3><span class="mini">scannez le QR code du bon ou saisissez son numéro</span></div>'
    +'<div style="display:flex;gap:8px;align-items:flex-end"><div class="f" style="flex:1"><label>N° du bon d\'achat</label><input id="pf-bon" class="mono" placeholder="BA-2026-0001" onkeydown="if(event.key===\'Enter\'){event.preventDefault();pfBon('+argJ(a)+');}"></div>'
    +xbtn('📷 Scanner','pfScan()','s')+xbtn('Appliquer le bon','pfBon('+argJ(a)+')','p')+'</div>'
    +'<div class="mini" style="margin-top:6px">Un bon est utilisé en une fois ; si son montant dépasse le montant dû, le surplus n\'est pas rendu.</div>' : ''),
    f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; });
W.pfMaj = () => { const a=MODAL&&MODAL.arg, C=contexte(a), n=xnum((document.getElementById('pf-pts')||{}).value)||0, v=document.getElementById('pf-val');
  if(v) v.value=F(Math.min(C.du, valeurPoints(n, C.du)))+' Ar'; };
W.pfScan = () => { const a=MODAL&&MODAL.arg, C=contexte(a), b=B.find(x=>etat(x)==='Valide' && (!x.cl || x.cl===C.cl) && !(S.deduc||[]).some(y=>y.ref===x.n)), i=document.getElementById('pf-bon');
  if(!b) return toast('Aucun QR code lu','Aucun bon valide à scanner','err'); if(i) i.value=b.n; toast('QR code lu', b.n+' · '+F(b.m)+' Ar','ok'); };
function finaliser(lignes, piece, cl){ lignes.forEach(l=>{
  if(l.type==='bon'){ const b=B.find(x=>x.n===l.ref); if(b){ b.st='Utilisé'; b.usage=piece; } }
  else { const cp=compte(cl); if(cp){ const avant=cp.solde; cp.solde-=l.pts; (cp.h=cp.h||[]).unshift([AUJ,'Utilisation · '+piece,-l.pts]); X.fidTransactions=X.fidTransactions||[]; X.fidTransactions.unshift({id:'FID-'+Date.now(),date:AUJ,client:clientCode(cl),programme:FID().P.code,piece,type:'utilisation',credit:0,debit:l.pts,avant,apres:cp.solde}); } } }); }
function appliquer(a, ligne){
  if(a && a.doc){ const d=DB.docs.find(x=>x.n===a.doc); d.paiements=(d.paiements||[]).concat([ligne]); d.rr=Math.max(0,d.rr-ligne.m);
    if(d.rr<=0){ d.e=6; d.el='Réglé'; } finaliser([ligne], d.n, d.t); closeModal(); render();
    return toast('Paiement enregistré', d.n+' · '+(ligne.type==='bon'?'bon '+ligne.ref:ligne.pts+' points')+' : '+F(ligne.m)+' Ar · reste '+F(d.rr)+' Ar','ok'); }
  S.deduc=(S.deduc||[]).concat([ligne]); closeModal(); renderPOS();
  if(S.encRetour){ S.encRetour=0; modal('encaissement'); }   /* retour à l'encaissement avec le reste à payer */
  toast(ligne.type==='bon'?'Bon d\'achat accepté':'Points utilisés', (ligne.type==='bon'?ligne.ref:ligne.pts+' points')+' · '+F(ligne.m)+' Ar déduits du total','ok');
}
W.pfPoints = a => { if(!actif('pts',a)) return toast('Mode désactivé','Points de fidélité inactif dans Paramétrage › Modes de paiement','err'); const P=FID().P, C=contexte(a), cp=compte(C.cl), n=xnum((document.getElementById('pf-pts')||{}).value)||0;
  const deja=(S.deduc||[]).filter(x=>x.type==='points').reduce((s,x)=>s+x.pts,0), dispo=(cp?cp.solde:0)-(a&&a.doc?0:deja);
  if(!cp) return toast('Aucun compte de points','Ce client n\'a pas de points de fidélité','err');
  if(n<P.seuil) return toast('Seuil non atteint','Minimum '+P.seuil+' points pour payer','err');
  if(n>dispo) return toast('Points insuffisants', dispo+' point(s) disponible(s)','err');
  if(n%P.conv.pts) return toast('Nombre de points','Utilisez un multiple de '+P.conv.pts+' points','err');
  const m=Math.min(C.du, valeurPoints(n, C.du)); if(!(m>0)) return toast('Rien à payer','Le montant dû est nul','err');
  appliquer(a, {type:'points', ref:n+' points', pts:n, m:m}); };
W.pfBon = a => { if(!actif('bon',a)) return toast('Mode désactivé','Bon d\'achat inactif dans Paramétrage › Modes de paiement','err'); const C=contexte(a), num=String((document.getElementById('pf-bon')||{}).value||'').trim().toUpperCase(), b=B.find(x=>x.n===num);
  if(!b) return toast('Bon inconnu', num||'Saisissez ou scannez le numéro du bon','err');
  const e=etat(b); if(e!=='Valide') return toast('Bon refusé', b.n+' · '+e+(b.usage?' ('+b.usage+')':''),'err');
  if(b.cl && b.cl!==C.cl) return toast('Bon refusé', b.n+' est réservé à '+b.cl,'err');
  if((S.deduc||[]).some(x=>x.ref===b.n)) return toast('Bon déjà appliqué', b.n,'err');
  if(!(C.du>0)) return toast('Rien à payer','Le montant dû est nul','err');
  appliquer(a, {type:'bon', ref:b.n, m:Math.min(b.m, C.du)}); };

/* ── API pour le module Règlements : bon d'achat et points de fidélité utilisés comme mode de règlement ── */
W.BA_API = {
  bon: n => B.find(x=>x.n===String(n||'').trim().toUpperCase()),
  etat: etat,
  /* Contrôle d'un bon pour un client (nom) : renvoie un message de refus ou '' */
  refus: (n, nomClient) => { const b=B.find(x=>x.n===String(n||'').trim().toUpperCase()); if(!b) return 'Bon inconnu';
    const e=etat(b); if(e!=='Valide') return b.n+' · '+e+(b.usage?' ('+b.usage+')':'');
    if(b.cl && b.cl!==nomClient) return b.n+' est réservé à '+b.cl; return ''; },
  scanner: nomClient => B.find(x=>etat(x)==='Valide' && (!x.cl || x.cl===nomClient)),
  utiliserBon: (n, piece) => { const b=B.find(x=>x.n===n); if(b){ b.st='Utilisé'; b.usage=piece; } },
  restaurerBon: n => { const b=B.find(x=>x.n===n); if(b && b.st==='Utilisé'){ b.st='Émis'; b.usage=''; } },
  P: () => FID().P,
  solde: code => (X.pts && X.pts[code] || {solde:0}).solde || 0,
  valeurPoints: valeurPoints,
  /* pts > 0 : utilisation (débit) ; pts < 0 : restitution (annulation du règlement) */
  mouvementPoints: (code, pts, piece, libelle) => { X.pts=X.pts||{}; const cp=X.pts[code]||(X.pts[code]={solde:0,h:[]}), avant=cp.solde||0; cp.solde=avant-pts;
    (cp.h=cp.h||[]).unshift([AUJ, libelle+' · '+piece, -pts]); X.fidTransactions=X.fidTransactions||[];
    X.fidTransactions.unshift({id:'FID-'+Date.now(), date:AUJ, client:code, programme:FID().P.code, piece:piece, type:pts>0?'utilisation':'annulation', credit:pts<0?-pts:0, debit:pts>0?pts:0, avant:avant, apres:cp.solde}); }
};

/* ── Facture de vente : bouton de paiement par points / bon ── */
{ const doc=SCR['/document'], o=doc.acts; doc.acts = function(){ let h=o.apply(this,arguments); const d=docCourant();
    if(d && d.ty==='FV' && d.rr>0 && (d.e===2||d.e===3) && (actif('bon',{doc:1})||actif('pts',{doc:1}))) h='<button class="b b-s" onclick="modal(\'paiement-fid\',{doc:\''+d.n+'\'})">Points / bon d\'achat</button>'+h;
    return h; }; }

/* Facture de vente : créditer les points à la validation de la facture, une seule fois. */
if(typeof W.docvValider==='function'){ const validerDocVente=W.docvValider; W.docvValider=function(n){ const d=DB.docs.find(x=>x.n===n), avant=d&&d.e; validerDocVente.apply(this,arguments);
  if(!d||avant!==1||d.e!==2||d.ty!=='FV'||!d.t) return;
  const api=W.DV_API, lignes=d.lignes||[], totalLignes=api?lignes.reduce((s,l)=>s+api.ttcL(d,l),0):0, ratio=totalLignes>0?d.ttc/totalLignes:1;
  const mouvements=lignes.map(l=>({r:l.a,q:l.q,montantTTC:api?api.ttcL(d,l)*ratio:undefined}));
  const r=FID().crediter(d.tc||clientCode(d.t),mouvements,d.d||AUJ,d.n);
  if(r.gagnes) toast('Points fidélité crédités',r.gagnes+' point(s) · facture '+d.n+' · solde '+r.solde,'ok');
}; }

/* ── Point de vente : bouton, déductions affichées, finalisation à l'encaissement ── */
{ const o=W.renderPOS; W.renderPOS = function(){ o.apply(this,arguments);
    const zh=document.querySelector('.pos .poscart .zh'); if(zh && !zh.querySelector('.pf-btn') && S.cart && S.cart.length && (actif('bon')||actif('pts')))
      zh.insertAdjacentHTML('beforeend','<button class="b b-s b-sm pf-btn" onclick="modal(\'paiement-fid\',{pos:1})" title="Payer par points de fidélité ou bon d\'achat">🎟 Bon / points</button>');
    if(zh && S.cart && S.cart.length && S.client && FID().eligibilite){ const code=clientCode(S.client), refus=FID().eligibilite(code), prevision=refus?0:FID().points(S.cart.map(l=>({r:l.r,q:l.q})),AUJ).det.reduce((s,x)=>s+x.n,0), compteCl=compte(S.client);
      let prev=zh.querySelector('.fid-preview'); if(!prev){ prev=document.createElement('span'); prev.className='fid-preview mini'; prev.style.cssText='margin-left:8px;color:var(--ok)'; zh.appendChild(prev); }
      prev.textContent=refus?'Fidélité indisponible · '+refus:'Fidélité · +'+prevision+' point(s) prévus · solde '+(compteCl?compteCl.solde:0); } else if(zh){ const prev=zh.querySelector('.fid-preview'); if(prev) prev.remove(); }
    const big=[...document.querySelectorAll('.pos .tr.big')].pop(), D=S.deduc||[];
    if(big && D.length){ const brut=Math.round(S.cart.reduce((s,l)=>s+l.q*l.pv,0)*1.2);
      big.insertAdjacentHTML('afterend', D.map((x,i)=>'<div class="tr" style="color:var(--ok)"><span>'+(x.type==='bon'?'Bon d\'achat '+x.ref:'Points de fidélité ('+x.pts+')')
        +' <button class="ra" title="Retirer" onclick="S.deduc.splice('+i+',1);renderPOS()">✕</button></span><b>−'+F(x.m)+'</b></div>').join('')
        +'<div class="tr big"><span>Reste à payer</span><b>'+F(Math.max(0,brut-D.reduce((s,x)=>s+x.m,0)))+' Ar</b></div>'); }
  }; }
{ const o=W.encaisser; W.encaisser = function(){ const D=(S.deduc||[]).slice(), cl=S.client, panier=S.cart.map(l=>({r:l.r,q:l.q})), brut=Math.round(S.cart.reduce((s,l)=>s+l.q*l.pv,0)*1.2), mode=(MODES_PAIEMENT[S.pay.mode]||[])[2], prochain=CAISSE.prochain; o.apply(this,arguments);
    if(panier.length && !S.cart.length){ const piece='TK-2026-00'+prochain; finaliser(D, piece, cl);
      if(cl && mode!=='Crédit' && FID().crediter){ const c=clientCode(cl), net=Math.max(0,brut-D.reduce((s,x)=>s+x.m,0)), facteur=brut?net/brut:1;
        const gagn=FID().crediter(c,panier.map(l=>({r:l.r,q:l.q,facteur})),AUJ,piece);
        if(gagn.gagnes) toast('Points fidélité crédités',gagn.gagnes+' point(s) · nouveau solde '+gagn.solde+' · expirent le '+gagn.expiration,'ok'); }
      S.deduc=[]; if(D.length) toast('Paiement complémentaire', D.map(x=>x.type==='bon'?x.ref:x.pts+' points').join(', ')+' enregistré(s)','ok'); }
  }; }
})();
