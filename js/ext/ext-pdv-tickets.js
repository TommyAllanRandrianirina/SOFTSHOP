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
const tkjOk=(t,d)=>toast(t,d||'','ok'), tkjKo=(t,d)=>toast(t,d||'','err');

window.tkjDetail=ref=>{TKJ.detail=TKJ.detail===ref?'':ref; render();};
window.tkjAnnuler=ref=>{
  const tk=TKJ_DATA.find(t=>t.n===ref);
  if(!tk||tk.st!=='Validé'){tkjKo('Annulation impossible','Le ticket n\'est pas dans un état validé.'); return;}
  tk.st='Annulé'; render(); tkjOk('Ticket annulé',ref);
};
window.tkjRembourser=ref=>{
  const tk=TKJ_DATA.find(t=>t.n===ref);
  if(!tk) return; tk.st='Remboursé'; render(); tkjOk('Remboursement enregistré',ref);
};
window.tkjReimprimer=ref=>{ if(tkImprimer(ref)) tkjOk('Réimpression envoyée',ref+' · ticket envoyé à l\'imprimante'); };
window.tkjReset=()=>{TKJ.q='';TKJ.st='';TKJ.mode='';render();};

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
       +tkBtnPdf(tk.n)
       +'<button class="b b-s b-sm" onclick="tkjAnnuler(\''+tk.n+'\')">Annuler</button>'
      :tk.st==='Annulé'
      ?'<button class="b b-s b-sm" onclick="tkjRembourser(\''+tk.n+'\')">Rembourser</button>'
      :'<button class="b b-s b-sm" onclick="tkjReimprimer(\''+tk.n+'\')" style="margin-right:4px">Réimprimer</button>'+tkBtnPdf(tk.n);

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

/* ── Ticket de caisse : impression directe ou fichier PDF ───────────────
   Même texte pour les deux sorties (40 colonnes, police à chasse fixe) :
   ticket 80 mm. Le PDF est construit ici, sans bibliothèque (texte Courier,
   encodage WinAnsi). Chaque vente encaissée rejoint les tickets du jour et
   ouvre l'aperçu du ticket. */
const TK_COL=40;
const tkTxt=v=>String(v==null?'':v).replace(/[\u00A0\u202F]/g,' ').replace(/[›»]/g,'>').replace(/[‘’]/g,'\'').replace(/[–—]/g,'-');
const tkCentre=t=>{ t=tkTxt(t).slice(0,TK_COL); return ' '.repeat(Math.floor((TK_COL-t.length)/2))+t; };
/* Montants jusqu'aux dizaines de milliards : « 10 000 000 000 Ar » (17 caractères), cadrés à droite.
   Libellé et montant trop longs pour une ligne : le montant passe à la ligne suivante, jamais tronqué. */
const tkLigne=(g,d)=>{ g=tkTxt(g); d=tkTxt(d);
  return g.length+1+d.length<=TK_COL ? g.padEnd(TK_COL-d.length)+d : g.slice(0,TK_COL)+'\n'+d.slice(-TK_COL).padStart(TK_COL); };
