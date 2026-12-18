/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — PAYER EN LIGNE
   Paiement des factures restant dues et des commandes non facturées (acompte), à la manière d'une
   passerelle de paiement locale : 1. choix des documents et des montants, 2. choix du moyen de paiement
   (Mobile Money MVola / Orange Money / Airtel Money, carte bancaire Visa / Mastercard, virement bancaire),
   3. confirmation (validation sur le téléphone, page 3-D Secure de la banque ou ordre de virement),
   4. reçu de paiement (aperçu, PDF).
   Un paiement porte sur une seule société émettrice (un contrat marchand par société).
   Les paiements sont conservés dans la base du portail (B.paiements) et transmis à SoftShop
   (localStorage['softshop.portail.inbox.v1'], type « paiement ») pour affectation aux factures :
   tant que SoftShop ne les a pas affectés, leur montant est déduit du reste à payer affiché ici.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, E = P.esc, JOUR = 864e5;

/* ── Icônes (traits 24×24, même tracé que js/ui.js), statuts, module ── */
Object.assign(P.IC, {
  wallet:'<path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4h-12A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/><path d="M3 6.5A2.5 2.5 0 0 0 5.5 9H19a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 19 16h-3.5a2.5 2.5 0 0 1 0-5H20.5"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10.5 18.5h3"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4M15 15h3"/>',
  bank:'<path d="M3 10 12 4l9 6M4.5 10v8M9.5 10v8M14.5 10v8M19.5 10v8M3 20.5h18"/>',
  recu:'<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="m9 11 2 2 4-4"/>'});
P.CL.ok.push('Payé','Affecté');
if(!P.CL.bad.includes('Rejeté')) P.CL.bad.push('Rejeté');
P.CL.info.push('En attente d\'affectation');
P.CL.warn.push('Virement attendu');
if(!P.MODULES.some(x=>x.k==='paiement')) P.MODULES.splice(P.MODULES.findIndex(x=>x.k==='reglements'), 0, {k:'paiement', l:'Payer en ligne', ic:'wallet'});
/* Droits par défaut du module (y compris pour une base du portail déjà enregistrée dans le navigateur) */
const DROITS = ['ADMIN_CLIENT','COMPTABLE','ACHETEUR'];
const migrer = B => { if(!B || B.migPaiement) return; B.migPaiement=true; B.paiements=B.paiements||[];
  if(!B.config.modulesActifs.includes('paiement')) B.config.modulesActifs.push('paiement');
  B.profils.forEach(p=>{ if(DROITS.includes(p.id) && !p.modules.includes('paiement')) p.modules.splice(Math.max(0,p.modules.indexOf('reglements')),0,'paiement'); });
  P.sauver(); };
const chargerOrig = P.charger; P.charger = function(){ const B=chargerOrig.apply(this, arguments); migrer(B); return B; };
const reinitOrig = P.reinitialiser; P.reinitialiser = function(){ const r=reinitOrig.apply(this, arguments); migrer(P.B); return r; };

/* ── Moyens de paiement : [code, libellé, icône, couleur, description, frais] ── */
const MOYENS = [
  ['mvola','MVola','phone','#00A651','Telma · numéros 034 et 038 · validation sur le téléphone','Sans frais'],
  ['orange','Orange Money','phone','#FF7900','Orange · numéros 032 et 037 · validation sur le téléphone','Sans frais'],
  ['airtel','Airtel Money','phone','#E40000','Airtel · numéro 033 · validation sur le téléphone','Sans frais'],
  ['carte','Carte bancaire','card','#2E427B','Visa, Mastercard · page sécurisée 3-D Secure de votre banque','Sans frais'],
  ['virement','Virement bancaire','bank','#4b5568','Depuis votre banque en ligne (BOAweb, BNI-Net, BMOINET, BRED Connect…)','Selon votre banque']];
const PREFIXES = {mvola:['034','038'], orange:['032','037'], airtel:['033']};
const BANQUES = ['Bank of Africa (BOA)','BNI Madagascar','BMOI','BRED Madagasikara','MCB Madagascar','AccèsBanque Madagascar','AFG Bank Madagascar','Sipem Banque','BGFIBank Madagascar'];
const moyen = k => MOYENS.find(m=>m[0]===k);
const pastille = (m, s) => '<span class="py-ic" style="--py:'+m[3]+'">'+P.ic(m[2], s||20)+'</span>';

