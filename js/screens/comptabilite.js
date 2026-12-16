/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — COMPTABILITÉ
   Journal de saisie, saisie d'une pièce, balance générale.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Comptabilité : journal de saisie ───────────────────────────── */
LISTES['/comptabilite/pieces'] = {
  rows:()=>DB.pieces,
  chips:[{l:DATE_SYS.mois[0].toUpperCase()+DATE_SYS.mois.slice(1),k:'per',on:true},{l:'Journal',k:'val',v:p=>p.j},{l:'Statut',k:'val',v:p=>p.sl},{l:'Origine',k:'val',v:p=>p.o}],
  q:{ph:'N° de pièce, libellé, compte…',txt:p=>p.n+' '+p.j+' '+p.l+' '+p.o}
};
SCR['/comptabilite/pieces'] = {
  t:'Journal de saisie', perm:'COMPTA_CONSULTATION', bc:['Comptabilité','Journal de saisie'],
  sub:()=>'Exercice '+DATE_SYS.annee+' · période '+DATE_SYS.mois+' (ouverte)',
  acts:()=>(can('COMPTA_SAISIE')?'<button class="b b-p" onclick="go(\'/comptabilite/piece\')">Nouvelle pièce</button>':'')
    +'<button class="b b-s" onclick="go(\'/comptabilite/balance\')">Balance</button>'
    +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>',
  r(){
    const K='/comptabilite/pieces';
    if(S.state==='loading') return skeleton(6);
    const m={1:['bg-n','Brouillon'],2:['bg-i','Validée'],3:['bg-o','Clôturée'],4:['bg-d','Annulée']};
    const rows=filtrer(K,DB.pieces);
    if(!rows.length) return barreFiltres(K)+aucunResultat(K);
    const td=rows.reduce((a,p)=>a+p.db,0), tc=rows.reduce((a,p)=>a+p.cr,0);
    return barreFiltres(K)
    +'<div class="tw"><table><thead><tr><th>N° de pièce</th><th>Journal</th><th>Date comptable</th><th>Libellé</th>'
      +'<th>Origine</th><th class="r">Débit</th><th class="r">Crédit</th><th class="r">Écart</th><th>Statut</th><th></th></tr></thead><tbody>'
    +rows.map(p=>{const[c,l]=m[p.s];
      return '<tr class="clk" onclick="go(\'/comptabilite/piece\')">'
      +'<td class="mono"><b>'+esc(p.n)+'</b></td><td><span class="bg bg-n">'+esc(p.j)+'</span></td>'
      +'<td class="mono">'+esc(p.d)+'</td><td>'+esc(p.l)+'</td>'
      +'<td class="mini">'+esc(p.o)+'</td><td class="n">'+F(p.db)+'</td><td class="n">'+F(p.cr)+'</td>'
      +'<td class="n" style="color:var(--ok);font-weight:700">0</td>'
      +'<td><span class="bg '+c+'">'+l+'</span></td>'
      +'<td class="act" onclick="event.stopPropagation()">'
      +(p.s===3?'<button class="ra" title="Extourner" onclick="modal(\'extourne\')">↩</button>'
               :'<button class="ra" title="Ouvrir" onclick="go(\'/comptabilite/piece\')">✎</button>')
      +'</td></tr>';}).join('')
    +'</tbody></table><div class="tfoot"><span>'+rows.length+' pièce'+(rows.length>1?'s':'')+'</span>'
      +'<span>Total débit <b>'+F(td)+' Ar</b></span>'
      +'<span>Total crédit <b>'+F(tc)+' Ar</b></span>'
      +'<span>Équilibre <b style="color:'+(td===tc?'var(--ok)':'var(--danger)')+'">'+(td===tc?'✓ conforme':'✗ écart '+F(td-tc))+'</b></span></div></div>'
    +'<div class="note note-o" style="margin-top:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>'
    +'<div><b>Génération automatique.</b> Trois des quatre pièces proviennent d\'un événement de gestion, via '
    +'<code style="font-family:var(--mono)">compta.SchemasComptabilisation</code>. Aucune double saisie : la validation d\'une facture produit son écriture.</div></div>';
  }
};

