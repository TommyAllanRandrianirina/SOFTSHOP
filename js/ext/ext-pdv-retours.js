/* ══════════════════════════════════════════════════════════════════
   POINT DE VENTE › RETOUR ET REMBOURSEMENT — retours des ventes encaissées en caisse
   Remplace la page d'attente du patron « Formulaire document » (js/screens/patrons.js).
   • Seules les ventes du portail point de vente sont reprises ici : tickets de caisse (TK-…) des
     tickets du jour (ext-pdv-tickets.js, TKJ_DATA), y compris ceux encaissés pendant la session.
     Une vente d'un autre portail (SOFTMARKET, application mobile, pièce de vente) est refusée :
     son retour passe par Ventes › Factures de retour.
   • Retour partiel ou total, ligne par ligne, dans la limite de la quantité vendue moins les retours déjà
     enregistrés. Motif obligatoire. Article remis en stock (dépôt du magasin, journal des stocks) ou mis au rebut.
   • Remboursement en espèces (sortie de caisse), par le mode de paiement du ticket, ou en bon d'achat
     (créé dans Ventes › Bons d'achat, ext-bons.js). Le ticket passe à « Retour partiel » ou « Remboursé ».
   Recherche par scanner de codes-barres : n° de ticket ou n° de retour.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, R = '/point-de-vente/retour', DEP = 'DEP-VENTE';
const RR = X.rr = X.rr || {sel:'', f:null, L:[]};
const MOTIFS = ['Article défectueux','Article non conforme à la commande','Erreur de caisse','Client a changé d\'avis','Date de péremption dépassée'];
const DEVENIRS = [['stock','Remis en stock (Magasin Analakely)'],['rebut','Mis au rebut (non revendable)']];
if(!document.getElementById('rr-css')){ const st=document.createElement('style'); st.id='rr-css';
  st.textContent='.rr-acts{display:grid;grid-template-columns:repeat(3,32px);gap:6px;justify-content:start}'
    +'.rr-acts > .ra + .ra{margin-left:0}'
    +'.rr-q{width:90px;text-align:right}'
    +'.rr-n{white-space:nowrap}'
    +'tr.rr-sel td{background:#EEF2FB}';
  document.head.appendChild(st); }

const jsq = s => esc(s).replace(/'/g,"\\'");
const heure = () => { const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const tk = n => TKJ_DATA.find(t=>t.n===n);
const retour = n => RR.L.find(r=>r.n===n);
/* Quantité déjà retournée d'une ligne du ticket */
const dejaRendu = (n,r) => RR.L.filter(x=>x.tk===n).reduce((s,x)=>s+x.L.filter(l=>l.r===r).reduce((a,l)=>a+l.q,0),0);
const reste = (t,a) => Math.max(0, a.q-dejaRendu(t.n,a.r));
const retournable = t => (t.st==='Validé' || t.st==='Retour partiel') && t.arts.some(a=>reste(t,a)>0);
const modeTk = t => t.mode && t.mode!=='Espèces' ? t.mode : '';

/* Démo : le ticket déjà « Remboursé » des tickets du jour a son retour enregistré */
if(!RR.L.length){ const t=TKJ_DATA.find(x=>x.st==='Remboursé');
  if(t) RR.L.push({n:'RT-2026-0001', tk:t.n, le:aujourdhui+' '+t.heure, caissier:t.caissier, client:t.client,
    L:t.arts.map(a=>({r:a.r, d:a.d, q:a.q, pu:a.pu})), m:t.mt, motif:'Article défectueux', dev:'stock', mode:'Espèces', ba:''}); }

/* ══ Scanner : n° de ticket (TK-…) ou n° de retour (RT-…) ══ */
const norm = s => String(s||'').trim().toUpperCase();
W.rrScan = code => { code=norm(code); if(!code) return;
  const i=document.getElementById('rr-scan'); if(i) i.value='';
  const r=retour(code); if(r){ RR.sel=r.tk; X.tab.rr=1; render(); modal('rr-fiche', r.n); return; }
  const t=tk(code);
  if(!t){ const autre=/^(PC-|CM-MOB-|SC-|CQ-|FV-|BLV-|BCV-|DV-)/.test(code) || DB.docs.some(d=>norm(d.n)===code);
    toast(autre?'Vente hors point de vente':'Ticket introuvable', autre?'« '+code.slice(0,40)+' » n\'a pas été encaissé en caisse : son retour se fait dans Ventes › Factures de retour'
      :'« '+code.slice(0,40)+' » : aucun ticket de caisse ne correspond', 'err'); return; }
  RR.sel=t.n; X.tab.rr=0; render();
  if(t.st==='Annulé') return toast('Ticket annulé', t.n+' a été annulé : il n\'y a rien à rembourser', 'err');
  if(!retournable(t)) return toast('Ticket déjà retourné', t.n+' : tous les articles ont déjà été retournés', 'warn');
  rrSaisir(t.n); };

