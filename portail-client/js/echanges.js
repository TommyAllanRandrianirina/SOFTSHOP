/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — ÉCHANGES AVEC SOFTSHOP ET NOUVEAUX ÉCRANS
   • Suivi logistique : traitement des livraisons dans la logistique du Shop
     (BL validé → préparation entrepôt WMS → tournée → chargement et sortie → en livraison → réception)
   • Confirmer une réception : saisie du n° de BL, confirmation des quantités reçues
     (équivalent de Logistique › Réception client du Shop)
   • Passer une commande : reçue dans SoftShop › Point de vente › Ventes en attente, avec notification au Shop
   • Mes encours : plafond, créances, livraisons non facturées, commandes non livrées
   • Tableau de bord : top 10 des articles achetés (quantité et valeur)
   Les actions passent par localStorage['softshop.portail.inbox.v1'] et reviennent par
   localStorage['softshop.portail.ack.v1'] (voir js/lien-shop.js et js/ext/ext-portail.js du Shop).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, E = P.esc, JOUR = 864e5;

/* ── Icônes, statuts, modules ── */
Object.assign(P.IC, {
  cart:'<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1l1.7-6.8H6.4"/>',
  box:'<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  recep:'<path d="M4 4h11l5 5v11H4z"/><path d="m8.5 13.5 2.5 2.5 4.5-5"/>',
  gauge:'<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/><circle cx="12" cy="18" r="1.3"/>'});
P.CL.info.push('Transmise','En attente de validation','À préparer','En préparation','À planifier','Planifiée','Chargée');
P.CL.warn.push('Confirmation transmise','Reçu avec réserve','Dépassement');
P.CL.ok.push('Réceptionnée','Traitée');
P.CL.bad.push('Rejetée');
const ajouterModule = (apres, m) => { if(P.MODULES.some(x=>x.k===m.k)) return; const i=P.MODULES.findIndex(x=>x.k===apres); P.MODULES.splice(i+1, 0, m); };
ajouterModule('infos', {k:'commander', l:'Passer une commande', ic:'cart'});
ajouterModule('livraisons', {k:'logistique', l:'Suivi logistique', ic:'box'});
ajouterModule('logistique', {k:'reception', l:'Confirmer une réception', ic:'recep'});
ajouterModule('factures', {k:'encours', l:'Mes encours', ic:'gauge'});
/* Droits par défaut des nouveaux modules (y compris pour une base du portail déjà enregistrée dans le navigateur) */
const DROITS = {commander:['ADMIN_CLIENT','ACHETEUR'], logistique:['ADMIN_CLIENT','ACHETEUR','CONSULTATION'], reception:['ADMIN_CLIENT','ACHETEUR'], encours:['ADMIN_CLIENT','COMPTABLE','CONSULTATION']};
const migrer = B => { if(!B || (B.modsV||0)>=3) return; Object.keys(DROITS).forEach(k=>{ if(!B.config.modulesActifs.includes(k)) B.config.modulesActifs.push(k);
    B.profils.forEach(p=>{ if(DROITS[k].includes(p.id) && !p.modules.includes(k)) p.modules.push(k); }); });
  if(!B.notifTypes.some(t=>t.k==='portail')) B.notifTypes.push({k:'portail', l:'Traitement par SoftShop d\'une commande ou d\'une réception du portail', actif:true});
  B.modsV=3; P.sauver(); };
const chargerOrig = P.charger; P.charger = function(){ const B=chargerOrig.apply(this, arguments); migrer(B); return B; };
const reinitOrig = P.reinitialiser; P.reinitialiser = function(){ const r=reinitOrig.apply(this, arguments); migrer(P.B); return r; };

/* ── Outils ── */
const multi = () => P.S.comptes.length>1;
const colCompte = () => multi() ? [{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}] : [];
const filtreCompte = () => multi() && P.S.compteSel==='*' ? [{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}] : [];
const etabNom = id => P.etab(id).nom;
const nouvelId = pre => pre+'-'+Date.now().toString(36).toUpperCase().slice(-6);
const tot = (L, f) => L.reduce((s,x)=>s+f(x),0);
const shopNote = () => P.SHOP.actif ? '' : '<div class="note note-w">La maquette SoftShop n\'a encore rien publié dans ce navigateur : ouvrez-la (../index.html) pour que vos demandes soient traitées.</div>';

/* ══ Traitement logistique d'un BL ══ */
const TOUR_ST = ['Planifiée','Chargée','Sortie validée','Sortie bloquée'];
/* Détail logistique exploitable : la pièce livrée (documents du Shop) prime sur un suivi logistique resté en arrière */
const logiDe = b => b.logi && !(b.statut==='Livré' && b.logi.st<3) ? b.logi : null;
const ETAPES = ['Commande validée','Bon de livraison validé','Préparation en entrepôt','Tournée planifiée','Chargement et sortie du dépôt','En cours de livraison','Réceptionné'];
P.etapesLogi = b => {
  const g=logiDe(b), livre=b.statut==='Livré', route=livre||b.statut==='En cours de livraison';
  if(!g) return ETAPES.map((t,i)=>({t:t, ok:livre || (route && i<6) || i<2, det:''}));   /* historique : déduit du statut */
  const prep = g.prepare || (/Prépar|Prête|Expédiée|emballer/.test(g.wms) && !/À préparer/.test(g.wms));
  const sortie = g.st>=2 || g.tourSt===2;
  return [
    {t:ETAPES[0], ok:true, det:b.cmd?'Commande '+b.cmd:'Livraison directe'},
    {t:ETAPES[1], ok:g.st>=1, det:g.st>=1?b.n+' · dépôt de vente':'BL en brouillon'},
    {t:ETAPES[2], ok:!!prep, cours:!prep && g.st>=1, det:'WMS : '+g.wms+(g.vague?' · vague '+g.vague:'')},
    {t:ETAPES[3], ok:!!g.tour, det:g.tour?g.tour+(g.zone?' · zone '+g.zone:'')+(g.veh?' · véhicule '+g.veh:'')+(g.ch?' · chauffeur '+g.ch:''):'En attente de planification'},
    {t:ETAPES[4], ok:sortie, cours:!!g.tour && !sortie, det:g.sortie?g.sortie.r+' le '+g.sortie.h+' · '+g.sortie.m:g.tour?'Tournée '+(TOUR_ST[g.tourSt]||'planifiée').toLowerCase():''},
    {t:ETAPES[5], ok:g.st>=2, cours:g.st===2, det:g.st>=2?'Livraison prévue le '+P.d(b.datePrevue):''},
    {t:ETAPES[6], ok:g.st===3, cours:g.st===2, det:g.st===3?(b.confirmePortail?'Confirmé sur le portail par '+b.confirmePortail.par+' le '+b.confirmePortail.le:'Réception validée par le livreur')+(g.anom?' · écart constaté':''):b.recepEnAttente?'Confirmation transmise, en attente de SoftShop':g.st===2?'À confirmer à l\'arrivée de la marchandise':''}];
};
P.phaseLogi = b => { const g=logiDe(b);
  if(b.statut==='Livré') return b.recep==='Reçu avec réserve'?'Reçu avec réserve':'Réceptionnée';
  if(b.recepEnAttente) return 'Confirmation transmise';
  if(!g) return b.statut==='En cours de livraison'?'En cours de livraison':'Planifiée';
  if(g.st===2) return 'En cours de livraison';
  if(g.tour) return g.tourSt===1?'Chargée':'Planifiée';
  if(g.prepare || /Préparée|Prête|emballer/.test(g.wms)) return 'À planifier';
  if(/Picking|vague/.test(g.wms)) return 'En préparation';
  return 'À préparer'; };
const frise = b => '<ol class="wf">'+P.etapesLogi(b).map(e=>'<li class="'+(e.ok?'ok':'att')+(e.cours&&!e.ok?' cours':'')+'"><div class="wf-p"></div><div class="wf-c"><b>'+E(e.t)+'</b>'+(e.det?'<div class="mini">'+E(e.det)+'</div>':(e.ok?'':'<div class="mini">À venir</div>'))+'</div></li>').join('')+'</ol>';
const peutConfirmer = b => !!(b.logi && b.logi.st===2 && !b.recepEnAttente && P.peut('reception'));

