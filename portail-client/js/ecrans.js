/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — ÉCRANS DE L'ESPACE CLIENT
   Tableau de bord · Mes informations · Mes devis · Mes commandes (suivi) · Mes livraisons ·
   Mes factures (avoirs, articles vendus) · Mes règlements · Mon échéancier · Mon relevé de compte ·
   Mes documents · Notifications · Mon profil (sécurité, préférences, connexions, utilisateurs).
   Toutes les lectures passent par P.D() (isolation par compte autorisé).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, JOUR=864e5;
const E = P.esc;
P.ECR = {};

/* ── Briques de page ── */
P.page = (titre, sous, actions, corps) => '<div class="pgh"><div><h1>'+titre+'</h1>'+(sous?'<p class="sub">'+sous+'</p>':'')+'</div>'+(actions?'<div class="pgh-a">'+actions+'</div>':'')+'</div>'+corps;
P.kpi = (l, v, s, cl, clic) => '<div class="kpi'+(cl?' kpi-'+cl.split(' ').join(' kpi-'):'')+(clic?' clic':'')+'"'+(clic?' tabindex="0" role="button" onclick="'+clic+'" onkeydown="if(event.key===\'Enter\'){'+clic+'}"':'')+'><div class="kl">'+l+'</div><div class="kv">'+v+'</div>'+(s?'<div class="ks">'+s+'</div>':'')+'</div>';
P.carte = (t, c, droite, cl) => '<section class="card'+(cl?' '+cl:'')+'">'+(t?'<div class="card-h"><h3>'+t+'</h3>'+(droite||'')+'</div>':'')+c+'</section>';
P.onglets = (id, L, cur) => '<div class="tabs" role="tablist">'+L.map(x=>'<button role="tab" aria-selected="'+(x[0]===cur)+'" class="'+(x[0]===cur?'on':'')+'" onclick="P.ong(\''+id+'\',\''+x[0]+'\')">'+x[1]+(x[2]!=null?' <span class="nb">'+x[2]+'</span>':'')+'</button>').join('')+'</div>';
P.OG = {}; P.ong = (id, v) => { P.OG[id]=v; P.render(); };
P.lienDoc = n => '<a class="lk" href="javascript:void(0)" onclick="event.stopPropagation();P.ouvrir(\''+n+'\')">'+E(n)+'</a>';
/* Ouvre la fiche (si le module en a une) ou l'aperçu du document */
P.ouvrir = n => { const t=P.typeDoc(n); if(!t) return; const fiche={devis:'devis',commandes:'commandes',livraisons:'livraisons',factures:'factures',reglements:'reglements'}[t[1]];
  const R=P.docParNum(n); if(R.err==='refus') return P.go('/refus/'+n); if(R.err) return P.toast('Accès non autorisé', 'Votre profil ne donne pas accès à ce document', 'err');
  if(fiche) P.go('/'+fiche+'/'+n); else P.apercu(n); };
const multi = () => P.S.comptes.length>1;
const colCompte = () => multi() ? [{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}] : [];
const filtreCompte = () => multi() && P.S.compteSel==='*' ? [{k:'compte', l:'Compte', v:r=>P.compte(r.compte).nom}] : [];
const etabNom = id => P.etab(id).nom;
const retour = (r, l) => '<button class="btn btn-l" onclick="P.go(\''+r+'\')">‹ '+l+'</button>';

/* ── Situation financière (à date) ── */
P.tranche = f => { if(f.reste<=0) return null; if(f.echeance>=P.REF) return 'Non échu'; const j=P.jours(f.echeance); return j<=30?'1 à 30 jours':j<=60?'31 à 60 jours':j<=90?'61 à 90 jours':'Plus de 90 jours'; };
P.TRANCHES = [['Non échu','#047857'],['1 à 30 jours','#B45309'],['31 à 60 jours','#ea580c'],['61 à 90 jours','#BE123C'],['Plus de 90 jours','#7f1d1d']];
P.etatEch = f => { if(f.echeance<P.REF) return 'Dépassée'; const j=Math.ceil((f.echeance-P.REF)/JOUR); if(j<=7) return 'Cette semaine'; if(f.echeance.getMonth()===P.REF.getMonth() && f.echeance.getFullYear()===P.REF.getFullYear()) return 'Ce mois'; return 'À venir'; };
P.situation = comptes => { const F=P.ERP.factures.filter(f=>comptes.includes(f.compte)), A=P.ERP.avoirs.filter(a=>comptes.includes(a.compte)), R=P.ERP.reglements.filter(r=>comptes.includes(r.compte));
  const totF=F.reduce((s,f)=>s+f.ttc,0), totA=A.reduce((s,a)=>s+a.ttc,0), totR=R.reduce((s,r)=>s+r.montant,0), du=F.reduce((s,f)=>s+f.reste,0);
  const echu=F.filter(f=>f.reste>0&&f.echeance<P.REF).reduce((s,f)=>s+f.reste,0);
  const cmdEnCours=P.ERP.commandes.filter(c=>comptes.includes(c.compte)&&!['Livrée','Annulée'].includes(c.statut)).reduce((s,c)=>s+c.lignes.reduce((x,l)=>x+(l.q-l.qLiv)*l.pu,0)*1.2,0);
  return {totF:totF, totA:totA, totR:totR, solde:totF-totA-totR, du:du, echu:echu, nonEchu:du-echu, cmdEnCours:Math.round(cmdEnCours), encours:du+Math.round(cmdEnCours)}; };

/* ── Notifications (générées à partir des événements ERP, selon le paramétrage et les préférences) ── */
P.prefsDe = id => { const B=P.B, p=B.prefs[id]=B.prefs[id]||{}; B.notifTypes.forEach(t=>{ if(!p[t.k]) p[t.k]={portail:true, mail:['facture','ech_proche','ech_depassee','reglement'].includes(t.k)}; }); return p; };
P.notifs = () => {
  const u=P.S.user; if(!u) return []; const B=P.B, pr=P.prefsDe(u.id), actif=k=>(B.notifTypes.find(t=>t.k===k)||{}).actif && pr[k] && pr[k].portail;
  const lim=new Date(P.REF.getTime()-45*JOUR), L=[], lus=B.lus[u.id]=B.lus[u.id]||{};
  const add=(k, id, d, t, m, lien, mod) => { if(!actif(k) || !d || d<lim || d>P.REF || (mod && !P.peut(mod))) return; L.push({id:id, k:k, d:d, t:t, m:m, lien:lien, lu: lus[id]!=null ? lus[id] : (P.REF-d>5*JOUR), mail:pr[k].mail}); };
  P.D('commandes',true).forEach(c=>{ const e0=c.etapes[0]; if(e0) add('cmd_enreg','ce:'+c.n, e0.date, 'Commande enregistrée', 'Votre commande '+c.n+' ('+P.m(c.ttc)+' TTC) a bien été enregistrée.', '/commandes/'+c.n, 'commandes');
    const e1=c.etapes.find(e=>e.etape==='Commande validée'); if(e1) add('cmd_valid','cv:'+c.n, e1.date, 'Commande validée', 'La commande '+c.n+' a été validée par '+c.commercial+'.', '/commandes/'+c.n, 'commandes');
    c.etapes.slice(2).forEach((e,i)=>{ if(['En cours de livraison','Livrée'].includes(e.etape)) return; add('cmd_statut','cs:'+c.n+':'+i, e.date, 'Commande '+c.n+' : '+e.etape.toLowerCase(), e.obs||'', '/commandes/'+c.n, 'commandes'); }); });
  P.D('livraisons',true).forEach(b=>{ if(b.statut==='Livré') add('livraison','lv:'+b.n, b.dateLivraison, 'Livraison effectuée', 'Le bon de livraison '+b.n+' (commande '+b.cmd+') est disponible.', '/livraisons/'+b.n, 'livraisons');
    else if(b.statut==='En cours de livraison') add('livraison','lc:'+b.n, b.date, 'Livraison en cours', b.n+' · camion '+b.transport.v+' · arrivée prévue le '+P.d(b.datePrevue), '/livraisons/'+b.n, 'livraisons');
    else add('livraison','lp:'+b.n, b.date, 'Livraison planifiée', b.n+' prévue le '+P.d(b.datePrevue), '/livraisons/'+b.n, 'livraisons'); });
  P.D('factures',true).forEach(f=>{ add('facture','fa:'+f.n, f.date, 'Nouvelle facture', f.n+' · '+P.m(f.ttc)+' TTC · échéance '+P.d(f.echeance), '/factures/'+f.n, 'factures');
    if(f.reste>0){ const j=Math.ceil((f.echeance-P.REF)/JOUR); if(j>=0&&j<=7) add('ech_proche','ep:'+f.n, new Date(f.echeance.getTime()-7*JOUR), 'Échéance proche', f.n+' : '+P.m(f.reste)+' à régler avant le '+P.d(f.echeance), '/echeancier', 'echeancier');
      if(f.echeance<P.REF) add('ech_depassee','ed:'+f.n, f.echeance, 'Facture arrivée à échéance', f.n+' : '+P.m(f.reste)+' restant dû depuis le '+P.d(f.echeance), '/factures/'+f.n, 'factures'); } });
  P.D('reglements',true).forEach(r=>add('reglement','rg:'+r.n, r.date, 'Règlement enregistré', r.n+' · '+P.m(r.montant)+' par '+r.mode+' · '+r.aff.length+' facture(s)', '/reglements/'+r.n, 'reglements'));
  P.D('releves',true).forEach(r=>add('releve','rl:'+r.n, r.date, 'Relevé de compte disponible', 'Relevé '+P.MOIS[r.au.getMonth()]+' '+r.au.getFullYear()+' · '+P.compte(r.compte).nom, '/releve', 'releve'));
  return L.sort((a,b)=>b.d-a.d);
};
P.nonLues = () => P.notifs().filter(n=>!n.lu).length;
P.lireNotif = (id, lien) => { const u=P.S.user; P.B.lus[u.id][id]=true; P.sauver(); if(lien) P.go(lien); else P.render(); };
P.toutLu = () => { const u=P.S.user; P.notifs().forEach(n=>P.B.lus[u.id][n.id]=true); P.sauver(); P.render(); P.toast('Notifications', 'Toutes marquées comme lues'); };