/* ── Documents payables ── */
const multi = () => P.S.comptes.length>1;
const nouvelId = pre => pre+'-'+Date.now().toString(36).toUpperCase().slice(-6);
/* État renvoyé par SoftShop (Règlements › Paiements en ligne) : Affecté avec le n° de règlement, ou Rejeté */
const ackPy = p => { const k=P.ackShop()[p.n]; return k && k.type==='paiement' ? k : null; };
P.etatPy = p => { const k=ackPy(p); return k && (k.etat==='Affecté'||k.etat==='Rejeté') ? k.etat : p.statut; };
const enCours = n => (P.B.paiements||[]).filter(p=>!['Affecté','Rejeté'].includes(P.etatPy(p))).reduce((s,p)=>s+((p.docs.find(d=>d.n===n)||{}).m||0),0);
const aPayerFac = () => P.D('factures').filter(f=>f.reste>0).map(f=>({n:f.n, type:'Facture', compte:f.compte, soc:f.soc, date:f.date, echeance:f.echeance, total:f.ttc, du:Math.max(0, f.reste-enCours(f.n)), statut:f.statut})).filter(x=>x.du>0);
const aPayerCmd = () => P.D('commandes').filter(c=>!['Annulée','Transmise'].includes(c.statut) && c.soc).map(c=>{ const fac=(c.factures||[]).reduce((s,n)=>s+((P.ERP.factures.find(f=>f.n===n)||{}).ttc||0),0);
  return {n:c.n, type:'Commande', compte:c.compte, soc:c.soc, date:c.date, echeance:null, total:c.ttc, du:Math.max(0, c.ttc-fac-enCours(c.n)), statut:c.statut}; }).filter(x=>x.du>0);
const docsPayables = () => aPayerFac().concat(aPayerCmd());

/* ══ Sélection : P.PY.sel = {n:montant} ══ */
P.PY = {sel:{}};
const choisis = () => docsPayables().filter(d=>P.PY.sel[d.n]!=null);
P.cocherPy = (n, on) => { const d=docsPayables().find(x=>x.n===n); if(!d) return; if(on) P.PY.sel[n]=d.du; else delete P.PY.sel[n]; P.render(); };
P.montantPy = (n, v) => { const d=docsPayables().find(x=>x.n===n); if(!d || P.PY.sel[n]==null) return; P.PY.sel[n]=Math.min(d.du, Math.max(0, Math.round(+String(v).replace(/\s/g,'')||0))); P.render(); };
P.toutPy = ids => { ids.split(',').filter(Boolean).forEach(n=>{ const d=docsPayables().find(x=>x.n===n); if(d) P.PY.sel[n]=d.du; }); P.render(); };
P.viderPy = () => { P.PY.sel={}; P.render(); };

const caseCol = {l:'', f:r=>'<input type="checkbox" aria-label="Payer '+r.n+'"'+(P.PY.sel[r.n]!=null?' checked':'')+' onclick="event.stopPropagation()" onchange="P.cocherPy(\''+r.n+'\',this.checked)">', x:false, tri:false};
const montantCol = {k:'paye', l:'Montant à payer', a:'r', tri:false, x:false, f:r=>P.PY.sel[r.n]!=null ? '<input class="py-mt" inputmode="numeric" aria-label="Montant payé sur '+r.n+'" value="'+P.PY.sel[r.n]+'" onclick="event.stopPropagation()" onchange="P.montantPy(\''+r.n+'\',this.value)">' : '<span class="mini">—</span>'};
const colsDoc = cmd => [].concat([caseCol, {k:'n', l:cmd?'N° commande':'N° facture', f:r=>P.lienDoc(r.n), v:r=>r.n},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date}],
  cmd?[]:[{k:'echeance', l:'Échéance', f:r=>r.echeance<P.REF?'<b class="t-bad">'+P.d(r.echeance)+'</b>':P.d(r.echeance), s:r=>r.echeance, x:r=>r.echeance}],
  multi()?[{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}]:[], new Set(P.S.comptes.map(c=>P.compte(c).soc)).size>1?[{k:'soc', l:'Société', v:r=>P.societe(r.soc).nom}]:[], [{k:'total', l:'Montant TTC', a:'r', f:r=>P.m(r.total), x:r=>r.total},
  {k:'du', l:cmd?'Non facturé':'Reste à payer', a:'r', f:r=>'<b>'+P.m(r.du)+'</b>', x:r=>r.du},{k:'statut', l:'État', f:r=>P.badge(r.statut), v:r=>r.statut}, montantCol]);

