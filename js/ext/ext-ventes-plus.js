/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — EXT VENTES PLUS
   Remplace les stubs patrons.js pour :
     /ventes/commandes   → Commandes clients
     /ventes/reglements  → Règlements clients
   ══════════════════════════════════════════════════════════════════ */

/* ── Données démo enrichies ───────────────────────────────────────── */
(function(){
  /* Inject commandes si DB.docs en a peu */
  if(!DB.docs) DB.docs=[];
  const cmdExist = DB.docs.filter(d=>d.type==='CMD').length;
  if(cmdExist<4){
    const CMD_DEMO=[
      {ref:'CMD-2026-0041',type:'CMD',date:'2026-11-10',client:'Hôtel Princesse Bora',clientId:'C001',site:'Sainte-Marie',etat:'En cours',ht:1250000,ttc:1500000,lignes:3,origine:'Devis DEV-0028'},
      {ref:'CMD-2026-0040',type:'CMD',date:'2026-11-08',client:'Resort Lokobe',clientId:'C002',site:'Sainte-Marie',etat:'Livrée partiellement',ht:840000,ttc:1008000,lignes:5,origine:'Commande directe'},
      {ref:'CMD-2026-0039',type:'CMD',date:'2026-11-05',client:'Villa Manguier',clientId:'C003',site:'Antananarivo',etat:'Livrée',ht:320000,ttc:384000,lignes:2,origine:'Devis DEV-0025'},
      {ref:'CMD-2026-0038',type:'CMD',date:'2026-11-01',client:'Hôtel Orchidée',clientId:'C004',site:'Sainte-Marie',etat:'Annulée',ht:560000,ttc:672000,lignes:4,origine:'Devis DEV-0022'},
      {ref:'CMD-2026-0037',type:'CMD',date:'2026-10-28',client:'Spa Vanilla',clientId:'C005',site:'Sainte-Marie',etat:'Livrée',ht:980000,ttc:1176000,lignes:6,origine:'Commande directe'},
      {ref:'CMD-2026-0036',type:'CMD',date:'2026-10-20',client:'Hôtel Princesse Bora',clientId:'C001',site:'Sainte-Marie',etat:'Livrée',ht:2100000,ttc:2520000,lignes:8,origine:'Devis DEV-0019'},
    ];
    CMD_DEMO.forEach(c=>DB.docs.push(c));
  }

  if(!DB.reglements) DB.reglements=[];
})();

/* ══════════════════════════════════════════════════════════════════
   COMMANDES CLIENTS  /ventes/commandes
   ══════════════════════════════════════════════════════════════════ */
const CMD_S={q:'',etat:'',site:''};
const CMD_ETATS=['En cours','Livrée partiellement','Livrée','Annulée'];
const CMD_SITES=['Sainte-Marie','Antananarivo'];

function cmdRows(){
  return (DB.docs||[]).filter(d=>d.type==='CMD').filter(d=>{
    const q=CMD_S.q.toLowerCase();
    if(q && !d.ref.toLowerCase().includes(q) && !d.client.toLowerCase().includes(q)) return false;
    if(CMD_S.etat && d.etat!==CMD_S.etat) return false;
    if(CMD_S.site && d.site!==CMD_S.site) return false;
    return true;
  }).sort((a,b)=>b.date.localeCompare(a.date));
}

function cmdEtatBadge(e){
  const m={'En cours':'info','Livrée partiellement':'warn','Livrée':'ok','Annulée':'muted'};
  return '<span class="badge badge-'+(m[e]||'info')+'">'+e+'</span>';
}

function cmdKpis(rows){
  const total=rows.length;
  const enCours=rows.filter(r=>r.etat==='En cours').length;
  const partielle=rows.filter(r=>r.etat==='Livrée partiellement').length;
  const ca=rows.filter(r=>r.etat!=='Annulée').reduce((s,r)=>s+r.ttc,0);
  return '<div class="kpi-row">'+
    xkpi('Commandes','pilotage',total,'','')+
    xkpi('En cours','warn',enCours,'','')+
    xkpi('Livraison partielle','info',partielle,'','')+
    xkpi('CA commandé','ok','Ar '+F(ca),'','')+
  '</div>';
}

xscr('/ventes/commandes','Commandes clients',
  ['Ventes','/ventes/documents','Commandes clients'],
  'DOCUMENTS_VENTE_GESTION',
  function(){
    const rows=cmdRows();
    const totalHT=rows.reduce((s,r)=>s+r.ht,0);
    const totalTTC=rows.reduce((s,r)=>s+r.ttc,0);

    return '<div class="pg-head">'+
      '<div>'+
        '<h1>Commandes clients</h1>'+
        '<p class="sub">'+rows.length+' commande'+(rows.length>1?'s':'')+
        ' · HT '+F(totalHT)+' Ar · TTC '+F(totalTTC)+' Ar</p>'+
      '</div>'+
      '<div class="pg-act">'+
        xbtn('Nouvelle commande','+ Nouvelle commande',"go('/ventes/commandes/nouveau')")+
      '</div>'+
    '</div>'+
    cmdKpis(rows)+
    '<div class="filter-bar">'+
      '<input class="finp" placeholder="Réf., client…" value="'+CMD_S.q+'"'+
        ' oninput="CMD_S.q=this.value;W.cmdRefresh()">'+
      xsel('Tous les états',CMD_ETATS,CMD_S.etat,'CMD_S.etat=this.value;W.cmdRefresh()')+
      xsel('Tous les sites',CMD_SITES,CMD_S.site,'CMD_S.site=this.value;W.cmdRefresh()')+
    '</div>'+
    '<div id="cmd-wrap">'+W.cmdTable(rows)+'</div>';
  }
);

