/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — TRÉSORERIE — ÉCRANS COMPLÉMENTAIRES
   Mouvements d'espèces, Contrôle, Fermeture, Clôture, Journal de caisse.
   Remplace les stubs patrons.js pour ces routes.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Données démo enrichies ─────────────────────────────────────── */
DB.mvtEsp = DB.mvtEsp || [];
if(DB.mvtEsp.length < 2){
  DB.mvtEsp = [
    {h:'06:48',e:1,mo:'Fond d\'ouverture',m:200000,u:'Hery Rakoto',ref:'SES-2026-000412'},
    {h:'09:15',e:0,mo:'Prélèvement direction',m:50000,u:'R. Andria',ref:'SES-2026-000412'},
    {h:'11:24',e:0,mo:'Prélèvement',m:100000,u:'Hery Rakoto',ref:'SES-2026-000412'},
    {h:'14:02',e:1,mo:'Appoint monnaie',m:30000,u:'Fara Rasoa',ref:'SES-2026-000412'},
  ];
}

/* Données du contrôle de caisse */
const CTRL_DATA = {
  coupures:[
    {val:20000,th:5,compte:5},
    {val:10000,th:10,compte:9},
    {val:5000,th:8,compte:8},
    {val:2000,th:5,compte:6},
    {val:1000,th:12,compte:12},
    {val:500,th:4,compte:4},
    {val:200,th:0,compte:0},
    {val:100,th:0,compte:0},
  ]
};
const CTRL = {saisi:false, cmt:''};

/* ─── Mouvements d'espèces (/tresorerie/mouvements) ────────────────── */
const MVT = {q:'', sens:''};
xscr('/tresorerie/mouvements', "Mouvements d'espèces", ['Trésorerie', "Mouvements d'espèces"], 'CAISSE_MOUVEMENT', ()=>{
  let L = DB.mvtEsp.slice();
  if(MVT.q) L = L.filter(m => m.mo.toLowerCase().includes(MVT.q.toLowerCase()) || m.u.toLowerCase().includes(MVT.q.toLowerCase()));
  if(MVT.sens==='entree') L = L.filter(m => m.e);
  if(MVT.sens==='sortie') L = L.filter(m => !m.e);

  const totE = L.filter(m=>m.e).reduce((a,m)=>a+m.m,0);
  const totS = L.filter(m=>!m.e).reduce((a,m)=>a+m.m,0);

  const entete = '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div>'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Mouvements d\'espèces</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+DB.mvtEsp.length+'</span>'
    +'</div>'
    +'<div style="font-size:12.5px;color:var(--ink-2);margin-top:3px">Session : '+DB.session.num+' · Ouverte depuis '+DB.session.ouverte+'</div>'
    +'</div>'
    +(can('CAISSE_MOUVEMENT') ? '<button class="b b-p" onclick="modal(\'mvt-especes\')">+ Nouveau mouvement</button>' : '')
    +'</div>';

  const kpis = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:14px">'
    +'<div class="card kpi" style="margin:0"><div class="l">Entrées</div><div class="v" style="color:var(--ok)">'+F(totE)+' <span class="u">Ar</span></div></div>'
    +'<div class="card kpi" style="margin:0"><div class="l">Sorties</div><div class="v" style="color:var(--danger)">'+F(totS)+' <span class="u">Ar</span></div></div>'
    +'<div class="card kpi" style="margin:0"><div class="l">Solde net</div><div class="v">'+F(totE-totS)+' <span class="u">Ar</span></div></div>'
    +'</div>';

  const filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="Motif, auteur…" value="'+esc(MVT.q)+'" oninput="MVT.q=this.value;render()"></div>'
    +'<div style="min-width:150px"><label class="label-sm">SENS</label>'
    +'<select class="inp" onchange="MVT.sens=this.value;render()">'
    +'<option value="">Tous</option>'
    +'<option value="entree"'+(MVT.sens==='entree'?' selected':'')+'>Entrées</option>'
    +'<option value="sortie"'+(MVT.sens==='sortie'?' selected':'')+'>Sorties</option>'
    +'</select></div>'
    +'</div>';

  const tbody = L.map(m=>'<tr>'
    +'<td class="mono">'+esc(m.h)+'</td>'
    +'<td>'+(m.e ? '<span class="bg bg-o">Entrée</span>' : '<span class="bg bg-d">Sortie</span>')+'</td>'
    +'<td>'+esc(m.mo)+'</td>'
    +'<td style="text-align:right;'+(m.e?'color:var(--ok)':'color:var(--danger)')+'"><b>'+(m.e?'+':'−')+F(m.m)+' Ar</b></td>'
    +'<td>'+esc(m.u)+'</td>'
    +'<td><span class="mono" style="font-size:11px;color:var(--ink-3)">'+esc(m.ref||'—')+'</span></td>'
    +'</tr>'
  ).join('');

  return '<div>'
    +entete+kpis+filtres
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%">'
    +'<thead><tr><th>Heure</th><th>Sens</th><th>Motif</th><th style="text-align:right">Montant</th><th>Auteur</th><th>Réf. session</th></tr></thead>'
    +'<tbody>'+tbody+'</tbody>'
    +'</table>'
    +'</div>'
    +'<div style="display:flex;justify-content:space-between;padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +'<span>'+L.length+' mouvement(s)</span>'
    +'<span>Entrées : <b style="color:var(--ok)">'+F(totE)+' Ar</b> · Sorties : <b style="color:var(--danger)">'+F(totS)+' Ar</b></span>'
    +'</div>'
    +'</div>'
    +'</div>';
});