/* ══ Tableau de bord ══ */
P.F = {per:'12m', du:'', au:'', soc:'', etab:''};
const bornes = () => { const r=P.REF, F=P.F; let du, au=r;
  if(F.per==='12m') du=new Date(r.getFullYear()-1, r.getMonth()+1, 1); else if(F.per==='annee') du=new Date(r.getFullYear(),0,1);
  else if(F.per==='trim') du=new Date(r.getFullYear(), r.getMonth()-2, 1); else if(F.per==='mois') du=new Date(r.getFullYear(), r.getMonth(), 1);
  else { du=F.du?new Date(F.du+'T00:00'):new Date(r.getFullYear(),0,1); au=F.au?new Date(F.au+'T23:59'):r; } return [du, au]; };
P.fdb = (k, v) => { P.F[k]=v; if(k==='soc') P.F.etab=''; P.render(); };
const filtreDb = L => L.filter(x=>(!P.F.soc||x.soc===P.F.soc)&&(!P.F.etab||x.etab===P.F.etab));
P.ECR['/dashboard'] = () => {
  const [du, au] = bornes(), dans = d => d>=du && d<=au;
  const CMD=filtreDb(P.D('commandes')), FAC=filtreDb(P.D('factures')), AV=filtreDb(P.D('avoirs')), RG=P.D('reglements').filter(r=>!P.F.soc||r.soc===P.F.soc), BL=filtreDb(P.D('livraisons'));
  const ca = FAC.filter(f=>dans(f.date)).reduce((s,f)=>s+f.ht,0) - AV.filter(a=>dans(a.date)).reduce((s,a)=>s+a.ht,0);
  const enCours = CMD.filter(c=>!['Livrée','Annulée'].includes(c.statut)), attente = CMD.filter(c=>['Enregistrée','Validée','En préparation','Préparation terminée','En attente d\'expédition','En cours de livraison'].includes(c.statut));
  const livrees = CMD.filter(c=>c.statut==='Livrée' && dans(c.etapes[c.etapes.length-1].date));
  const totFac = FAC.filter(f=>dans(f.date)).reduce((s,f)=>s+f.ttc,0), totReg = RG.filter(r=>dans(r.date)).reduce((s,r)=>s+r.montant,0);
  const du_ = FAC.reduce((s,f)=>s+f.reste,0), echu = FAC.filter(f=>f.reste>0&&f.echeance<P.REF).reduce((s,f)=>s+f.reste,0);
  const mois=[]; let m=new Date(du.getFullYear(), du.getMonth(), 1); while(m<=au && mois.length<36){ mois.push(new Date(m)); m=new Date(m.getFullYear(), m.getMonth()+1, 1); } const M=mois.slice(-12);
  const parMois = (L, dk, vk) => M.map(x=>L.filter(o=>{ const d=o[dk]; return d && d.getFullYear()===x.getFullYear() && d.getMonth()===x.getMonth(); }).reduce((s,o)=>s+(typeof vk==='function'?vk(o):o[vk]),0));
  const lab = M.map(x=>P.MOIS[x.getMonth()]+(M.length>6?'':' '+String(x.getFullYear()).slice(2)));
  const avM = parMois(AV,'date','ht'), caM = parMois(FAC,'date','ht').map((v,i)=>v-avM[i]);
  const cmdLiv = parMois(CMD.filter(c=>c.statut==='Livrée'),'date',()=>1), cmdCours = parMois(CMD.filter(c=>!['Livrée','Annulée'].includes(c.statut)),'date',()=>1), cmdAnn = parMois(CMD.filter(c=>c.statut==='Annulée'),'date',()=>1);
  const regM = parMois(RG,'date','montant'), facM = parMois(FAC,'date','ttc');
  const ag = P.TRANCHES.map(t=>({l:t[0], c:t[1], v:FAC.filter(f=>P.tranche(f)===t[0]).reduce((s,f)=>s+f.reste,0), clic:"P.versEcheancier('"+t[0]+"')"}));
  const etabs=P.comptesVisibles().flatMap(id=>P.compte(id).etabs.map(e=>({id:e.id, nom:e.nom, c:id}))).filter(e=>!P.F.soc||P.compte(e.c).soc===P.F.soc);
  const socs=P.ERP.societes.filter(s=>P.S.comptes.some(c=>P.compte(c).soc===s.id));
  const filtres='<div class="filtres card">'
    +'<label>Période <select onchange="P.fdb(\'per\',this.value)">'+[['12m','12 derniers mois'],['annee','Année en cours'],['trim','3 derniers mois'],['mois','Mois en cours'],['perso','Personnalisée']].map(o=>'<option value="'+o[0]+'"'+(P.F.per===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></label>'
    +(P.F.per==='perso'?'<label>Du <input type="date" value="'+P.F.du+'" onchange="P.fdb(\'du\',this.value)"></label><label>Au <input type="date" value="'+P.F.au+'" onchange="P.fdb(\'au\',this.value)"></label>':'')
    +(socs.length>1?'<label>Société <select onchange="P.fdb(\'soc\',this.value)"><option value="">Toutes</option>'+socs.map(s=>'<option value="'+s.id+'"'+(P.F.soc===s.id?' selected':'')+'>'+E(s.nom)+'</option>').join('')+'</select></label>':'')
    +'<label>Établissement <select onchange="P.fdb(\'etab\',this.value)"><option value="">Tous</option>'+etabs.map(e=>'<option value="'+e.id+'"'+(P.F.etab===e.id?' selected':'')+'>'+E(e.nom)+'</option>').join('')+'</select></label>'
    +(multi()?'<label>Compte client <select onchange="P.choisirCompte(this.value)"><option value="*">Tous mes comptes</option>'+P.S.comptes.map(c=>'<option value="'+c+'"'+(P.S.compteSel===c?' selected':'')+'>'+E(P.compte(c).nom)+'</option>').join('')+'</select></label>':'')
    +'<span class="sp"></span><span class="mini">Du '+P.d(du)+' au '+P.d(au)+' · données ERP au '+E(P.B.derniereSync||'—')+'</span></div>';
  const g = (k, ...a) => P.peut(k) ? a : [];
  const kpis = '<div class="kpis">'+[].concat(
      g('factures', P.kpi('Chiffre d\'affaires réalisé', P.m(ca), 'HT, avoirs déduits', 'brand', "P.go('/factures')")),
      g('commandes', P.kpi('Commandes en cours', enCours.length, P.m(enCours.reduce((s,c)=>s+c.ttc,0))+' TTC', '', "P.go('/commandes')"),
        P.kpi('En attente de livraison', attente.length, 'à préparer, à expédier ou en route', 'warn', "P.go('/livraisons')"),
        P.kpi('Commandes livrées', livrees.length, 'sur la période', 'ok', "P.go('/commandes')")),
      g('factures', P.kpi('Total des factures', P.m(totFac), 'TTC sur la période', '', "P.go('/factures')")),
      g('reglements', P.kpi('Règlements effectués', P.m(totReg), 'sur la période', 'ok', "P.go('/reglements')")),
      g('echeancier', P.kpi('Solde restant dû', P.m(du_), 'à date', du_>0?'warn':'ok', "P.go('/echeancier')"),
        P.kpi('Échéances à venir', P.m(du_-echu), 'non échues', '', "P.versEcheancier('Non échu')"),
        P.kpi('Factures échues', P.m(echu), FAC.filter(f=>f.reste>0&&f.echeance<P.REF).length+' facture(s)', echu>0?'bad':'ok', "P.versEcheancier('*echu')"))
    ).join('')+'</div>';
  const graph = '<div class="grid2">'
    +(P.peut('factures')?P.carte('Évolution du chiffre d\'affaires', P.barres({labels:lab, series:[{n:'CA HT', v:caM, c:'var(--brand)'}], titre:'Chiffre d\'affaires par mois'})):'')
    +(P.peut('commandes')?P.carte('Historique des commandes', P.barres({labels:lab, empile:true, fmt:x=>P.n(x), fmtTip:x=>P.n(x)+' commande(s)', series:[{n:'Livrées',v:cmdLiv,c:'#047857'},{n:'En cours',v:cmdCours,c:'#B45309'},{n:'Annulées',v:cmdAnn,c:'#BE123C'}], titre:'Commandes par mois'})):'')
    +(P.peut('reglements')?P.carte('Évolution des règlements', P.courbe({labels:lab, series:[{n:'Facturé TTC',v:facM,c:'#94a3b8'},{n:'Réglé',v:regM,c:'#047857'}], titre:'Règlements par mois'})):'')
    +(P.peut('echeancier')?P.carte('Répartition des créances par ancienneté', P.anneau({items:ag, centre:'restant dû', titre:'Créances par ancienneté'})+'<p class="mini">Cliquez une tranche pour ouvrir l\'échéancier filtré.</p>'):'')
    +'</div>';
  const ops=[].concat(
    P.peut('commandes')?CMD.slice(0,8).map(c=>({d:c.date, t:'Commande', n:c.n, l:'Commande '+c.statut.toLowerCase(), v:c.ttc})):[],
    P.peut('livraisons')?BL.slice(0,8).map(b=>({d:b.dateLivraison||b.date, t:'Livraison', n:b.n, l:b.statut, v:null})):[],
    P.peut('factures')?FAC.slice(0,8).map(f=>({d:f.date, t:'Facture', n:f.n, l:f.statut, v:f.ttc})):[],
    P.peut('reglements')?RG.slice(0,8).map(r=>({d:r.date, t:'Règlement', n:r.n, l:r.mode, v:r.montant})):[]).sort((a,b)=>b.d-a.d).slice(0,10);
  const der=P.carte('Dernières opérations', '<ul class="ops">'+ops.map(o=>'<li class="clic" tabindex="0" onclick="P.ouvrir(\''+o.n+'\')" onkeydown="if(event.key===\'Enter\')P.ouvrir(\''+o.n+'\')"><span class="op-t op-'+o.t.slice(0,3).toLowerCase()+'">'+o.t+'</span><span class="op-n">'+E(o.n)+'</span><span class="op-l">'+E(o.l)+'</span><span class="op-d">'+P.d(o.d)+'</span><span class="op-v">'+(o.v!=null?P.m(o.v):'')+'</span></li>').join('')+'</ul>');
  const u=P.S.user;
  return P.page('Bonjour '+E(u.nom.split(' ')[0]), 'Situation de '+(P.S.compteSel==='*'?(multi()?'vos '+P.S.comptes.length+' comptes clients':E(P.compte(P.S.comptes[0]).nom)):E(P.compte(P.S.compteSel).nom))+' · '+E(P.profilDe(u).lib), '', filtres+kpis+graph+der);
};
P.versEcheancier = t => { P.TS.ech = {q:'', f:{}, du:'', au:'', tri:{k:'echeance',dir:1}, page:1}; if(t==='*echu') P.TS.ech.f.etat='Dépassée'; else P.TS.ech.f.tranche=t; P.go('/echeancier'); };
P.choisirCompte = v => { P.S.compteSel=v; P.TS={}; P.render(); };

/* ══ Mes informations ══ */
P.ECR['/infos'] = () => {
  const cartes = P.comptesVisibles().map(id=>{ const c=P.compte(id), s=P.societe(c.soc), si=P.situation([id]), taux=Math.min(100, Math.round(si.encours/c.plafond*100));
    return P.carte(E(c.nom)+' <span class="mini">· '+c.id+'</span>',
      '<div class="grid3">'
      +'<div><h4>Identification</h4><dl class="dl"><dt>Compte client</dt><dd>'+c.id+'</dd><dt>Catégorie</dt><dd>'+E(c.cat)+'</dd><dt>NIF</dt><dd>'+c.nif+'</dd><dt>STAT</dt><dd>'+c.stat+'</dd><dt>Fournisseur</dt><dd>'+E(s.nom)+'</dd></dl></div>'
      +'<div><h4>Conditions commerciales</h4><dl class="dl"><dt>Grille tarifaire</dt><dd>'+E(c.tarif)+'</dd><dt>Délai de paiement</dt><dd>'+c.delai+' jours</dd><dt>Mode de règlement</dt><dd>'+E(c.mode)+'</dd><dt>Plafond de crédit</dt><dd>'+P.m(c.plafond)+'</dd><dt>Commercial</dt><dd>'+E(c.commercial)+' · '+E(c.telCom)+'</dd></dl></div>'
      +'<div><h4>Encours</h4><div class="jauge"><div style="width:'+taux+'%;background:'+(taux>85?'var(--bad)':taux>60?'var(--warn)':'var(--ok)')+'"></div></div><p class="mini">'+P.m(si.encours)+' utilisés sur '+P.m(c.plafond)+' ('+taux+' %) · disponible '+P.m(Math.max(0,c.plafond-si.encours))+'</p><dl class="dl"><dt>Créances</dt><dd>'+P.m(si.du)+'</dd><dt>Commandes non livrées</dt><dd>'+P.m(si.cmdEnCours)+'</dd></dl></div>'
      +'</div>'
      +'<div class="grid2"><div><h4>Établissements et adresses de livraison</h4><ul class="liste">'+c.etabs.map(e=>'<li><b>'+E(e.nom)+'</b><br><span class="mini">'+E(e.adr)+'</span></li>').join('')+'</ul></div>'
      +'<div><h4>Contacts</h4><ul class="liste">'+c.contacts.map(x=>'<li><b>'+E(x.nom)+'</b> · '+E(x.fonction)+'<br><span class="mini">'+E(x.tel)+' · '+E(x.mail)+'</span></li>').join('')+'</ul></div></div>'); }).join('');
  const arts = P.comptesVisibles().flatMap(id=>P.compte(id).articles.map(a=>Object.assign({compte:id}, a)));
  return P.page('Mes informations', 'Données de votre fiche client dans l\'ERP · pour toute modification, contactez votre commercial', '', cartes
    +P.carte('Articles et tarifs autorisés', P.table('arts', arts, [].concat(colCompte(), [{k:'ref', l:'Référence'},{k:'lib', l:'Désignation'},{k:'fam', l:'Famille'},{k:'u', l:'Unité'},{k:'pu', l:'Votre prix HT', a:'r', f:r=>'<b>'+P.m(r.pu)+'</b>', x:r=>r.pu},{k:'puBase', l:'Prix catalogue HT', a:'r', f:r=>'<span class="mini">'+P.m(r.puBase)+'</span>', x:r=>r.puBase}]),
      {filtres:[{k:'fam', l:'Famille', v:r=>r.fam}].concat(filtreCompte()), export:'tarifs-autorises', parPage:10})));
};

/* ══ Mes devis ══ */
const lignesHtml = L => '<div class="tbl-sc"><table class="tbl"><thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Qté</th><th>Unité</th><th class="r">P.U. HT</th><th class="r">Montant HT</th></tr></thead><tbody>'
  +L.map(l=>'<tr><td data-l="Réf.">'+l.ref+'</td><td data-l="Désignation">'+E(l.lib)+'</td><td class="r" data-l="Qté">'+P.n(l.q)+'</td><td data-l="Unité">'+l.u+'</td><td class="r" data-l="P.U. HT">'+P.n(l.pu)+'</td><td class="r" data-l="Montant HT"><b>'+P.n(l.ht)+'</b></td></tr>').join('')+'</tbody></table></div>';
P.ECR['/devis'] = () => P.page('Mes devis', 'Devis établis par nos services commerciaux', '', P.carte('', P.table('devis', P.D('devis'), [].concat(
  [{k:'n', l:'N° devis', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'validite', l:'Validité', f:r=>P.d(r.validite)+(r.statut==='En attente'||r.statut==='Envoyé'?' <span class="mini">('+Math.max(0,Math.ceil((r.validite-P.REF)/JOUR))+' j)</span>':''), s:r=>r.validite, x:r=>r.validite},
   {k:'objet', l:'Objet', v:r=>r.objet},{k:'etab', l:'Établissement', v:r=>etabNom(r.etab)}], colCompte(),
  [{k:'ht', l:'Montant HT', a:'r', f:r=>P.m(r.ht), x:r=>r.ht},{k:'ttc', l:'Montant TTC', a:'r', f:r=>'<b>'+P.m(r.ttc)+'</b>', x:r=>r.ttc},{k:'statut', l:'État', f:r=>P.badge(r.statut)+(r.commande?'<div class="mini">→ '+r.commande+'</div>':''), v:r=>r.statut},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
  {filtres:[{k:'statut', l:'État', v:r=>r.statut}].concat(filtreCompte()), periode:r=>r.date, clic:r=>"P.go('/devis/"+r.n+"')", export:'devis', tri:{k:'date',dir:-1}, ph:'N° de devis, objet, article…', cherche:r=>[r.n,r.objet,r.statut].concat(r.lignes.map(l=>l.ref+' '+l.lib)).join(' ')})));
P.ECR['/devis/:n'] = n => { const R=P.docParNum(n); if(R.err) return P.refus(n, R.err); const d=R.doc;
  return P.page('Devis '+E(d.n), E(d.objet)+' · '+E(etabNom(d.etab)), retour('/devis','Mes devis')+'<button class="btn btn-s" onclick="P.apercu(\''+d.n+'\')">'+P.ic('eye',16)+' Aperçu</button><button class="btn btn-p" onclick="P.telecharger(\''+d.n+'\')">'+P.ic('dl',16)+' PDF</button>',
    '<div class="kpis">'+P.kpi('État', P.badge(d.statut))+P.kpi('Date', P.d(d.date))+P.kpi('Valable jusqu\'au', P.d(d.validite))+P.kpi('Montant TTC', P.m(d.ttc), 'HT '+P.m(d.ht))+(d.commande?P.kpi('Commande', P.lienDoc(d.commande)):'')+'</div>'
    +P.carte('Lignes du devis', lignesHtml(d.lignes))); };

/* ══ Mes commandes + suivi ══ */
const avancement = c => { const q=c.lignes.reduce((s,l)=>s+l.q,0), lv=c.lignes.reduce((s,l)=>s+l.qLiv,0); return q?Math.round(lv/q*100):0; };
const prog = p => '<div class="prog" title="'+p+' % livré"><div style="width:'+p+'%"></div></div><span class="mini">'+p+' %</span>';
P.ECR['/commandes'] = () => P.page('Mes commandes', 'Commandes enregistrées dans l\'ERP et leur avancement', '', P.carte('', P.table('cmd', P.D('commandes'), [].concat(
  [{k:'n', l:'N° commande', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'refCli', l:'Votre référence'},{k:'etab', l:'Établissement', v:r=>etabNom(r.etab)}], colCompte(),
  [{k:'ht', l:'Montant HT', a:'r', f:r=>P.m(r.ht), x:r=>r.ht},{k:'ttc', l:'Montant TTC', a:'r', f:r=>'<b>'+P.m(r.ttc)+'</b>', x:r=>r.ttc},
   {k:'statut', l:'État', f:r=>P.badge(r.statut), v:r=>r.statut},{k:'av', l:'Livré', s:avancement, f:r=>r.statut==='Annulée'?'—':prog(avancement(r)), x:avancement},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
  {filtres:[{k:'statut', l:'État', v:r=>r.statut},{k:'etab', l:'Établissement', v:r=>etabNom(r.etab)}].concat(filtreCompte()), periode:r=>r.date, clic:r=>"P.go('/commandes/"+r.n+"')", export:'commandes', tri:{k:'date',dir:-1},
   ph:'N° de commande, votre référence, article…', cherche:r=>[r.n,r.refCli,r.statut].concat(r.lignes.map(l=>l.ref+' '+l.lib)).join(' ')})));
P.ECR['/commandes/:n'] = n => { const R=P.docParNum(n); if(R.err) return P.refus(n, R.err); const c=R.doc;
  const fait = c.etapes.map(e=>e.etape), annulee=c.statut==='Annulée', partielle=fait.includes('Livraison partielle (reliquat)');
  let wf = annulee ? c.etapes.slice() : P.ERP_ETAPES.concat(partielle?['Livraison partielle (reliquat)']:[]).map(et=>c.etapes.find(e=>e.etape===et)||{etape:et, attente:true});
  if(partielle){ const iL=wf.findIndex(x=>x.etape==='Livrée'), L=wf.splice(iL,1)[0]; wf.push(L); }
  const timeline = '<ol class="wf">'+wf.map(e=>'<li class="'+(e.attente?'att':'ok')+(e.etape.indexOf('partielle')>=0?' part':'')+(e.etape.indexOf('annulée')>=0?' ann':'')+'"><div class="wf-p"></div><div class="wf-c"><b>'+E(e.etape)+'</b>'
    +(e.attente?'<div class="mini">'+(e.etape==='Livrée'&&partielle?'Reliquat en attente de livraison':'À venir')+'</div>':'<div class="mini">'+P.dh(e.date)+' · '+P.n(e.qte)+' unité(s)</div>'+(e.obs?'<div>'+E(e.obs)+'</div>':'')+((e.docs||[]).length?'<div class="docs">'+e.docs.map(x=>x&&x.indexOf('LV-')===0?'<span class="tag">Lettre de voiture '+x+'</span>':P.lienDoc(x)).join(' ')+'</div>':''))+'</div></li>').join('')+'</ol>';
  const lg='<div class="tbl-sc"><table class="tbl"><thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Commandé</th><th class="r">Livré</th><th class="r">Reste à livrer</th><th>Avancement</th><th class="r">P.U. HT</th><th class="r">Montant HT</th></tr></thead><tbody>'
    +c.lignes.map(l=>{ const p=Math.round(l.qLiv/l.q*100); return '<tr><td data-l="Réf.">'+l.ref+'</td><td data-l="Désignation">'+E(l.lib)+'</td><td class="r" data-l="Commandé">'+P.n(l.q)+' '+l.u+'</td><td class="r" data-l="Livré">'+P.n(l.qLiv)+'</td><td class="r" data-l="Reste">'+(l.q-l.qLiv>0?'<b class="t-warn">'+P.n(l.q-l.qLiv)+'</b>':'0')+'</td><td data-l="Avancement"><div class="prog"><div style="width:'+p+'%"></div></div></td><td class="r" data-l="P.U. HT">'+P.n(l.pu)+'</td><td class="r" data-l="Montant HT">'+P.n(l.ht)+'</td></tr>'; }).join('')+'</tbody></table></div>';
  const liees = [].concat(c.devis?[['Devis',c.devis]]:[], c.livraisons.map(x=>['Bon de livraison',x]), c.factures.map(x=>['Facture',x])).filter(x=>!P.docParNum(x[1],true).err);
  return P.page('Commande '+E(c.n), 'Du '+P.d(c.date)+' · votre référence '+E(c.refCli)+' · '+E(etabNom(c.etab)), retour('/commandes','Mes commandes')+'<button class="btn btn-p" onclick="P.telecharger(\''+c.n+'\')">'+P.ic('dl',16)+' PDF</button>',
    '<div class="kpis">'+P.kpi('État', P.badge(c.statut))+P.kpi('Montant TTC', P.m(c.ttc), 'HT '+P.m(c.ht))+P.kpi('Livré', avancement(c)+' %', P.n(c.lignes.reduce((s,l)=>s+l.qLiv,0))+' / '+P.n(c.lignes.reduce((s,l)=>s+l.q,0))+' unités')+P.kpi('Commercial', E(c.commercial))+'</div>'
    +'<div class="grid2 g-40-60">'+P.carte('Suivi de la commande', timeline)+'<div>'+P.carte('Articles commandés', lg)+P.carte('Documents associés', liees.length?'<ul class="liste">'+liees.map(x=>'<li class="clic" onclick="P.ouvrir(\''+x[1]+'\')"><span><b>'+x[0]+'</b> '+E(x[1])+'</span>'+P.btnDoc(x[1])+'</li>').join('')+'</ul>':'<p class="mini">Aucun document associé pour l\'instant.</p>')+'</div></div>'); };

/* ══ Mes livraisons ══ */
P.ECR['/livraisons'] = () => {
  const BL=P.D('livraisons'), CMD=P.D('commandes'), og=P.OG.liv||'bl';
  const reliq = CMD.filter(c=>c.statut==='Livrée partiellement').flatMap(c=>c.lignes.filter(l=>l.qLiv<l.q).map(l=>({cmd:c.n, compte:c.compte, date:c.date, etab:c.etab, ref:l.ref, lib:l.lib, u:l.u, q:l.q, qLiv:l.qLiv, reste:l.q-l.qLiv})));
  const partielles = CMD.filter(c=>c.etapes.some(e=>e.etape==='Livraison partielle (reliquat)'));
  let corps;
  if(og==='bl') corps=P.table('bl', BL, [].concat([{k:'n', l:'N° BL', f:r=>'<b>'+r.n+'</b>'+(r.reliquat?' '+P.badge('Reliquat'):'')},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'cmd', l:'Commande', f:r=>P.lienDoc(r.cmd)},{k:'etab', l:'Établissement', v:r=>etabNom(r.etab)}], colCompte(),
      [{k:'qLiv', l:'Qté livrée', a:'r', s:r=>r.lignes.reduce((s,l)=>s+l.qLiv,0), f:r=>P.n(r.lignes.reduce((s,l)=>s+l.qLiv,0)), x:r=>r.lignes.reduce((s,l)=>s+l.qLiv,0)},
       {k:'reste', l:'Reste à livrer', a:'r', s:r=>r.lignes.reduce((s,l)=>s+Math.max(0,l.qCmd-l.qLiv),0), f:r=>{ const x=r.lignes.reduce((s,l)=>s+Math.max(0,l.qCmd-l.qLiv),0); return x?'<b class="t-warn">'+P.n(x)+'</b>':'0'; }, x:r=>r.lignes.reduce((s,l)=>s+Math.max(0,l.qCmd-l.qLiv),0)},
       {k:'prev', l:'Livraison', s:r=>r.dateLivraison||r.datePrevue, f:r=>r.dateLivraison?'Livré le '+P.d(r.dateLivraison):'Prévue le '+P.d(r.datePrevue), x:r=>r.dateLivraison||r.datePrevue},
       {k:'statut', l:'Statut', f:r=>P.badge(r.statut), v:r=>r.statut},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
      {filtres:[{k:'statut', l:'Statut', v:r=>r.statut},{k:'etab', l:'Établissement', v:r=>etabNom(r.etab)}].concat(filtreCompte()), periode:r=>r.date, clic:r=>"P.go('/livraisons/"+r.n+"')", export:'livraisons', tri:{k:'date',dir:-1},
       ph:'N° de BL, commande, article…', cherche:r=>[r.n,r.cmd,r.statut].concat(r.lignes.map(l=>l.ref+' '+l.lib)).join(' ')});
  else if(og==='rel') corps=P.table('rel', reliq, [{k:'cmd', l:'Commande', f:r=>P.lienDoc(r.cmd)},{k:'date', l:'Date commande', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'ref', l:'Article', f:r=>r.ref+' · '+E(r.lib), v:r=>r.ref+' '+r.lib},{k:'q', l:'Commandé', a:'r', f:r=>P.n(r.q)+' '+r.u, x:r=>r.q},{k:'qLiv', l:'Livré', a:'r', f:r=>P.n(r.qLiv), x:r=>r.qLiv},{k:'reste', l:'Reste à livrer', a:'r', f:r=>'<b class="t-warn">'+P.n(r.reste)+'</b>', x:r=>r.reste}],
      {export:'reliquats', tri:{k:'date',dir:-1}, clic:r=>"P.go('/commandes/"+r.cmd+"')", vide:'Aucun reliquat en cours : toutes vos commandes livrées sont soldées.'});
  else if(og==='part') corps=P.table('part', partielles, [{k:'n', l:'Commande', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date},{k:'statut', l:'État', f:r=>P.badge(r.statut), v:r=>r.statut},{k:'av', l:'Livré', s:avancement, f:r=>prog(avancement(r))},{k:'nbl', l:'Livraisons', a:'r', f:r=>r.livraisons.length, s:r=>r.livraisons.length}],
      {clic:r=>"P.go('/commandes/"+r.n+"')", tri:{k:'date',dir:-1}, vide:'Aucune commande livrée partiellement'});
  else { const H=BL.filter(b=>b.statut==='Livré'), mois={}; H.forEach(b=>{ const k=b.dateLivraison.getFullYear()+'-'+String(b.dateLivraison.getMonth()+1).padStart(2,'0'); (mois[k]=mois[k]||[]).push(b); });
    corps='<div class="histo">'+Object.keys(mois).sort().reverse().map(k=>{ const L=mois[k], d=L[0].dateLivraison; return '<div class="h-m"><h4>'+P.MOIS[d.getMonth()]+' '+d.getFullYear()+' · '+L.length+' livraison(s)</h4><ul class="liste">'
      +L.map(b=>'<li class="clic" onclick="P.go(\'/livraisons/'+b.n+'\')"><span><b>'+b.n+'</b> · '+P.d(b.dateLivraison)+' · commande '+b.cmd+' · '+E(etabNom(b.etab))+' <span class="mini">· '+E(b.transport.t)+' '+E(b.transport.v)+(b.lv?' · lettre de voiture '+b.lv:'')+'</span></span>'+(b.recep?P.badge(b.recep.indexOf('réserve')>=0?'Reliquat':'Reçu conforme').replace('Reliquat','Reçu avec réserve'):'')+'</li>').join('')+'</ul></div>'; }).join('')+'</div>'; }
  return P.page('Mes livraisons', 'Bons de livraison, reliquats et historique logistique', '', P.onglets('liv', [['bl','Bons de livraison',BL.length],['rel','Reliquats',reliq.length],['part','Commandes partiellement livrées',partielles.length],['hist','Historique et transport']], og)+P.carte('', corps));
};
P.ECR['/livraisons/:n'] = n => { const R=P.docParNum(n); if(R.err) return P.refus(n, R.err); const b=R.doc;
  const etapes=[['Planifié', b.date, 'Livraison planifiée pour le '+P.d(b.datePrevue)],['En cours de livraison', b.statut!=='Planifié'?b.date:null, b.statut!=='Planifié'?'Départ camion '+b.transport.v+' · '+b.transport.c:''],['Livré', b.dateLivraison, b.recep||'']];
  const idx = {Planifié:0,'En cours de livraison':1,Livré:2}[b.statut];
  return P.page('Bon de livraison '+E(b.n), 'Commande '+P.lienDoc(b.cmd)+' · '+E(etabNom(b.etab)), retour('/livraisons','Mes livraisons')+'<button class="btn btn-s" onclick="P.apercu(\''+b.n+'\')">'+P.ic('eye',16)+' Aperçu</button><button class="btn btn-p" onclick="P.telecharger(\''+b.n+'\')">'+P.ic('dl',16)+' PDF</button>',
    '<div class="kpis">'+P.kpi('Statut', P.badge(b.statut))+P.kpi(b.dateLivraison?'Livré le':'Livraison prévue', P.d(b.dateLivraison||b.datePrevue))+P.kpi('Transport', E(b.transport.t), 'véhicule '+E(b.transport.v)+' · '+E(b.transport.c))+(b.facture&&P.peut('factures')?P.kpi('Facture', P.lienDoc(b.facture)):'')+'</div>'
    +'<div class="grid2 g-40-60">'+P.carte('Suivi de la livraison', '<ol class="wf">'+etapes.map((e,i)=>'<li class="'+(i<=idx?'ok':'att')+'"><div class="wf-p"></div><div class="wf-c"><b>'+e[0]+'</b>'+(i<=idx&&e[1]?'<div class="mini">'+P.d(e[1])+'</div>':'<div class="mini">À venir</div>')+(i<=idx&&e[2]?'<div>'+E(e[2])+'</div>':'')+'</div></li>').join('')+'</ol>'
      +(b.lv?'<p><span class="tag">Document de transport : lettre de voiture '+b.lv+'</span></p>':''))
    +P.carte('Articles livrés', '<div class="tbl-sc"><table class="tbl"><thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Commandé</th><th class="r">Livré (ce BL)</th><th class="r">Reste à livrer sur la commande</th></tr></thead><tbody>'
      +b.lignes.map(l=>{ const c=P.ERP.commandes.find(x=>x.n===b.cmd), lc=c&&c.lignes.find(x=>x.ref===l.ref), r=lc?lc.q-lc.qLiv:0; return '<tr><td>'+l.ref+'</td><td>'+E(l.lib)+'</td><td class="r">'+P.n(l.qCmd)+' '+l.u+'</td><td class="r"><b>'+P.n(l.qLiv)+'</b></td><td class="r">'+(r>0?'<b class="t-warn">'+P.n(r)+'</b>':'0')+'</td></tr>'; }).join('')+'</tbody></table></div>')+'</div>'); };

/* ══ Mes factures (avoirs, articles vendus) ══ */
P.ECR['/factures'] = () => {
  const F=P.D('factures'), A=P.D('avoirs'), og=P.OG.fac||'fac';
  let corps;
  if(og==='fac') corps=P.table('fac', F, [].concat([{k:'n', l:'N° facture', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'echeance', l:'Échéance', f:r=>P.d(r.echeance), s:r=>r.echeance, x:r=>r.echeance}], colCompte(),
      [{k:'ht', l:'Montant HT', a:'r', f:r=>P.m(r.ht), x:r=>r.ht},{k:'ttc', l:'Montant TTC', a:'r', f:r=>'<b>'+P.m(r.ttc)+'</b>', x:r=>r.ttc},{k:'regle', l:'Réglé', a:'r', f:r=>P.m(r.regle+r.avoirTtc), s:r=>r.regle+r.avoirTtc, x:r=>r.regle+r.avoirTtc},
       {k:'reste', l:'Reste à payer', a:'r', f:r=>r.reste?'<b class="'+(r.statut==='Échue'?'t-bad':'t-warn')+'">'+P.m(r.reste)+'</b>':'0 Ar', x:r=>r.reste},{k:'statut', l:'Statut', f:r=>P.badge(r.statut), v:r=>r.statut},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
      {filtres:[{k:'statut', l:'Statut', v:r=>r.statut, opts:['Non réglée','Partiellement réglée','Réglée','Échue']}].concat(filtreCompte()), periode:r=>r.date, clic:r=>"P.go('/factures/"+r.n+"')", export:'factures', tri:{k:'date',dir:-1},
       ph:'N° de facture, commande, article…', cherche:r=>[r.n,r.cmd,r.bl,r.statut].concat(r.lignes.map(l=>l.ref+' '+l.lib)).join(' '),
       pied:L=>'<tr><td colspan="'+(3+colCompte().length)+'"><b>Total ('+L.length+')</b></td><td class="r">'+P.m(L.reduce((s,f)=>s+f.ht,0))+'</td><td class="r"><b>'+P.m(L.reduce((s,f)=>s+f.ttc,0))+'</b></td><td class="r">'+P.m(L.reduce((s,f)=>s+f.regle+f.avoirTtc,0))+'</td><td class="r"><b>'+P.m(L.reduce((s,f)=>s+f.reste,0))+'</b></td><td colspan="2"></td></tr>'});
  else if(og==='av') corps=P.table('av', A, [].concat([{k:'n', l:'N° avoir', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'facture', l:'Facture d\'origine', f:r=>P.lienDoc(r.facture)},{k:'motif', l:'Motif'}], colCompte(),
      [{k:'ht', l:'Montant HT', a:'r', f:r=>P.m(r.ht), x:r=>r.ht},{k:'ttc', l:'Montant TTC', a:'r', f:r=>'<b>'+P.m(r.ttc)+'</b>', x:r=>r.ttc},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
      {periode:r=>r.date, clic:r=>"P.apercu('"+r.n+"')", export:'avoirs', tri:{k:'date',dir:-1}, vide:'Aucun avoir'});
  else { const V=F.flatMap(f=>f.lignes.map(l=>Object.assign({fac:f.n, date:f.date, bl:f.bl, cmd:f.cmd, compte:f.compte}, l)));
    corps=P.table('vendus', V, [].concat([{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'fac', l:'Facture', f:r=>P.lienDoc(r.fac)},{k:'bl', l:'Bon de livraison', f:r=>P.lienDoc(r.bl)},{k:'ref', l:'Référence'},{k:'lib', l:'Désignation'}], colCompte(),
      [{k:'q', l:'Quantité', a:'r', f:r=>P.n(r.q)+' '+r.u, x:r=>r.q},{k:'pu', l:'P.U. HT', a:'r', f:r=>P.n(r.pu), x:r=>r.pu},{k:'ht', l:'Montant HT', a:'r', f:r=>'<b>'+P.n(r.ht)+'</b>', x:r=>r.ht}]),
      {periode:r=>r.date, export:'articles-vendus', tri:{k:'date',dir:-1}, ph:'Référence article, désignation, n° de document…', filtres:[{k:'lib', l:'Article', v:r=>r.lib}], cherche:r=>[r.fac,r.bl,r.cmd,r.ref,r.lib,P.d(r.date)].join(' '),
       pied:L=>'<tr><td colspan="'+(5+colCompte().length)+'"><b>'+L.length+' ligne(s)</b></td><td class="r">'+P.n(L.reduce((s,x)=>s+x.q,0))+'</td><td></td><td class="r"><b>'+P.n(L.reduce((s,x)=>s+x.ht,0))+' Ar</b></td></tr>'}); }
  const si=P.situation(P.comptesVisibles());
  return P.page('Mes factures', 'Factures, avoirs et historique des articles vendus', '', '<div class="kpis">'+P.kpi('Total facturé', P.m(si.totF), 'TTC')+P.kpi('Avoirs', P.m(si.totA))+P.kpi('Réglé', P.m(si.totR), '', 'ok')+P.kpi('Reste à payer', P.m(si.du), si.echu?P.m(si.echu)+' échus':'', si.echu?'bad':'')+'</div>'
    +P.onglets('fac', [['fac','Factures',F.length],['av','Avoirs',A.length],['art','Articles vendus']], og)+P.carte('', corps));
};
P.ECR['/factures/:n'] = n => { const R=P.docParNum(n); if(R.err) return P.refus(n, R.err); const f=R.doc;
  const av=P.ERP.avoirs.filter(a=>a.facture===f.n);
  return P.page('Facture '+E(f.n), 'Du '+P.d(f.date)+' · échéance '+P.d(f.echeance)+' · commande '+P.lienDoc(f.cmd)+' · livraison '+P.lienDoc(f.bl), retour('/factures','Mes factures')+'<button class="btn btn-s" onclick="P.apercu(\''+f.n+'\')">'+P.ic('eye',16)+' Aperçu</button><button class="btn btn-p" onclick="P.telecharger(\''+f.n+'\')">'+P.ic('dl',16)+' PDF</button>',
    '<div class="kpis">'+P.kpi('Statut', P.badge(f.statut))+P.kpi('Montant TTC', P.m(f.ttc), 'HT '+P.m(f.ht)+' · TVA '+P.m(f.tva))+P.kpi('Réglé', P.m(f.regle), av.length?'avoirs '+P.m(f.avoirTtc):'', 'ok')+P.kpi('Reste à payer', P.m(f.reste), f.reste&&f.echeance<P.REF?P.jours(f.echeance)+' jour(s) de retard':'', f.reste?(f.statut==='Échue'?'bad':'warn'):'ok')+'</div>'
    +'<div class="grid2 g-60-40">'+P.carte('Lignes de la facture', lignesHtml(f.lignes))
    +P.carte('Règlements et avoirs imputés', (f.aff.length||av.length)?'<ul class="liste">'+f.aff.map(a=>'<li class="clic" onclick="P.ouvrir(\''+a.rg+'\')"><span><b>'+a.rg+'</b> · '+P.d(a.date)+'</span><b class="t-ok">'+P.m(a.montant)+'</b></li>').join('')+av.map(a=>'<li class="clic" onclick="P.apercu(\''+a.n+'\')"><span><b>'+a.n+'</b> · avoir · '+E(a.motif)+'</span><b class="t-ok">'+P.m(a.ttc)+'</b></li>').join('')+'</ul>':'<p class="mini">Aucun règlement imputé.</p>')+'</div>'); };

/* ══ Mes règlements ══ */
P.ECR['/reglements'] = () => P.page('Mes règlements', 'Règlements reçus et leur affectation aux factures', '', P.carte('', P.table('rg', P.D('reglements'), [].concat(
  [{k:'n', l:'N° règlement', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'ref', l:'Référence'},{k:'mode', l:'Mode'}], colCompte(),
  [{k:'montant', l:'Montant réglé', a:'r', f:r=>'<b>'+P.m(r.montant)+'</b>', x:r=>r.montant},{k:'fac', l:'Factures concernées', v:r=>r.aff.map(a=>a.fac).join(', '), f:r=>r.aff.map(a=>P.lienDoc(a.fac)).join('<br>')},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
  {filtres:[{k:'mode', l:'Mode', v:r=>r.mode}].concat(filtreCompte()), periode:r=>r.date, clic:r=>"P.go('/reglements/"+r.n+"')", export:'reglements', tri:{k:'date',dir:-1}, ph:'N° de règlement, référence, facture…',
   pied:L=>'<tr><td colspan="'+(4+colCompte().length)+'"><b>Total ('+L.length+')</b></td><td class="r"><b>'+P.m(L.reduce((s,r)=>s+r.montant,0))+'</b></td><td colspan="2"></td></tr>'})));
P.ECR['/reglements/:n'] = n => { const R=P.docParNum(n); if(R.err) return P.refus(n, R.err); const r=R.doc;
  return P.page('Règlement '+E(r.n), E(r.mode)+' · '+E(r.ref), retour('/reglements','Mes règlements')+'<button class="btn btn-p" onclick="P.telecharger(\''+r.n+'\')">'+P.ic('dl',16)+' Accusé de règlement</button>',
    '<div class="kpis">'+P.kpi('Montant', P.m(r.montant), '', 'ok')+P.kpi('Date', P.d(r.date))+P.kpi('Mode', E(r.mode))+P.kpi('Factures réglées', r.aff.length)+'</div>'
    +P.carte('Affectation du règlement aux factures', '<div class="tbl-sc"><table class="tbl"><thead><tr><th>Facture</th><th>Date</th><th>Échéance</th><th class="r">Montant TTC</th><th class="r">Montant affecté</th><th class="r">Reste dû à ce jour</th><th>Statut</th></tr></thead><tbody>'
      +r.aff.map(a=>{ const f=P.ERP.factures.find(x=>x.n===a.fac); return '<tr class="clic" onclick="P.ouvrir(\''+f.n+'\')"><td><b>'+f.n+'</b></td><td>'+P.d(f.date)+'</td><td>'+P.d(f.echeance)+'</td><td class="r">'+P.m(f.ttc)+'</td><td class="r"><b>'+P.m(a.montant)+'</b></td><td class="r">'+P.m(f.reste)+'</td><td>'+P.badge(f.statut)+'</td></tr>'; }).join('')
      +'</tbody><tfoot><tr><td colspan="4"><b>Total affecté</b></td><td class="r"><b>'+P.m(r.aff.reduce((s,a)=>s+a.montant,0))+'</b></td><td colspan="2"></td></tr></tfoot></table></div>')); };

/* ══ Mon échéancier ══ */
P.ECR['/echeancier'] = () => {
  const F=P.D('factures').filter(f=>f.reste>0), som = L => L.reduce((s,f)=>s+f.reste,0);
  const g = {'À venir':F.filter(f=>f.echeance>=P.REF), 'Cette semaine':F.filter(f=>P.etatEch(f)==='Cette semaine'), 'Ce mois':F.filter(f=>f.echeance>=P.REF && f.echeance.getMonth()===P.REF.getMonth() && f.echeance.getFullYear()===P.REF.getFullYear()), 'Dépassée':F.filter(f=>f.echeance<P.REF)};
  const st=P.TS.ech, sel = st ? (st.f.etat || (st.f.tranche==='Non échu'?'À venir':'')) : '';
  const k = (t, l, cl, f) => P.kpi(l, P.m(som(g[t])), g[t].length+' facture(s)', cl+(sel===f?' sel':''), "P.filtreEch('"+f+"')");
  return P.page('Mon échéancier', 'Factures restant dues et leurs échéances · cliquez une synthèse pour filtrer', '', '<div class="kpis">'+k('À venir','Échéances à venir','','À venir')+k('Cette semaine','Échéances de la semaine','warn','Cette semaine')+k('Ce mois','Échéances du mois','warn','Ce mois')+k('Dépassée','Échéances dépassées','bad','Dépassée')+'</div>'
    +P.carte('', P.table('ech', F, [].concat([{k:'n', l:'Facture', f:r=>'<b>'+r.n+'</b>'},{k:'date', l:'Date facture', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'echeance', l:'Échéance', f:r=>P.d(r.echeance), s:r=>r.echeance, x:r=>r.echeance}], colCompte(),
      [{k:'ttc', l:'Montant initial', a:'r', f:r=>P.m(r.ttc), x:r=>r.ttc},{k:'regle', l:'Déjà réglé', a:'r', f:r=>P.m(r.regle+r.avoirTtc), s:r=>r.regle+r.avoirTtc, x:r=>r.regle+r.avoirTtc},{k:'reste', l:'Restant dû', a:'r', f:r=>'<b>'+P.m(r.reste)+'</b>', x:r=>r.reste},
       {k:'retard', l:'Jours de retard', a:'r', s:r=>r.echeance<P.REF?P.jours(r.echeance):-1, f:r=>r.echeance<P.REF?'<b class="t-bad">'+P.jours(r.echeance)+'</b>':'—', x:r=>r.echeance<P.REF?P.jours(r.echeance):0},
       {k:'etat', l:'État', f:r=>P.badge(P.etatEch(r)), v:r=>P.etatEch(r)}]),
      {filtres:[{k:'etat', l:'État', v:r=>P.etatEch(r), opts:['Cette semaine','Ce mois','À venir','Dépassée']},{k:'tranche', l:'Ancienneté', v:r=>P.tranche(r), opts:P.TRANCHES.map(t=>t[0])}].concat(filtreCompte()), clic:r=>"P.go('/factures/"+r.n+"')", export:'echeancier', tri:{k:'echeance',dir:1}, vide:'Aucune échéance pour ce filtre : votre compte est à jour.',
       ligneCl:r=>P.etatEch(r)==='Dépassée'?'bad':'', pied:L=>'<tr><td colspan="'+(3+colCompte().length)+'"><b>Total ('+L.length+')</b></td><td class="r">'+P.m(L.reduce((s,f)=>s+f.ttc,0))+'</td><td class="r">'+P.m(L.reduce((s,f)=>s+f.regle+f.avoirTtc,0))+'</td><td class="r"><b>'+P.m(L.reduce((s,f)=>s+f.reste,0))+'</b></td><td colspan="2"></td></tr>'})));
};
P.filtreEch = e => { const st = P.TS.ech = P.TS.ech || {q:'', f:{}, du:'', au:'', tri:{k:'echeance',dir:1}, page:1};
  const deja = e==='À venir' ? st.f.tranche==='Non échu' : st.f.etat===e;
  st.f = deja ? {} : (e==='À venir' ? {tranche:'Non échu'} : {etat:e}); st.page=1; P.render(); };

/* ══ Mon relevé de compte ══ */
P.RL = {du:'2026-01-01', au:P.isoD(P.REF)};
P.ECR['/releve'] = () => {
  const du=new Date(P.RL.du+'T00:00'), au=new Date(P.RL.au+'T23:59'), C=P.comptesVisibles(), ops=P.operations(C, du, au);
  const deb=ops.reduce((s,o)=>s+o.deb,0), cre=ops.reduce((s,o)=>s+o.cre,0), si=P.situation(C), rel=P.D('releves');
  return P.page('Mon relevé de compte', 'Opérations, débit, crédit et solde progressif', '<button class="btn btn-s" onclick="P.releveCsv()">'+P.ic('dl',16)+' Excel (CSV)</button><button class="btn btn-p" onclick="P.relevePdf()">'+P.ic('dl',16)+' PDF</button>',
    '<div class="filtres card"><label>Du <input type="date" value="'+P.RL.du+'" onchange="P.RL.du=this.value;P.render()"></label><label>Au <input type="date" value="'+P.RL.au+'" onchange="P.RL.au=this.value;P.render()"></label>'
      +[['Mois en cours',P.isoD(new Date(P.REF.getFullYear(),P.REF.getMonth(),1))],['Année en cours','2026-01-01'],['12 derniers mois',P.isoD(new Date(P.REF.getFullYear()-1,P.REF.getMonth()+1,1))]].map(x=>'<button class="btn btn-l" onclick="P.RL.du=\''+x[1]+'\';P.RL.au=\''+P.isoD(P.REF)+'\';P.render()">'+x[0]+'</button>').join('')
      +(multi()?'<label>Compte <select onchange="P.choisirCompte(this.value)"><option value="*">Tous mes comptes</option>'+P.S.comptes.map(c=>'<option value="'+c+'"'+(P.S.compteSel===c?' selected':'')+'>'+E(P.compte(c).nom)+'</option>').join('')+'</select></label>':'')+'</div>'
    +'<div class="kpis">'+P.kpi('Solde au '+P.d(du), P.m(ops[0].solde))+P.kpi('Total débit', P.m(deb), 'factures')+P.kpi('Total crédit', P.m(cre), 'règlements et avoirs', 'ok')+P.kpi('Solde au '+P.d(au>P.REF?P.REF:au), P.m(ops[ops.length-1].solde), '', 'brand')+'</div>'
    +'<div class="card"><div class="card-h"><h3>Situation du compte (à date)</h3></div><div class="sit">'
      +[['Solde comptable',si.solde],['Total des factures',si.totF],['Total des règlements',si.totR],['Total des avoirs',si.totA],['Encours client',si.encours],['Échéances non échues',si.nonEchu],['Échéances échues',si.echu]].map(x=>'<div><span>'+x[0]+'</span><b>'+P.m(x[1])+'</b></div>').join('')+'</div></div>'
    +P.carte('Opérations de la période ('+(ops.length-1)+')', '<div class="tbl-sc">'+P.releveTable(ops)+'</div>')
    +(rel.length?P.carte('Relevés mensuels disponibles', '<div class="chips">'+rel.map(r=>'<button class="chip" onclick="P.apercu(\''+r.n+'\')">'+P.ic('rel',15)+' '+P.MOIS[r.au.getMonth()]+' '+r.au.getFullYear()+(multi()?' · '+E(P.compte(r.compte).nom.split('·').pop().trim()):'')+'</button>').join('')+'</div>'):''));
};
P.releveCsv = () => { const du=new Date(P.RL.du+'T00:00'), au=new Date(P.RL.au+'T23:59'), ops=P.operations(P.comptesVisibles(), du, au);
  P.csv('releve-compte_'+P.RL.du+'_'+P.RL.au+'.csv', ['Date','Référence','Libellé','Débit','Crédit','Solde'], ops.map(o=>[o.d, o.ref, o.lib, o.deb||'', o.cre||'', o.solde]));
  P.journaliser('Téléchargement', 'Relevé de compte Excel du '+P.RL.du+' au '+P.RL.au); };
P.relevePdf = () => { const du=new Date(P.RL.du+'T00:00'), au=new Date(P.RL.au+'T23:59'), C=P.comptesVisibles(), c=P.compte(C[0]), s=P.societe(c.soc);
  const html='<div class="a4"><div class="dh"><div class="soc"><div class="logo">'+E(P.B.marque.logo)+'</div><div><b>'+E(s.nom)+'</b><br>'+E(s.adr)+'</div></div><div class="tit"><h1>RELEVÉ DE COMPTE</h1><div>Du '+P.d(du)+' au '+P.d(au>P.REF?P.REF:au)+'</div></div></div>'
    +'<div class="blocs"><div class="bl"><h4>Client</h4>'+C.map(id=>'<b>'+E(P.compte(id).nom)+'</b> · '+id).join('<br>')+'</div><div class="bl"><h4>Édité le</h4>'+P.d(P.REF)+' depuis l\'espace client</div></div>'+P.releveTable(P.operations(C, du, au), true)+'</div>';
  P.journaliser('Téléchargement', 'Relevé de compte PDF du '+P.RL.du+' au '+P.RL.au); P.imprimer(html, 'Relevé de compte'); };

/* ══ Mes documents ══ */
P.ECR['/documents'] = () => {
  const T=[['devis','Devis'],['commandes','Commande'],['livraisons','Bon de livraison'],['factures','Facture'],['avoirs','Avoir'],['reglements','Accusé de règlement'],['releves','Relevé de compte']];
  const mod={devis:'devis',commandes:'commandes',livraisons:'livraisons',factures:'factures',avoirs:'factures',reglements:'reglements',releves:'releve'};
  const L=T.filter(t=>P.peut(mod[t[0]])).flatMap(t=>P.D(t[0]).map(d=>({n:d.n, type:t[1], date:d.date, compte:d.compte, mt:d.ttc!=null?d.ttc:d.montant, lib:t[0]==='releves'?'Relevé '+P.MOIS[d.au.getMonth()]+' '+d.au.getFullYear():t[0]==='livraisons'?'Commande '+d.cmd:t[0]==='factures'?'Échéance '+P.d(d.echeance):t[0]==='avoirs'?d.motif:t[0]==='reglements'?d.mode+' · '+d.ref:t[0]==='devis'?d.objet:'Réf. '+d.refCli})));
  return P.page('Mes documents', 'Bibliothèque de vos documents commerciaux, logistiques et financiers', '', P.carte('', P.table('docs', L, [].concat(
    [{k:'date', l:'Date', f:r=>P.d(r.date), s:r=>r.date, x:r=>r.date},{k:'type', l:'Type', f:r=>'<span class="tag">'+E(r.type)+'</span>', v:r=>r.type},{k:'n', l:'N° document', f:r=>'<b>'+r.n+'</b>'},{k:'lib', l:'Libellé'}], colCompte(),
    [{k:'mt', l:'Montant', a:'r', f:r=>r.mt!=null?P.m(r.mt):'', x:r=>r.mt==null?'':r.mt},{l:'', f:r=>P.btnDoc(r.n), x:false, tri:false}]),
    {filtres:[{k:'type', l:'Type', v:r=>r.type, opts:T.filter(t=>P.peut(mod[t[0]])).map(t=>t[1])}].concat(filtreCompte()), periode:r=>r.date, clic:r=>"P.apercu('"+r.n+"')", tri:{k:'date',dir:-1}, export:'documents', ph:'N° de document, libellé…', parPage:15})));
};

/* ══ Notifications ══ */
P.ECR['/notifications'] = () => { const L=P.notifs(), nl=L.filter(n=>!n.lu).length, T=P.B.notifTypes, lib=k=>(T.find(t=>t.k===k)||{}).l||k;
  return P.page('Notifications', nl+' non lue(s) · notifications des 45 derniers jours', (nl?'<button class="btn btn-s" onclick="P.toutLu()">'+P.ic('check',16)+' Tout marquer comme lu</button>':'')+'<button class="btn btn-l" onclick="P.OG.prof=\'pref\';P.go(\'/profil\')">'+P.ic('cog',16)+' Préférences</button>',
    P.carte('', P.table('notif', L, [{k:'d', l:'Date', f:r=>P.dh(r.d), s:r=>r.d},{k:'k', l:'Type', v:r=>lib(r.k), f:r=>'<span class="mini">'+E(lib(r.k))+'</span>'},{k:'t', l:'Notification', f:r=>(r.lu?'':'<span class="pastille" aria-label="non lue"></span>')+'<b>'+E(r.t)+'</b><div class="mini">'+E(r.m)+'</div>', v:r=>r.t+' '+r.m},{k:'mail', l:'E-mail', f:r=>r.mail?'<span class="tag">envoyé</span>':'<span class="mini">—</span>', tri:false, v:r=>r.mail?'envoyé':''},{k:'lu', l:'État', f:r=>P.badge(r.lu?'Lu':'Non lue'), v:r=>r.lu?'Lu':'Non lue'}],
      {filtres:[{k:'lu', l:'État', v:r=>r.lu?'Lu':'Non lue'},{k:'k', l:'Type', v:r=>lib(r.k)}], clic:r=>"P.lireNotif('"+r.id+"','"+r.lien+"')", tri:{k:'d',dir:-1}, parPage:15, vide:'Aucune notification'}))); };

/* ══ Mon profil ══ */
P.ECR['/profil'] = () => { const u=P.S.user, pf=P.profilDe(u), og=P.OG.prof||'id', pr=P.prefsDe(u.id);
  const ongl=[['id','Mes informations'],['secu','Sécurité'],['pref','Préférences de notification'],['cnx','Historique de connexion']].concat(pf.gereUtilisateurs?[['users','Utilisateurs du compte']]:[]);
  let c;
  if(og==='id') c='<div class="form"><div class="fr"><label>Identifiant<input value="'+E(u.id)+'" disabled></label><label>Profil<input value="'+E(pf.lib)+'" disabled></label></div>'
    +'<div class="fr"><label>Nom<input id="p-nom" value="'+E(u.nom)+'"></label><label>E-mail<input id="p-mail" type="email" value="'+E(u.mail)+'"></label></div>'
    +'<div class="fr"><label>Téléphone<input id="p-tel" value="'+E(u.tel||'')+'" placeholder="+261 …"></label><label>Comptes clients autorisés<input value="'+E(u.comptes.map(x=>P.compte(x).nom).join(' ; '))+'" disabled></label></div>'
    +'<p class="mini">Modules accessibles : '+pf.modules.filter(m=>P.peut(m)).map(m=>P.MODULES.find(x=>x.k===m).l).join(', ')+'</p><div class="fa"><button class="btn btn-p" onclick="P.majProfil()">Enregistrer</button></div></div>';
  else if(og==='secu') c='<div class="form"><p class="mini">Le mot de passe doit contenir au moins '+P.B.config.mdpMin+' caractères, dont une majuscule, un chiffre et un caractère spécial.</p>'
    +'<div class="fr"><label>Mot de passe actuel<input id="m0" type="password" autocomplete="current-password"></label></div><div class="fr"><label>Nouveau mot de passe<input id="m1" type="password" autocomplete="new-password" oninput="P.forceMdp(this.value)"></label><label>Confirmation<input id="m2" type="password" autocomplete="new-password"></label></div>'
    +'<div class="force"><div id="force"></div></div><div class="fa"><button class="btn btn-p" onclick="P.changerMdp()">Changer le mot de passe</button></div>'
    +'<h4>Session</h4><p class="mini">Déconnexion automatique après '+P.B.config.inactiviteMin+' minute(s) d\'inactivité · connexion chiffrée (HTTPS) · verrouillage après '+P.B.config.tentativesMax+' tentatives échouées.</p></div>';
  else if(og==='pref') c='<p class="mini">Choisissez, pour chaque événement, une notification dans le portail et/ou par e-mail (à '+E(u.mail)+').</p><div class="tbl-sc"><table class="tbl"><thead><tr><th>Événement</th><th class="c">Portail</th><th class="c">E-mail</th></tr></thead><tbody>'
    +P.B.notifTypes.map(t=>'<tr><td>'+E(t.l)+(t.actif?'':' <span class="mini">(désactivé par l\'administrateur)</span>')+'</td><td class="c"><input type="checkbox" aria-label="Portail : '+E(t.l)+'" '+(pr[t.k].portail?'checked':'')+(t.actif?'':' disabled')+' onchange="P.pref(\''+t.k+'\',\'portail\',this.checked)"></td><td class="c"><input type="checkbox" aria-label="E-mail : '+E(t.l)+'" '+(pr[t.k].mail?'checked':'')+(t.actif?'':' disabled')+' onchange="P.pref(\''+t.k+'\',\'mail\',this.checked)"></td></tr>').join('')+'</tbody></table></div>';
  else if(og==='cnx') c=P.table('cnx', P.B.journal.filter(j=>j.u===u.id), [{k:'d', l:'Date'},{k:'t', l:'Événement', f:r=>P.badge(r.t), v:r=>r.t},{k:'det', l:'Détail'},{k:'ip', l:'Adresse IP'}], {filtres:[{k:'t', l:'Événement', v:r=>r.t}], parPage:12});
  else { const U=P.B.utilisateurs.filter(x=>x.comptes.some(c=>u.comptes.includes(c)));
    c=P.table('cusers', U, [{k:'id', l:'Identifiant', f:r=>'<b>'+E(r.id)+'</b>'},{k:'nom', l:'Nom'},{k:'mail', l:'E-mail'},{k:'profil', l:'Profil', v:r=>P.profilDe(r).lib},{k:'comptes', l:'Comptes', v:r=>r.comptes.join(', ')},{k:'actif', l:'État', f:r=>P.badge(r.actif?'Actif':'Bloqué'), v:r=>r.actif?'Actif':'Bloqué'},
      {l:'', tri:false, x:false, f:r=>r.id===u.id?'<span class="mini">vous</span>':'<button class="btn btn-l" onclick="event.stopPropagation();P.basculerUtilisateur(\''+r.id+'\')">'+(r.actif?'Bloquer':'Réactiver')+'</button>'}], {barre:false})
      +'<div class="fa"><button class="btn btn-p" onclick="P.invitation()">'+P.ic('users',16)+' Ajouter un utilisateur</button></div>'; }
  return P.page('Mon profil', E(u.nom)+' · '+E(pf.lib), '', P.onglets('prof', ongl, og)+P.carte('', c)); };
P.majProfil = () => { const u=P.S.user, v=id=>document.getElementById(id).value.trim(); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('p-mail'))) return P.toast('E-mail invalide','','err');
  u.nom=v('p-nom'); u.mail=v('p-mail'); u.tel=v('p-tel'); P.journaliser('Modification', 'Mise à jour du profil'); P.render(); P.toast('Profil enregistré'); };
P.forceMdp = v => { const s=[v.length>=P.B.config.mdpMin, /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length, e=document.getElementById('force'); if(e){ e.style.width=(s*25)+'%'; e.style.background=['#BE123C','#BE123C','#B45309','#84cc16','#047857'][s]; } };
P.mdpOk = v => v.length>=P.B.config.mdpMin && /[A-Z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);
P.changerMdp = () => { const u=P.S.user, g=id=>document.getElementById(id).value;
  if(g('m0')!==u.mdp) return P.toast('Mot de passe actuel incorrect','','err');
  const v=g('m1'); if(!P.mdpOk(v)) return P.toast('Mot de passe trop faible','Au moins '+P.B.config.mdpMin+' caractères, une majuscule, un chiffre et un caractère spécial','err');
  if(v!==g('m2')) return P.toast('Les deux saisies diffèrent','','err');
  u.mdp=v; P.journaliser('Modification', 'Changement du mot de passe'); P.render(); P.toast('Mot de passe modifié', 'Un e-mail de confirmation a été envoyé à '+u.mail); };
P.pref = (k, canal, on) => { P.prefsDe(P.S.user.id)[k][canal]=on; P.sauver(); P.toast('Préférence enregistrée'); };
P.basculerUtilisateur = id => { const x=P.B.utilisateurs.find(y=>y.id===id); x.actif=!x.actif; x.motifBlocage=x.actif?'':'Bloqué par l\'administrateur du compte client'; P.journaliser('Administration', (x.actif?'Réactivation':'Blocage')+' de l\'utilisateur '+id); P.render(); P.toast(x.actif?'Utilisateur réactivé':'Utilisateur bloqué', id); };
P.invitation = () => { const u=P.S.user;
  P.modal('Ajouter un utilisateur', '<div class="form"><div class="fr"><label>Nom<input id="i-nom"></label><label>E-mail<input id="i-mail" type="email"></label></div><div class="fr"><label>Identifiant<input id="i-id" placeholder="ex. tana.magasin"></label><label>Profil<select id="i-pf">'+P.B.profils.filter(p=>!p.gereUtilisateurs).map(p=>'<option value="'+p.id+'">'+E(p.lib)+'</option>').join('')+'</select></label></div>'
    +'<div class="fr"><label>Comptes clients<select id="i-c" multiple size="'+Math.min(4,u.comptes.length)+'">'+u.comptes.map(c=>'<option value="'+c+'" selected>'+E(P.compte(c).nom)+'</option>').join('')+'</select></label></div><p class="mini">Un e-mail d\'activation avec un lien de création du mot de passe (valable 48 h) est envoyé à l\'utilisateur.</p></div>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.inviter()">Envoyer l\'invitation</button>'); };
P.inviter = () => { const v=id=>document.getElementById(id).value.trim(), id=v('i-id').toLowerCase(), c=[...document.getElementById('i-c').selectedOptions].map(o=>o.value);
  if(!id||!v('i-nom')||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('i-mail'))) return P.toast('Champs obligatoires','Nom, e-mail valide et identifiant','err');
  if(P.B.utilisateurs.some(x=>x.id===id)) return P.toast('Identifiant déjà utilisé', id, 'err'); if(!c.length) return P.toast('Choisissez au moins un compte','','err');
  P.B.utilisateurs.push({id:id, nom:v('i-nom'), mail:v('i-mail'), mdp:'demo', profil:v('i-pf'), comptes:c, actif:true, cree:P.d(new Date())});
  P.journaliser('Administration', 'Création de l\'utilisateur '+id+' ('+v('i-pf')+')'); P.fermer(); P.render(); P.toast('Invitation envoyée', v('i-mail')+' · mot de passe de démonstration : demo'); };

/* ── Refus d'accès (document d'un autre compte ou module non autorisé) ── */
P.refus = (n, err) => P.page('Accès refusé', '', '', '<div class="card refus">'+P.ic('shield',42)+'<h2>'+(err==='refus'?'Ce document n\'appartient pas à vos comptes clients':err==='module'?'Votre profil ne donne pas accès à ce document':'Document introuvable')+'</h2><p>'+(err==='inconnu'?'Le document '+E(n)+' n\'existe pas.':'La tentative d\'accès au document '+E(n)+' a été bloquée et enregistrée dans le journal de sécurité.')+'</p><button class="btn btn-p" onclick="P.go(\'/dashboard\')">Retour au tableau de bord</button></div>');
P.ECR['/refus/:n'] = n => P.refus(n, P.docParNum(n, true).err || 'refus');
})();
