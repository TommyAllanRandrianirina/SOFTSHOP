/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — TIERS
   Encours et impayés.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Encours et impayés (REG-05 à REG-08) ───────────────────────── */
const dossierClient = c => c.pl&&c.enc>c.pl ? 'Dépassement' : c.r90 ? 'À relancer' : 'Sain';
/* Les cinq tranches de la balance âgée ; « 60 à 90 jours » n'a pas de colonne
   dans les données de démonstration (montant nul). */
const TRANCHES = [['À échoir','rp','var(--ok)'],['< 30 jours','r30','var(--info)'],['30 à 60 jours','r60','var(--warn)'],
                  ['60 à 90 jours',null,'var(--warn)'],['> 90 jours','r90','var(--danger)']];
LISTES['/tiers/encours'] = {
  rows:()=>DB.tiers.filter(t=>t.t==='C'),
  chips:[
    /* Catégories de la création rapide de client ; non renseignées dans les données. */
    {l:'Catégorie de client',k:'val',v:c=>c.cat,opts:['Détail','Demi-gros','Gros']},
    {l:'Encours > 0',k:'oui',on:true,t:c=>c.enc>0},
    {l:'Dépassement de plafond',k:'oui',t:c=>c.pl&&c.enc>c.pl},
    {l:'État du dossier',k:'val',v:dossierClient}
  ],
  q:{ph:'Code ou raison sociale…',txt:c=>c.c+' '+c.n+' '+c.tel},
  x:(c,i)=>TRANCHES[i][1]?c[TRANCHES[i][1]]>0:false
};
function filtrerTranche(i){
  const st=fst('/tiers/encours');
  st.x = st.x===i ? null : i; render();
  if(st.x!==null){
    const cl=LISTES['/tiers/encours'].rows(), k=TRANCHES[i][1];
    toast('Filtre appliqué', TRANCHES[i][0]+' — '+F(k?cl.reduce((a,c)=>a+c[k],0):0)+' Ar');
  }
}
SCR['/tiers/encours'] = {
  t:'Encours et impayés', perm:'TIERS_CONSULTATION', bc:['Tiers','Encours et impayés'],
  sub:()=>'Balance âgée · 4 clients · arrêtée au '+DATE_SYS.fr,
  acts:()=>'<button class="b b-p" onclick="modal(\'relance\')">Éditer les relances</button>'
    +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>',
  r(){
    const K='/tiers/encours', st=fst(K);
    if(S.state==='loading') return skeleton(7);
    const all=DB.tiers.filter(t=>t.t==='C'&&t.enc>0);
    const totA=k=>k?all.reduce((a,c)=>a+c[k],0):0;
    const cl=filtrer(K,LISTES[K].rows());
    const tot=k=>cl.reduce((a,c)=>a+c[k],0);
    return '<div class="grid" style="margin-bottom:16px">'
    +'<div class="card c12"><div class="ch"><h3>Créances par tranche d\'ancienneté</h3>'
      +'<span class="mini">cliquez sur une tranche pour filtrer le tableau</span></div>'
      +'<div style="display:flex;gap:10px;flex-wrap:wrap">'
      +TRANCHES.map((t,i)=>
        '<button class="card tranche'+(st.x===i?' on':'')+'" aria-pressed="'+(st.x===i)+'" style="flex:1;min-width:150px;cursor:pointer;text-align:left;border-left:3px solid '+t[2]+'" '
        +'onclick="filtrerTranche('+i+')">'
        +'<div class="mini">'+t[0]+'</div>'
        +'<div style="font-family:var(--mono);font-size:19px;font-weight:700;color:'+t[2]+'">'+F(totA(t[1]))+'</div>'
        +'<div class="mini">Ar</div></button>').join('')+'</div></div></div>'
    +barreFiltres(K)
    +(!cl.length ? aucunResultat(K) :
     '<div class="tw"><table><thead><tr><th>Client</th><th class="r">Encours</th><th class="r">Plafond</th>'
      +'<th class="r">À échoir</th><th class="r">&lt; 30 j</th><th class="r">30-60 j</th><th class="r">&gt; 90 j</th>'
      +'<th class="r">Total dû</th><th>Dossier</th><th></th></tr></thead><tbody>'
    +cl.map(c=>{const dep=c.pl&&c.enc>c.pl;const tt=c.rp+c.r30+c.r60+c.r90;
      return '<tr class="clk" onclick="toast(\'Fiche client 360°\',\''+esc(c.n)+' — documents, tickets, règlements, encours, avoirs\')">'
      +'<td><b>'+esc(c.n)+'</b><br><span class="mini">'+esc(c.c)+' · '+esc(c.tel)+'</span></td>'
      +'<td class="n"><b>'+F(c.enc)+'</b></td>'
      +'<td class="n" style="color:var(--ink-3)">'+(c.pl?F(c.pl):'—')+'</td>'
      +'<td class="n">'+(c.rp?F(c.rp):'—')+'</td><td class="n">'+(c.r30?F(c.r30):'—')+'</td>'
      +'<td class="n" style="color:var(--warn)">'+(c.r60?F(c.r60):'—')+'</td>'
      +'<td class="n" style="color:var(--danger);font-weight:700">'+(c.r90?F(c.r90):'—')+'</td>'
      +'<td class="n"><b>'+F(tt)+'</b></td>'
      +'<td>'+(dep?'<span class="bg bg-d">Dépassement</span>':c.r90?'<span class="bg bg-w">À relancer</span>':'<span class="bg bg-o">Sain</span>')+'</td>'
      +'<td class="act" onclick="event.stopPropagation()">'
      +(can('REGLEMENT_GESTION')?'<button class="ra" title="Enregistrer un règlement" onclick="modal(\'reglement\',{tc:\''+c.c+'\'})">€</button>':'')
      +'<button class="ra" title="Relancer" onclick="modal(\'relance\')">✉</button>'
      +'<button class="ra" title="Historique de recouvrement" onclick="toast(\'Historique\',\'regl.ActionsRecouvrement\')">⏱</button></td></tr>';}).join('')
    +'</tbody></table><div class="tfoot"><span>'+cl.length+' client'+(cl.length>1?'s':'')+'</span>'
      +'<span>Encours total <b>'+F(cl.reduce((a,c)=>a+c.enc,0))+' Ar</b></span>'
      +'<span>Échu <b style="color:var(--danger)">'+F(tot('r30')+tot('r60')+tot('r90'))+' Ar</b></span>'
      +'<span>Dont &gt; 90 jours <b style="color:var(--danger)">'+F(tot('r90'))+' Ar</b></span></div></div>');
  }
};