/* ─── Contrôle de caisse (/tresorerie/controle) ─────────────────────── */
xscr('/tresorerie/controle', 'Contrôle de caisse', ['Trésorerie', 'Contrôle de caisse'], 'CAISSE_CONTROLE', ()=>{
  const mvtE = DB.mvtEsp.filter(m=>m.e).reduce((a,m)=>a+m.m,0);
  const mvtS = DB.mvtEsp.filter(m=>!m.e).reduce((a,m)=>a+m.m,0);
  const th = DB.session.fond + 948000 + mvtE - mvtS;

  const totalCompte = CTRL_DATA.coupures.reduce((a,c)=>a+c.val*c.compte, 0);
  const ecart = totalCompte - th;

  const coupuresHtml = CTRL_DATA.coupures.map((c,ci)=>{
    const totalLigne = c.val * c.compte;
    const diff = c.compte - c.th;
    return '<tr>'
      +'<td class="mono"><b>'+F(c.val)+' Ar</b></td>'
      +'<td style="text-align:right;color:var(--ink-3)">'+c.th+'</td>'
      +'<td style="text-align:center">'
      +'<input type="number" class="inp" style="width:70px;text-align:center" value="'+c.compte+'" '
      +'onchange="CTRL_DATA.coupures['+ci+'].compte=parseInt(this.value)||0;render()">'
      +'</td>'
      +'<td style="text-align:right"><b>'+F(totalLigne)+'</b></td>'
      +'<td style="text-align:right;'+(diff!==0?'color:'+(diff<0?'var(--danger)':'var(--ok)')+';font-weight:700':'color:var(--ink-3)')+'">'+(diff>0?'+':'')+diff+'</td>'
      +'</tr>';
  }).join('');

  return '<div class="grid">'
    +'<div class="card c4 kpi"><div class="l">Solde théorique</div><div class="v">'+F(th)+' <span class="u">Ar</span></div><div class="cmp">fond + encaissements espèces + entrées − sorties</div></div>'
    +'<div class="card c4 kpi"><div class="l">Total compté</div><div class="v" style="color:'+(totalCompte===th?'var(--ok)':'var(--danger)')+'">'+F(totalCompte)+' <span class="u">Ar</span></div></div>'
    +'<div class="card c4 kpi"><div class="l">Écart</div><div class="v" style="color:'+(ecart===0?'var(--ok)':'var(--danger)')+'">'+FS(ecart)+' <span class="u">Ar</span></div><div class="cmp">'+(ecart===0?'✓ Aucun écart':'⚠ Justification requise')+'</div></div>'

    +'<div class="card c8">'
    +'<div class="ch"><h3>Comptage par coupure</h3><span class="mini">Saisie du responsable · Session '+DB.session.num+'</span></div>'
    +'<div style="overflow-x:auto">'
    +'<table class="tbl">'
    +'<thead><tr><th>Coupure</th><th style="text-align:right">Théorique</th><th style="text-align:center">Compté</th><th style="text-align:right">Total</th><th style="text-align:right">Écart</th></tr></thead>'
    +'<tbody>'+coupuresHtml+'</tbody>'
    +'<tfoot><tr>'
    +'<td colspan="2" style="font-weight:700">Total</td>'
    +'<td></td>'
    +'<td style="text-align:right;font-weight:700">'+F(totalCompte)+' Ar</td>'
    +'<td style="text-align:right;font-weight:700;color:'+(ecart===0?'var(--ok)':'var(--danger)')+'">'+FS(ecart)+' Ar</td>'
    +'</tr></tfoot>'
    +'</table></div>'
    +'</div>'

    +'<div class="card c4">'
    +'<div class="ch"><h3>Commentaire et validation</h3></div>'
    +'<div style="padding:8px 0">'
    +'<label class="label-sm">COMMENTAIRE (justification de l\'écart si &ne; 0)</label>'
    +'<textarea class="inp" style="width:100%;height:100px;resize:vertical" placeholder="Motif de l\'écart, observations…" oninput="CTRL.cmt=this.value">'+esc(CTRL.cmt)+'</textarea>'
    +'</div>'
    +(can('CAISSE_CONTROLE') ? '<button class="b b-p" style="width:100%" onclick="ctrlValider()">✓ Valider le contrôle</button>' : '')
    +'<div class="note note-w" style="margin-top:12px">'
    +'<div>Une session contrôlée peut être <b>clôturée définitivement</b>. L\'écart est enregistré et déclenche une écriture comptable si &ne; 0.</div>'
    +'</div></div>'
    +'</div>';
});
W.ctrlValider = ()=>{
  const mvtE = DB.mvtEsp.filter(m=>m.e).reduce((a,m)=>a+m.m,0);
  const mvtS = DB.mvtEsp.filter(m=>!m.e).reduce((a,m)=>a+m.m,0);
  const th = DB.session.fond + 948000 + mvtE - mvtS;
  const totalCompte = CTRL_DATA.coupures.reduce((a,c)=>a+c.val*c.compte,0);
  const ecart = totalCompte - th;
  const s = DB.sessions.find(x=>x.n===DB.session.num);
  if(s){ s.e=4; s.el='Contrôlée'; s.ec=ecart; }
  ok('Contrôle validé', 'Écart enregistré : '+FS(ecart)+' Ar · Session passée à l\'état Contrôlée');
  go('/tresorerie/sessions');
};

