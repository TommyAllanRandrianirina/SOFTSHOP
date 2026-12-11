/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — DOCUMENTS D'ACHAT ET DE VENTE
   Patron liste de documents (4.1) et saisie d'un document (4.2).
   ══════════════════════════════════════════════════════════════════ */

/* ─── Filtres standard d'une liste de documents (§4.1) ───────────── */
const trancheMontant = v => v<500000 ? 'Moins de 500 000 Ar' : v<=2000000 ? '500 000 à 2 000 000 Ar' : 'Plus de 2 000 000 Ar';
const FILT_V = {
  chips:[
    {l:'Ce mois',k:'per',on:true},
    {l:'État',k:'val',v:d=>d.el},
    {l:'Client',k:'val',v:d=>d.t},
    {l:'Dépôt',k:'val',v:d=>d.dep},
    {l:'Montant',k:'val',v:d=>trancheMontant(d.ttc),opts:['Moins de 500 000 Ar','500 000 à 2 000 000 Ar','Plus de 2 000 000 Ar']},
    {l:'Avec reliquat',k:'oui',t:d=>d.rel}
  ],
  /* « contenu des lignes » : seule la facture FV-2026-000142 a des lignes détaillées. */
  q:{ph:'N° de pièce, client, contenu des lignes…',
     txt:d=>[d.n,d.tyl,d.t,d.tc,d.el,d.se,d.dep].join(' ')+(d.n==='FV-2026-000142'?' '+LIGNES.map(l=>(l.a||'')+' '+l.d).join(' '):'')}
};

/* ─── Colonnes configurables (modale « Configurer les colonnes ») ── */
const COLS_DOC = [
  {k:'num',l:'N° de pièce',th:()=>'<th>N° de pièce</th>',
   td:d=>'<td class="mono"><b>'+esc(d.n)+'</b>'+(d.rel?' <span title="Reliquat en attente" style="color:var(--warn)">◐</span>':'')+'</td>'},
  {k:'date',l:'Date',th:()=>'<th>Date</th>',td:d=>'<td class="mono">'+esc(d.d)+'</td>'},
  {k:'tiers',l:'Tiers',th:cfg=>'<th>'+(cfg.tiersLabel||'Tiers')+'</th>',
   td:d=>'<td>'+(d.t?esc(d.t)+'<br><span class="mini">'+esc(d.tc)+'</span>':'<span class="mini">—</span>')+'</td>'},
  {k:'ech',l:'Échéance',th:()=>'<th>Échéance</th>',td:d=>{
    const retard=d.rr>0&&d.ec&&['02/08/2026','18/05/2026','17/06/2026'].includes(d.ec);
    return '<td class="mono" style="'+(retard?'color:var(--danger);font-weight:700':'')+'">'+(d.ec||'—')+'</td>';}},
  {k:'ht',l:'Montant HT',th:()=>'<th class="r">Montant HT</th>',td:d=>'<td class="n">'+F(d.ht)+'</td>'},
  {k:'ttc',l:'Montant TTC',th:()=>'<th class="r">Montant TTC</th>',td:d=>'<td class="n"><b>'+F(d.ttc)+'</b></td>'},
  {k:'rr',l:'Reste à régler',th:()=>'<th class="r">Reste à régler</th>',
   td:d=>'<td class="n" style="'+(d.rr>0?'color:var(--danger);font-weight:700':'color:var(--ink-3)')+'">'+(d.rr?F(d.rr):'—')+'</td>'},
  {k:'etat',l:'État',th:()=>'<th>État</th>',
   td:d=>'<td>'+badge(d.e,d.el)+(d.se?' <span class="bg bg-o" style="margin-left:3px">'+esc(d.se)+'</span>':'')+'</td>'},
  {k:'dep',l:'Dépôt',th:()=>'<th>Dépôt</th>',td:d=>'<td class="mini">'+esc(d.dep||'—')+'</td>'},
  {k:'site',l:'Site',th:()=>'<th>Site</th>',td:d=>'<td class="mini">'+esc(d.site||'Analakely')+'</td>'},
  {k:'cre',l:'Créateur',th:()=>'<th>Créateur</th>',td:d=>'<td class="mini">'+esc(d.cr||'—')+'</td>'}
];
/* Configuration de l'écran courant pour le profil courant : [{k,on}] dans l'ordre affiché. */
function colsDoc(key){
  const id=key+'|'+S.role;
  return S.cols[id] || COLS_DOC.map((c,i)=>({k:c.k,on:i<8}));
}