/* ══ Suivi logistique ══ */
P.ECR['/logistique'] = () => {
  const BL = P.D('livraisons').filter(b=>b.logi || b.statut!=='Livré' || (P.REF-(b.dateLivraison||b.date))<30*JOUR);
  const CMD = P.D('commandes').filter(c=>['Validée','En attente de validation','Transmise'].includes(c.statut) && !c.livraisons.length);
  const nb = ph => BL.filter(b=>P.phaseLogi(b)===ph).length;
  const kpis = '<div class="kpis">'
    +P.kpi('Commandes sans BL', CMD.length, 'en attente du bon de livraison', '', "P.ong('logi','cmd')")
    +P.kpi('En préparation', nb('À préparer')+nb('En préparation'), 'en entrepôt (WMS)', 'warn', "P.ong('logi','bl')")
    +P.kpi('Prêtes ou planifiées', nb('À planifier')+nb('Planifiée')+nb('Chargée'), 'en attente de départ', '', "P.ong('logi','bl')")
    +P.kpi('En cours de livraison', nb('En cours de livraison'), 'réception à confirmer', 'warn', P.peut('reception')?"P.go('/reception')":'')
    +P.kpi('Réceptionnées', nb('Réceptionnée')+nb('Reçu avec réserve'), nb('Reçu avec réserve')+' avec réserve', 'ok')+'</div>';
  const og = P.OG.logi || 'bl';
  const corps = og==='cmd'
    ? P.table('logc', CMD, [].concat([{k:'n', l:'Commande', f:r=>'<b>'+E(r.n)+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date}], colCompte(),
        [{k:'ttc', l:'Montant TTC', a:'r', f:r=>P.m(r.ttc), x:r=>r.ttc},{k:'statut', l:'État', f:r=>P.badge(r.statut), v:r=>r.statut},{k:'log', l:'Logistique', f:r=>'<span class="mini">'+(r.statut==='Validée'?'En attente de génération du bon de livraison':'Commande à valider par SoftShop')+'</span>', x:false}]),
        {clic:r=>"P.go('/commandes/"+r.n+"')", tri:{k:'date',dir:-1}, vide:'Toutes vos commandes validées ont un bon de livraison.'})
    : P.table('logb', BL, [].concat([{k:'n', l:'N° BL', f:r=>'<b>'+r.n+'</b>'},{k:'cmd', l:'Commande', f:r=>r.cmd?P.lienDoc(r.cmd):'<span class="mini">—</span>'}], colCompte(),
        [{k:'prev', l:'Livraison prévue', s:r=>r.datePrevue, f:r=>P.d(r.datePrevue), x:r=>r.datePrevue},
         {k:'ph', l:'Étape', f:r=>P.badge(P.phaseLogi(r)), v:r=>P.phaseLogi(r)},
         {k:'wms', l:'Préparation entrepôt', f:r=>logiDe(r)?E(r.logi.wms):'<span class="mini">'+(r.statut==='Livré'?'Terminée':'—')+'</span>', v:r=>logiDe(r)?r.logi.wms:''},
         {k:'tour', l:'Tournée · véhicule', f:r=>r.logi&&r.logi.tour?E(r.logi.tour)+'<br><span class="mini">'+E(r.logi.veh||'')+(r.logi.ch?' · '+E(r.logi.ch):'')+'</span>':'<span class="mini">non planifiée</span>', v:r=>r.logi?r.logi.tour:''},
         {k:'av', l:'Avancement', s:r=>P.etapesLogi(r).filter(e=>e.ok).length, f:r=>{ const L=P.etapesLogi(r), k=L.filter(e=>e.ok).length; return '<div class="prog" title="'+k+'/'+L.length+' étapes"><div style="width:'+Math.round(k/L.length*100)+'%"></div></div><span class="mini">'+k+'/'+L.length+'</span>'; }, x:false},
         {l:'', tri:false, x:false, f:r=>peutConfirmer(r)?'<button class="btn btn-p btn-sm" onclick="event.stopPropagation();P.allerReception(\''+r.n+'\')">Confirmer la réception</button>':''}]),
        {filtres:[{k:'ph', l:'Étape', v:r=>P.phaseLogi(r)}].concat(filtreCompte()), clic:r=>"P.go('/livraisons/"+r.n+"')", tri:{k:'prev',dir:-1}, export:'suivi-logistique',
         ph:'N° de BL, commande, tournée…', cherche:r=>[r.n,r.cmd,P.phaseLogi(r),r.logi?r.logi.tour+' '+r.logi.wms:''].join(' '), vide:'Aucune livraison en cours de traitement.'});
  return P.page('Suivi logistique', 'Traitement de vos livraisons par la logistique SOFTMARKET : préparation en entrepôt, tournée, chargement, livraison et réception', '',
    kpis+P.onglets('logi', [['bl','Bons de livraison',BL.length],['cmd','Commandes en attente de BL',CMD.length]], og)+P.carte('', corps)
    +'<p class="mini">Données lues dans la logistique de SoftShop (WMS, planification des tournées, contrôle de sortie) · '+(P.SHOP.actif?'mise à jour en temps réel':'données de démonstration')+'.</p>');
};

/* Fiche BL : traitement logistique et confirmation de réception */
const ficheBlOrig = P.ECR['/livraisons/:n'];
P.ECR['/livraisons/:n'] = n => { const html = ficheBlOrig(n), R = P.docParNum(n, true); if(R.err) return html; const b=R.doc;
  const cp = b.confirmePortail;
  const conf = cp ? '<div class="note note-ok">Réception confirmée sur le portail par <b>'+E(cp.par)+'</b> le '+E(cp.le)+(cp.ecarts&&cp.ecarts.length?' · écarts : '+E(cp.ecarts.join(' ; ')):' · quantités conformes')+'</div>'
    : b.recepEnAttente ? '<div class="note note-w">Confirmation de réception transmise le '+E(b.recepEnAttente.le)+' : en attente d\'intégration par SoftShop.</div>'
    : peutConfirmer(b) ? '<div class="note">La marchandise est en route. À son arrivée, confirmez les quantités reçues. <button class="btn btn-p btn-sm" onclick="P.allerReception(\''+b.n+'\')">Confirmer la réception</button></div>' : '';
  const ec = b.lignes.filter(l=>l.motif || l.qLiv!==l.qCmd);
  const ecarts = ec.length ? '<p class="mini">Écarts à la réception : '+ec.map(l=>E(l.lib)+' '+P.n(l.qLiv)+'/'+P.n(l.qCmd)+(l.motif?' ('+E(l.motif)+')':'')).join(' ; ')+'</p>' : '';
  const carte = P.carte('Traitement logistique', conf+frise(b)+ecarts, P.peut('logistique')?'<a class="lk" href="#/logistique">Suivi logistique</a>':'');
  const i = html.indexOf('<div class="grid2 g-40-60">'); return i<0 ? html+carte : html.slice(0,i)+carte+html.slice(i); };

/* ══ Confirmer une réception (n° de BL) ══ */
P.RC = {n:''};
P.allerReception = n => { P.RC = {n:n}; P.go('/reception'); };
P.chercherBl = () => { P.RC = {n:(document.getElementById('rc-n').value||'').trim().toUpperCase()}; P.render(); };
const blDispo = () => P.D('livraisons').filter(b=>b.logi && b.logi.st===2 && !b.recepEnAttente);
const lignesRecues = b => '<div class="tbl-sc tbl-w"><table class="tbl"><thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Livré</th><th class="r">Reçu</th><th>Motif</th></tr></thead><tbody>'
  +b.lignes.map(l=>'<tr><td>'+l.ref+'</td><td>'+E(l.lib)+'</td><td class="r">'+P.n(l.qCmd)+' '+E(l.u)+'</td><td class="r"><b'+(l.qLiv!==l.qCmd?' class="t-warn"':'')+'>'+P.n(l.qLiv)+'</b></td><td>'+E(l.motif||'')+'</td></tr>').join('')+'</tbody></table></div>';
const MOTIFS = ['Manquant','Casse / produit abîmé','Erreur d\'article','Date de péremption','Refusé à la livraison'];
const formReception = b => P.carte('Réception du '+E(b.n)+' · '+E(etabNom(b.etab)),
  '<p class="mini">Commande '+(b.cmd?P.lienDoc(b.cmd):'—')+' · véhicule '+E(b.transport.v)+(b.transport.c?' · '+E(b.transport.c):'')+' · livraison prévue le '+P.d(b.datePrevue)+'</p>'
  +'<div class="tbl-sc tbl-w"><table class="tbl"><thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Qté livrée (BL)</th><th class="r">Qté reçue</th><th>Motif de l\'écart</th></tr></thead><tbody>'
  +b.lignes.map((l,i)=>'<tr><td data-l="Réf.">'+l.ref+'</td><td data-l="Désignation">'+E(l.lib)+'</td><td class="r" data-l="Livré">'+P.n(l.qCmd)+' '+E(l.u)+'</td>'
    +'<td class="r" data-l="Reçu"><input class="num" type="number" min="0" max="'+l.qCmd+'" step="1" value="'+l.qCmd+'" data-rq="'+i+'" style="width:90px" aria-label="Quantité reçue '+E(l.lib)+'" oninput="P.majEcartRc()"></td>'
    +'<td data-l="Motif"><select data-rm="'+i+'" aria-label="Motif de l\'écart '+E(l.lib)+'"><option value="">—</option>'+MOTIFS.map(x=>'<option>'+E(x)+'</option>').join('')+'</select></td></tr>').join('')+'</tbody></table></div>'
  +'<div class="form" style="margin-top:12px"><div class="grid2" style="margin:0"><label>Satisfaction (facultatif)<select id="rc-note"><option value="">Non renseignée</option>'+[5,4,3,2,1].map(k=>'<option value="'+k+'">'+k+' / 5</option>').join('')+'</select></label>'
  +'<label>Observation (facultatif)<input id="rc-obs" maxlength="200" placeholder="Remis à, état des colis, remarque…"></label></div>'
  +'<p id="rc-ecart" class="mini">Toutes les quantités sont conformes au bon de livraison.</p>'
  +'<div><button class="btn btn-p" onclick="P.confirmerReception(\''+b.n+'\')">'+P.ic('check',16)+' Confirmer la réception</button> <span class="mini">La confirmation est transmise à SoftShop et vaut réception client du bon de livraison.</span></div></div>');
