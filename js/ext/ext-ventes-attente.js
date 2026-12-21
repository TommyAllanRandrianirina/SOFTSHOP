/* ══════════════════════════════════════════════════════════════════
   POINT DE VENTE › VENTES EN ATTENTE — toutes les ventes à valider ou à récupérer
   Remplace la page d'attente du patron « Liste » (js/screens/patrons.js). Une seule liste pour :
   • Portail SOFTMARKET (portail client) : commandes reçues (ext-portail.js, PORTAIL_VA), en attente
     de validation — « Valider et récupérer » crée la commande client (BCV) validée, « Refuser » l'écarte ;
   • Application mobile : saisies du commercial hors connexion (ext-mobile.js, file de synchronisation),
     commandes synchronisées en brouillon, paniers validés depuis le smartphone du client (ext-selfscan.js) ;
   • Point de vente caisse : paniers des terminaux de scan en rayon et commandes par QR (ext-selfscan.js),
     paniers mis en attente en caisse (F6, pos.js) — « Récupérer en caisse » les charge dans l'écran de caisse.
   Recherche par scanner de codes-barres : n° de vente, référence client, n° de pièce ou QR de récupération
   retrouvent directement la vente, quel que soit le portail.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, R = '/point-de-vente/attente';
const VA = X.va = X.va || {q:'', sel:''};
const PORTAILS = ['SOFTMARKET','Application mobile','Point de vente caisse'];
/* Icônes des portails (tracé 24×24, même gabarit que les boutons d'action) */
const IC_P = {'SOFTMARKET':'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  'Application mobile':'<rect width="12" height="20" x="6" y="2" rx="2"/><path d="M11 18h2"/>',
  'Point de vente caisse':'<rect width="18" height="9" x="3" y="11" rx="1.5"/><path d="M6 11V5h8v6M14 7h4v4M7 15h2M11 15h2M15 15h2"/>'};
const icPortail = p => '<span class="va-ic" title="'+esc(p)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC_P[p]+'</svg></span>';
if(!document.getElementById('va-css')){ const st=document.createElement('style'); st.id='va-css';
  st.textContent='.va-p{display:flex;align-items:center;gap:8px;white-space:nowrap}'
    +'.va-ic{flex:0 0 28px;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;background:var(--neutral-100,#E9EBF0);color:var(--navy-700,#2E427B)}'
    +'.va-ic svg{width:16px;height:16px}'
    +'.va-acts{display:grid;grid-template-columns:repeat(3,30px);gap:6px;justify-content:start}'
    +'.va-p small{display:block;font-size:11.5px;color:var(--ink-3);white-space:normal}'
    +'.va-n{white-space:nowrap}'
    +'tr.va-sel td{background:#EEF2FB}';
  document.head.appendChild(st); }