/* ─── Liste de documents (patron 4.1) ────────────────────────────── */
function listeDocs(cfg){
  const filtres=cfg.achat?{
    chips:[{l:'Ce mois',k:'per',on:true},{l:'État',k:'val',v:d=>d.el},{l:'Fournisseur',k:'val',v:d=>d.t},{l:'Dépôt',k:'val',v:d=>d.dep},{l:'Montant',k:'val',v:d=>trancheMontant(d.ttc),opts:['Moins de 500 000 Ar','500 000 à 2 000 000 Ar','Plus de 2 000 000 Ar']},{l:'Avec reliquat',k:'oui',t:d=>d.rel}],
    q:{ph:'N° de pièce, fournisseur, contenu des lignes…',txt:d=>[d.n,d.tyl,d.t,d.tc,d.el,d.se,d.dep].join(' ')}
  }:FILT_V;
  LISTES[cfg.k]=Object.assign({rows:cfg.data}, filtres);
  return {
    t:cfg.t, perm:cfg.perm, bc:cfg.bc,
    sub:()=>{const n=filtrer(cfg.k,cfg.data()).length; return n+' résultat'+(n>1?'s':'')+' · filtres persistés';},
    acts:()=>(can(cfg.perm)?'<button class="b b-p" onclick="'+(cfg.achat?'nouveauDocAchat()':'modal(\'nouveau-doc\')')+'">Nouveau</button>':'')
      +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
      +'<button class="b b-s" onclick="modal(\'colonnes\')">Colonnes</button>',
    r(){
      if(S.state==='loading') return skeleton(8);
      if(S.state==='error') return errState('Impossible de charger '+cfg.t.toLowerCase());
      let rows=filtrer(cfg.k,cfg.data());
      if(S.state==='empty') rows=[];
      S.rows=rows.map(d=>d.n);
      S.sel=new Set([...S.sel].filter(n=>S.rows.includes(n)));
      if(!rows.length) return barreFiltres(cfg.k)+emptyState(
        S.state==='empty'?'Aucun document':'Aucun résultat pour ces critères',
        S.state==='empty'?'Créez votre premier document ou importez vos données existantes.':'Aucun document ne correspond aux filtres actifs.',
        S.state==='empty'?'<button class="b b-p" onclick="'+(cfg.achat?'nouveauDocAchat()':'modal(\'nouveau-doc\')')+'">Nouveau document</button><button class="b b-s" onclick="go(\'/parametrage/imports\')">Importer</button>'
          :'<button class="b b-s" onclick="resetFiltres(\''+cfg.k+'\')">Réinitialiser les filtres</button>');
      const selN=S.sel.size;
      const cols=colsDoc(cfg.k).filter(c=>c.on).map(c=>COLS_DOC.find(x=>x.k===c.k));
      const totHT=rows.reduce((a,d)=>a+d.ht,0), totTTC=rows.reduce((a,d)=>a+d.ttc,0), totRR=rows.reduce((a,d)=>a+d.rr,0);
      return (selN?'<div class="note note-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>'
          +'<div><b>'+selN+' document'+(selN>1?'s':'')+' sélectionné'+(selN>1?'s':'')+'</b></div>'
          +'<div style="margin-left:auto;display:flex;gap:7px">'
          +'<button class="b b-s b-sm" onclick="modal(\'transformer\')">Transformer</button>'
          +'<button class="b b-s b-sm" onclick="go(\''+(cfg.achat?'/achats/reglements':'/ventes/reglements')+'\')">Règlements '+(cfg.achat?'fournisseurs':'clients')+'</button>'
          +'<button class="b b-s b-sm" onclick="modal(\'export\')">Exporter</button>'
          +'<button class="b b-s b-sm" onclick="S.sel=new Set();render()">Désélectionner</button></div></div>':'')
      + barreFiltres(cfg.k)
      + '<div class="tw"><table><thead><tr>'
      + '<th class="sel-col" style="width:34px"><input type="checkbox" aria-label="Tout sélectionner" onchange="selAll(this.checked)" '+(selN===rows.length?'checked':'')+'></th>'
      + cols.map(c=>c.th(cfg)).join('')+'<th></th></tr></thead><tbody>'
      + rows.map(d=>{
        const sel=S.sel.has(d.n);
        return '<tr class="clk '+(sel?'sel':'')+'" onclick="go(\'/document/'+d.n+'\')">'
        +'<td class="sel-col" onclick="event.stopPropagation()"><input type="checkbox" aria-label="Sélectionner '+esc(d.n)+'" '+(sel?'checked':'')+' onchange="selOne(\''+d.n+'\')"></td>'
        +cols.map(c=>c.td(d)).join('')
        +'<td class="act" onclick="event.stopPropagation()">'
        +'<button class="ra" title="Imprimer" onclick="imprimerDoc(\''+d.n+'\')">🖨</button>'
        +(can(cfg.perm)&&!['FRV','AV','BRF'].includes(d.ty)&&(d.e===2||d.e===3||(d.ty==='FV'&&d.e===6))?'<button class="ra" title="Transformer" onclick="modal(\'transformer\',\''+d.n+'\')">⇄</button>':'')
        +(d.rr>0&&can('REGLEMENT_GESTION')?'<button class="ra" title="Régler" onclick="modal(\'reglement\',\''+d.n+'\')">€</button>':'')
        +'<button class="ra" title="Autres actions" onclick="modal(\'actions-doc\',\''+d.n+'\')">⋯</button></td></tr>';}).join('')
      +'</tbody></table>'
      +'<div class="tfoot"><span>Sélection <b>'+(selN?F(rows.filter(d=>S.sel.has(d.n)).reduce((a,d)=>a+d.ttc,0)):'0')+' Ar</b></span>'
      +'<span>Total HT filtré <b>'+F(totHT)+' Ar</b></span>'
      +'<span>Total TTC filtré <b>'+F(totTTC)+' Ar</b></span>'
      +'<span>Reste à régler <b style="color:var(--danger)">'+F(totRR)+' Ar</b></span></div>'
      +pager(rows.length,rows.length)+'</div>';
    }
  };
}
SCR['/ventes/factures']=listeDocs({k:'/ventes/factures',t:'Factures',perm:'DOCUMENTS_VENTE_GESTION',bc:['Ventes','Factures'],
  tiersLabel:'Client',data:()=>DB.docs.filter(d=>d.ty==='FV')});