/* ══ Écran « Payer en ligne » ══ */
P.ECR['/paiement'] = () => {
  const F=aPayerFac(), C=aPayerCmd(), H=(P.B.paiements||[]).filter(p=>P.comptesVisibles().includes(p.compte)), og=P.OG.pay||'fac';
  const L=choisis(), tot=L.reduce((s,d)=>s+(P.PY.sel[d.n]||0),0), socs=[...new Set(L.map(d=>d.soc))], echu=F.filter(f=>f.echeance<P.REF);
  const kpis='<div class="kpis">'+P.kpi('Factures à régler', P.m(F.reduce((s,d)=>s+d.du,0)), F.length+' facture(s)', 'brand', "P.ong('pay','fac')")
    +P.kpi('Dont échues', P.m(echu.reduce((s,d)=>s+d.du,0)), echu.length+' facture(s)', echu.length?'bad':'ok')
    +P.kpi('Commandes non facturées', P.m(C.reduce((s,d)=>s+d.du,0)), 'paiement d\'avance possible', '', "P.ong('pay','cmd')")
    +P.kpi('Paiements en ligne', P.m(H.reduce((s,p)=>s+p.montant,0)), H.length+' paiement(s)', 'ok', "P.ong('pay','hist')")+'</div>';
  let corps;
  if(og==='hist') corps=P.table('pyh', H, [].concat([{k:'n', l:'N° de paiement', f:r=>'<b>'+r.n+'</b>'},{k:'le', l:'Date', s:r=>r.ts},{k:'moyen', l:'Moyen', v:r=>moyen(r.moyen)[1], f:r=>'<span class="py-l">'+pastille(moyen(r.moyen),16)+E(moyen(r.moyen)[1])+'</span>'},{k:'ref', l:'Référence opérateur', f:r=>'<span class="mono">'+E(r.ref)+'</span>'}],
      multi()?[{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}]:[], [{k:'docs', l:'Documents payés', v:r=>r.docs.map(d=>d.n).join(', '), f:r=>r.docs.map(d=>P.lienDoc(d.n)).join('<br>')},{k:'montant', l:'Montant', a:'r', f:r=>'<b>'+P.m(r.montant)+'</b>', x:r=>r.montant},
      {k:'statut', l:'État', f:r=>{ const k=ackPy(r); return P.badge(P.etatPy(r))+(k&&k.rg?'<div class="mini">Règlement '+E(k.rg)+'</div>':'')+(k&&k.motif?'<div class="mini">'+E(k.motif)+'</div>':''); }, v:r=>P.etatPy(r)},{l:'', f:r=>'<button class="btn-ic" title="Reçu de paiement" aria-label="Reçu '+r.n+'" onclick="event.stopPropagation();P.recuPy(\''+r.n+'\')">'+P.ic('recu',17)+'</button>', x:false, tri:false}]),
    {filtres:[{k:'moyen', l:'Moyen', v:r=>moyen(r.moyen)[1]},{k:'statut', l:'État', v:r=>P.etatPy(r)}], export:'paiements-en-ligne', tri:{k:'le',dir:-1}, clic:r=>"P.recuPy('"+r.n+"')", vide:'Aucun paiement en ligne pour l\'instant.'});
  else { const D=og==='cmd'?C:F;
    corps=P.table(og==='cmd'?'pyc':'pyf', D, colsDoc(og==='cmd'), {filtres:multi()&&P.S.compteSel==='*'?[{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}]:[], tri:{k:og==='cmd'?'date':'echeance', dir:1}, ligneCl:r=>P.PY.sel[r.n]!=null?'sel':'',
      ph:og==='cmd'?'N° de commande…':'N° de facture…', vide:og==='cmd'?'Aucune commande en attente de facturation.':'Aucune facture à régler : votre compte est à jour.'})
      +(D.length?'<div class="fa"><button class="btn btn-l" onclick="P.toutPy(\''+D.map(d=>d.n).join(',')+'\')">Tout sélectionner</button></div>':''); }
  const recap=P.carte('Votre paiement', L.length
    ? '<ul class="liste">'+L.map(d=>'<li><span><b>'+d.n+'</b> <span class="mini">· '+E(d.type)+'</span></span><b>'+P.m(P.PY.sel[d.n])+'</b></li>').join('')+'</ul>'
      +'<div class="py-tot"><span>Total à payer</span><b>'+P.m(tot)+'</b></div>'
      +(socs.length>1?'<div class="note note-w">Vos documents relèvent de '+socs.length+' sociétés : un paiement ne peut régler qu\'une société à la fois.</div>':'<p class="mini">Bénéficiaire : <b>'+E(P.societe(socs[0]).nom)+'</b></p>')
      +'<div class="fa"><button class="btn btn-s" onclick="P.viderPy()">Vider</button><button class="btn btn-p" '+(tot>0&&socs.length===1?'':'disabled ')+'onclick="P.payer()">'+P.ic('lock',16)+' Payer '+P.m(tot)+'</button></div>'
    : '<p class="mini">Cochez les factures ou les commandes à régler. Vous pouvez modifier le montant pour un paiement partiel.</p>');
  const moyens=P.carte('Moyens de paiement acceptés', '<ul class="py-moyens">'+MOYENS.map(m=>'<li>'+pastille(m)+'<span><b>'+E(m[1])+'</b><span class="mini">'+E(m[5])+'</span></span></li>').join('')+'</ul>'
    +'<p class="mini">'+P.ic('shield',14)+' Paiement sécurisé · aucun code secret ni numéro de carte n\'est saisi sur le portail.</p>');
  return P.page('Payer en ligne', 'Réglez vos factures et vos commandes par Mobile Money, carte bancaire ou virement', '',
    kpis+P.onglets('pay', [['fac','Factures à régler',F.length],['cmd','Commandes',C.length],['hist','Historique',H.length]], og)
    +P.carte('', corps)+(og==='hist' ? '' : '<div class="grid2">'+recap+moyens+'</div>')); };