const art = r => (typeof artDe==='function' ? artDe(r) : DB.articles.find(a=>a.r===r)) || {d:r, u:'', pv:0};
const ttcDe = L => Math.round(L.reduce((s,l)=>s+l.q*l.pu,0)*1.2);
const jsq = s => esc(s).replace(/'/g,"\\'");

/* ══ Ventes en attente de tous les portails, au même format ══
   {k clé, p portail, canal, n n°, codes (scannables), cl client, le, L lignes [{r,q,pu}], ttc, st [libellé, badge], obs,
    recup [libellé, action] | null, refus action | null, voir action} */
function ventes(){
  const L = [];
  /* Portail SOFTMARKET */
  ((W.PORTAIL_VA && PORTAIL_VA.liste()) || []).forEach(v=>{ const a=v.a, cl=(CLIENTS().find(c=>c.c===a.compte)||{n:a.compte}).n, lg=(a.lignes||[]).map(x=>({r:x.ref, q:+x.q||0, pu:+x.pu||art(x.ref).pv}));
    L.push({k:'P:'+a.id, p:'SOFTMARKET', canal:'Portail client · '+(a.userNom||a.user||''), n:a.id, codes:[a.id, a.refCli], cl:cl, le:a.le||v.recu, L:lg, ttc:+a.ttc||ttcDe(lg),
      st:a.controle?['Accord commercial','d']:['À valider','w'], obs:[a.refCli?'Réf. client '+a.refCli:'', a.dateSouhaitee?'Livraison souhaitée le '+a.dateSouhaitee:'', a.obs].filter(Boolean).join(' · '),
      recup:['Valider et récupérer en commande client', "vaValiderPortail('"+jsq(a.id)+"')"], refus:"vaRefuser('P:"+jsq(a.id)+"')"}); });
  /* Application mobile : file hors connexion, puis commandes synchronisées en brouillon */
  const M = X.mob || {queue:[]};
  M.queue.forEach(o=>{ const lg=(o.doc.lignes||[]).map(l=>({r:l.a, q:+l.q||0, pu:+l.pu||0}));
    L.push({k:'M:'+o.id, p:'Application mobile', canal:'Commercial hors connexion · '+(o.vendeur||''), n:o.id, codes:[o.id], cl:o.doc.t, le:o.h, L:lg, ttc:+o.doc.ttc||ttcDe(lg),
      st:['À synchroniser','n'], obs:(o.tour?'Tournée '+o.tour+' · ':'')+'GPS '+(o.gps||'—'),
      recup:['Synchroniser l\'application mobile', 'vaSyncMobile()'], refus:null}); });
  DB.docs.filter(d=>d.ty==='BCV' && d.el==='Brouillon' && /^Mobile /.test(d.origine||'')).forEach(d=>{ const lg=(d.lignes||[]).map(l=>({r:l.a, q:+l.q||0, pu:+l.pu||0}));
    L.push({k:'D:'+d.n, p:'Application mobile', canal:'Commercial · '+(d.cr||''), n:d.n, codes:[d.n, d.ref], cl:d.t, le:d.d, L:lg, ttc:+d.ttc||ttcDe(lg),
      st:['À valider','w'], obs:d.origine, recup:['Valider la commande client', "vaValiderDoc('"+d.n+"')"], refus:"vaRefuser('D:"+d.n+"')", voir:"go('/document/"+d.n+"')"}); });
  /* Scan en rayon et commandes par QR (smartphone du client → Application mobile ; terminaux et QR → caisse) */
  if(W.ssAttente) ssAttente();   /* reprend les commandes par QR */
  ((X.ss && X.ss.cmds) || []).filter(c=>/attente|préparation/i.test(c.st) && !/traitement/i.test(c.st)).forEach(c=>{ const lg=c.l.map(x=>({r:x[0], q:x[1], pu:art(x[0]).pv})), pret=/caisse/i.test(c.st);
    L.push({k:'S:'+c.id, p:c.term==='Smartphone client'?'Application mobile':'Point de vente caisse', canal:c.cq?'Commande par QR':'Scan en rayon · '+c.term, n:c.id, codes:[c.id], cl:c.cl, le:c.hist&&c.hist.length?c.hist[c.hist.length-1][0]:'',
      L:lg, ttc:ttcDe(lg), st:[c.sync===false?'Hors ligne · QR à scanner':pret?'En attente de caisse':/préparation/i.test(c.st)?'En préparation':'À valider par le client', pret?'w':'i'], obs:c.age!=null&&pret?'En attente depuis '+c.age+' min':'',
      recup:pret?['Récupérer en caisse', "vaCaisseSs('"+c.id+"')"]:null, refus:"vaRefuser('S:"+c.id+"')"}); });
  /* Paniers mis en attente en caisse (F6) */
  S.held.forEach((h,i)=>{ const lg=h.cart.map(l=>({r:l.r, q:l.q, pu:l.pv})), n='ATT-CAISSE-'+String(i+1).padStart(2,'0');
    L.push({k:'H:'+i, p:'Point de vente caisse', canal:'Caisse · panier mis en attente (F6)', n:n, codes:[n], cl:h.client||'Client comptoir', le:aujourdhui.slice(0,5), L:lg, ttc:ttcDe(lg),
      st:['Panier en attente','n'], obs:'', recup:['Récupérer en caisse', 'vaCaisseHeld('+i+')'], refus:"vaRefuser('H:"+i+"')"}); });
  L.forEach(v=>{ if(!v.voir) v.voir="modal('va-fiche','"+jsq(v.k)+"')"; });
  return L;
}
const vente = k => ventes().find(v=>v.k===k);

/* ══ Scanner : n° de vente, référence client, n° de pièce ou QR de récupération (SOFTSHOP/CMD/…) ══ */
const norm = s => String(s||'').trim().toUpperCase();
W.vaScan = code => { code=norm(code); if(!code) return;
  const qr=/^SOFTSHOP\/CMD\/([^|]+)/.exec(code), cle=qr?qr[1]:code;
  const v=ventes().find(x=>x.codes.some(c=>c && norm(c)===cle));
  const i=document.getElementById('va-scan'); if(i) i.value='';
  if(!v){ toast('Vente introuvable','« '+code.slice(0,40)+' » : aucune vente en attente ne correspond, tous portails confondus','err'); return; }
  VA.sel=v.k; X.tab.va=0; render(); modal('va-fiche', v.k);
  toast('Vente retrouvée', v.n+' · '+v.p+' · '+v.cl); };

/* ══ Actions ══ */
W.vaValiderPortail = id => { const n=PORTAIL_VA.valider(id); if(!n) return; closeModal(); VA.sel=''; go('/document/'+n); };
W.vaValiderDoc = n => { W.docvValider(n); closeModal(); render(); };
W.vaSyncMobile = () => { if(!(X.mob||{}).online) return toast('Application mobile hors connexion','La saisie sera transmise à la prochaine synchronisation de l\'application (réseau disponible)','warn'); closeModal(); W.mobSync(); };
W.vaCaisseSs = id => { closeModal(); openPOS(); if(POS) ssCharger(id); };
W.vaCaisseHeld = i => { const h=S.held.splice(i,1)[0]; if(!h) return; S.held.push(h); closeModal(); openPOS(); if(POS) reprendrePanier(); };
W.vaRefuser = k => { const v=vente(k); if(v) modal('va-refus', k); };
W.vaRefuserOk = k => { const v=vente(k); if(!v) return closeModal(); const el=document.querySelector('#overlay [data-k=vam]'), motif=el?el.value.trim():'', t=k.slice(0,2), id=k.slice(2);
  if(t==='P:') PORTAIL_VA.refuser(id, motif);
  else if(t==='D:'){ const i=DB.docs.findIndex(x=>x.n===id); if(i>=0) DB.docs.splice(i,1); }
  else if(t==='S:'){ const c=X.ss.cmds.find(x=>x.id===id); if(c){ c.st='Annulée'; (c.hist=c.hist||[]).push([aujourdhui.slice(0,5)+' '+new Date().toTimeString().slice(0,5), ROLES[S.role].u, 'Refusée dans Ventes en attente'+(motif?' : '+motif:'')]); } }
  else if(t==='H:') S.held.splice(+id,1);
  if(VA.sel===k) VA.sel='';
  xfin(['Vente refusée', v.n+' · '+v.p+(motif?' · '+motif:''), 'ok']); };

/* Boutons d'action : trois emplacements fixes (Voir, Valider / récupérer, Refuser) alignés d'une ligne à l'autre */
const raOff = (n,titre) => '<button class="ra ra-off" disabled title="'+esc(titre)+'" aria-label="'+esc(titre)+'">'+raSvg(n)+'</button>';
const actions = v => '<div class="va-acts">'+raBtn('eye','Voir',"event.stopPropagation();"+v.voir)
  +(v.recup?raBtn('check',v.recup[0],"event.stopPropagation();"+v.recup[1]):raOff('check','Non récupérable pour l\'instant'))
  +(v.refus?raBtn('ban','Refuser',"event.stopPropagation();"+v.refus):raOff('ban','Ne peut pas être refusée ici'))+'</div>';

/* ══ Écran ══ */
const EX = () => ventes().slice(0,4).map(v=>[v.n, v.p==='Point de vente caisse'&&/^SC-|^CQ-/.test(v.n)?'SOFTSHOP/CMD/'+v.n+'|t=…':v.codes.filter(Boolean).slice(-1)[0]]);
xscr(R, 'Ventes en attente', ['Point de vente','Ventes en attente'], 'VENTE_CREATION', () => {
  const T=ventes(), nb=p=>T.filter(v=>v.p===p).length, ong=xt('va'), L=ong?T.filter(v=>v.p===PORTAILS[ong-1]):T;
  return xgrid(PORTAILS.map(p=>xkpi(p, nb(p), nb(p)>1?'ventes':'vente', F(T.filter(v=>v.p===p).reduce((s,v)=>s+v.ttc,0))+' Ar TTC')).join('')
      +xkpi('Total en attente', T.length, '', F(T.reduce((s,v)=>s+v.ttc,0))+' Ar TTC'))
   +xgrid(xcard('Retrouver une vente par scanner de codes-barres','<div class="f"><label>Code-barres ou QR scanné</label><input id="va-scan" style="width:100%;font-size:16px;letter-spacing:.08em" placeholder="Scannez le n° de vente, la référence client ou le QR de récupération" autofocus onkeydown="if(event.key===\'Enter\')vaScan(this.value)"></div>'
       +'<div class="mini" style="margin-top:6px">Le scan retrouve directement la vente, quel que soit le portail : n° de commande du portail SOFTMARKET (PC-…) ou référence client, n° mobile (CM-MOB-…) ou n° de pièce, n° ou QR de récupération du scan en rayon (SC-…, CQ-…), panier mis en attente en caisse (ATT-CAISSE-…).</div>'
       +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"><span class="mini" style="align-self:center">Simulation :</span>'+EX().map(e=>'<button class="b b-s b-sm" title="'+esc(e[1])+'" onclick="vaScan(\''+jsq(e[1])+'\')">'+esc(e[0])+'</button>').join('')+'</div>','c12'))
   +xtabs('va', ['Tous les portails ('+T.length+')'].concat(PORTAILS.map(p=>p+' ('+nb(p)+')')))
   +xtable(['Portail','#N° de vente','Client','Reçue le','>Articles','>Montant TTC','Statut','Actions'], L.map(v=>[
       '<span class="va-p">'+icPortail(v.p)+'<span>'+esc(v.p)+'<small>'+esc(v.canal)+'</small></span></span>', '<b class="va-n">'+esc(v.n)+'</b>', esc(v.cl), esc(v.le||'—'),
       String(v.L.reduce((s,l)=>s+l.q,0)), F(v.ttc), xb(v.st[0], v.st[1]), actions(v)]))
   +'<div class="mini" style="margin-top:8px">Les commandes du portail SOFTMARKET arrivent ici, et non plus directement en brouillon dans Ventes › Commandes clients : la commande client est créée à la validation.</div>';
}, {sub:'Ventes à valider ou à récupérer, tous portails : SOFTMARKET, application mobile, point de vente caisse · recherche par scanner'});
/* Ligne retrouvée par le scanner : surlignée */
{ const o=W.render; W.render=function(){ const r=o.apply(this,arguments); if(S.route===R && VA.sel){ const v=vente(VA.sel);
    if(v) document.querySelectorAll('#pg td b').forEach(b=>{ if(b.textContent===v.n){ const tr=b.closest('tr'); if(tr) tr.classList.add('va-sel'); } }); } return r; }; }

/* ══ Fiche d'une vente en attente ══ */
xmodal('va-fiche', k => { const v=vente(k); if(!v) return {s:'m', t:'Vente en attente', b:xnote('Cette vente n\'est plus en attente (validée, récupérée ou refusée).','i'), f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'};
  const code=v.codes.filter(Boolean)[0];
  return {s:'l', t:'Vente en attente · '+v.n,
    b:'<div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap"><div><div class="va-p">'+icPortail(v.p)+'<b>'+esc(v.p)+'</b></div>'
       +'<div class="mini" style="margin-top:6px">'+esc(v.canal)+' · reçue le '+esc(v.le||'—')+'</div><h3 style="margin:8px 0 4px">'+esc(v.cl)+'</h3>'+xb(v.st[0], v.st[1])
       +(v.obs?'<div class="mini" style="margin-top:6px">'+esc(v.obs)+'</div>':'')+'</div>'
       +'<div style="text-align:center">'+(W.chQr?chQr(code, 110):'')+'<div class="mono" style="font-size:12px;margin-top:4px">'+esc(code)+'</div></div></div><div style="height:12px"></div>'
       +xtable(['Article','>Quantité','>P.U. HT','>Montant HT'], v.L.map(l=>[esc(art(l.r).d)+' <span class="mini mono">'+esc(l.r)+'</span>', F(l.q)+' '+esc(art(l.r).u||''), F(l.pu), F(l.q*l.pu)]),
         '<span>Montant TTC</span><b>'+F(v.ttc)+' Ar</b>'),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'+(v.refus?' <button class="b b-d" onclick="'+v.refus+'">Refuser</button>':'')
      +'<div class="sp">'+(v.recup?'<button class="b b-p" onclick="'+v.recup[1]+'">'+esc(v.recup[0])+'</button>':'')+'</div>'}; });
xmodal('va-refus', k => { const v=vente(k);
  return {s:'m', t:'Refuser la vente '+(v?v.n:''), b:(v&&v.p==='SOFTMARKET'?xnote('Le client verra sur le portail que sa commande n\'a pas été prise en charge, avec le motif. Le stock réservé est libéré.','w')+'<div style="height:10px"></div>':'')
      +'<div class="f"><label>Motif (facultatif)</label><input data-k="vam" style="width:100%" placeholder="Ex. article indisponible, client injoignable…"></div>',
    f:xpied(true, "vaRefuserOk('"+jsq(k)+"')", 'Refuser la vente')}; });
})();