/* ══ Saisie du retour ══ */
W.rrSaisir = n => { const t=tk(n); if(!t || !retournable(t)) return;
  RR.f = {tk:n, q:t.arts.map(()=>0), motif:'', dev:'stock', mode:'Espèces'}; modal('rr-saisie', n); };
W.rrTout = () => { const f=RR.f, t=tk(f.tk); f.q=t.arts.map(a=>reste(t,a)); renderOverlay(); };
W.rrQte = (i,el) => { const f=RR.f, t=tk(f.tk), a=t.arts[i]; let q=xnum(el.value); if(q<0) q=0;
  f.q[i]=q; el.classList.toggle('err', q>reste(t,a));
  const tot=document.getElementById('rr-tot'); if(tot) tot.textContent=F(t.arts.reduce((s,x,k)=>s+Math.min(f.q[k],reste(t,x))*x.pu,0))+' Ar'; };
W.rrValider = () => { const f=RR.f, t=tk(f.tk); if(!t) return closeModal();
  const L=t.arts.map((a,i)=>({r:a.r, d:a.d, q:f.q[i], pu:a.pu, max:reste(t,a)})).filter(l=>l.q>0);
  if(!L.length) return toast('Aucun article à retourner','Saisissez la quantité retournée d\'au moins une ligne','err');
  const trop=L.find(l=>l.q>l.max); if(trop) return toast('Quantité trop élevée', trop.d+' : '+FQ(trop.max)+' au plus (vendu moins déjà retourné)','err');
  if(!f.motif) return toast('Motif obligatoire','Choisissez le motif du retour','err');
  const n='RT-2026-'+String(Math.max(0,...RR.L.map(r=>+r.n.slice(-4)))+1).padStart(4,'0'), m=L.reduce((s,l)=>s+l.q*l.pu,0), h=heure();
  /* Stock : retour au dépôt du magasin et journal des stocks (les services ne sont pas stockés) */
  if(f.dev==='stock') L.forEach(l=>{ const a=DB.articles.find(x=>x.r===l.r); if(!a) return; a.q+=l.q;
    const s=DB.stkDep&&DB.stkDep[l.r]&&DB.stkDep[l.r][DEP]; if(s) s.re+=l.q;
    if(X.mvt) X.mvt.unshift([aujourdhui.slice(0,5)+' '+h,'Retour client',n,DEP,l.r,l.q,user()]); });
  /* Remboursement */
  let ba='';
  if(f.mode==='Espèces') CAISSE.encaisse-=m;
  else if(f.mode==='Bon d\'achat' && X.bons){ const d=new Date(); d.setMonth(d.getMonth()+3);
    ba='BA-2026-'+String(Math.max(0,...X.bons.map(b=>+b.n.slice(-4)))+1).padStart(4,'0');
    X.bons.unshift({n:ba, m:m, cl:t.client&&t.client!=='—'?t.client:'', emis:aujourdhui, valid:String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear(), st:'Émis', usage:''}); }
  RR.L.unshift({n:n, tk:t.n, le:aujourdhui+' '+h, caissier:user(), client:t.client, L:L.map(l=>({r:l.r, d:l.d, q:l.q, pu:l.pu})), m:m, motif:f.motif, dev:f.dev, mode:f.mode, ba:ba});
  t.st = t.arts.every(a=>reste(t,a)===0) ? 'Remboursé' : 'Retour partiel';
  RR.sel=t.n; RR.f=null; X.tab.rr=1;
  xfin(['Retour enregistré', n+' · '+t.n+' · '+F(m)+' Ar remboursés '+(f.mode==='Bon d\'achat'?'en bon d\'achat '+ba:f.mode==='Espèces'?'en espèces, tiroir ouvert':'par '+f.mode), 'ok']); };

/* Boutons d'action : trois emplacements fixes, alignés d'une ligne à l'autre */
const raOff = (n,titre) => '<button class="ra ra-off" disabled title="'+esc(titre)+'" aria-label="'+esc(titre)+'">'+raSvg(n)+'</button>';
const actTk = t => '<div class="rr-acts">'+raBtn('eye','Voir le ticket',"modal('tk-ticket','"+t.n+"')")
  +(retournable(t)?raBtn('undo','Enregistrer un retour',"rrSaisir('"+t.n+"')"):raOff('undo',t.st==='Annulé'?'Ticket annulé':'Tous les articles sont déjà retournés'))
  +raBtn('print','Réimprimer le ticket',"tkImprimer('"+t.n+"')")+'</div>';