/* ─── Comptabilité : saisie d'une pièce ──────────────────────────── */
/* Lignes de la pièce en cours de saisie, conservées pendant la session. */
const LG_OD=[
  {c:'53000000',i:'Caisse',t:null,l:'Écart de caisse SES-2026-000411',db:0,cr:2500},
  {c:'65800000',i:'Pertes sur stock et écarts',t:null,l:'Écart de caisse SES-2026-000411',db:2500,cr:0}
];
const lignesPiece = () => S.lg || (S.lg=LG_OD.map(l=>Object.assign({},l)));
const totauxPiece = () => { const lg=lignesPiece(); return {td:lg.reduce((a,l)=>a+l.db,0), tc:lg.reduce((a,l)=>a+l.cr,0)}; };
function supprLignePiece(i){
  const lg=lignesPiece(), l=lg.splice(i,1)[0]; render();
  toast('Ligne supprimée', 'Compte '+l.c+' · '+l.i, 'ok', ()=>{ lg.splice(i,0,l); render(); });
}
/* Validation : en-tête complet (§10.1) et pièce équilibrée (CK_Pieces_Equilibre). */
function validerPiece(){
  const {td,tc}=totauxPiece();
  if(td!==tc || !checkForm($('pg'))) return;
  toast('Pièce validée','Équilibre vérifié : '+FS(td)+' = '+FS(tc),'ok');
}
SCR['/comptabilite/piece'] = {
  t:'OD-2026-08-0012', perm:'COMPTA_SAISIE', bc:['Comptabilité','Journal de saisie','OD-2026-08-0012'],
  sub:()=>'Opérations diverses · brouillon · période '+DATE_SYS.mois,
  acts:()=>{const {td,tc}=totauxPiece();
    return '<button class="b b-s" onclick="toast(\'Brouillon enregistré\',\'Ctrl+S\')">Enregistrer</button>'
    +'<button class="b b-p"'+(td===tc?'':' disabled title="Pièce déséquilibrée : l\'écart doit être nul pour valider."')+' onclick="validerPiece()">Valider</button>';},
  r(){
    const lg=lignesPiece(), {td,tc}=totauxPiece();
    return '<div class="grid">'
    +'<div class="card c8"><div class="ch"><h3>En-tête</h3></div>'
      +'<div class="frow fr3">'
      +'<div class="f"><label>Journal <span class="req">*</span></label><select><option>OD — Opérations diverses</option><option>VE — Journal des ventes</option><option>CA — Journal de caisse</option></select></div>'
      +'<div class="f"><label>Date de pièce <span class="req">*</span></label><input value="12/08/2026" data-date></div>'
      +'<div class="f"><label>Date comptable <span class="req">*</span></label><input value="12/08/2026" data-date></div></div>'
      +'<div class="frow fr2">'
      +'<div class="f"><label>N° de pièce</label><input value="OD-2026-08-0012" readonly><span class="hint">Généré par ref.usp_ObtenirProchainNumero</span></div>'
      +'<div class="f"><label>Référence externe</label><input placeholder="Facultatif"></div></div>'
      +'<div class="f"><label>Libellé <span class="req">*</span></label><input value="Régularisation écart de caisse"></div></div>'
    +'<div class="card c4"><div class="ch"><h3>Contrôle d\'équilibre</h3></div>'
      +'<div class="tr" style="font-size:14px"><span>Total débit</span><b>'+F(td)+'</b></div>'
      +'<div class="tr" style="font-size:14px"><span>Total crédit</span><b>'+F(tc)+'</b></div>'
      +'<div class="tr big" style="color:'+(td===tc?'var(--ok)':'var(--danger)')+'"><span>Écart</span><b>'+F(td-tc)+'</b></div>'
      +'<div class="note '+(td===tc?'note-o':'note-d')+'" style="margin:12px 0 0">'
      +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>'
      +'<div>'+(td===tc?'Pièce équilibrée — validation possible':'Le bouton Valider reste désactivé tant que l\'écart n\'est pas nul')+'</div></div>'
      +'<hr class="hr"><div class="mini">CK_Pieces_Equilibre refuse en base toute validation déséquilibrée.</div></div>'
    +'<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes d\'écriture</h3>'
      +'<span class="mini">débit XOR crédit · une ligne ne peut porter les deux</span>'
      +'<button class="more" onclick="toast(\'Ligne ajoutée\',\'Contrepartie automatique proposée sur un journal de trésorerie\')">+ Ajouter une ligne</button></div>'
      +'<div style="overflow:auto"><table><thead><tr><th style="width:34px">#</th><th>Compte</th><th>Intitulé</th>'
      +'<th>Tiers</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th><th>Échéance</th><th></th></tr></thead><tbody>'
      +lg.map((l,i)=>'<tr><td class="mini">'+(i+1)+'</td><td class="mono"><b>'+esc(l.c)+'</b></td>'
        +'<td>'+esc(l.i)+'</td><td class="mini">'+(l.t||'—')+'</td><td style="font-size:12.5px">'+esc(l.l)+'</td>'
        +'<td class="n">'+(l.db?F(l.db):'<span style="color:var(--ink-3)">—</span>')+'</td>'
        +'<td class="n">'+(l.cr?F(l.cr):'<span style="color:var(--ink-3)">—</span>')+'</td>'
        +'<td class="mini">—</td>'
        +'<td class="act"><button class="ra" title="Supprimer" onclick="supprLignePiece('+i+')">🗑</button></td></tr>').join('')
      +'</tbody></table></div>'
      +'<div class="tfoot"><span>'+lg.length+' ligne'+(lg.length>1?'s':'')+'</span><span>Débit <b>'+F(td)+'</b></span><span>Crédit <b>'+F(tc)+'</b></span>'
      +'<span>Écart <b style="color:'+(td===tc?'var(--ok)':'var(--danger)')+'">'+F(td-tc)+'</b></span></div></div>'
    +'</div>';
  }
};

