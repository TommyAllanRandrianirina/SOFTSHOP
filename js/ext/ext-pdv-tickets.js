/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — TICKETS DU JOUR (/point-de-vente/tickets)
   Remplace le stub patrons.js pour cet écran.
   ══════════════════════════════════════════════════════════════════ */

/* Données démo pour la session ouverte */
const TKJ_DATA=(function(){
  const modes=['Espèces','Espèces','MVola','Espèces','Carte bancaire','Orange Money','Espèces','MVola','Espèces','Espèces'];
  const etatsTk=['Validé','Validé','Validé','Annulé','Validé','Validé','Remboursé','Validé','Validé','Validé'];
  const clients=['—','BOUTIQUE TANA CENTRE','—','EPICERIE MAHAMASINA','—','—','SUPERETTE IVANDRY','—','—','—'];
  const caissiers=['Fara Rasoa','Fara Rasoa','Hery Rakoto','Fara Rasoa','Tiana Randria','Hery Rakoto','Fara Rasoa','Tiana Randria','Fara Rasoa','Hery Rakoto'];
  const artsList=[
    [{r:'ART-00412',d:'Riz Makalioka 25 kg',pu:118000,q:1},{r:'ART-01230',d:'Savon Sunlight 250 g',pu:2400,q:3}],
    [{r:'ART-00087',d:'Huile Soavita 5 L',pu:34500,q:2},{r:'ART-01455',d:'Eau Cristalline 1,5 L',pu:1800,q:6}],
    [{r:'ART-00920',d:'Café Dzama 500 g',pu:18900,q:1},{r:'ART-00551',d:'Sucre roux 1 kg',pu:5600,q:2}],
    [{r:'ART-01230',d:'Savon Sunlight 250 g',pu:2400,q:4}],
    [{r:'ART-02001',d:'Cahier 200 pages',pu:3400,q:5},{r:'ART-02110',d:'Stylo bille bleu',pu:900,q:10}],
    [{r:'ART-00412',d:'Riz Makalioka 25 kg',pu:118000,q:2}],
    [{r:'ART-01455',d:'Eau Cristalline 1,5 L',pu:1800,q:12},{r:'ART-00920',d:'Café Dzama 500 g',pu:18900,q:1}],
    [{r:'ART-00733',d:'Lait concentré 397 g',pu:7200,q:3},{r:'ART-01230',d:'Savon Sunlight 250 g',pu:2400,q:5}],
    [{r:'SRV-00010',d:'Livraison à domicile',pu:15000,q:1},{r:'ART-00412',d:'Riz Makalioka 25 kg',pu:118000,q:1}],
    [{r:'ART-01780',d:'Farine de blé 1 kg',pu:4800,q:3},{r:'ART-00551',d:'Sucre roux 1 kg',pu:5600,q:2}],
  ];
  return artsList.map((arts,i)=>({
    n:'TK-'+(2026000820+i+1),
    heure:String(7+Math.floor(i*0.9)).padStart(2,'0')+':'+String((i*17+3)%60).padStart(2,'0'),
    caissier:caissiers[i],
    client:clients[i],
    mode:modes[i],
    mt:arts.reduce((s,a)=>s+a.pu*a.q,0),
    st:etatsTk[i],
    arts:arts,
  }));
})();

/* État de l'écran */
const TKJ={q:'',st:'',mode:'',detail:''};

W.tkjDetail=ref=>{TKJ.detail=TKJ.detail===ref?'':ref; render();};
W.tkjAnnuler=ref=>{
  const tk=TKJ_DATA.find(t=>t.n===ref);
  if(!tk||tk.st!=='Validé'){ko('Annulation impossible','Le ticket n\'est pas dans un état validé.'); return;}
  tk.st='Annulé'; render(); ok('Ticket annulé',ref);
};
W.tkjRembourser=ref=>{
  const tk=TKJ_DATA.find(t=>t.n===ref);
  if(!tk) return; tk.st='Remboursé'; render(); ok('Remboursement enregistré',ref);
};
W.tkjReimprimer=ref=>ok('Réimpression envoyée',ref+' · ticket envoyé à l\'imprimante');
W.tkjReset=()=>{TKJ.q='';TKJ.st='';TKJ.mode='';render();};

/* Badges */
function tkjSt(s){return s==='Validé'?xb(s,'o'):s==='Annulé'?xb(s,'d'):s==='Remboursé'?xb(s,'w'):xb(s,'n');}
function tkjMBadge(m){return m==='Espèces'?xb('Espèces','n'):m==='MVola'?xb('MVola','i'):m==='Orange Money'?xb('Orange M.','w'):m==='Carte bancaire'?xb('CB','i'):xb(m,'n');}