const tkSep='-'.repeat(TK_COL);
window.tkLignes=ref=>{
  const tk=TKJ_DATA.find(t=>t.n===ref); if(!tk) return null;
  const ht=Math.round(tk.mt/1.2), L=[];
  L.push(tkCentre(DB.societe||'SOFTSHOP'), tkCentre((DB.site||'Analakely')+' - '+(tk.caisse||'Caisse 1')), '');
  L.push(tkLigne('Ticket '+tk.n, tk.st!=='Validé'?tk.st.toUpperCase():''));
  L.push(tkLigne((tk.date||aujourdhui)+' '+tk.heure, 'Caissier : '+tk.caissier));
  L.push(tkLigne('Client : '+(tk.client&&tk.client!=='—'?tk.client:'Client comptoir'),''), tkSep);
  tk.arts.forEach(a=>{ L.push(tkTxt(a.d).slice(0,TK_COL)); L.push(tkLigne('  '+FQ(a.q)+' x '+F(a.pu), F(a.pu*a.q)+' Ar')); });
  L.push(tkSep, tkLigne('Total HT',F(ht)+' Ar'), tkLigne('TVA 20 %',F(tk.mt-ht)+' Ar'));
  (tk.deduc||[]).forEach(x=>L.push(tkLigne(x.l,'-'+F(x.m)+' Ar')));
  L.push(tkLigne('TOTAL TTC',F(tk.mt-(tk.deduc||[]).reduce((s,x)=>s+x.m,0))+' Ar'), tkSep);
  L.push(tkLigne('Paiement : '+tk.mode,''));
  if(tk.remis) L.push(tkLigne('Montant remis',F(tk.remis)+' Ar'));
  if(tk.rendu) L.push(tkLigne('Monnaie rendue',F(tk.rendu)+' Ar'));
  if(tk.ref) L.push(tkLigne('Référence',tk.ref));
  L.push('', tkCentre('Merci de votre visite !'), tkCentre(tk.arts.reduce((s,a)=>s+a.q,0)+' article(s)'));
  return L.join('\n').split('\n');
};
/* Impression directe : fenêtre au format du ticket, dialogue d'impression du poste */
window.tkImprimer=ref=>{
  const L=tkLignes(ref); if(!L) return false;
  const w=window.open('','_blank','width=420,height=720'); if(!w){ tkjKo('Impression bloquée','Autorisez les fenêtres surgissantes pour imprimer le ticket'); return false; }
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+esc(ref)+'</title>'
    +'<style>@page{size:80mm auto;margin:4mm}body{margin:0}pre{font:11px/1.35 \'Courier New\',monospace;margin:0}</style></head>'
    +'<body><pre>'+esc(L.join('\n'))+'</pre><script>window.onload=function(){window.print();}<\/script></body></html>');
  w.document.close(); return true;
};
/* PDF : une page de 80 mm de large, hauteur selon le nombre de lignes */
window.tkPdf=ref=>{
  const L=tkLignes(ref); if(!L) return;
  const t=8, h=t*1.35, mg=14, larg=226.77, haut=Math.ceil(mg*2+L.length*h);
  const pdfTxt=v=>v.replace(/[^\x20-\xFF]/g,'?').replace(/([\\()])/g,'\\$1');
  const flux='BT /F1 '+t+' Tf '+h.toFixed(2)+' TL '+mg+' '+(haut-mg-t).toFixed(2)+' Td\n'+L.map(l=>'('+pdfTxt(l)+') Tj T*').join('\n')+'\nET';
  const obj=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+larg+' '+haut+'] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
    '<< /Length '+flux.length+' >>\nstream\n'+flux+'\nendstream',
    '<< /Title ('+pdfTxt('Ticket '+ref)+') /Producer (SOFTSHOP 2.0) >>'];
  let pdf='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const pos=[];
  obj.forEach((o,i)=>{ pos.push(pdf.length); pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'; });
  const xref=pdf.length;
  pdf+='xref\n0 '+(obj.length+1)+'\n0000000000 65535 f \n'+pos.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')
    +'trailer\n<< /Size '+(obj.length+1)+' /Root 1 0 R /Info 6 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  const oct=new Uint8Array(pdf.length); for(let i=0;i<pdf.length;i++) oct[i]=pdf.charCodeAt(i)&255;
  const url=URL.createObjectURL(new Blob([oct],{type:'application/pdf'})), a=document.createElement('a');
  a.href=url; a.download=ref+'.pdf'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  tkjOk('Ticket enregistré en PDF',ref+'.pdf');
};
window.tkBtnPdf=ref=>'<button class="b b-s b-sm" title="Télécharger le ticket en PDF" onclick="tkPdf(\''+ref+'\')" style="margin-right:4px">PDF</button>';
/* Aperçu du ticket : Imprimer (imprimante du poste) ou PDF */
xmodal('tk-ticket',ref=>({s:'m',t:'Ticket '+ref,
  /* div et non pre : la charte impose la police sans empattement aux balises pre */
  b:'<div style="white-space:pre;font:12px/1.35 \'Courier New\',monospace;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r);padding:12px;max-height:60vh;overflow:auto;width:max-content;margin:0 auto">'+esc((tkLignes(ref)||[]).join('\n'))+'</div>',
  f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp">'
    +'<button class="b b-s" onclick="tkPdf(\''+ref+'\')">Télécharger en PDF</button>'
    +'<button class="b b-p" onclick="if(tkImprimer(\''+ref+'\'))closeModal()">Imprimer</button></div>'}));
/* Vente encaissée en caisse (js/pos.js) : le ticket rejoint les tickets du jour et s'ouvre en aperçu */
if(typeof window.encaisser==='function'){ const enc0=window.encaisser;
  window.encaisser=function(){
    const av=CAISSE.prochain, p=S.pay||{}, M=MODES_PAIEMENT[p.mode]||[], t=ttcPanier(),
      arts=S.cart.map(l=>({r:l.r,d:l.d,pu:Math.round(l.pv*1.2),q:l.q})), cl=S.client, ded=(S.deduc||[]).map(x=>({l:x.type==='bon'?'Bon '+x.ref:'Points fidélité',m:x.m}));
    enc0.apply(this,arguments);
    if(CAISSE.prochain===av) return;   /* encaissement refusé */
    const n='TK-2026-00'+av, d=new Date(), mt=arts.reduce((s,a)=>s+a.pu*a.q,0);
    TKJ_DATA.unshift({n:n, date:aujourdhui, heure:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),
      caissier:S.caissier||'Hery Rakoto', caisse:S.caisseNo||'Caisse 1', client:cl||'—',
      mode:M[4]&&M[4].length&&p.op?p.op:(M[0]||'Espèces'), mt:mt, deduc:ded, st:'Validé', arts:arts,
      remis:M[2]==='Espèces'?p.remis:0, rendu:M[2]==='Espèces'&&p.remis>t?p.remis-t:0, ref:(p.ref||'').trim().toUpperCase()});
    modal('tk-ticket',n);
  };
}