SCR['/ventes/documents']=listeDocs({k:'/ventes/documents',t:'Tous les documents de vente',perm:'DOCUMENTS_VENTE_GESTION',
  bc:['Ventes','Tous les documents'],tiersLabel:'Client',data:()=>DB.docs});
SCR['/ventes/devis']=listeDocs({k:'/ventes/devis',t:'Devis',perm:'DOCUMENTS_VENTE_GESTION',bc:['Ventes','Devis'],
  tiersLabel:'Client',data:()=>DB.docs.filter(d=>d.ty==='DV')});
SCR['/ventes/bons-livraison']=listeDocs({k:'/ventes/bons-livraison',t:'Bons de livraison',perm:'DOCUMENTS_VENTE_GESTION',
  bc:['Ventes','Bons de livraison'],tiersLabel:'Client',data:()=>DB.docs.filter(d=>d.ty==='BLV')});
SCR['/achats/documents']=listeDocs({achat:true,k:'/achats/documents',t:"Tous les documents d'achat",perm:'DOCUMENTS_ACHAT_GESTION',
  bc:['Achats','Tous les documents'],tiersLabel:'Fournisseur',data:()=>DB.achats});
SCR['/achats/commandes']=listeDocs({achat:true,k:'/achats/commandes',t:'Bons de commande',perm:'DOCUMENTS_ACHAT_GESTION',
  bc:['Achats','Bons de commande'],tiersLabel:'Fournisseur',data:()=>DB.achats.filter(d=>d.ty==='BC')});
SCR['/achats/factures']=listeDocs({achat:true,k:'/achats/factures',t:"Factures d'achat",perm:'DOCUMENTS_ACHAT_GESTION',
  bc:['Achats',"Factures d'achat"],tiersLabel:'Fournisseur',data:()=>DB.achats.filter(d=>d.ty==='FA')});
SCR['/achats/demandes-achat']=listeDocs({achat:true,k:'/achats/demandes-achat',t:"Demandes d'achat",perm:'DOCUMENTS_ACHAT_GESTION',
  bc:['Achats',"Demandes d'achat"],tiersLabel:'Fournisseur',data:()=>DB.achats.filter(d=>d.ty==='DA')});