/* ══ Parcours de paiement (fenêtre) ══ */
P.payer = () => { const L=choisis(), socs=[...new Set(L.map(d=>d.soc))];
  if(!P.peut('paiement')) return P.toast('Action non autorisée', 'Votre profil ne permet pas de payer en ligne', 'err');
  if(!L.length || socs.length!==1) return P.toast('Paiement impossible', 'Sélectionnez des documents d\'une seule société', 'err');
  P.PY.tx = {docs:L.map(d=>({n:d.n, type:d.type, m:P.PY.sel[d.n]})), compte:L[0].compte, soc:socs[0], montant:L.reduce((s,d)=>s+P.PY.sel[d.n],0), moyen:P.PY.moyen||'mvola'};
  etapeMoyen(); };
const titre = () => P.ic('lock',18)+' Paiement de '+P.m(P.PY.tx.montant);
const etapeMoyen = () => { const t=P.PY.tx;
  P.modal(titre(), '<p class="mini">Bénéficiaire : <b>'+E(P.societe(t.soc).nom)+'</b> · '+t.docs.length+' document(s) : '+t.docs.map(d=>d.n).join(', ')+'</p><h4>Choisissez votre moyen de paiement</h4>'
    +'<div class="py-choix" role="radiogroup" aria-label="Moyen de paiement">'+MOYENS.map(m=>'<label class="py-opt'+(t.moyen===m[0]?' on':'')+'"><input type="radio" name="py-m" value="'+m[0]+'"'+(t.moyen===m[0]?' checked':'')+' onchange="P.moyenPy(this.value)">'
      +pastille(m, 22)+'<span class="py-opt-t"><b>'+E(m[1])+'</b><span class="mini">'+E(m[4])+'</span></span><span class="mini">'+E(m[5])+'</span></label>').join('')+'</div>'
    +'<div id="py-det">'+details(t.moyen)+'</div>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.validerPy()">Continuer</button>', 'm'); };