const historiqueReceptions = () => { const ack=P.ackShop(), L=P.inboxShop().filter(a=>a.type==='reception' && P.S.comptes.includes(a.compte)).reverse();
  if(!L.length) return '';
  const st = r => { const k=ack[r.id]; return !k?'En attente':k.ok?'Traitée':'Rejetée'; };
  return P.carte('Mes confirmations de réception', P.table('rch', L, [{k:'le', l:'Transmise le'},{k:'bl', l:'Bon de livraison', f:r=>P.lienDoc(r.bl)},{k:'userNom', l:'Par'},
    {k:'ec', l:'Lignes en écart', a:'r', f:r=>{ const x=r.lignes.filter(l=>l.qRecue!==l.qLiv).length; return x?'<b class="t-warn">'+x+'</b>':'0'; }, x:false},
    {k:'st', l:'Traitement SoftShop', f:r=>{ const k=ack[r.id]; return P.badge(st(r))+(k?' <span class="mini">'+E(k.ok?k.traite||'':k.msg)+'</span>':''); }, v:st}], {parPage:5})); };
P.ECR['/reception'] = () => {
  const n=P.RC.n; let fiche='';
  if(n){ const R=P.docParNum(n);
    if(R.err==='refus') fiche='<div class="note note-bad">Le bon de livraison '+E(n)+' n\'appartient pas à votre compte.</div>';
    else if(R.err || R.ent!=='livraisons') fiche='<div class="note note-bad">Aucun bon de livraison '+E(n)+' pour votre compte. Vérifiez le numéro imprimé sur le BL (exemple : BLV-2026-000316).</div>';
    else { const b=R.doc;
      if(b.confirmePortail || b.statut==='Livré') fiche='<div class="note note-ok">Le bon de livraison '+E(b.n)+' est déjà réceptionné'+(b.confirmePortail?' (confirmé par '+E(b.confirmePortail.par)+' le '+E(b.confirmePortail.le)+')':'')+'.</div>'+P.carte('Quantités reçues', lignesRecues(b));
      else if(b.recepEnAttente) fiche='<div class="note note-w">Une confirmation a déjà été transmise pour '+E(b.n)+' le '+E(b.recepEnAttente.le)+' : en attente d\'intégration par SoftShop.</div>';
      else if(!b.logi || b.logi.st<2) fiche='<div class="note note-w">Le bon de livraison '+E(b.n)+' n\'est pas encore parti en livraison (étape : '+E(P.phaseLogi(b))+'). Vous pourrez confirmer la réception à l\'arrivée de la marchandise.</div>'+P.carte('Traitement logistique', frise(b));
      else fiche=formReception(b); } }
  const L=blDispo();
  return P.page('Confirmer une réception', 'Saisissez le numéro du bon de livraison puis confirmez les quantités réellement reçues', '',
    shopNote()
    +P.carte('Bon de livraison', '<div class="rc-barre"><label>N° du bon de livraison <input id="rc-n" value="'+E(n)+'" placeholder="BLV-2026-000316" onkeydown="if(event.key===\'Enter\')P.chercherBl()"></label><button class="btn btn-p" onclick="P.chercherBl()">'+P.ic('search',16)+' Rechercher</button></div>'
      +'<p class="mini" style="margin-top:10px">'+(L.length?'Livraisons en route vers vous : '+L.map(b=>'<a class="lk" href="javascript:void(0)" onclick="P.allerReception(\''+b.n+'\')">'+b.n+'</a>').join(' · '):'Aucune livraison en route vers vous actuellement.')+'</p>')
    +fiche+historiqueReceptions());
};
P.majEcartRc = () => { const x=[...document.querySelectorAll('[data-rq]')].filter(i=>+i.value!==+i.max).length, p=document.getElementById('rc-ecart');
  if(p){ p.textContent = x ? x+' ligne(s) en écart : précisez le motif pour chacune.' : 'Toutes les quantités sont conformes au bon de livraison.'; p.className = x ? 'mini t-warn' : 'mini'; } };
P.confirmerReception = n => { const R=P.docParNum(n); if(R.err) return P.toast('Accès refusé', 'Ce bon de livraison n\'appartient pas à votre compte', 'err'); const b=R.doc;
  if(!P.peut('reception')) return P.toast('Action non autorisée', 'Votre profil ne permet pas de confirmer une réception', 'err');
  if(!b.logi || b.logi.st!==2 || b.recepEnAttente) return P.toast('Réception impossible', 'Ce bon de livraison n\'est pas en cours de livraison', 'err');
  const L=[], manque=[]; let err='';
  b.lignes.forEach((l,i)=>{ const v=document.querySelector('[data-rq="'+i+'"]').value, q=Math.round(+v), m=document.querySelector('[data-rm="'+i+'"]').value;
    if(v==='' || isNaN(q) || q<0) err='Quantité reçue invalide pour '+l.lib; else if(q>l.qCmd) err='La quantité reçue de '+l.lib+' dépasse la quantité livrée ('+l.qCmd+')';
    if(q!==l.qCmd && !m) manque.push(l.lib); L.push({ref:l.ref, qLiv:l.qCmd, qRecue:q, motif:q!==l.qCmd?m:''}); });
  if(err) return P.toast('Saisie à corriger', err, 'err');
  if(manque.length) return P.toast('Motif obligatoire', 'Précisez le motif de l\'écart pour : '+manque.join(', '), 'err');
  const u=P.S.user, a={id:nouvelId('RC'), type:'reception', bl:b.n, compte:b.compte, user:u.id, userNom:u.nom, le:P.fmtD(new Date()), lignes:L, note:+document.getElementById('rc-note').value||0, obs:document.getElementById('rc-obs').value.trim()};
  if(!P.envoyerShop(a)) return P.toast('Envoi impossible', 'Le stockage du navigateur est indisponible', 'err');
  const ec=L.filter(x=>x.qRecue!==x.qLiv).length;
  P.journaliser('Confirmation de réception', b.n+(ec?' · '+ec+' ligne(s) en écart':' · conforme'), b.compte);
  P.lierShop(P.lireShop()); P.render();
  P.toast('Réception transmise à SoftShop', b.n+(ec?' · '+ec+' écart(s) signalé(s)':' · quantités conformes'), ec?'warn':'ok'); };

/* ══ Passer une commande — présentation « boutique en ligne » ══
   Étape 1 : catalogue en vignettes (recherche instantanée, familles, tri) + panier latéral
   Étape 2 : livraison, vérification des articles et transmission à SoftShop */
P.PC = null;
/* Panier partagé avec le Shop : localStorage['softshop.portail.paniers.v1'] = {compte: {q, user, ts}}.
   Le Shop réserve le stock de chaque quantité (js/ext/ext-portail.js, syncPaniers) ; réservation expirée après
   P.SHOP.resMin minutes sans modification du panier. Le panier est restauré à la reconnexion tant qu'il est actif. */
const CLE_PAN = 'softshop.portail.paniers.v1';
const lirePaniers = () => { try{ return JSON.parse(localStorage.getItem(CLE_PAN)||'{}')||{}; }catch(e){ return {}; } };
const sauverPanier = (compte, q) => { const T=lirePaniers(); T[compte]={q:Object.assign({}, q), user:(P.S.user||{}).nom||'', ts:Date.now()};
  try{ localStorage.setItem(CLE_PAN, JSON.stringify(T)); }catch(e){} };
const panierSauve = compte => { const p=lirePaniers()[compte]; return p && p.q && (Date.now()-(+p.ts||0)) < (P.SHOP.resMin||60)*60000 ? Object.assign({}, p.q) : {}; };
const panier = () => { if(!P.PC || !P.S.comptes.includes(P.PC.compte)){ const c=P.compte(P.comptesVisibles()[0]); P.PC={compte:c.id, etab:c.etabs[0].id, ref:'', date:'', obs:'', q:panierSauve(c.id), cherche:'', fam:'', tri:'pert', etape:'catalogue'}; } return P.PC; };
/* Lignes du panier : prix et remise selon les règles des documents de vente du Shop (P.prixClient, lien-shop.js),
   recalculés à chaque changement de quantité (prix dégressifs, remises par palier) */