SCR['/achats/receptions']=listeDocs({achat:true,k:'/achats/receptions',t:'Réceptions',perm:'DOCUMENTS_ACHAT_GESTION',
  bc:['Achats','Réceptions'],tiersLabel:'Fournisseur',data:()=>DB.achats.filter(d=>d.ty==='BRC')});

/* ─── Saisie d'un document (patron 4.2) ──────────────────────────── */
/* Conditionnement de vente par défaut de l'article (Catalogue › Conditionnements) : « 12 × Sac » ou « Unité » */
const condLigne = (l,achat) => { const c=achat?(window.condAchat&&window.condAchat(l.a)):(window.condVente&&window.condVente(l.a)); if(!c||!(l.q>0)) return 'Unité'; const n=l.q/c.qte; return Number.isInteger(n)?'<b>'+FQ(n)+'</b> × '+esc(c.lib):'Unité <span class="mini">('+esc(c.lib)+' non complet)</span>'; };
/* Lignes de démonstration d'un document sans détail en base : 2 à 4 articles dont le total HT égale celui de la pièce */
const lignesDemo = d => { let h=0; for(const c of d.n) h=(h*31+c.charCodeAt(0))>>>0; const A=ARTS(), achat=estAchat(d), k=2+h%3, parts=[[1],[.6,.4],[.5,.3,.2],[.4,.3,.2,.1]][k-1]||[.6,.4], L=[]; let reste=d.ht;
  for(let i=0;i<k;i++){ const a=A[(h+i*7)%A.length], ht=i===k-1?reste:Math.round(d.ht*parts[i]), pu0=achat?(a.cmup||a.pv*.7):a.pv, c=achat?(window.condAchat&&window.condAchat(a.r)):(window.condVente&&window.condVente(a.r)), q0=Math.max(1,Math.round(ht/pu0)), q=c&&c.qte>1?Math.max(1,Math.round(q0/c.qte))*c.qte:q0; reste-=ht;
    L.push({a:a.r,d:a.d,q:q,u:a.u,ht:ht,pu:Math.round(ht/q),tva:a.tva!=null?a.tva:20}); }
  return L; };
const LIGNES=[
  {a:'ART-00412',d:'Riz Makalioka 25 kg',dec:'—',q:12,u:'SAC',pu:118000,tva:20,rem:'5 %',ht:1345200},
  {a:'ART-00920',d:'Café Dzama 500 g',dec:'—',q:2,u:'U',pu:18900,tva:20,rem:'—',ht:37800},
  {a:null,d:'Livraison prévue le 20/08 au dépôt d\'Ivandry',dec:'',q:null,u:'',pu:null,tva:null,rem:'',ht:null}
];
/* Document ouvert : son numéro est dans l'adresse /document/{numéro}.
   FV-2026-000142 est le document détaillé de la maquette ; les autres sont
   présentés à partir de leurs données d'en-tête (voir docGenerique). */
const docCourant = () => { const n=S.route.split('/')[2]; return DB.docs.concat(DB.achats).find(d=>d.n===n)||DB.docs[0]; };
const estAchat = d => DB.achats.includes(d);
const LISTE_TYPE={FV:['Ventes','Factures'],FRV:['Ventes','Factures de retour'],AV:['Ventes','Factures d\'avoir'],DV:['Ventes','Devis'],BLV:['Ventes','Bons de livraison'],
  BC:['Achats','Bons de commande'],BRC:['Achats','Réceptions'],FA:['Achats',"Factures d'achat"],DA:['Achats',"Demandes d'achat"]};
