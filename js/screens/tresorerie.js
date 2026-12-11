/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — TRÉSORERIE
   Sessions de caisse et état de caisse.
   ══════════════════════════════════════════════════════════════════ */

/* Entrées et sorties d'espèces de la session ouverte (TRE-02, TRE-03). */
function totauxEspeces(){
  return { entrees:DB.mvtEsp.filter(m=>m.e).reduce((a,m)=>a+m.m,0),
           sorties:DB.mvtEsp.filter(m=>!m.e).reduce((a,m)=>a+m.m,0) };
}

/* ─── Sessions de caisse (TRE-09) ────────────────────────────────── */
LISTES['/tresorerie/sessions'] = {
  rows:()=>DB.sessions,
  chips:[{l:'Ce mois',k:'per',on:true},{l:'Caisse',k:'val',v:s=>s.c},{l:'Caissier',k:'val',v:s=>s.u},{l:'État',k:'val',v:s=>s.el}],
  q:{ph:'N° de session…',txt:s=>s.n+' '+s.c+' '+s.u}
};
SCR['/tresorerie/sessions'] = {
  t:'Sessions de caisse', perm:'CAISSE_OUVERTURE', bc:['Trésorerie','Sessions de caisse'],
  sub:()=>'Historique filtrable par site, caisse, caissier, état et période',
  acts:()=>'<button class="b b-p" onclick="modal(\'ouvrir-session\')">Ouvrir une session</button>'
    +'<button class="b b-s" onclick="go(\'/tresorerie/etat-de-caisse\')">État de caisse</button>',
  r(){
    const K='/tresorerie/sessions';
    if(S.state==='loading') return skeleton(6);
    const m={1:['bg-o','Ouverte'],2:['bg-w','Suspendue'],3:['bg-i','Fermée'],4:['bg-i','Contrôlée'],5:['bg-n','Clôturée']};
    const rows=filtrer(K,DB.sessions);
    if(!rows.length) return barreFiltres(K)+aucunResultat(K);
    const ecarts=rows.reduce((a,s)=>a+(s.ec||0),0);
    return barreFiltres(K)
    +'<div class="tw"><table><thead><tr><th>N° session</th><th>Caisse</th><th>Caissier</th><th>Ouverture</th>'
      +'<th>Fermeture</th><th class="r">Fond</th><th class="r">Encaissé</th><th class="r">Écart</th><th>État</th><th></th></tr></thead><tbody>'
    +rows.map(s=>{const[c,l]=m[s.e];const long=s.e===1;
      return '<tr class="clk '+(long?'':'')+'" onclick="go(\'/tresorerie/etat-de-caisse\')">'
      +'<td class="mono"><b>'+esc(s.n)+'</b></td><td>'+esc(s.c)+'</td><td>'+esc(s.u)+'</td>'
      +'<td class="mono">'+esc(s.o)+'</td><td class="mono">'+(s.f||'—')+'</td>'
      +'<td class="n">'+F(s.fond)+'</td><td class="n"><b>'+F(s.enc)+'</b></td>'
      +'<td class="n" style="'+(s.ec<0?'color:var(--danger);font-weight:700':'color:var(--ink-3)')+'">'+(s.ec===null?'—':F(s.ec))+'</td>'
      +'<td><span class="bg '+c+'">'+l+'</span>'+(long?' <span class="bg bg-w" title="Ouverte depuis plus de 8 h">8 h+</span>':'')+'</td>'
      +'<td class="act" onclick="event.stopPropagation()">'
      +(s.e===1&&can('CAISSE_FERMETURE_DEF')?'<button class="ra" title="Fermer" onclick="modal(\'fermeture\')">⏻</button>':'')
      +(s.e===3&&can('CAISSE_CONTROLE')?'<button class="ra" title="Contrôler" onclick="go(\'/tresorerie/controle\')">✓</button>':'')
      +(s.e===4&&can('CAISSE_FERMETURE_DEF')?'<button class="ra" title="Clôturer" onclick="modal(\'cloture-session\')">🔒</button>':'')
      +'<button class="ra" title="Journal de caisse" onclick="toast(\'Journal de caisse\',\'Édition détaillée : fond, chronologie, écart, justification\')">📄</button>'
      +'</td></tr>';}).join('')
    +'</tbody></table><div class="tfoot"><span>'+rows.length+' session'+(rows.length>1?'s':'')+'</span>'
      +'<span>Encaissé cumulé <b>'+F(rows.reduce((a,s)=>a+s.enc,0))+' Ar</b></span>'
      +'<span>Écarts cumulés <b style="color:'+(ecarts<0?'var(--danger)':'var(--ink-3)')+'">'+FS(ecarts)+' Ar</b></span></div></div>'
    +'<div class="note note-w" style="margin-top:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>'
    +'<div><b>RG-19 — verrouillage définitif.</b> Une session clôturée est figée : ni vente, ni mouvement, ni correction, '
    +'y compris pour l\'administrateur. Le déclencheur <code style="font-family:var(--mono)">caisse.TR_SessionsCaisse_Verrouillage</code> le garantit en base.</div></div>';
  }
};