/* ─── Comptabilité : balance ─────────────────────────────────────── */
const BAL=[
  ['31000000','Stocks de marchandises','3',4820000,0],
  ['40100000','Fournisseurs','4',0,9650000],
  ['41100000','Clients','4',6280000,0],
  ['44510000','TVA collectée','4',0,2436000],
  ['44560000','TVA déductible','4',1808000,0],
  ['53000000','Caisse','5',1484500,0],
  ['51000000','Banques','5',3733900,0],
  ['60100000','Achats de marchandises','6',9040000,0],
  ['65800000','Pertes sur stock et écarts','6',22500,0],
  ['70100000','Ventes de marchandises','7',0,14620000],
  ['70900000','Remises et rabais accordés','7',482900,0]
];
LISTES['/comptabilite/balance'] = {
  rows:()=>BAL,
  chips:[
    {l:'Exercice 2026',k:'per',on:true},
    {l:'Classe',k:'val',v:c=>c[2]},
    /* Journaux du journal de saisie ; la balance de démonstration n'est pas ventilée par journal. */
    {l:'Journal',k:'val',v:c=>c[5],opts:['AC','CA','OD','VE']},
    {l:'Comptes mouvementés seulement',k:'oui',t:c=>c[3]||c[4]}
  ],
  q:{ph:'N° ou intitulé de compte…',txt:c=>c[0]+' '+c[1]}
};
SCR['/comptabilite/balance'] = {
  t:'Balance générale', perm:'COMPTA_CONSULTATION', bc:['Comptabilité','Balance'],
  sub:()=>'Exercice '+DATE_SYS.annee+' · du 01/01/'+DATE_SYS.annee+' au '+DATE_SYS.fr,
  acts:()=>'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
    +'<button class="b b-s" onclick="toast(\'Impression\',\'En-tête de société, critères rappelés, pagination (RPT-08)\')">Imprimer</button>',
  r(){
    const K='/comptabilite/balance';
    const cpt=filtrer(K,BAL);
    if(!cpt.length) return barreFiltres(K)+aucunResultat(K);
    const td=cpt.reduce((a,c)=>a+c[3],0), tc=cpt.reduce((a,c)=>a+c[4],0);
    return barreFiltres(K)
    +'<div class="tw"><table><thead><tr><th>Compte</th><th>Intitulé</th><th>Classe</th>'
      +'<th class="r">Débit</th><th class="r">Crédit</th><th class="r">Solde débiteur</th><th class="r">Solde créditeur</th><th></th></tr></thead><tbody>'
    +cpt.map(c=>{const s=c[3]-c[4];
      return '<tr class="clk" onclick="toast(\'Grand livre\',\'Compte '+c[0]+' — '+c[1]+'\')">'
      +'<td class="mono"><b>'+c[0]+'</b></td><td>'+c[1]+'</td><td class="mini">'+c[2]+'</td>'
      +'<td class="n">'+(c[3]?F(c[3]):'—')+'</td><td class="n">'+(c[4]?F(c[4]):'—')+'</td>'
      +'<td class="n"><b>'+(s>0?F(s):'—')+'</b></td><td class="n"><b>'+(s<0?F(-s):'—')+'</b></td>'
      +'<td class="act"><button class="ra" title="Grand livre" onclick="event.stopPropagation();toast(\'Grand livre du compte\')">📄</button></td></tr>';}).join('')
    +'</tbody></table><div class="tfoot"><span>'+cpt.length+(cpt.length>1?' comptes mouvementés':' compte mouvementé')+'</span>'
      +'<span>Total débit <b>'+F(td)+' Ar</b></span><span>Total crédit <b>'+F(tc)+' Ar</b></span>'
      +'<span>Contrôle <b style="color:'+(td===tc?'var(--ok)':'var(--danger)')+'">'+(td===tc?'✓ équilibrée':'✗ écart '+F(td-tc))+'</b></span></div></div>';
  }
};