const lignesPanier = () => { const s=panier(), c=P.compte(s.compte); return Object.keys(s.q).filter(r=>s.q[r]>0).map(r=>{ const a=c.articles.find(x=>x.ref===r); if(!a) return null;
    const q=s.q[r], p=P.prixClient(c, r, q); return {ref:r, lib:a.lib, u:a.u, q:q, prix:p.prix, rem:p.rem, src:p.src, srcRem:p.srcRem, pu:p.net, ht:q*p.prix*(1-p.rem/100), tva:a.tva!=null?a.tva:20}; }).filter(Boolean); };
/* Totaux comme les pièces du Shop (htL, ext-docs-vente.js) : montants de ligne non arrondis, arrondi sur les totaux */
const totaux = L => { const h=tot(L,l=>l.ht), ttc=Math.round(tot(L,l=>l.ht*(1+l.tva/100))), ht=Math.round(h), tx=[...new Set(L.map(l=>l.tva))];
  return {ht:ht, tva:ttc-ht, ttc:ttc, lib:tx.length===1?'TVA '+tx[0]+' %':'TVA'}; };
/* Prix unitaire d'une ligne : net HT, avec le prix avant remise barré et le taux de remise */
const puLigne = l => (l.rem?'<s>'+P.m(l.prix)+'</s> ':'')+P.m(l.pu)+' HT / '+E(l.u)+(l.rem?' <em class="pc-pct">−'+String(l.rem).replace('.',',')+' %</em>':'');
const ATTENTE = ['Transmise','En attente de validation'];
const disponible = id => { const c=P.compte(id), si=P.situation([id]), att=tot(P.ERP.commandes.filter(x=>x.compte===id && ATTENTE.includes(x.statut)), x=>x.ttc); return c.plafond - si.encours - att; };
/* Contrôle de crédit de la commande (non bloquant) :
   • échéances échues : factures non soldées dont l'échéance est dépassée (nombre, montant restant dû) ;
   • plafond (si > 0) : non payé (factures non soldées) + commandes non livrées + commandes transmises en attente
     + cette commande, comparé au plafond → montant du dépassement.
   Si l'un des deux est constaté : commande soumise à l'accord du service commercial. */
const controleCredit = (id, ttc) => { const c=P.compte(id), si=P.situation([id]), pl=+c.plafond||0;
  const fe=P.ERP.factures.filter(f=>f.compte===id && f.reste>0 && f.echeance<P.REF);
  const att=tot(P.ERP.commandes.filter(x=>x.compte===id && ATTENTE.includes(x.statut)), x=>x.ttc), engage=si.du+si.cmdEnCours+att, total=engage+(ttc||0);
  const dep = pl>0 ? Math.max(0, total-pl) : 0;
  return {plafond:pl, nbEchu:fe.length, echu:tot(fe, f=>f.reste), du:si.du, cmd:si.cmdEnCours+att, engage:engage, ttc:ttc||0, total:total, dep:dep,
    dispo: pl>0 ? Math.max(0, pl-engage) : null, accord: fe.length>0 || dep>0}; };
const noteCredit = (k, sansTitre) => !k.accord ? '' : '<div class="note note-w pc-accord" role="status"><div>'+(sansTitre?'':'<b>'+P.ic('shield',15)+' Commande soumise à l\'accord du service commercial</b>')
  +(k.nbEchu ? '<p>Vous avez <b>'+k.nbEchu+' échéance(s) échue(s)</b> non réglée(s) pour un montant de <b>'+P.m(k.echu)+'</b>.</p>' : '')
  +(k.dep ? '<p>Le non payé (factures '+P.m(k.du)+' + commandes en cours '+P.m(k.cmd)+')'+(k.ttc?' et cette commande ('+P.m(k.ttc)+' TTC)':'')+' atteignent <b>'+P.m(k.total)+'</b> pour un plafond de '+P.m(k.plafond)+' : <b>dépassement de '+P.m(k.dep)+'</b>.</p>' : '')
  +'<p class="mini">Vous pouvez passer la commande : elle sera validée après accord du service commercial.</p></div></div>';
const sansAcc = t => String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

/* Vignette produit : photo de la fiche article du Shop (Catalogue › Articles) ; à défaut, visuel par famille */
const FAM_V = {
  'Épicerie':['#fde68a','#d97706','<path d="M8 3h8l-1.5 3.5c3 1.5 4.5 4.5 4.5 8 0 4-3 6.5-7 6.5s-7-2.5-7-6.5c0-3.5 1.5-6.5 4.5-8z"/><path d="M9.5 6.5h5"/>'],
  'Boissons':['#bfdbfe','#2563eb','<path d="M10 2.5h4v3l1.5 2.5V20a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 8.5 20V8L10 5.5z"/><path d="M8.5 12h7"/>'],
  'Hygiène':['#bbf7d0','#059669','<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>'],
  'Papeterie':['#e9d5ff','#7c3aed','<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 3v18M12 8h4M12 11.5h4"/>']};
const FAM_AUTRES = [['#fecaca','#dc2626'],['#a5f3fc','#0891b2'],['#fed7aa','#ea580c'],['#c7d2fe','#4f46e5']];
const vignette = (a, petite) => {
  if(a.img) return '<div class="pc-vis pc-photo'+(petite?' pc-vis-s':'')+'"><img src="'+E(a.img)+'" alt="'+E(a.lib)+'" loading="lazy">'+(petite?'':'<span class="pc-u">'+E(a.u)+'</span>')+'</div>';
  let v=FAM_V[a.fam];
  if(!v){ const h=[...String(a.fam)].reduce((s,ch)=>s+ch.charCodeAt(0),0), c=FAM_AUTRES[h%FAM_AUTRES.length]; v=[c[0],c[1],P.IC.box]; }
  return '<div class="pc-vis'+(petite?' pc-vis-s':'')+'" style="--c1:'+v[0]+';--c2:'+v[1]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+v[2]+'</svg>'
    +(petite?'':'<span class="pc-u">'+E(a.u)+'</span>')+'</div>'; };
/* Articles déjà commandés par le client (quantités cumulées) : badge, filtre et tri « pertinence » */
const dejaCmd = () => { const m={}; P.D('commandes').forEach(x=>(x.lignes||[]).forEach(l=>{ const r=l.ref||l.r; if(r) m[r]=(m[r]||0)+(+l.q||0); })); return m; };

const stepper = (ref, q, lib, petit) => '<div class="pc-qte'+(petit?' pc-qte-s':'')+'"><button type="button" aria-label="Diminuer la quantité" onclick="P.pasPc(\''+ref+'\',-1)">−</button>'
  +'<input type="number" min="0" step="1" value="'+q+'" '+(petit?'':'data-pc="'+ref+'" ')+'aria-label="Quantité '+E(lib)+'"'+(petit?'':' oninput="P.qtePc(\''+ref+'\',this.value,1)"')+' onchange="P.qtePc(\''+ref+'\',this.value)">'
  +'<button type="button" aria-label="Augmenter la quantité"'+(q>=P.maxArt(P.compte(panier().compte), ref)?' disabled title="Stock disponible atteint"':'')+' onclick="P.pasPc(\''+ref+'\',1)">+</button></div>';
/* Stock disponible affiché : disponible du Shop + réservé par ce panier − quantité du panier */
const stockCarte = a => { const mx=P.maxArt(P.compte(panier().compte), a.ref); if(mx===Infinity) return '';
  const q=panier().q[a.ref]||0, r=mx-q;
  return '<div class="pc-stk'+(r<=0?' ko':r<10?' w':'')+'">'+(r<=0?'Tout le stock disponible est dans votre panier':r<10?'Plus que '+P.n(r)+' '+E(a.u)+' disponible(s)':P.n(r)+' '+E(a.u)+' disponibles')
    +(q?' · '+P.n(q)+' réservé(s) pour vous':'')+'</div>'; };
const piedCarte = a => { const q=panier().q[a.ref]||0, p=q?P.prixClient(P.compte(panier().compte), a.ref, q):null;
  return q ? stepper(a.ref, q, a.lib)+'<div class="pc-in">'+P.ic('check',14)+' Dans le panier · '+P.m(q*p.prix*(1-p.rem/100))+' HT</div>'
    : '<button class="btn btn-p pc-add" onclick="P.pasPc(\''+a.ref+'\',1)">'+P.ic('cart',16)+' Ajouter au panier</button>'; };