/* ─── Fermeture de caisse (/tresorerie/fermeture) ───────────────────── */
xscr('/tresorerie/fermeture', 'Fermeture de caisse', ['Trésorerie', 'Fermeture de caisse'], 'CAISSE_FERMETURE_DEF', ()=>{
  const mvtE = DB.mvtEsp.filter(m=>m.e).reduce((a,m)=>a+m.m,0);
  const mvtS = DB.mvtEsp.filter(m=>!m.e).reduce((a,m)=>a+m.m,0);
  const totalEsp = DB.session.fond + 948000 + mvtE - mvtS;
  const totalMobile = 214500;
  const totalCarte = 122000;
  const totalEnc = 1284500;

  return '<div class="grid">'
    +'<div class="card c12">'
    +'<div class="ch"><h3>Récapitulatif de la session à fermer</h3>'
    +'<span class="bg bg-o">'+DB.session.num+'</span></div>'
    +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:8px 0">'
    +'<div class="kpi"><div class="l">Caissier</div><div style="font-size:15px;font-weight:700">Hery Rakoto</div></div>'
    +'<div class="kpi"><div class="l">Caisse</div><div style="font-size:15px;font-weight:700">'+DB.session.caisse+'</div></div>'
    +'<div class="kpi"><div class="l">Ouverte depuis</div><div style="font-size:15px;font-weight:700">'+DB.session.ouverte+'</div></div>'
    +'<div class="kpi"><div class="l">Fond d\'ouverture</div><div style="font-size:15px;font-weight:700">'+F(DB.session.fond)+' Ar</div></div>'
    +'</div></div>'

    +'<div class="card c6"><div class="ch"><h3>Encaissements par mode de paiement</h3></div>'
    +'<table class="tbl"><thead><tr><th>Mode</th><th style="text-align:right">Montant</th><th style="text-align:right">Transactions</th></tr></thead>'
    +'<tbody>'
    +'<tr><td><b>Espèces</b></td><td style="text-align:right">'+F(948000)+' Ar</td><td style="text-align:right">31</td></tr>'
    +'<tr><td><b>Mobile money</b></td><td style="text-align:right">'+F(totalMobile)+' Ar</td><td style="text-align:right">7</td></tr>'
    +'<tr><td><b>Carte bancaire</b></td><td style="text-align:right">'+F(totalCarte)+' Ar</td><td style="text-align:right">4</td></tr>'
    +'</tbody>'
    +'<tfoot><tr><td style="font-weight:700">Total encaissé</td><td style="text-align:right;font-weight:700">'+F(totalEnc)+' Ar</td><td style="text-align:right">42</td></tr></tfoot>'
    +'</table></div>'

    +'<div class="card c6"><div class="ch"><h3>Solde espèces à remettre</h3></div>'
    +'<div style="padding:8px 0">'
    +'<div style="margin-bottom:12px">'
    +'<label class="label-sm" style="display:block;margin-bottom:4px">FOND À CONSERVER POUR LA PROCHAINE SESSION (Ar)</label>'
    +'<input type="number" class="inp" id="fond-suivant" value="200000" style="width:200px">'
    +'</div>'
    +'<div style="background:var(--surface-2);border-radius:var(--r);padding:12px;margin-bottom:12px">'
    +'<div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Solde théorique espèces</span><b>'+F(totalEsp)+' Ar</b></div>'
    +'<div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>− Fond à conserver</span><b>− 200 000 Ar</b></div>'
    +'<div style="display:flex;justify-content:space-between;border-top:1px solid var(--line);padding-top:8px"><span style="font-weight:700">= À remettre au coffre</span><b style="font-size:16px">'+F(totalEsp-200000)+' Ar</b></div>'
    +'</div>'
    +(can('CAISSE_FERMETURE_DEF') ? '<button class="b b-p" style="width:100%" onclick="fermerSession()">⏻ Fermer la session</button>' : '')
    +'</div></div>'

    +'<div class="note note-i c12" style="margin-top:0"><div>Après fermeture, la session passe en état <b>Fermée</b>. '
    +'Le responsable de caisse peut ensuite effectuer le <b>contrôle de caisse</b> (comptage physique), puis la <b>clôture définitive</b>.</div></div>'
    +'</div>';
});
W.fermerSession = ()=>{
  const s = DB.sessions.find(x=>x.n===DB.session.num);
  if(s){ s.e=3; s.el='Fermée'; s.f=DATE_SYS.jjmm+' '+new Date().toTimeString().slice(0,5); }
  ok('Session fermée', DB.session.num+' — état : Fermée · En attente de contrôle');
  go('/tresorerie/sessions');
};