/* ─── État de caisse (TRE-03, RG-16) ─────────────────────────────── */
SCR['/tresorerie/etat-de-caisse'] = {
  t:'État de caisse', perm:'CAISSE_OUVERTURE', bc:['Trésorerie','État de caisse'],
  sub:()=>DB.session.num+' · '+DB.session.caisse+' · Hery Rakoto · ouverte depuis '+DB.session.ouverte,
  acts:()=>'<button class="b b-s" onclick="modal(\'mvt-especes\')">Mouvement d\'espèces</button>'
    +(can('CAISSE_FERMETURE_DEF')?'<button class="b b-p" onclick="modal(\'fermeture\')">Fermer la session</button>':''),
  r(){
    const modes=[['Espèces',948000,1],['Mobile money',214500,0],['Carte',122000,0]];
    const {entrees,sorties}=totauxEspeces();
    const th=DB.session.fond+948000+entrees-sorties;
    return '<div class="grid">'
    +'<div class="card c4 kpi"><div class="l">Solde théorique en espèces</div>'
      +'<div class="v">'+F(th)+' <span class="u">Ar</span></div>'
      +'<div class="cmp"><span style="color:var(--ink-2)">RG-16 : fond + encaissements + entrées − sorties</span></div></div>'
    +'<div class="card c4 kpi"><div class="l">Total encaissé (tous modes)</div>'
      +'<div class="v">'+F(1284500)+' <span class="u">Ar</span></div>'
      +'<div class="cmp"><span style="color:var(--ink-2)">42 tickets</span></div></div>'
    +'<div class="card c4 kpi"><div class="l">Fond d\'ouverture</div>'
      +'<div class="v">'+F(DB.session.fond)+' <span class="u">Ar</span></div>'
      +'<div class="cmp"><span style="color:var(--ink-2)">déclaré à 06:48</span></div></div>'

    +'<div class="card c6"><div class="ch"><h3>Encaissements par mode de paiement</h3></div>'
      +'<table><thead><tr><th>Mode</th><th class="r">Montant</th><th class="r">Transactions</th><th>Alimente la caisse</th></tr></thead><tbody>'
      +modes.map(m=>'<tr><td><b>'+m[0]+'</b></td><td class="n">'+F(m[1])+'</td>'
        +'<td class="n">'+(m[0]==='Espèces'?31:m[0]==='Mobile money'?7:4)+'</td>'
        +'<td>'+(m[2]?'<span class="bg bg-o">Oui</span>':'<span class="bg bg-n">Non</span>')+'</td></tr>').join('')
      +'</tbody></table><div class="tfoot"><span>Total <b>'+F(1284500)+' Ar</b></span></div></div>'

    +'<div class="card c6"><div class="ch"><h3>Mouvements d\'espèces</h3>'
      +'<button class="more" onclick="modal(\'mvt-especes\')">+ Nouveau mouvement</button></div>'
      +'<table><thead><tr><th>Heure</th><th>Sens</th><th>Motif</th><th class="r">Montant</th><th>Auteur</th></tr></thead><tbody>'
      +DB.mvtEsp.map(m=>'<tr><td class="mono">'+m.h+'</td><td>'+(m.e?'<span class="bg bg-o">Entrée</span>':'<span class="bg bg-d">Sortie</span>')+'</td><td>'+esc(m.mo)+'</td>'
        +'<td class="n" style="color:'+(m.e?'var(--ok)':'var(--danger)')+'">'+(m.e?'+':'−')+FS(m.m)+'</td><td class="mini">'+esc(m.u)+'</td></tr>').join('')
      +'</tbody></table>'
      +'<div class="tfoot"><span>Entrées <b>'+FS(entrees)+' Ar</b></span><span>Sorties <b style="color:var(--danger)">'+FS(sorties)+' Ar</b></span></div></div>'

    +'<div class="card c12"><div class="ch"><h3>Détail du fond de caisse par coupure</h3>'
      +'<span class="mini">saisie optionnelle · TRE-01</span></div>'
      +'<div style="display:flex;gap:20px;flex-wrap:wrap">'
      +[[20000,5],[10000,6],[5000,4],[2000,5],[1000,10],[500,0],[200,0],[100,0]].map(c=>
        '<div style="text-align:center"><div class="mini">'+F(c[0])+' Ar</div>'
        +'<div style="font-family:var(--mono);font-size:17px;font-weight:700">'+c[1]+'</div>'
        +'<div class="mini" style="color:var(--ink-2)">'+F(c[0]*c[1])+'</div></div>').join('')
      +'<div style="margin-left:auto;text-align:right"><div class="mini">Total compté</div>'
      +'<div style="font-family:var(--mono);font-size:19px;font-weight:700">'+F(200000)+' Ar</div></div></div></div>'
    +'</div>';
  }
};