/* Bloc prix de la vignette, pour la quantité du panier (1 par défaut) : prix net, prix barré, remise, origine du prix, palier suivant */
const prixCarte = a => { const c=P.compte(panier().compte), q=panier().q[a.ref]||1, p=P.prixClient(c, a.ref, q), nx=P.palierSuivant(c, a.ref, q), tva=a.tva!=null?a.tva:20;
  return '<div class="pc-prix"><b>'+P.m(p.net)+'</b><span>HT / '+E(a.u)+'</span>'+(p.rem?'<em class="pc-pct">−'+String(p.rem).replace('.',',')+' %</em>':'')+'</div>'
    +'<div class="pc-ttc">'+(p.net<p.base?'<s>'+P.m(p.base)+'</s> ':'')+P.m(Math.round(p.net*(1+tva/100)))+' TTC</div>'
    +'<div class="pc-src" title="Règle appliquée comme dans les documents de vente SoftShop">'+E(p.src)+(p.rem?' · '+E(p.srcRem):'')+'</div>'
    +(nx && nx.q<=P.maxArt(c, a.ref)?'<div class="pc-next">'+P.ic('gauge',13)+' Dès '+P.n(nx.q)+' '+E(a.u)+' : '+P.m(nx.net)+' HT</div>':'')
    +stockCarte(a); };
const badgesCarte = a => { const p=P.prixClient(P.compte(panier().compte), a.ref, panier().q[a.ref]||1);
  return (p.src==='Tarif particulier'?'<span class="pc-rib">Tarif particulier</span>':p.net<p.base?'<span class="pc-rib pc-rib-p">Prix remisé</span>':''); };
const carteArt = (a, deja) => '<article class="pc-card'+(panier().q[a.ref]?' pc-sel':'')+'" id="pcc-'+a.ref+'" data-s="'+E(sansAcc(a.ref+' '+a.lib+' '+a.fam))+'">'
  +'<div class="pc-img">'+vignette(a)+'<span id="pcb-'+a.ref+'">'+badgesCarte(a)+'</span>'+(deja[a.ref]?'<span class="pc-deja">Déjà commandé</span>':'')+'</div>'
  +'<div class="pc-body"><span class="pc-fam">'+E(a.fam)+'</span><h4 class="pc-nom" title="'+E(a.lib)+'">'+E(a.lib)+'</h4><span class="pc-ref">'+a.ref+'</span>'
  +'<div id="pcp-'+a.ref+'">'+prixCarte(a)+'</div></div>'
  +'<div class="pc-foot" id="pcf-'+a.ref+'">'+piedCarte(a)+'</div></article>';

/* Totaux, crédit disponible et alerte de dépassement (communs au panier et au récapitulatif) */
const totauxPanier = () => { const s=panier(), L=lignesPanier(), T=totaux(L), ttc=T.ttc, k=controleCredit(s.compte, L.length?ttc:0),
    pct=k.plafond>0?Math.min(100,Math.round(k.total/k.plafond*100)):0, brut=tot(L,l=>l.prix*l.q), eco=brut-T.ht;
  return '<dl class="pc-tot">'+(eco>0?'<dt>Total brut HT</dt><dd>'+P.m(brut)+'</dd><dt>Remises</dt><dd class="t-ok">− '+P.m(eco)+'</dd>':'')
    +'<dt>Sous-total HT</dt><dd>'+P.m(T.ht)+'</dd><dt>'+T.lib+'</dt><dd>'+P.m(T.tva)+'</dd><dt class="pc-ttl">Total TTC</dt><dd class="pc-ttl">'+P.m(ttc)+'</dd></dl>'
    +(k.plafond>0
      ? '<div class="pc-cred"><div class="pc-cred-l"><span>Plafond de crédit</span><b>'+P.m(k.plafond)+'</b></div>'
        +'<div class="pc-cred-l mini"><span>Non payé + commandes en cours</span><span>'+P.m(k.engage)+'</span></div>'
        +'<div class="pc-cred-l mini"><span>Crédit disponible</span><span>'+P.m(k.dispo)+'</span></div>'
        +'<div class="pc-bar" title="Utilisation du plafond avec cette commande : '+pct+' %"><i style="width:'+pct+'%" class="'+(k.dep?'ko':pct>80?'w':'')+'"></i></div></div>'
      : '<div class="pc-cred"><div class="pc-cred-l"><span>Plafond de crédit</span><b>Aucun</b></div></div>')
    +noteCredit(k)
    +'<p class="mini">Prix et remises calculés selon vos conditions SoftShop, comme sur vos documents de vente : grille tarifaire de votre fiche, tarifs particuliers, prix dégressifs et remises par quantité. Montant confirmé à la validation par votre commercial.</p>'; };
const resumePanier = () => { const c=P.compte(panier().compte), L=lignesPanier();
  if(!L.length) return '<div class="pc-vide">'+P.ic('cart',38)+'<b>Votre panier est vide</b><span class="mini">Cliquez sur « Ajouter au panier » sous un article.</span></div>'+totauxPanier();
  return '<ul class="pc-items">'+L.map(l=>{ const a=c.articles.find(x=>x.ref===l.ref);
      return '<li>'+vignette(a,1)+'<div class="pc-it"><b>'+E(l.lib)+'</b><span class="mini">'+puLigne(l)+'</span>'+stepper(l.ref, l.q, l.lib, 1)+'</div>'
        +'<div class="pc-it-r"><b>'+P.m(l.ht)+'</b><button class="btn-ic" aria-label="Retirer '+E(l.lib)+'" onclick="P.qtePc(\''+l.ref+'\',0)">'+P.ic('x',15)+'</button></div></li>'; }).join('')+'</ul>'
    +totauxPanier(); };
const barreMobile = () => { const L=lignesPanier(), ttc=totaux(L).ttc;
  return '<span>'+P.ic('cart',18)+' <b>'+L.length+'</b> article(s) · <b>'+P.m(ttc)+'</b> TTC</span><button class="btn btn-p"'+(L.length?'':' disabled')+' onclick="P.etapePc(\'valider\')">Valider ma commande</button>'; };

/* Mises à jour ciblées (sans tout réafficher, pour garder le défilement et la saisie) */
const majPanier = () => { const n=lignesPanier().length, set=(id,h)=>{ const z=document.getElementById(id); if(z) z.innerHTML=h; };
  set('pc-panier', resumePanier()); set('pc-mob', barreMobile());
  const b=document.getElementById('pc-nb'); if(b){ b.textContent=n; b.classList.remove('pc-pulse'); void b.offsetWidth; b.classList.add('pc-pulse'); }
  const v=document.getElementById('pc-go'); if(v) v.disabled=!n; };
const majArt = ref => { const a=P.compte(panier().compte).articles.find(x=>x.ref===ref), f=document.getElementById('pcf-'+ref), k=document.getElementById('pcc-'+ref);
  if(a && f) f.innerHTML=piedCarte(a); if(k) k.classList.toggle('pc-sel', !!panier().q[ref]);
  const pp=document.getElementById('pcp-'+ref), pb=document.getElementById('pcb-'+ref); if(a && pp) pp.innerHTML=prixCarte(a); if(a && pb) pb.innerHTML=badgesCarte(a);
  majPanier(); };
/* Quantité du panier : limitée au stock disponible, puis transmise au Shop qui la réserve */
P.qtePc = (ref, v, saisie) => { const s=panier(), mx=P.maxArt(P.compte(s.compte), ref); let q=Math.max(0, Math.round(+v||0));
  if(q>mx){ q=mx; P.toast('Stock disponible insuffisant', 'Quantité ramenée à '+P.n(mx)+' (disponible dans SoftShop)', 'warn');
    const i=document.querySelector('[data-pc="'+ref+'"]'); if(i) i.value=q; saisie=0; }
  if(q) s.q[ref]=q; else delete s.q[ref]; sauverPanier(s.compte, s.q);
  if(s.etape!=='catalogue') return P.render(); if(saisie) return majPanier(); majArt(ref); };
P.pasPc = (ref, d) => P.qtePc(ref, (panier().q[ref]||0)+d);
P.viderPc = () => { const s=panier(); s.q={}; sauverPanier(s.compte, s.q); P.render(); };
P.champPc = (k, v) => { const s=panier(); s[k]=v; if(k==='compte'){ const c=P.compte(v); s.etab=c.etabs[0].id; s.q=panierSauve(v); P.render(); } else if(k==='fam'||k==='tri') P.render(); };
/* Recherche instantanée : filtre les vignettes affichées */
P.cherchePc = v => { panier().cherche=v; const q=sansAcc(v).trim(); let n=0;
  document.querySelectorAll('.pc-card').forEach(k=>{ const ok=!q || k.dataset.s.indexOf(q)>=0; k.hidden=!ok; if(ok) n++; });
  const c=document.getElementById('pc-cpt'); if(c) c.textContent=n+' article(s)'; const z=document.getElementById('pc-aucun'); if(z) z.hidden=!!n; };