W.cmdTable=function(rows){
  if(!rows||!rows.length) return '<div class="empty-state"><p>Aucune commande trouvée</p></div>';
  var body=rows.map(function(r){
    return '<tr>'+
      '<td><b>'+r.ref+'</b></td>'+
      '<td>'+r.date+'</td>'+
      '<td>'+r.client+'</td>'+
      '<td>'+r.site+'</td>'+
      '<td class="muted">'+(r.origine||'—')+'</td>'+
      '<td class="num">'+r.lignes+'</td>'+
      '<td class="num">'+F(r.ht)+'</td>'+
      '<td class="num"><b>'+F(r.ttc)+'</b></td>'+
      '<td>'+cmdEtatBadge(r.etat)+'</td>'+
      '<td><button class="icon-btn" title="Ouvrir" onclick="toast(\''+r.ref+'\',\'info\')">'+
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>'+
      '</button></td>'+
    '</tr>';
  }).join('');
  var totHT=rows.reduce(function(s,r){return s+r.ht;},0);
  var totTTC=rows.reduce(function(s,r){return s+r.ttc;},0);
  return '<table class="data-table">'+
    '<thead><tr>'+
      '<th>Référence</th><th>Date</th><th>Client</th><th>Site</th>'+
      '<th>Origine</th><th>Lignes</th>'+
      '<th class="num">HT (Ar)</th><th class="num">TTC (Ar)</th>'+
      '<th>État</th><th></th>'+
    '</tr></thead>'+
    '<tbody>'+body+'</tbody>'+
    '<tfoot><tr>'+
      '<td colspan="6"><b>Total</b></td>'+
      '<td class="num"><b>'+F(totHT)+'</b></td>'+
      '<td class="num"><b>'+F(totTTC)+'</b></td>'+
      '<td colspan="2"></td>'+
    '</tr></tfoot>'+
  '</table>';
};

W.cmdRefresh=function(){
  var wrap=document.getElementById('cmd-wrap');
  if(wrap) wrap.innerHTML=W.cmdTable(cmdRows());
};

/* ══════════════════════════════════════════════════════════════════
   RÈGLEMENTS CLIENTS  /ventes/reglements
   ══════════════════════════════════════════════════════════════════ */
const RGL_S={tc:''};
function rglNouveau(){ modal('reglement',{tc:RGL_S.tc}); }
function rglPage(){
  const clients=DB.tiers.filter(t=>t.t==='C');
  const client=clients.find(t=>t.c===RGL_S.tc)||clients.find(t=>DB.docs.some(d=>d.ty==='FV'&&d.tc===t.c&&d.rr>0))||clients[0];
  if(client) RGL_S.tc=client.c;
  const rows=(DB.reglements||[]).filter(r=>r.clientId===RGL_S.tc||(!r.clientId&&client&&r.client===client.n))
    .sort((a,b)=>regDateKey(b.date)-regDateKey(a.date));
  const factures=DB.docs.filter(d=>d.ty==='FV'&&d.tc===RGL_S.tc);
  const restant=factures.reduce((s,d)=>s+(+d.rr||0),0);
  const encaisse=rows.reduce((s,r)=>s+(+r.montant||0),0);
  const nonAffecte=rows.reduce((s,r)=>s+(+r.nonAffecte||0),0);
  const clientSel=xsel(clients.map(t=>[t.c,t.n]),RGL_S.tc,'RGL_S.tc=this.value;render()','320px').replace('<select','<select id="rgl-client"');
  const lien=r=>r.imputations&&r.imputations.length
    ?r.imputations.map(x=>esc(x.facture)+' · '+esc(x.date)).join('<br>')
    :'—';
  return '<div class="pg-head"><div><h1>Règlements clients</h1><p class="sub">'+esc(client?client.n:'Aucun client')+
    ' · '+rows.length+' règlement(s) · '+factures.filter(d=>d.rr>0).length+' facture(s) ouverte(s)</p></div>'
    +'<div class="pg-act">'+(can('REGLEMENT_GESTION')?xbtn('Saisir un règlement','rglNouveau()','p'):'' )+'</div></div>'
    +'<div class="filters"><div class="f" style="flex-direction:row;align-items:center;gap:8px"><label for="rgl-client">Client</label>'
    +clientSel+'</div></div>'
    +'<div class="kpi-row">'+xkpi('Règlements',rows.length,'','Historique du client')
    +xkpi('Montant reçu',F(encaisse),'Ar','Tous modes confondus')
    +xkpi('Non imputé',F(nonAffecte),'Ar','Règlements non affectés')
    +xkpi('Reste des factures',F(restant),'Ar','Factures de vente ouvertes')+'</div>'
    +xtable(['#Référence','Date','Facture / échéance','Mode(s)','Montant reçu','Imputé','Non imputé'],
      rows.map(r=>['<b>'+esc(r.ref)+'</b>',esc(r.date),lien(r),esc(r.mode||'—'),'<b>'+F(r.montant)+'</b>',
        F(r.impute||0),F(r.nonAffecte||0)]),
      '<span>'+rows.length+' règlement(s) · Total reçu : <b>'+F(encaisse)+' Ar</b></span>');
}
xscr('/ventes/reglements','Règlements clients',
  ['Ventes','/ventes/documents','Règlements clients'],
  'REGLEMENT_GESTION',rglPage,{sub:'Historique des règlements par client et affectation aux échéances'});