const actRt = r => '<div class="rr-acts">'+raBtn('eye','Voir le retour',"modal('rr-fiche','"+r.n+"')")
  +raBtn('file','Ticket d\'origine '+r.tk,"modal('tk-ticket','"+r.tk+"')")
  +(r.ba?raBtn('tag','Bon d\'achat '+r.ba,"go('/ventes/bons-achat')"):raOff('tag','Pas de bon d\'achat'))+'</div>';
const stTk = s => s==='Validé'?xb(s,'o'):s==='Annulé'?xb(s,'d'):s==='Remboursé'?xb(s,'w'):xb(s,'i');
const devLib = v => (DEVENIRS.find(d=>d[0]===v)||['',''])[1];

/* ══ Écran ══ */
xscr(R, 'Retour et remboursement', ['Point de vente','Retour et remboursement'], 'VENTE_RETOUR', () => {
  const T=TKJ_DATA.filter(t=>t.st!=='Annulé'), ret=T.filter(retournable), jour=RR.L.filter(r=>r.le.slice(0,10)===aujourdhui), som=L=>L.reduce((s,r)=>s+r.m,0), ong=xt('rr');
  const EX=ret.slice(0,3).map(t=>t.n).concat(RR.L.slice(0,1).map(r=>r.n));
  return xgrid(xkpi('Tickets retournables', ret.length, '', 'ventes encaissées en caisse')
      +xkpi('Retours du jour', jour.length, '', F(som(jour))+' Ar remboursés')
      +xkpi('Remboursés en espèces', F(som(jour.filter(r=>r.mode==='Espèces'))), 'Ar', 'sortis de la caisse')
      +xkpi('En bons d\'achat', F(som(jour.filter(r=>r.mode==='Bon d\'achat'))), 'Ar', jour.filter(r=>r.ba).length+' bon(s) émis'))
   +xgrid(xcard('Retrouver un ticket par scanner de codes-barres','<div class="f"><label>Code-barres du ticket ou n° de retour</label><input id="rr-scan" style="width:100%;font-size:16px;letter-spacing:.08em" placeholder="Scannez le n° du ticket de caisse (TK-…) ou du retour (RT-…)" autofocus onkeydown="if(event.key===\'Enter\')rrScan(this.value)"></div>'
       +'<div class="mini" style="margin-top:6px">Seules les ventes encaissées au point de vente sont reprises. Une commande SOFTMARKET, une vente de l\'application mobile ou une facture se retourne dans Ventes › Factures de retour.</div>'
       +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"><span class="mini" style="align-self:center">Simulation :</span>'+EX.map(e=>'<button class="b b-s b-sm" onclick="rrScan(\''+e+'\')">'+e+'</button>').join('')+'</div>','c12'))
   +xtabs('rr', ['Tickets de caisse ('+T.length+')','Retours enregistrés ('+RR.L.length+')'])
   +(ong===0
     ? xtable(['#N° ticket','Encaissé le','Client','Paiement','>Articles','>Montant TTC','>Retourné','État','Actions'], T.map(t=>{ const rendu=t.arts.reduce((s,a)=>s+dejaRendu(t.n,a.r),0);
         return ['<b class="rr-n">'+esc(t.n)+'</b>', esc((t.date||aujourdhui)+' '+t.heure)+'<small class="mini" style="display:block">'+esc(t.caissier)+'</small>', esc(t.client&&t.client!=='—'?t.client:'Client comptoir'), esc(t.mode),
           FQ(t.arts.reduce((s,a)=>s+a.q,0)), F(t.mt), rendu?FQ(rendu):'—', stTk(t.st), actTk(t)]; }))
     : xtable(['#N° retour','Le','Ticket d\'origine','Client','>Articles','>Remboursé','Mode et motif','Actions'], RR.L.map(r=>[
         '<b class="rr-n">'+esc(r.n)+'</b>', esc(r.le), '<span class="mono">'+esc(r.tk)+'</span>', esc(r.client&&r.client!=='—'?r.client:'Client comptoir'),
         FQ(r.L.reduce((s,l)=>s+l.q,0)), F(r.m), esc(r.mode)+(r.ba?' <span class="mini mono">'+esc(r.ba)+'</span>':'')+'<small class="mini" style="display:block">'+esc(r.motif)+'</small>', actRt(r)])))
   +'<div class="mini" style="margin-top:8px">Un ticket annulé n\'apparaît pas : rien n\'a été encaissé. Les articles remis en stock reviennent dans le dépôt du magasin et le journal des stocks (« Retour client »).</div>';
}, {sub:'Retours des ventes encaissées au point de vente : retour partiel ou total, remise en stock, remboursement'});
/* Ticket retrouvé par le scanner : surligné */
{ const o=W.render; W.render=function(){ const r=o.apply(this,arguments); if(S.route===R && RR.sel)
    document.querySelectorAll('#pg td b.rr-n, #pg td span.mono').forEach(b=>{ if(b.textContent===RR.sel){ const tr=b.closest('tr'); if(tr) tr.classList.add('rr-sel'); } }); return r; }; }