P.etapePc = e => { const s=panier(); if(e==='valider' && !lignesPanier().length) return P.toast('Panier vide', 'Ajoutez au moins un article avant de valider', 'err');
  s.etape=e; P.render(); window.scrollTo(0,0); };
const etapes = n => '<ol class="pc-steps">'+[['Catalogue et panier','catalogue'],['Livraison et validation','valider'],['Commande transmise','']].map((x,i)=>
  '<li class="'+(i+1===n?'on':i+1<n?'ok':'')+'"'+(i+1<n&&x[1]?' role="button" tabindex="0" onclick="P.etapePc(\''+x[1]+'\')"':'')+'><span>'+(i+1<n?P.ic('check',14):i+1)+'</span>'+x[0]+'</li>').join('')+'</ol>';
const dernieres = () => { const der=P.D('commandes').filter(x=>x.portail).slice(0,6);
  return der.length?P.carte('Mes dernières commandes sur le portail', '<ul class="liste">'+der.map(x=>'<li class="clic" onclick="P.go(\'/commandes/'+x.n+'\')"><span><b>'+E(x.n)+'</b> · '+P.m(x.ttc)+'<br><span class="mini">'+(x.n.indexOf('PC-')===0?'En attente de prise en charge par SoftShop':'Commande SoftShop · réf. portail '+E(x.portail))+'</span></span>'+P.badge(x.statut)+'</li>').join('')+'</ul>'):''; };