const details = k => PREFIXES[k] ? '<div class="form"><label>Numéro '+E(moyen(k)[1])+'<input id="py-tel" type="tel" inputmode="numeric" autocomplete="tel" placeholder="'+PREFIXES[k][0]+' 00 000 00" value="'+E(P.PY.tel||'')+'"></label><p class="mini">Une demande de paiement est envoyée sur ce numéro : validez-la avec votre code secret sur votre téléphone.</p></div>'
  : k==='carte' ? '<p class="mini">Vous serez redirigé vers la page de paiement sécurisée 3-D Secure de votre banque. Le code de confirmation est envoyé par votre banque.</p>'
  : '<div class="form"><label>Votre banque<select id="py-bq">'+BANQUES.map(b=>'<option>'+E(b)+'</option>').join('')+'</select></label><p class="mini">Le virement est à émettre depuis votre banque en ligne vers le RIB de '+E(P.societe(P.PY.tx.soc).nom)+', avec la référence de paiement indiquée à l\'étape suivante.</p></div>';
P.moyenPy = k => { P.PY.tx.moyen=P.PY.moyen=k; document.querySelectorAll('.py-opt').forEach(x=>x.classList.toggle('on', x.querySelector('input').value===k)); document.getElementById('py-det').innerHTML=details(k); };
P.validerPy = () => { const t=P.PY.tx, k=t.moyen;
  if(PREFIXES[k]){ const tel=(document.getElementById('py-tel').value||'').replace(/\D/g,'').replace(/^261/,'0');
    if(!/^0\d{9}$/.test(tel) || !PREFIXES[k].includes(tel.slice(0,3))) return P.toast('Numéro invalide', moyen(k)[1]+' : numéro à 10 chiffres commençant par '+PREFIXES[k].join(' ou '), 'err');
    P.PY.tel=tel; t.tel=tel.replace(/(\d{3})(\d{2})(\d{3})(\d{2})/,'$1 $2 $3 $4');
    return P.modal(titre(), '<div class="py-att">'+pastille(moyen(k), 28)+'<p>Demande de paiement envoyée au <b>'+E(t.tel)+'</b>.</p><p class="mini">Composez votre code secret '+E(moyen(k)[1])+' sur votre téléphone pour valider le paiement de <b>'+P.m(t.montant)+'</b> à '+E(P.societe(t.soc).nom)+'.</p></div>',
      '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.confirmerPy()">'+P.ic('check',16)+' J\'ai validé sur mon téléphone</button>', 's'); }
  if(k==='carte') return P.modal(titre(), '<div class="py-att">'+pastille(moyen(k), 28)+'<p><b>Page sécurisée 3-D Secure</b> (simulation)</p><p class="mini">Votre banque vous demande de confirmer le paiement de <b>'+P.m(t.montant)+'</b> à '+E(P.societe(t.soc).nom)+' avec le code reçu par SMS ou dans son application.</p></div>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.confirmerPy()">'+P.ic('check',16)+' Paiement confirmé par ma banque</button>', 's');
  t.banque=document.getElementById('py-bq').value; t.n=nouvelId('PAY'); const soc=P.societe(t.soc);
  P.modal(titre(), '<div class="py-att">'+pastille(moyen(k), 28)+'<p>Émettez le virement depuis votre banque en ligne ('+E(t.banque)+').</p></div><dl class="dl"><dt>Bénéficiaire</dt><dd>'+E(soc.nom)+'</dd><dt>RIB</dt><dd class="mono">'+E(soc.rib)+'</dd><dt>Montant</dt><dd><b>'+P.m(t.montant)+'</b></dd><dt>Référence à indiquer</dt><dd class="mono"><b>'+t.n+'</b></dd></dl>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.confirmerPy()">'+P.ic('check',16)+' J\'ai émis le virement</button>', 's'); };
P.confirmerPy = () => { const t=P.PY.tx, u=P.S.user, m=moyen(t.moyen), now=new Date();
  const p={n:t.n||nouvelId('PAY'), le:P.fmtD(now), ts:now.getTime(), compte:t.compte, soc:t.soc, moyen:t.moyen, tel:t.tel||'', banque:t.banque||'', montant:t.montant, docs:t.docs, user:u.id, userNom:u.nom,
    ref:t.moyen==='virement'?(t.n||''):(t.moyen==='carte'?'CB':'MP')+now.getTime().toString().slice(-9), statut:t.moyen==='virement'?'Virement attendu':'En attente d\'affectation'};
  P.B.paiements.unshift(p); P.sauver();
  P.envoyerShop(Object.assign({id:p.n, type:'paiement'}, p));
  P.journaliser('Paiement en ligne', p.n+' · '+m[1]+' · '+P.m(p.montant)+' · '+p.docs.map(d=>d.n).join(', '), p.compte);
  P.PY.sel={}; P.PY.tx=null; P.OG.pay='hist'; P.render(); P.recuPy(p.n);
  P.toast(t.moyen==='virement'?'Ordre de virement enregistré':'Paiement effectué', p.n+' · '+P.m(p.montant)+' · transmis à SoftShop pour affectation'); };

