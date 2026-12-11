/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — STOCKS
   Reste en stock.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Reste en stock (STK-01) ────────────────────────────────────── */
LISTES['/stocks/reste-en-stock'] = {
  rows:()=>DB.articles.filter(a=>a.q!==null),
  chips:[
    {l:'DEP-VENTE',k:'per',on:true},
    {l:'Catégorie',k:'val',v:a=>a.c},
    /* Familles de la fiche article ; les articles de démonstration n'en portent pas. */
    {l:'Famille',k:'val',v:a=>a.fam,opts:['Sec','Frais','Non alimentaire']},
    {l:'Sous seuil',k:'per',on:true},
    {l:'En rupture',k:'oui',t:a=>a.q<=0},
    {l:'Quantité négative',k:'oui',t:a=>a.q<0}
  ],
  q:{ph:'Référence, désignation, code-barres…',txt:a=>a.r+' '+a.d+' '+a.c}
};
SCR['/stocks/reste-en-stock'] = {
  t:'Reste en stock', perm:'STOCK_CONSULTATION', bc:['Stocks','Reste en stock'],
  sub:()=>'Dépôt DEP-VENTE · vue consolidée',
  acts:()=>(can('STOCK_GESTION')?'<button class="b b-p" onclick="modal(\'mvt-stock\')">Mouvement de stock</button>':'')
    +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>',
  r(){
    const K='/stocks/reste-en-stock';
    if(S.state==='loading') return skeleton(9);
    if(S.state==='error') return errState('Impossible de charger le stock');
    let arts=DB.articles.filter(a=>a.q!==null);
    if(S.state==='empty') arts=[];
    if(!arts.length) return emptyState('Aucun article en stock','Aucun article géré en stock sur ce dépôt.',
      '<button class="b b-p" onclick="go(\'/catalogue/articles\')">Voir le catalogue</button>');
    arts=filtrer(K,arts);
    if(!arts.length) return barreFiltres(K)+aucunResultat(K);
    const val=arts.reduce((a,x)=>a+x.q*x.cmup,0);
    const alerte=a=>a.q<0?['bg-d','Négatif']:a.q===0?['bg-d','Rupture']:a.q<=a.s?['bg-w','Sous seuil']:['bg-o','Normal'];
    return barreFiltres(K)
    +'<div class="tw"><table><thead><tr><th>Référence</th><th>Désignation</th><th>Catégorie</th>'
      +'<th class="r">Physique</th><th class="r">Réservé</th><th class="r">Disponible</th><th class="r">Seuil</th>'
      +'<th class="r">CMUP</th><th class="r">Valorisation</th><th>État</th><th></th></tr></thead><tbody>'
    +arts.map(a=>{const[c,l]=alerte(a);const resv=window.rsvReserve?rsvReserve(a.r):0;
      return '<tr class="clk" onclick="ficheArticle(\''+a.r+'\')" title="Ouvrir la fiche article">'
      +'<td class="mono">'+esc(a.r)+'</td><td><b>'+esc(a.d)+'</b>'+(window.lotsInfo?lotsInfo(a.r):'')+'</td><td class="mini">'+esc(a.c)+'</td>'
      +'<td class="n" style="'+(a.q<0?'color:var(--danger);font-weight:700':'')+'">'+FQ(a.q)+'</td>'
      +'<td class="n" style="color:var(--ink-3)">'+(resv||'—')+'</td>'
      +'<td class="n"><b>'+FQ(a.q-resv)+'</b></td><td class="n" style="color:var(--ink-3)">'+a.s+'</td>'
      +'<td class="n">'+F(a.cmup)+'</td><td class="n"><b>'+F(a.q*a.cmup)+'</b></td>'
      +'<td><span class="bg '+c+'">'+l+'</span></td>'
      +'<td class="act" onclick="event.stopPropagation()">'
      +(can('STOCK_GESTION')?'<button class="ra" title="Entrée" onclick="modal(\'mvt-stock\',{r:\''+a.r+'\',sens:\'Entrée\'})">＋</button>'
        +'<button class="ra" title="Sortie" onclick="modal(\'mvt-stock\',{r:\''+a.r+'\',sens:\'Sortie\'})">−</button>'
        +'<button class="ra" title="Transfert" onclick="modal(\'transfert\')">⇄</button>':'')
      +'<button class="ra" title="Ajuster le seuil" onclick="modal(\'seuil\',\''+a.r+'\')">⚙</button></td></tr>';}).join('')
    +'</tbody></table>'
    +'<div class="tfoot"><span>'+arts.length+' articles</span>'
      +'<span>Sous seuil <b style="color:var(--warn)">'+arts.filter(a=>a.q>0&&a.q<=a.s).length+'</b></span>'
      +'<span>En rupture <b style="color:var(--danger)">'+arts.filter(a=>a.q<=0).length+'</b></span>'
      +'<span>Valorisation totale <b>'+F(val)+' Ar</b></span></div>'
    +pager(arts.length,arts.length)+'</div>'
    +'<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">'
    +'<button class="b b-p" onclick="modal(\'gen-da\')">Générer les demandes d\'achat pour les articles sous seuil</button>'
    +'<span class="mini" style="align-self:center">UC-05 · STK-03 · quantité pré-remplie à partir de la quantité de réapprovisionnement</span></div>';
  }
};