const ecranCatalogue = (s, c) => {
  /* Articles proposés : publiés dans leur fiche du Shop (filtre de lien-shop.js) et disponibles en stock */
  const dispos=c.articles.filter(a=>P.maxArt(c, a.ref)>0 || s.q[a.ref]);
  const deja=dejaCmd(), fams=[...new Set(dispos.map(a=>a.fam))].sort((x,y)=>x.localeCompare(y,'fr')), nbF=f=>dispos.filter(a=>a.fam===f).length, nbD=dispos.filter(a=>deja[a.ref]).length;
  if(s.fam && s.fam!=='__deja' && !fams.includes(s.fam)) s.fam='';
  let arts=dispos.filter(a=>!s.fam || (s.fam==='__deja' ? deja[a.ref] : a.fam===s.fam));
  const T={pert:(x,y)=>(deja[y.ref]||0)-(deja[x.ref]||0)||x.lib.localeCompare(y.lib), asc:(x,y)=>x.pu-y.pu, desc:(x,y)=>y.pu-x.pu, nom:(x,y)=>x.lib.localeCompare(y.lib)};
  arts=arts.slice().sort(T[s.tri]||T.pert);
  const q=sansAcc(s.cherche).trim(), vis=arts.filter(a=>!q || sansAcc(a.ref+' '+a.lib+' '+a.fam).indexOf(q)>=0).length;
  const chip=(v,l,n)=>'<button class="chip'+(s.fam===v?' on':'')+'" onclick="P.champPc(\'fam\',\''+v+'\')">'+l+' <span class="nb">'+n+'</span></button>';
  const L=lignesPanier();
  return etapes(1)+'<div class="pc-lay"><div class="pc-main">'
    +'<div class="pc-tool"><label class="srch pc-srch">'+P.ic('search',18)+'<input type="search" value="'+E(s.cherche)+'" placeholder="Rechercher un article, une référence…" aria-label="Rechercher un article" oninput="P.cherchePc(this.value)"></label>'
      +'<label class="pc-tri">Trier par <select onchange="P.champPc(\'tri\',this.value)">'+[['pert','Pertinence'],['asc','Prix croissant'],['desc','Prix décroissant'],['nom','Nom (A → Z)']].map(o=>'<option value="'+o[0]+'"'+(o[0]===s.tri?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></label></div>'
    +'<div class="chips pc-chips">'+chip('','Tous les articles',dispos.length)+fams.map(f=>chip(f,E(f),nbF(f))).join('')+(nbD?chip('__deja',P.ic('sync',13)+' Déjà commandés',nbD):'')+'</div>'
    +'<p class="mini pc-cpt" id="pc-cpt">'+vis+' article(s)</p>'
    +'<div class="pc-grid">'+arts.map(a=>{ const h=carteArt(a, deja); return q && sansAcc(a.ref+' '+a.lib+' '+a.fam).indexOf(q)<0 ? h.replace('<article ','<article hidden ') : h; }).join('')+'</div>'
    +'<div class="pc-vide" id="pc-aucun"'+(vis?' hidden':'')+'>'+P.ic('search',32)+'<b>Aucun article ne correspond</b><span class="mini">Modifiez la recherche ou choisissez une autre famille.</span></div>'
    +'</div><aside class="pc-side">'
    +P.carte(P.ic('cart',18)+' Mon panier <span class="pc-nb" id="pc-nb">'+L.length+'</span>', '<div id="pc-panier">'+resumePanier()+'</div>'
      +'<button class="btn btn-p pc-go" id="pc-go"'+(L.length?'':' disabled')+' onclick="P.etapePc(\'valider\')">Valider ma commande '+P.ic('check',16)+'</button>'
      +'<button class="btn btn-l pc-vider" onclick="P.viderPc()">Vider le panier</button>'
      +'<p class="mini pc-resa">'+P.ic('lock',13)+' Les quantités du panier sont réservées dans le stock SoftShop pendant '+(P.SHOP.resMin||60)+' min après la dernière modification.</p>', '', 'pc-cart')
    +dernieres()+'</aside></div>'
    +'<div class="pc-mob" id="pc-mob">'+barreMobile()+'</div>'; };

const ecranValidation = (s, c) => { const L=lignesPanier();
  return etapes(2)+'<div class="pc-lay"><div class="pc-main">'
    +P.carte('Livraison', '<div class="form"><div class="grid2" style="margin:0">'
      +(multi()?'<label>Compte client<select onchange="P.champPc(\'compte\',this.value)">'+P.S.comptes.map(x=>'<option value="'+x+'"'+(x===s.compte?' selected':'')+'>'+E(P.compte(x).nom)+'</option>').join('')+'</select></label>':'')
      +'<label>Établissement à livrer<select onchange="P.champPc(\'etab\',this.value)">'+c.etabs.map(e=>'<option value="'+e.id+'"'+(e.id===s.etab?' selected':'')+'>'+E(e.nom)+' · '+E(e.adr)+'</option>').join('')+'</select></label>'
      +'<label>Votre référence<input maxlength="30" value="'+E(s.ref)+'" placeholder="N° de bon d\'achat interne" oninput="P.champPc(\'ref\',this.value)"></label>'
      +'<label>Date de livraison souhaitée<input type="date" min="'+P.isoD(new Date(P.REF.getTime()+JOUR))+'" value="'+E(s.date)+'" onchange="P.champPc(\'date\',this.value)"></label>'
      +'</div><label>Observation<input maxlength="200" value="'+E(s.obs)+'" placeholder="Horaires de réception, consignes…" oninput="P.champPc(\'obs\',this.value)"></label></div>')
    +P.carte('Vos articles ('+L.length+')', '<ul class="pc-items pc-items-l">'+L.map(l=>{ const a=c.articles.find(x=>x.ref===l.ref);
        return '<li>'+vignette(a,1)+'<div class="pc-it"><b>'+E(l.lib)+'</b><span class="mini">'+l.ref+' · '+puLigne(l)+'</span><span class="mini">'+E(l.src)+(l.rem?' · '+E(l.srcRem):'')+'</span></div>'+stepper(l.ref, l.q, l.lib, 1)
          +'<div class="pc-it-r"><b>'+P.m(l.ht)+'</b><button class="btn-ic" aria-label="Retirer '+E(l.lib)+'" onclick="P.qtePc(\''+l.ref+'\',0)">'+P.ic('x',15)+'</button></div></li>'; }).join('')+'</ul>',
      '<button class="btn btn-l" onclick="P.etapePc(\'catalogue\')">+ Ajouter des articles</button>')
    +'</div><aside class="pc-side">'
    +P.carte('Récapitulatif', totauxPanier()
      +'<button class="btn btn-p pc-go" onclick="P.envoyerCommande()">'+P.ic('check',16)+' Transmettre la commande</button>'
      +'<button class="btn btn-l pc-vider" onclick="P.etapePc(\'catalogue\')">← Continuer mes achats</button>'
      +'<p class="mini" style="margin-top:10px">La commande est créée en brouillon dans SoftShop puis validée par votre commercial ('+E(c.commercial)+').</p>', '', 'pc-cart')
    +'</aside></div>'; };

P.ECR['/commander'] = () => { const s=panier(), c=P.compte(s.compte);
  if(s.etape==='valider' && !lignesPanier().length) s.etape='catalogue';
  return P.page('Passer une commande', 'Parcourez vos articles autorisés, ajoutez-les au panier puis validez la livraison', '', shopNote()+(s.etape==='valider' ? ecranValidation(s, c) : ecranCatalogue(s, c))); };
P.envoyerCommande = () => { const s=panier(), L=lignesPanier();
  if(!P.peut('commander') || !P.S.comptes.includes(s.compte)) return P.toast('Action non autorisée', 'Votre profil ne permet pas de passer une commande sur ce compte', 'err');
  if(!L.length) return P.toast('Panier vide', 'Saisissez la quantité d\'au moins un article', 'err');
  if(s.date && new Date(s.date+'T23:59')<=P.REF) return P.toast('Date à corriger', 'La date de livraison souhaitée doit être postérieure à aujourd\'hui', 'err');
  const T=totaux(L), ht=T.ht, ttc=T.ttc, k=controleCredit(s.compte, ttc);
  const envoyer = () => { const u=P.S.user, a={id:nouvelId('PC'), type:'commande', compte:s.compte, etab:s.etab, etabNom:etabNom(s.etab), refCli:s.ref.trim(), dateSouhaitee:s.date?P.d(new Date(s.date+'T10:00')):'', obs:s.obs.trim(),
      user:u.id, userNom:u.nom, le:P.fmtD(new Date()), lignes:L.map(l=>({ref:l.ref, q:l.q, pu:l.pu})), ht:ht, ttc:ttc,
      controle: k.accord ? {nbEchu:k.nbEchu, echu:k.echu, plafond:k.plafond, total:k.total, dep:k.dep} : null};
    sauverPanier(s.compte, {});   /* panier vidé avant l'envoi : le Shop transfère la réservation sur la commande */
    if(!P.envoyerShop(a)){ sauverPanier(s.compte, s.q); return P.toast('Envoi impossible', 'Le stockage du navigateur est indisponible', 'err'); }
    P.journaliser('Commande passée', a.id+' · '+L.length+' article(s) · '+P.m(ttc)+' TTC', s.compte);
    P.PC=null; P.fermer(); P.lierShop(P.lireShop()); P.go('/commandes/'+a.id);
    P.toast('Commande transmise à SoftShop', a.id+' · '+P.m(ttc)+' TTC · en attente de validation par votre commercial'); };
  if(k.accord){ P._envoyerPc=envoyer; return P.modal('Commande soumise à l\'accord du service commercial', noteCredit(k, 1)+'<p class="mini">Montant de la commande : <b>'+P.m(ttc)+' TTC</b>.</p>',
    '<span class="sp"></span><button class="btn btn-s" onclick="P.fermer()">Modifier</button><button class="btn btn-p" onclick="P._envoyerPc()">Transmettre pour accord</button>', 'm'); }
  envoyer(); };
/* Fiche commande : commande du portail (en attente ou enregistrée dans SoftShop) */
const ficheCmdOrig = P.ECR['/commandes/:n'];
P.ECR['/commandes/:n'] = n => {
  if(String(n).indexOf('PC-')===0){ const k=P.ackShop()[n]; if(k && k.n && !P.docParNum(k.n, true).err){ setTimeout(()=>P.go('/commandes/'+k.n), 0); return '<p class="mini">Ouverture de la commande '+E(k.n)+'…</p>'; } }
  const html=ficheCmdOrig(n), R=P.docParNum(n, true); if(R.err || !R.doc.portail) return html; const c=R.doc, k=P.ackShop()[c.portail];
  const note = '<div class="note'+(c.statut==='Transmise'?' note-w':'')+'">'+(c.statut==='Transmise'?'Commande transmise le '+E((P.inboxShop().find(a=>a.id===c.portail)||{}).le||'')+' : en attente de prise en charge par SoftShop.'
    : 'Commande passée sur le portail (réf. '+E(c.portail)+'), enregistrée dans SoftShop sous le n° <b>'+E(c.n)+'</b>'+(k&&k.traite?' le '+E(k.traite):'')+(c.statut==='En attente de validation'?' : brouillon en attente de validation par votre commercial.':'.'))
    +(c.dateSouhaitee?' · Livraison souhaitée le '+E(c.dateSouhaitee):'')+(c.obs?' · '+E(c.obs):'')+'</div>';
  const i=html.indexOf('<div class="kpis">'); return i<0 ? html : html.slice(0,i)+note+html.slice(i); };

/* ══ Mes encours ══ */
const valTtc = L => Math.round(L*1.2);
P.ECR['/encours'] = () => {
  const C=P.comptesVisibles(), snap=P.SHOP.snap;
  const lignes = C.map(id=>{ const c=P.compte(id), si=P.situation([id]);
    const blNF = P.ERP.livraisons.filter(b=>b.compte===id && b.statut==='Livré' && !b.facture && b.src==='shop'), blv=valTtc(tot(blNF, b=>tot(b.lignes, l=>l.qLiv*l.pu)));
    const att = P.ERP.commandes.filter(x=>x.compte===id && ATTENTE.includes(x.statut)), attv=tot(att, x=>x.ttc);
    const cmdV = P.ERP.commandes.filter(x=>x.compte===id && !['Livrée','Annulée'].concat(ATTENTE).includes(x.statut)), cmdv=valTtc(tot(cmdV, x=>tot(x.lignes, l=>(l.q-l.qLiv)*l.pu)));
    const enc = si.du + blv + cmdv, shopEnc = snap ? ((snap.clients.find(x=>x.c===id)||{}).enc||0) : 0;
    return {id:id, c:c, si:si, blNF:blNF, blv:blv, att:att, attv:attv, cmdV:cmdV, cmdv:cmdv, enc:enc, dispo:c.plafond-enc-attv, shopEnc:shopEnc}; });
  const T = f => tot(lignes, f);
  const kpis = '<div class="kpis">'
    +P.kpi('Encours total', P.m(T(x=>x.enc)), 'créances + livré non facturé + commandes non livrées', T(x=>x.enc)>T(x=>x.c.plafond)?'bad':'brand')
    +P.kpi('Créances (factures)', P.m(T(x=>x.si.du)), 'dont échu '+P.m(T(x=>x.si.echu)), T(x=>x.si.echu)>0?'warn':'', P.peut('echeancier')?"P.go('/echeancier')":'')
    +P.kpi('Livré non facturé', P.m(T(x=>x.blv)), T(x=>x.blNF.length)+' bon(s) de livraison', '', "P.ong('enc','bl')")
    +P.kpi('Commandes non livrées', P.m(T(x=>x.cmdv)), T(x=>x.cmdV.length)+' commande(s) en cours', '', "P.ong('enc','cmd')")
    +P.kpi('Commandes en attente', P.m(T(x=>x.attv)), T(x=>x.att.length)+' transmise(s) depuis le portail', '', "P.ong('enc','cmd')")
    +P.kpi('Crédit disponible', P.m(Math.max(0,T(x=>x.dispo))), 'plafond '+P.m(T(x=>x.c.plafond)), T(x=>x.dispo)<0?'bad':'ok')+'</div>';
  const pc = (v, p) => Math.max(0, Math.min(100, Math.round(v/p*100)));
  const cartes = lignes.map(x=>{ const p=x.c.plafond;
    return P.carte(E(x.c.nom)+' <span class="mini">· '+x.id+'</span>', '<div class="jauge jauge-multi" title="'+pc(x.enc+x.attv,p)+' % du plafond utilisé">'
      +'<div style="width:'+pc(x.si.du,p)+'%;background:var(--bad)"></div><div style="width:'+pc(x.blv,p)+'%;background:var(--warn)"></div><div style="width:'+pc(x.cmdv,p)+'%;background:var(--brand)"></div><div style="width:'+pc(x.attv,p)+'%;background:#94a3b8"></div></div>'
      +'<p class="mini"><span class="pt" style="background:var(--bad)"></span>Créances '+P.m(x.si.du)+' · <span class="pt" style="background:var(--warn)"></span>Livré non facturé '+P.m(x.blv)+' · <span class="pt" style="background:var(--brand)"></span>Commandes non livrées '+P.m(x.cmdv)+' · <span class="pt" style="background:#94a3b8"></span>En attente '+P.m(x.attv)+'</p>'
      +'<dl class="dl"><dt>Plafond de crédit</dt><dd>'+P.m(p)+'</dd><dt>Encours</dt><dd><b>'+P.m(x.enc)+'</b> ('+Math.round(x.enc/p*100)+' %)</dd><dt>Disponible</dt><dd>'+(x.dispo<0?P.badge('Dépassement')+' '+P.m(-x.dispo):P.m(x.dispo))+'</dd>'
      +'<dt>Échu / non échu</dt><dd>'+P.m(x.si.echu)+' / '+P.m(x.si.nonEchu)+'</dd><dt>Délai de paiement</dt><dd>'+x.c.delai+' jours · '+E(x.c.mode)+'</dd>'+(x.shopEnc?'<dt>Encours comptable SoftShop</dt><dd>'+P.m(x.shopEnc)+'</dd>':'')+'</dl>'); }).join('');
  const og=P.OG.enc||'fac';
  const FAC=P.D('factures').filter(f=>f.reste>0), BLNF=lignes.flatMap(x=>x.blNF), CMD=lignes.flatMap(x=>x.cmdV.concat(x.att));
  const corps = og==='fac' ? P.table('encf', FAC, [].concat([{k:'n', l:'Facture', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'echeance', l:'Échéance', f:r=>P.d(r.echeance), s:r=>r.echeance, x:r=>r.echeance}], colCompte(),
      [{k:'ttc', l:'Montant TTC', a:'r', f:r=>P.m(r.ttc), x:r=>r.ttc},{k:'reste', l:'Reste dû', a:'r', f:r=>'<b>'+P.m(r.reste)+'</b>', x:r=>r.reste},{k:'tr', l:'Ancienneté', f:r=>P.badge(P.tranche(r)||'—'), v:r=>P.tranche(r)}]),
      {filtres:[{k:'tr', l:'Ancienneté', v:r=>P.tranche(r)}].concat(filtreCompte()), clic:r=>"P.ouvrir('"+r.n+"')", tri:{k:'echeance',dir:1}, export:'encours-factures', vide:'Aucune facture en attente de règlement.'})
    : og==='bl' ? P.table('encb', BLNF, [].concat([{k:'n', l:'Bon de livraison', f:r=>'<b>'+r.n+'</b>'},{k:'dl', l:'Livré le', f:r=>P.d(r.dateLivraison), s:r=>r.dateLivraison, x:r=>r.dateLivraison}], colCompte(),
      [{k:'v', l:'Valeur TTC', a:'r', f:r=>P.m(valTtc(tot(r.lignes,l=>l.qLiv*l.pu))), x:r=>valTtc(tot(r.lignes,l=>l.qLiv*l.pu))}]), {clic:r=>"P.go('/livraisons/"+r.n+"')", export:'encours-livraisons', vide:'Toutes vos livraisons sont facturées.'})
    : P.table('encc', CMD, [].concat([{k:'n', l:'Commande', f:r=>'<b>'+E(r.n)+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date}], colCompte(),
      [{k:'statut', l:'État', f:r=>P.badge(r.statut), v:r=>r.statut},{k:'r', l:'Reste à livrer TTC', a:'r', f:r=>P.m(valTtc(tot(r.lignes,l=>(l.q-l.qLiv)*l.pu))), x:r=>valTtc(tot(r.lignes,l=>(l.q-l.qLiv)*l.pu))}]),
      {filtres:[{k:'statut', l:'État', v:r=>r.statut}], clic:r=>"P.go('/commandes/"+r.n+"')", tri:{k:'date',dir:-1}, export:'encours-commandes', vide:'Aucune commande en cours.'});
  return P.page('Mes encours', 'Vos engagements envers SOFTMARKET au '+P.d(P.REF)+' et le crédit encore disponible', '',
    kpis+cartes+P.onglets('enc', [['fac','Factures non réglées',FAC.length],['bl','Livré non facturé',BLNF.length],['cmd','Commandes en cours',CMD.length]], og)+P.carte('', corps));
};

/* ══ Tableau de bord : top 10 des articles achetés, raccourcis ══ */
const bornes = () => { const r=P.REF, F=P.F; let du, au=r;
  if(F.per==='12m') du=new Date(r.getFullYear()-1, r.getMonth()+1, 1); else if(F.per==='annee') du=new Date(r.getFullYear(),0,1);
  else if(F.per==='trim') du=new Date(r.getFullYear(), r.getMonth()-2, 1); else if(F.per==='mois') du=new Date(r.getFullYear(), r.getMonth(), 1);
  else { du=F.du?new Date(F.du+'T00:00'):new Date(r.getFullYear(),0,1); au=F.au?new Date(F.au+'T23:59'):r; } return [du, au]; };
const barresH = (L, val, fmt, coul) => { const mx=Math.max(1, ...L.map(val));
  return L.length ? '<ol class="top10">'+L.map((a,i)=>'<li title="'+E(a.lib)+' · '+fmt(a)+'"><span class="t-rg">'+(i+1)+'</span><span class="t-lib"><b>'+E(a.lib)+'</b><span class="mini">'+a.ref+'</span></span><span class="t-bar"><i style="width:'+Math.max(2,Math.round(val(a)/mx*100))+'%;background:'+coul+'"></i></span><span class="t-v">'+fmt(a)+'</span></li>').join('')+'</ol>' : '<p class="mini">Aucun achat facturé sur la période.</p>'; };
P.topArticles = () => { const [du, au]=bornes(), A={}, ok=f=>f.date>=du && f.date<=au && (!P.F.soc||f.soc===P.F.soc) && (!P.F.etab||f.etab===P.F.etab);
  P.D('factures').filter(ok).forEach(f=>(f.lignes||[]).forEach(l=>{ const a=A[l.ref]=A[l.ref]||{ref:l.ref, lib:l.lib, u:l.u, q:0, v:0}; a.q+=+l.q||0; a.v+=+l.ht||(l.q*l.pu)||0; }));
  P.D('avoirs').filter(ok).forEach(f=>(f.lignes||[]).forEach(l=>{ const a=A[l.ref]; if(a){ a.q-=+l.q||0; a.v-=+l.ht||(l.q*l.pu)||0; } }));
  const L=Object.values(A).filter(a=>a.q>0);
  return {q:L.slice().sort((a,b)=>b.q-a.q).slice(0,10), v:L.slice().sort((a,b)=>b.v-a.v).slice(0,10)}; };
const dashOrig = P.ECR['/dashboard'];
P.ECR['/dashboard'] = () => { let html=dashOrig();
  if(P.peut('factures') || P.peut('commandes')){ const t=P.topArticles();
    const bloc = '<div class="grid2">'+P.carte('Top 10 des articles achetés · en quantité', barresH(t.q, a=>a.q, a=>P.n(a.q)+' '+E(a.u), 'var(--brand)'))
      +P.carte('Top 10 des articles achetés · en valeur', barresH(t.v, a=>a.v, a=>P.m(a.v), 'var(--accent)'))+'</div><p class="mini top10-n">Achats facturés sur la période sélectionnée, avoirs déduits · montants HT.</p>';
    const i=html.lastIndexOf('<section class="card"><div class="card-h"><h3>Dernières opérations'); html = i<0 ? html+bloc : html.slice(0,i)+bloc+html.slice(i); }
  const nbR=P.peut('reception')?blDispo().length:0;
  const acts=(P.peut('commander')?'<button class="btn btn-p" onclick="P.go(\'/commander\')">'+P.ic('cart',16)+' Passer une commande</button>':'')
    +(nbR?'<button class="btn btn-s" onclick="P.go(\'/reception\')">'+P.ic('recep',16)+' Confirmer une réception ('+nbR+')</button>':'');
  if(acts){ const j=html.indexOf('</div>', html.indexOf('<div class="pgh"><div>')+22); if(j>0) html=html.slice(0,j+6)+'<div class="pgh-a">'+acts+'</div>'+html.slice(j+6); }
  return html; };

/* ══ Notifications : traitement par SoftShop des actions du portail ══ */
const notifsOrig = P.notifs;
P.notifs = () => { const L=notifsOrig(), u=P.S.user; if(!u) return L; const B=P.B, lus=B.lus[u.id]=B.lus[u.id]||{};
  if(!(B.notifTypes.find(t=>t.k==='portail')||{}).actif) return L;
  const ack=P.ackShop();
  P.inboxShop().filter(a=>P.S.comptes.includes(a.compte) && ack[a.id]).forEach(a=>{ const k=ack[a.id], id='px:'+a.id;
    const t = a.type==='commande' ? (k.ok?'Commande enregistrée dans SoftShop':'Commande non prise en charge') : (k.ok?'Réception enregistrée par SoftShop':'Réception refusée par SoftShop');
    const m = a.type==='commande' ? (k.ok?'Votre commande '+a.id+' est enregistrée sous le n° '+k.n+' ('+String(k.etat||'Brouillon').toLowerCase()+') · '+P.m(k.ttc)+' TTC':k.msg) : a.bl+' · '+k.msg;
    L.unshift({id:id, k:'portail', d:P.REF, t:t, m:m, lien:a.type==='commande'&&k.n?'/commandes/'+k.n:'/livraisons/'+a.bl, lu:!!lus[id], mail:false}); });
  return L; };
})();
/* Accusés du Shop (commande créée, réception intégrée ou refusée) : mise à jour immédiate de l'écran */
window.addEventListener('storage', e=>{ if(e.key!==window.P.SHOP.ack || !window.P.S.user) return; window.P.lierShop(window.P.lireShop()); if(!document.querySelector('#overlay .mod')) window.P.render(); });