/* ══ Fenêtre de saisie du retour ══ */
xmodal('rr-saisie', n => { const t=tk(n), f=RR.f;
  if(!t || !f) return {s:'m', t:'Retour', b:xnote('Ce ticket n\'est plus retournable.','i'), f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'};
  const modes=['Espèces'].concat(modeTk(t)?[modeTk(t)]:[]).concat(X.bons?['Bon d\'achat']:[]);
  return {s:'l', t:'Retour du ticket '+t.n,
    b:'<div class="mini">Encaissé le '+esc((t.date||aujourdhui)+' '+t.heure)+' · '+esc(t.caissier)+' · '+esc(t.client&&t.client!=='—'?t.client:'Client comptoir')+' · payé par '+esc(t.mode)+' · '+F(t.mt)+' Ar TTC</div><div style="height:10px"></div>'
      +xtable(['Article','>Vendu','>Déjà retourné','>Qté retournée','>P.U. TTC'], t.arts.map((a,i)=>{ const rs=reste(t,a);
          return [esc(a.d)+' <span class="mini mono">'+esc(a.r)+'</span>', FQ(a.q), FQ(a.q-rs),
            rs?'<input class="num rr-q" value="'+(f.q[i]||'')+'" placeholder="0" oninput="rrQte('+i+',this)" title="'+FQ(rs)+' au plus">':'<span class="mini">Retourné</span>', F(a.pu)]; }),
        '<span>Montant à rembourser</span><b id="rr-tot">'+F(t.arts.reduce((s,a,i)=>s+Math.min(f.q[i],reste(t,a))*a.pu,0))+' Ar</b>')
      +'<div style="display:flex;justify-content:flex-end;margin-top:6px">'+xbtn('Tout retourner','rrTout()','s',1)+'</div>'
      +'<div class="frow fr3" style="margin-top:10px"><div class="f"><label>Motif du retour *</label>'+xsel([['','Choisir…']].concat(MOTIFS), f.motif, 'X.rr.f.motif=this.value', '100%')+'</div>'
      +'<div class="f"><label>Article retourné</label>'+xsel(DEVENIRS, f.dev, 'X.rr.f.dev=this.value', '100%')+'</div>'
      +'<div class="f"><label>Remboursement</label>'+xsel(modes, f.mode, 'X.rr.f.mode=this.value', '100%')+'</div></div>'
      +'<div style="height:8px"></div>'+xnote('Espèces : le montant sort du tiroir-caisse de la session. Bon d\'achat : un bon du montant remboursé est créé, valable 3 mois, avec QR code.','i'),
    f:xpied(true, 'rrValider()', 'Enregistrer le retour')}; });

/* ══ Fiche d'un retour ══ */
xmodal('rr-fiche', n => { const r=retour(n); if(!r) return {s:'m', t:'Retour', b:xnote('Retour introuvable.','i'), f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'};
  return {s:'l', t:'Retour '+r.n,
    b:'<div class="mini">'+esc(r.le)+' · '+esc(r.caissier)+' · ticket d\'origine <span class="mono">'+esc(r.tk)+'</span></div>'
      +'<h3 style="margin:8px 0 4px">'+esc(r.client&&r.client!=='—'?r.client:'Client comptoir')+'</h3>'
      +'<div class="mini">Motif : '+esc(r.motif)+' · '+esc(devLib(r.dev))+' · remboursé '+(r.mode==='Espèces'?'en espèces':r.mode==='Bon d\'achat'?'en bon d\'achat '+esc(r.ba):'par '+esc(r.mode))+'</div><div style="height:10px"></div>'
      +xtable(['Article','>Qté retournée','>P.U. TTC','>Montant TTC'], r.L.map(l=>[esc(l.d)+' <span class="mini mono">'+esc(l.r)+'</span>', FQ(l.q), F(l.pu), F(l.q*l.pu)]),
        '<span>Montant remboursé</span><b>'+F(r.m)+' Ar</b>'),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-s" onclick="modal(\'tk-ticket\',\''+jsq(r.tk)+'\')">Voir le ticket d\'origine</button></div>'}; });
})();