SCR['/document'] = {
  get t(){ return docCourant().n; },
  get perm(){ return estAchat(docCourant())?'DOCUMENTS_ACHAT_GESTION':'DOCUMENTS_VENTE_GESTION'; },
  get bc(){ const d=docCourant(); return LISTE_TYPE[d.ty].concat(d.n); },
  sub:()=>{ const d=docCourant();
    return d.n==='FV-2026-000142' ? 'Facture · BOUTIQUE TANA CENTRE · 12/08/2026' : d.tyl+' · '+(d.t||'document interne')+' · '+d.d; },
  acts:()=>docCourant().n!=='FV-2026-000142' ? actsDocument(docCourant()) :
    '<button class="b b-s" onclick="modal(\'transformer\',\'FV-2026-000142\')">Transformer</button>'
    +'<button class="b b-s" onclick="modal(\'envoyer\')">Envoyer</button>'
    +'<button class="b b-s" onclick="imprimerDoc(\''+docCourant().n+'\')">Imprimer</button>'
    +'<button class="b b-p" onclick="modal(\'reglement\',\'FV-2026-000142\')">Régler</button>',
  r(){
    if(docCourant().n!=='FV-2026-000142') return docGenerique(docCourant());
    const etats=[['Brouillon',1],['Validé',1],['Facturé',0],['Réglé',0]];
    const totHT=1383000, rem=5500, tva=Math.round(totHT*.2);
    return '<div class="note note-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
      +'<div><b>Document validé.</b> Seuls les champs sans incidence comptable ni de stock restent modifiables (DOC-07). '
      +'La correction passe par une facture de retour.</div></div>'
    +'<div style="display:flex;gap:6px;align-items:center;margin-bottom:16px;flex-wrap:wrap">'
    +etats.map((e,i)=>'<span style="display:flex;align-items:center;gap:6px">'
      +'<span class="bg '+(e[1]?'bg-i':'bg-n')+'" style="opacity:'+(e[1]?1:.5)+'">'+e[0]+'</span>'
      +(i<3?'<span style="color:var(--line-2)">→</span>':'')+'</span>').join('')
    +'<span class="mini" style="margin-left:auto">Frise du cycle (DOC-02) : '
    +'<a onclick="go(\'/ventes/bons-livraison\')" style="color:var(--accent);cursor:pointer">BLV-2026-000318</a> → FV-2026-000142</span></div>'

    +'<div class="grid">'
    +'<div class="card c8"><div class="ch"><h3>En-tête</h3></div>'
      +'<div class="frow fr3">'
      +'<div class="f"><label>N° de pièce</label><input value="FV-2026-000142" readonly></div>'
      +'<div class="f"><label>Date du document <span class="req">*</span></label><input value="12/08/2026" readonly></div>'
      +'<div class="f"><label>Date d\'échéance</label><input value="11/09/2026" readonly></div></div>'
      +'<div class="frow fr2">'
      +'<div class="f"><label>Client <span class="req">*</span></label><input value="CLI-000142 · BOUTIQUE TANA CENTRE" readonly>'
        +'<span class="hint">Encours 2 340 000 Ar / plafond 5 000 000 Ar</span></div>'
      +'<div class="f"><label>Référence externe</label><input value="BC-CLIENT-2026-77" readonly></div></div>'
      +'<div class="frow fr3">'
      +'<div class="f"><label>Site</label><input value="Analakely" readonly></div>'
      +'<div class="f"><label>Dépôt <span class="req">*</span></label><input value="DEP-VENTE" readonly></div>'
      +'<div class="f"><label>Vendeur</label><input value="Tiana Randria" readonly></div></div>'
      +'<div class="f"><label>Commentaire de pied</label><textarea readonly>Règlement à 30 jours fin de mois. Marchandise voyageant aux risques du destinataire.</textarea></div>'
    +'</div>'

    +'<div class="card c4"><div class="ch"><h3>Pied</h3></div>'
      +[['Total brut',1420800],['Remises de ligne',-71000],['Remise globale',-5500]].map(l=>
        '<div class="tr"><span>'+l[0]+'</span><b>'+F(l[1])+'</b></div>').join('')
      +'<div class="tr" style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><span>Total HT</span><b>'+F(totHT)+'</b></div>'
      +'<div class="tr"><span>TVA 20 % sur '+F(totHT)+'</span><b>'+F(tva)+'</b></div>'
      +'<div class="tr big"><span>Total TTC</span><b>'+F(totHT+tva)+' Ar</b></div>'
      +'<div class="tr" style="margin-top:8px"><span>Réglé</span><b>0</b></div>'
      +'<div class="tr" style="color:var(--danger);font-weight:700"><span>Reste à régler</span><b>'+F(totHT+tva)+' Ar</b></div>'
      +'<hr class="hr"><div class="mini">RG-05 : les taxes sont calculées par taux sur la base remisée, jamais sur le total général.</div>'
    +'</div>'

    +'<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes</h3>'
      +'<span class="mini">saisie au clavier de bout en bout · F2 article · Ctrl+M commentaire · Entrée nouvelle ligne</span>'
      +'<button class="more" onclick="toast(\'Ajout de ligne\',\'Le document est validé : modification restreinte\',\'warn\')">+ Ajouter une ligne</button></div>'
      +'<div style="overflow:auto"><table><thead><tr><th style="width:34px">#</th><th>Article</th><th>Déclinaison</th>'
      +'<th class="r">Qté</th><th>Unité</th><th>Conditionnement</th><th class="r">P.U. HT</th><th class="r">TVA</th><th class="r">Remise</th>'
      +'<th class="r">Total HT</th><th></th></tr></thead><tbody>'
      +LIGNES.map((l,i)=>l.a===null
        ? '<tr><td class="mini">'+(i+1)+'</td><td colspan="9" style="color:var(--ink-2);font-style:italic">'+esc(l.d)+'</td>'
          +'<td class="act"><span class="mini">commentaire</span></td></tr>'
        : '<tr><td class="mini">'+(i+1)+'</td><td class="mono">'+esc(l.a)+'<br><span style="font-family:var(--sans);font-size:12.5px">'+esc(l.d)+'</span></td>'
          +'<td class="mini">'+esc(l.dec)+'</td><td class="n">'+FQ(l.q)+'</td><td class="mini">'+esc(l.u)+'</td><td class="mini">'+condLigne(l,false)+'</td>'
          +'<td class="n">'+F(l.pu)+'</td><td class="n">'+l.tva+' %</td><td class="n">'+esc(l.rem)+'</td>'
          +'<td class="n"><b>'+F(l.ht)+'</b></td>'
          +'<td class="act"><button class="ra" title="Modifier" onclick="toast(\'Modification restreinte\',\'Document validé (DOC-07)\',\'warn\')">✎</button></td></tr>').join('')
      +'</tbody></table></div>'
      +'<div class="tfoot"><span>3 lignes dont 1 commentaire</span><span>14 articles</span>'
      +'<span>Coût de revient <b>1 172 400 Ar</b></span><span>Marge estimée <b style="color:var(--ok)">210 600 Ar · 15,2 %</b></span></div>'
    +'</div></div>';
  }
};