xscr('/point-de-vente/tickets','Tickets du jour',['Point de vente','Tickets du jour'],'VENTE_CREATION',()=>{
  /* Filtrage */
  let L=TKJ_DATA.slice();
  if(TKJ.q) L=L.filter(t=>t.n.toLowerCase().includes(TKJ.q.toLowerCase())||t.client.toLowerCase().includes(TKJ.q.toLowerCase())||t.caissier.toLowerCase().includes(TKJ.q.toLowerCase()));
  if(TKJ.st) L=L.filter(t=>t.st===TKJ.st);
  if(TKJ.mode) L=L.filter(t=>t.mode===TKJ.mode);

  const totValide=L.filter(t=>t.st==='Validé').reduce((s,t)=>s+t.mt,0);
  const nbAnnules=L.filter(t=>t.st==='Annulé').length;

  /* En-tête */
  const entete='<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div>'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Tickets du jour</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+TKJ_DATA.length+'</span>'
    +'</div>'
    +'<div style="font-size:12.5px;color:var(--ink-2);margin-top:3px">Session : '+DB.session.num+' · Ouverte depuis '+DB.session.ouverte+'</div>'
    +'</div>'
    +'<button class="b b-s b-sm" onclick="tkjReset()">↺ Réinitialiser les filtres</button>'
    +'</div>';

  /* Filtres */
  const filtres='<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="N° ticket, client, caissier…" value="'+esc(TKJ.q)+'" oninput="TKJ.q=this.value;render()"></div>'
    +'<div style="min-width:150px"><label class="label-sm">ÉTAT</label>'
    +'<select class="inp" onchange="TKJ.st=this.value;render()">'
    +'<option value="">Tous les états</option>'
    +['Validé','Annulé','Remboursé'].map(s=>'<option'+(TKJ.st===s?' selected':'')+'>'+s+'</option>').join('')
    +'</select></div>'
    +'<div style="min-width:170px"><label class="label-sm">MODE DE PAIEMENT</label>'
    +'<select class="inp" onchange="TKJ.mode=this.value;render()">'
    +'<option value="">Tous les modes</option>'
    +['Espèces','MVola','Orange Money','Carte bancaire'].map(m=>'<option'+(TKJ.mode===m?' selected':'')+'>'+m+'</option>').join('')
    +'</select></div>'
    +'</div>';

  /* Table */
  const thead=['N° ticket','Heure','Caissier','Client','Paiement','>Montant','État',''];
  const thHtml='<thead><tr>'+thead.map(h=>h.startsWith('>')?'<th style="text-align:right">'+esc(h.slice(1))+'</th>':'<th>'+esc(h)+'</th>').join('')+'</tr></thead>';

  const tbodyHtml='<tbody>'+L.map(tk=>{
    const open=TKJ.detail===tk.n;
    const actions=tk.st==='Validé'
      ?'<button class="b b-s b-sm" onclick="tkjReimprimer(\''+tk.n+'\')" style="margin-right:4px">Réimprimer</button>'
       +'<button class="b b-s b-sm" onclick="tkjAnnuler(\''+tk.n+'\')">Annuler</button>'
      :tk.st==='Annulé'
      ?'<button class="b b-s b-sm" onclick="tkjRembourser(\''+tk.n+'\')">Rembourser</button>'
      :'<button class="b b-s b-sm" onclick="tkjReimprimer(\''+tk.n+'\')">Réimprimer</button>';

    const cells=[
      '<a href="#" onclick="tkjDetail(\''+tk.n+'\');return false" style="font-weight:600">'+(open?'▾ ':'▸ ')+'<span class="mono">'+esc(tk.n)+'</span></a>',
      tk.heure, esc(tk.caissier), esc(tk.client),
      tkjMBadge(tk.mode),
      '<b>'+F(tk.mt)+' Ar</b>',
      tkjSt(tk.st),
      actions
    ];

    const tr='<tr>'+cells.map((c,i)=>thead[i]&&thead[i].startsWith('>')?'<td style="text-align:right">'+c+'</td>':'<td>'+c+'</td>').join('')+'</tr>';

    if(!open) return tr;

    const detailHtml='<tr><td colspan="8" style="background:var(--surface-2);padding:10px 24px;border-bottom:1px solid var(--line)">'
      +'<div style="font-size:12.5px;font-weight:600;margin-bottom:6px;color:var(--ink-2)">Détail · '+esc(tk.n)+'</div>'
      +xtable(['Référence','Désignation','>Qté','>Prix unit.','>Total'],
        tk.arts.map(a=>['<span class="mono">'+esc(a.r)+'</span>',esc(a.d),FQ(a.q),F(a.pu)+' Ar','<b>'+F(a.pu*a.q)+' Ar</b>']))
      +'<div style="text-align:right;margin-top:6px;font-size:13px"><b>Total TTC : '+F(tk.mt)+' Ar</b></div>'
      +'</td></tr>';

    return tr+detailHtml;
  }).join('')+'</tbody>';

  /* Pied */
  const pied='<div style="display:flex;justify-content:space-between;padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +'<span>'+L.length+' ticket(s) affiché(s)'+(nbAnnules?' · <span style="color:var(--danger)">'+nbAnnules+' annulé(s)</span>':'')+'</span>'
    +'<span>Encaissé : <b>'+F(totValide)+' Ar</b></span>'
    +'</div>';

  return '<div>'
    +entete
    +filtres
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%">'+thHtml+tbodyHtml+'</table>'
    +'</div>'
    +pied
    +'</div>'
    +'</div>';
});