/* ─── Clôture de caisse (/tresorerie/cloture) ───────────────────────── */
xscr('/tresorerie/cloture', 'Clôture de caisse', ['Trésorerie', 'Clôture de caisse'], 'CAISSE_FERMETURE_DEF', ()=>{
  const sessionsCloturables = (DB.sessions||[]).filter(s=>s.e===4);

  if(!sessionsCloturables.length){
    return '<div class="empty"><svg class="ei" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
      +'<h4>Aucune session en attente de clôture</h4>'
      +'<p>Seules les sessions à l\'état <b>Contrôlée</b> peuvent être clôturées définitivement.</p>'
      +'<div class="ea"><button class="b b-s" onclick="go(\'/tresorerie/controle\')">Aller au contrôle</button>'
      +'<button class="b b-s" onclick="go(\'/tresorerie/sessions\')">Sessions de caisse</button></div></div>';
  }

  const rows = sessionsCloturables.map(s=>'<tr>'
    +'<td class="mono"><b>'+esc(s.n)+'</b></td>'
    +'<td>'+esc(s.c)+'</td>'
    +'<td>'+esc(s.u)+'</td>'
    +'<td class="mono">'+esc(s.o)+'</td>'
    +'<td class="mono">'+esc(s.f||'—')+'</td>'
    +'<td style="text-align:right"><b>'+F(s.enc)+' Ar</b></td>'
    +'<td style="text-align:right;'+(s.ec<0?'color:var(--danger);font-weight:700':'color:var(--ink-3)')+'">'+FS(s.ec||0)+' Ar</td>'
    +'<td><span class="bg bg-i">Contrôlée</span></td>'
    +'<td class="act">'
    +'<button class="b b-p b-sm" onclick="cloturerSession(\''+s.n+'\')">🔒 Clôturer</button>'
    +'</td></tr>'
  ).join('');

  return '<div>'
    +'<div class="note note-d" style="margin-bottom:16px">'
    +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>'
    +'<div><b>RG-19 — Clôture irréversible.</b> Une session clôturée est verrouillée définitivement : '
    +'ni vente, ni mouvement, ni correction possible. L\'écriture comptable est générée automatiquement.</div>'
    +'</div>'
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div class="ch" style="padding:12px 16px"><h3 style="margin:0">Sessions à clôturer ('+sessionsCloturables.length+')</h3></div>'
    +'<div style="overflow-x:auto"><table class="tbl" style="width:100%">'
    +'<thead><tr><th>N° session</th><th>Caisse</th><th>Caissier</th><th>Ouverture</th><th>Fermeture</th><th style="text-align:right">Encaissé</th><th style="text-align:right">Écart</th><th>État</th><th></th></tr></thead>'
    +'<tbody>'+rows+'</tbody>'
    +'</table></div></div>'
    +'</div>';
});
W.cloturerSession = ref=>{
  const s = (DB.sessions||[]).find(x=>x.n===ref);
  if(!s || s.e!==4){ ko('Clôture impossible','La session doit être à l\'état Contrôlée.'); return; }
  s.e=5; s.el='Clôturée';
  ok('Session clôturée', ref+' · État définitif · Écriture comptable générée');
  render();
};

