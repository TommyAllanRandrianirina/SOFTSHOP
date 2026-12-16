/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — PILOTAGE
   Synthèse d'activité (tableau de bord).
   ══════════════════════════════════════════════════════════════════ */

/* ─── Pilotage (PIL-01 à PIL-09) ─────────────────────────────────── */
/* Barre de filtres commune des tableaux de bord : période, site, dépôt
   (§4.6). Les indicateurs de démonstration sont figés : un filtre choisi est
   confirmé par une notification. */
LISTES['/pilotage'] = {
  reset:'',
  chips:[
    {l:'Août 2026',k:'per',on:true},
    {l:'Tous les sites',k:'val',lv:v=>v,opts:['Analakely','Ivandry','Tanjombato']},
    {l:'Tous les dépôts',k:'val',lv:v=>v,opts:['DEP-VENTE','DEP-RESERVE','DEP-TRANSIT']},
    {l:'Tous les vendeurs',k:'val',lv:v=>v,opts:['R. Andria','Tiana Randria']}
  ]
};
SCR['/pilotage'] = {
  t:"Synthèse d'activité", perm:'RAPPORTS_CONSULTATION', bc:['Pilotage',"Synthèse d'activité"],
  sub:()=>'Août 2026 · tous sites · comparé au mois précédent et à août 2025',
  acts:()=>'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
    +'<button class="b b-s" onclick="toast(\'Impression\',\'En-tête de société incluse (PIL-09)\')">Imprimer</button>',
  r(){
    if(S.state==='loading') return '<div class="grid">'+Array(6).fill('<div class="card c4"><div class="skel" style="height:14px;width:50%;margin-bottom:10px"></div><div class="skel" style="height:30px;width:70%"></div></div>').join('')+'</div>';
    if(S.state==='empty') return emptyState('Aucune activité sur la période sélectionnée','Aucun document validé entre le 01/'+DATE_SYS.fr.slice(3)+' et le '+DATE_SYS.fr+'.','<button class="b b-p" onclick="toast(\'Période élargie\')">Élargir à cet exercice</button>');
    const kpi=(l,v,u,c1,c2)=>'<div class="card c3 kpi"><div class="l">'+l+'</div><div class="v">'+v+' <span class="u">'+u+'</span></div>'
      +'<div class="cmp"><span class="'+(c1[0]==='+'?'up':'dn')+'">'+c1+'</span><span style="color:var(--ink-3)">'+c2+'</span></div></div>';
    return barreFiltres('/pilotage','Réinitialiser')
    +'<div class="grid">'
    + kpi("Chiffre d'affaires TTC",'14 620 000','Ar','+19,7 %','vs juil. · +28,2 % vs août 2025')
    + kpi('Marge commerciale','3 842 000','Ar','+14,1 %','taux 26,3 %')
    + kpi('Nombre de pièces','318','','+8,5 %','panier moyen 45 975 Ar')
    + kpi('Trésorerie','5 218 400','Ar','-4,2 %','3 comptes')
    +'<div class="card c8"><div class="ch"><h3>Évolution du chiffre d\'affaires</h3>'
      +'<span class="mini">exercice 2026 · pointillé = 2025</span>'
      +'<button class="more" onclick="modal(\'export\')">Exporter les données</button></div>'
      +chart(DB.ca,DB.caPrec,150)
      +'<div style="display:flex;justify-content:space-between;margin-top:6px" class="mini">'
      +['jan','fév','mar','avr','mai','juin','juil','août','sep','oct','nov','déc'].map(m=>'<span>'+m+'</span>').join('')+'</div></div>'
    +'<div class="card c4"><div class="ch"><h3>Créances par ancienneté</h3>'
      +'<button class="more" onclick="go(\'/tiers/encours\')">Détail</button></div>'
      +bars([{l:'À échoir',v:1500000,c:'var(--ok)'},{l:'< 30 jours',v:1840000,c:'var(--info)'},
             {l:'30 à 60 jours',v:840000,c:'var(--warn)'},{l:'60 à 90 jours',v:0,c:'var(--warn)'},
             {l:'> 90 jours',v:2100000,c:'var(--danger)'}])
      +'<div class="tfoot" style="margin:10px -18px -16px;border-radius:0 0 var(--r-lg) var(--r-lg)"><span>Total dû <b>6 280 000 Ar</b></span></div></div>'
    +'<div class="card c4"><div class="ch"><h3>Meilleures ventes</h3><span class="mini">quantité</span></div>'
      +bars([{l:'Eau Cristalline 1,5 L',v:1284000},{l:'Riz Makalioka 25 kg',v:986000},
             {l:'Savon Sunlight 250 g',v:742000},{l:'Café Dzama 500 g',v:521000}])+'</div>'
    +'<div class="card c4"><div class="ch"><h3>Alertes de stock</h3>'
      +'<button class="more" onclick="go(\'/stocks/reste-en-stock\')">Traiter</button></div>'
      +'<div style="display:flex;flex-direction:column;gap:9px">'
      +DB.articles.filter(a=>a.q!==null&&a.q<=a.s).map(a=>'<div style="display:flex;gap:10px;align-items:center">'
        +'<span class="bg '+(a.q<=0?'bg-d':'bg-w')+'">'+(a.q<0?'Négatif':a.q===0?'Rupture':'Sous seuil')+'</span>'
        +'<span style="flex:1;font-size:12.5px">'+esc(a.d)+'</span>'
        +'<b class="mini" style="color:var(--ink)">'+a.q+' / '+a.s+'</b></div>').join('')
      +'</div><button class="b b-s b-sm" style="margin-top:12px" onclick="modal(\'gen-da\')">Générer les demandes d\'achat</button></div>'
    +'<div class="card c6"><div class="ch"><h3>Comparaison des sites</h3><span class="mini">écarts de caisse cumulés inclus (PIL-08)</span></div>'
      +'<table style="font-size:12.5px"><thead><tr><th>Site</th><th class="r">CA</th><th class="r">Tickets</th><th class="r">Panier</th><th class="r">Marge</th><th class="r">Écarts caisse</th></tr></thead><tbody>'
      +[['Analakely',8420000,196,42959,27.1,-4500],['Ivandry',4180000,88,47500,25.8,0],['Tanjombato',2020000,34,59412,23.4,-18000]]
      .map(s=>'<tr><td><b>'+s[0]+'</b></td><td class="n">'+F(s[1])+'</td><td class="n">'+s[2]+'</td><td class="n">'+F(s[3])+'</td>'
        +'<td class="n">'+s[4]+' %</td><td class="n" style="color:'+(s[5]<0?'var(--danger)':'var(--ink-3)')+'">'+(s[5]?F(s[5]):'—')+'</td></tr>').join('')
      +'</tbody></table></div>'
    +'<div class="card c6"><div class="ch"><h3>Ventes à marge négative</h3><span class="bg bg-d">2 pièces</span>'
      +'<span class="mini" style="margin-left:auto">signalement exigé par PIL-04</span></div>'
      +'<table style="font-size:12.5px"><thead><tr><th>Pièce</th><th>Article</th><th class="r">Prix vente</th><th class="r">CMUP</th><th class="r">Marge</th></tr></thead><tbody>'
      +[['FV-2026-000138','Lait concentré 397 g',5200,5600,-400],['TK-2026-004790','Sucre roux 1 kg',4100,4300,-200]]
      .map(m=>'<tr><td class="mono">'+m[0]+'</td><td>'+m[1]+'</td><td class="n">'+F(m[2])+'</td><td class="n">'+F(m[3])+'</td>'
        +'<td class="n" style="color:var(--danger);font-weight:700">'+F(m[4])+'</td></tr>').join('')
      +'</tbody></table></div>'
    +'</div>';
  }
};