/* Actions disponibles selon l'état du document (§4.2, tableau des états). */
function actsDocument(d){
  const p=estAchat(d)?'DOCUMENTS_ACHAT_GESTION':'DOCUMENTS_VENTE_GESTION';
  /* facture de retour et facture d'avoir : pièces terminales, sans transformation */
  return ((d.e===2||d.e===3||(d.ty==='FV'&&d.e===6))&&!['FRV','AV','BRF'].includes(d.ty)&&can(p)?'<button class="b b-s" onclick="modal(\'transformer\',\''+d.n+'\')">Transformer</button>':'')
    +'<button class="b b-s" onclick="modal(\'envoyer\',\''+d.n+'\')">Envoyer</button>'
    +'<button class="b b-s" onclick="imprimerDoc(\''+docCourant().n+'\')">Imprimer</button>'
    +(d.rr>0&&can('REGLEMENT_GESTION')?'<button class="b b-p" onclick="modal(\'reglement\',\''+d.n+'\')">Régler</button>':'');
}

/* Document autre que FV-2026-000142 : en-tête, état et pied sont tirés de
   ses données ; ses lignes ne figurent pas dans les données de démonstration. */
function docGenerique(d){
  const achat=estAchat(d), tiers=d.tc?DB.tiers.find(t=>t.c===d.tc):null, LD=lignesDemo(d);
  const etapes=['Brouillon','Validé',d.ty==='FV'||d.ty==='FA'?'Facturé':'Transformé','Réglé'];
  const atteint=d.e===1?1:d.e===6?4:2;
  const notes={
    1:['note-i','<b>Document en brouillon.</b> Tous les champs restent modifiables jusqu\'à la validation (DOC-07).'],
    3:['note-w','<b>Document partiellement transformé.</b> Il n\'est plus modifiable ; le reliquat reste à transformer (DOC-10).'],
    6:['note-o','<b>Document réglé.</b> Il n\'est plus modifiable ; il reste consultable et imprimable.']
  };
  const nt=notes[d.e]||['note-i','<b>Document validé.</b> Seuls les champs sans incidence comptable ni de stock restent modifiables (DOC-07). '
    +'La correction passe par '+(achat?'un bon de retour':'une facture de retour')+'.'];
  const ro=(l,v,h)=>'<div class="f"><label>'+l+'</label><input value="'+esc(v)+'" readonly>'+(h?'<span class="hint">'+h+'</span>':'')+'</div>';
  return '<div class="note '+nt[0]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
    +'<div>'+nt[1]+'</div></div>'
    +'<div style="display:flex;gap:6px;align-items:center;margin-bottom:16px;flex-wrap:wrap">'
    +etapes.map((e,i)=>'<span style="display:flex;align-items:center;gap:6px">'
      +'<span class="bg '+(i<atteint?'bg-i':'bg-n')+'" style="opacity:'+(i<atteint?1:.5)+'">'+e+'</span>'
      +(i<3?'<span style="color:var(--line-2)">→</span>':'')+'</span>').join('')
    +'<span class="mini" style="margin-left:auto">Frise du cycle (DOC-02) : '+esc(d.n)+(d.rel?' · reliquat en attente':'')+'</span></div>'
    +'<div class="grid">'
    +'<div class="card c8"><div class="ch"><h3>En-tête</h3></div>'
      +'<div class="frow fr3">'+ro('N° de pièce',d.n)+ro('Date du document',d.d)+ro('Date d\'échéance',d.ec||'—')+'</div>'
      +'<div class="frow fr2">'+ro(achat?'Fournisseur':'Client',d.tc?d.tc+' · '+d.t:'—',
          tiers&&tiers.pl?'Encours '+FS(tiers.enc)+' Ar / plafond '+FS(tiers.pl)+' Ar':'')
      +ro('Référence externe','—')+'</div>'
      +'<div class="frow fr3">'+ro('Site','Analakely')+ro('Dépôt',d.dep||'—')+ro(achat?'Acheteur':'Vendeur',d.cr)+'</div>'
    +'</div>'
    +'<div class="card c4"><div class="ch"><h3>Pied</h3></div>'
      +'<div class="tr"><span>Total HT</span><b>'+F(d.ht)+'</b></div>'
      +'<div class="tr"><span>TVA 20 % sur '+F(d.ht)+'</span><b>'+F(d.ttc-d.ht)+'</b></div>'
      +'<div class="tr big"><span>Total TTC</span><b>'+F(d.ttc)+' Ar</b></div>'
      /* Seules les factures se règlent ; les autres pièces n'ont pas de reste à régler. */
      +(d.ty==='FV'||d.ty==='FA'
        ?'<div class="tr" style="margin-top:8px"><span>Réglé</span><b>'+F(d.ttc-d.rr)+'</b></div>'
        +'<div class="tr"'+(d.rr>0?' style="color:var(--danger);font-weight:700"':'')+'><span>Reste à régler</span><b>'+F(d.rr)+' Ar</b></div>':'')
      +'<hr class="hr"><div class="mini">RG-05 : les taxes sont calculées par taux sur la base remisée, jamais sur le total général.</div>'
    +'</div>'
    +'<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes</h3><span class="mini">'+(d.e===1?'Brouillon : lignes modifiables':'Pièce validée : lecture seule')+'</span></div>'
      +'<div style="overflow:auto"><table><thead><tr><th style="width:34px">#</th><th>Article</th><th class="r">Qté</th><th>Unité</th><th>Conditionnement'+(achat?' d\'achat':' de vente')+'</th><th class="r">P.U. HT</th><th class="r">TVA</th><th class="r">Total HT</th></tr></thead><tbody>'
      +LD.map((l,i)=>'<tr><td class="mini">'+(i+1)+'</td><td class="mono">'+esc(l.a)+'<br><span style="font-family:var(--sans);font-size:12.5px">'+esc(l.d)+'</span></td><td class="n">'+FQ(l.q)+'</td><td class="mini">'+esc(l.u)+'</td><td class="mini">'+condLigne(l,achat)+'</td><td class="n">'+F(l.pu)+'</td><td class="n">'+l.tva+' %</td><td class="n"><b>'+F(l.ht)+'</b></td></tr>').join('')
      +'</tbody></table></div>'
      +'<div class="tfoot"><span>'+LD.length+' lignes</span><span>Total HT <b>'+F(d.ht)+' Ar</b></span><span class="mini">Lignes de démonstration : le détail réel n\'est conservé que pour FV-2026-000142.</span></div>'
    +'</div></div>';
}