/* ─── Journal de caisse (/tresorerie/journal) ───────────────────────── */
const JNL = {session:''};
xscr('/tresorerie/journal', 'Journal de caisse', ['Trésorerie', 'Journal de caisse'], 'CAISSE_OUVERTURE', ()=>{
  const sessions = DB.sessions||[];

  const sessSel = '<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">'
    +'<div><label class="label-sm">SESSION</label>'
    +'<select class="inp" onchange="JNL.session=this.value;render()">'
    +'<option value="">'+DB.session.num+' (en cours)</option>'
    +sessions.filter(s=>s.e>1).map(s=>'<option value="'+s.n+'"'+(JNL.session===s.n?' selected':'')+'>'+s.n+' · '+s.c+' · '+s.el+'</option>').join('')
    +'</select></div>'
    +'<button class="b b-s" onclick="toast(\'Export journal\',\'Journal de caisse exporté en PDF/Excel\')">Exporter</button>'
    +'<button class="b b-s" onclick="toast(\'Impression\',\'Envoi à l\\\'imprimante…\')">Imprimer</button>'
    +'</div>';

  const sesRef = JNL.session || DB.session.num;
  const ses = sessions.find(s=>s.n===sesRef) || {n:DB.session.num, c:DB.session.caisse, u:'Hery Rakoto', o:'14/08 06:48', f:null, fond:DB.session.fond, enc:1284500, ec:null, e:1, el:'Ouverte'};

  const mvtE = DB.mvtEsp.filter(m=>m.e&&(m.ref===sesRef||!m.ref)).reduce((a,m)=>a+m.m,0);
  const mvtS = DB.mvtEsp.filter(m=>!m.e&&(m.ref===sesRef||!m.ref)).reduce((a,m)=>a+m.m,0);

  const infoSes = '<div class="card" style="margin-bottom:16px">'
    +'<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:16px">'
    +'<div><div class="label-sm">SESSION</div><div class="mono" style="font-weight:700">'+esc(sesRef)+'</div></div>'
    +'<div><div class="label-sm">CAISSE</div><div style="font-weight:700">'+esc(ses.c||DB.session.caisse)+'</div></div>'
    +'<div><div class="label-sm">CAISSIER</div><div style="font-weight:700">'+esc(ses.u||'Hery Rakoto')+'</div></div>'
    +'<div><div class="label-sm">OUVERTURE</div><div class="mono">'+esc(ses.o||'—')+'</div></div>'
    +'<div><div class="label-sm">ÉTAT</div>'+(ses.e===1?'<span class="bg bg-o">Ouverte</span>':ses.e===5?'<span class="bg bg-n">Clôturée</span>':'<span class="bg bg-i">'+esc(ses.el)+'</span>')+'</div>'
    +'</div></div>';

  const lignes = [
    {h:ses.o?ses.o.split(' ')[1]:'06:48', type:'Ouverture', lib:'Fond d\'ouverture déclaré', entree:ses.fond||DB.session.fond, sortie:0},
    ...DB.mvtEsp.filter(m=>m.ref===sesRef||(!m.ref&&sesRef===DB.session.num)).map(m=>({
      h:m.h, type:'Mouvement', lib:m.mo+' ('+esc(m.u)+')',
      entree:m.e?m.m:0, sortie:m.e?0:m.m
    })),
    /* Paiements en ligne du portail client encaissés (Règlements › Clôture POS › Paiements en ligne) : session en cours */
    ...(sesRef===DB.session.num ? (X.mm||[]).filter(r=>r.src==='Portail' && r.lie==='Affecté').map(r=>({
      h:r.h||'—', type:'Paiement en ligne', lib:r.rg+' · '+r.cl+' · '+r.mode+(r.op&&r.moyen!=='virement'?' ('+r.op+')':'')+' · '+r.id,
      entree:r.m, sortie:0
    })) : []),
    {h:'19:00', type:'Encaissements', lib:'Total encaissements espèces (31 tickets)', entree:948000, sortie:0},
    {h:'19:00', type:'Encaissements', lib:'Mobile money / Carte (11 tickets)', entree:336500, sortie:0},
  ];
  if(ses.e>1) lignes.push({h:ses.f?ses.f.split(' ')[1]:'19:30', type:'Fermeture', lib:'Fermeture de session', entree:0, sortie:ses.fond||DB.session.fond});

  let solde = 0;
  const tbodyHtml = lignes.map(l=>{
    solde += (l.entree||0) - (l.sortie||0);
    return '<tr>'
      +'<td class="mono">'+esc(l.h)+'</td>'
      +'<td><span class="bg '+(l.type==='Ouverture'?'bg-o':l.type==='Fermeture'?'bg-n':l.type==='Mouvement'?'bg-w':'bg-i')+'">'+esc(l.type)+'</span></td>'
      +'<td>'+esc(l.lib)+'</td>'
      +'<td style="text-align:right">'+(l.entree?'<span style="color:var(--ok)">+'+F(l.entree)+'</span>':'—')+'</td>'
      +'<td style="text-align:right">'+(l.sortie?'<span style="color:var(--danger)">−'+F(l.sortie)+'</span>':'—')+'</td>'
      +'<td style="text-align:right"><b>'+F(solde)+' Ar</b></td>'
      +'</tr>';
  }).join('');

  const ecartHtml = ses.ec!==null && ses.ec!==undefined
    ? '<div class="note '+(ses.ec===0?'note-o':'note-d')+'" style="margin-top:12px"><div>'+(ses.ec===0?'✓ Aucun écart de caisse.':'⚠ Écart constaté : <b>'+FS(ses.ec)+' Ar</b>. Justification enregistrée.')+'</div></div>'
    : '';

  return '<div>'+sessSel+infoSes
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div class="ch" style="padding:12px 16px"><h3 style="margin:0">Chronologie de la session</h3></div>'
    +'<div style="overflow-x:auto"><table class="tbl" style="width:100%">'
    +'<thead><tr><th>Heure</th><th>Type</th><th>Libellé</th><th style="text-align:right">Entrée</th><th style="text-align:right">Sortie</th><th style="text-align:right">Solde</th></tr></thead>'
    +'<tbody>'+tbodyHtml+'</tbody>'
    +'<tfoot><tr><td colspan="3" style="font-weight:700">Solde final théorique</td>'
    +'<td style="text-align:right;font-weight:700">'+F(solde)+' Ar</td>'
    +'<td></td><td></td></tr></tfoot>'
    +'</table></div></div>'
    +ecartHtml
    +'</div>';
});