/* ══ Reçu de paiement (aperçu et PDF, mêmes documents A4 que js/ui.js) ══ */
const recuHtml = p => { const soc=P.societe(p.soc), c=P.compte(p.compte), m=moyen(p.moyen);
  return '<div class="a4"><div class="dh"><div class="soc"><div class="logo">'+E(P.B.marque.logo)+'</div><div><b>'+E(soc.nom)+'</b><br>'+E(soc.adr)+'<br>Tél. '+E(soc.tel)+' · '+E(soc.mail)+'<br>NIF '+E(soc.nif)+' · STAT '+E(soc.stat)+'</div></div>'
    +'<div class="tit"><h1>REÇU DE PAIEMENT</h1><div class="no">'+E(p.n)+'</div><div>Date : '+E(p.le)+'</div></div></div>'
    +'<div class="blocs"><div class="bl"><h4>Client</h4><b>'+E(c.nom)+'</b><br>Compte '+E(c.id)+'<br>Payé par '+E(p.userNom)+'</div><div class="bl"><h4>Moyen de paiement</h4><b>'+E(m[1])+'</b><br>'+(p.tel?'N° '+E(p.tel)+'<br>':'')+(p.banque?E(p.banque)+'<br>':'')+'Référence '+E(p.ref)+'</div><div class="bl"><h4>État</h4>'+E(P.etatPy(p))+((ackPy(p)||{}).rg?'<br>Règlement '+E(ackPy(p).rg):'')+'</div></div>'
    +'<table><thead><tr><th>Document</th><th>Type</th><th class="r">Montant payé</th></tr></thead><tbody>'+p.docs.map(d=>'<tr><td>'+E(d.n)+'</td><td>'+E(d.type)+'</td><td class="r">'+P.m(d.m)+'</td></tr>').join('')+'</tbody></table>'
    +'<div class="tot"><div class="g"><span>Total payé</span><span>'+P.m(p.montant)+'</span></div></div>'
    +'<div class="pied">Paiement effectué sur l\'espace client '+E(P.B.marque.nom)+'. Il sera affecté à vos factures par '+E(soc.nom)+' et apparaîtra dans « Mes règlements ».</div></div>'; };
P.recuPy = n => { const p=(P.B.paiements||[]).find(x=>x.n===n); if(!p || !P.S.comptes.includes(p.compte)) return P.toast('Reçu indisponible', n, 'err');
  P.modal('Reçu de paiement '+E(n), '<style>'+P.docCss()+'</style><div class="doc-prev">'+recuHtml(p)+'</div>',
    '<span class="mini">Reçu de paiement en ligne</span><span class="sp"></span><button class="btn btn-s" onclick="P.fermer()">Fermer</button><button class="btn btn-p" onclick="P.imprimer(P.recuPyHtml(\''+n+'\'),\'Reçu de paiement '+n+'\')">'+P.ic('dl',16)+' Télécharger le PDF</button>', 'l'); };
P.recuPyHtml = n => recuHtml(P.B.paiements.find(x=>x.n===n));

/* ── Fiche facture : bouton « Payer en ligne » si un reste est dû ── */
const ficheFacOrig = P.ECR['/factures/:n'];
P.ECR['/factures/:n'] = n => { const html=ficheFacOrig(n), R=P.docParNum(n, true); if(R.err || !P.peut('paiement')) return html;
  const d=aPayerFac().find(x=>x.n===n); if(!d) return html;
  return html.replace('<div class="pgh-a">', '<div class="pgh-a"><button class="btn btn-p" onclick="P.PY.sel={};P.PY.sel[\''+n+'\']='+d.du+';P.OG.pay=\'fac\';P.go(\'/paiement\')">'+P.ic('wallet',16)+' Payer en ligne</button>'); };
})();
