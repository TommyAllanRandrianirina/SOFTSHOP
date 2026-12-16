/* ══════════════════════════════════════════════════════════════════
   TIERS › RELANCES CLIENTS — WORKFLOW DE RELANCE AUTOMATISÉ
   Sous-menu « Relances clients » (remplace la page d'attente /tiers/relances et l'écran
   /tiers/relances-auto d'ext-evol2.js, dont la route renvoie aux workflows) :
     Tableau de bord · Suivi des relances · Workflows · Modèles · Engagements · Historique · Paramétrage
   Données réutilisées : factures de vente DB.docs (ty FV, reste dû rr, échéance ec), clients CLIENTS(),
     commerciaux X.col, recouvrement X.rec (promesse / litige saisis sur une relance → engagement / litige),
     saisie de règlement rgDepuisFacture, fiche 360° txApercu, liste multi-sélection etsMulti.
   État propre : X.rlc, persisté dans localStorage['softshop.relances.v1'] :
     p   paramètres (date simulée jour, heure, fréquence, tentatives, délai, SMTP sans mot de passe…)
     cli fiche relance par client {mail, com, cat, litige, bloque, wf}
     wf  workflows [{id, n, actif, def, aff:{cli, cat, soc}, et:[étapes]}]   mod modèles
     fac état par facture {niv, last, next, st, exc, done:{wf|étape: id file}, susp, excl, litige}
     q   file d'envoi   eng engagements   h historique   nt notifications internes
   Moteur (RLS.run) : idempotent (une étape n'est planifiée qu'une fois par facture : fac.done),
     exécuté à l'ouverture des écrans, par le planificateur (minuterie) et à la demande.
   shortcut: planificateur = minuterie du navigateur (rien ne tourne page fermée) ; RLS.run est
     sans dépendance d'écran, à porter tel quel dans un service backend planifié (cron).
   Aucun e-mail n'est réellement envoyé : statut « Envoi simulé » (pas de serveur SMTP dans la maquette).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, KEY = 'softshop.relances.v1', R = '/tiers/relances';
const iso = d => { const m=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(d||''); return m ? m[3]+'-'+m[2]+'-'+m[1] : (d||''); };
const fr = s => s ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : '—';
const add = (s,n) => { const d=new Date(s+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const dif = (a,b) => Math.round((new Date(a+'T00:00:00Z')-new Date(b+'T00:00:00Z'))/864e5);
const hm = () => new Date().toTimeString().slice(0,5);
const qs = s => "'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const g = k => { const e=document.querySelector('#overlay [data-k="'+k+'"]'); return e ? (e.type==='checkbox'?e.checked:e.value) : ''; };
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const sum = (L,f) => L.reduce((s,x)=>s+(+f(x)||0),0);

/* ── Droits : permissions du groupe « RELANCES CLIENTS », réglées profil par profil dans
   Paramétrage › Profils et habilitations (PERMS) ; l'administrateur (« * ») les a toutes.
   Attribution par défaut = droits d'origine : Gérant (responsable financier), Comptable, Vendeur (commercial). */
const PRL = {
  RELANCE_CONSULTATION:'Consulter les relances, relevés et tableaux de bord',
  RELANCE_ENVOI:'Envoyer, préparer et programmer des relances et des relevés',
  RELANCE_ENGAGEMENT:'Enregistrer des engagements de règlement',
  RELANCE_EXCEPTION:'Gérer les exceptions (suspension, exclusion, litige, niveau)',
  RELANCE_VALIDATION:'Valider les relances sensibles (client bloqué, escalade)',
  RELANCE_MODELES:'Créer et modifier les modèles d\'e-mail et de relevé',
  RELANCE_PARAMETRAGE:'Paramétrer workflows, planifications de relevés, moteur et envoi',
  RELANCE_PERIMETRE:'Limiter aux clients dont l\'utilisateur est le commercial'};
if(!PERM_LIST.some(g=>g[0]==='RELANCES CLIENTS')){ const i=PERM_LIST.findIndex(g=>g[0]==='TIERS'); PERM_LIST.splice(i<0?PERM_LIST.length:i+1, 0, ['RELANCES CLIENTS', Object.keys(PRL)]); }
{ const lb0=W.PERM_LBL; W.PERM_LBL = p => PRL[p] || lb0(p); }
const DEFP = {GERANT:['RELANCE_CONSULTATION','RELANCE_ENVOI','RELANCE_ENGAGEMENT','RELANCE_EXCEPTION','RELANCE_VALIDATION','RELANCE_MODELES'],
  COMPTABLE:['RELANCE_CONSULTATION','RELANCE_ENVOI','RELANCE_ENGAGEMENT'], VENDEUR:['RELANCE_CONSULTATION','RELANCE_ENGAGEMENT','RELANCE_PERIMETRE']};
Object.keys(DEFP).forEach(r=>{ if(Array.isArray(PERMS[r])) DEFP[r].forEach(p=>{ if(PERMS[r].indexOf(p)<0) PERMS[r].push(p); }); });
const PDR = {param:'RELANCE_PARAMETRAGE', modeles:'RELANCE_MODELES', valider:'RELANCE_VALIDATION', exception:'RELANCE_EXCEPTION', envoyer:'RELANCE_ENVOI', eng:'RELANCE_ENGAGEMENT'};
const peut = d => can(PDR[d]);
const acces = () => can('RELANCE_CONSULTATION');
/* périmètre commercial : sans effet pour l'administrateur (« * » ne doit pas restreindre) */
const limite = () => PERMS[S.role]!=='*' && can('RELANCE_PERIMETRE');
const prof = () => (ROLES[S.role]||{}).n || S.role;
const refus = d => { toast('Action non autorisée','Profil '+prof()+' : droit « '+d+' » requis (Paramétrage › Profils et habilitations)','err'); return false; };

/* ── Données de démonstration ── */
const MODELES = () => [
  {id:'M0', n:'Rappel avant échéance', niv:0, obj:'Rappel : facture #FACTURE# à échéance le #DATE_ECHEANCE#', jf:true, jr:false, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nPour rappel, la facture #FACTURE# du #DATE_FACTURE# d\'un montant de #MONTANT_FACTURE# Ar arrive à échéance le #DATE_ECHEANCE#.\nVous pouvez la consulter sur votre espace client : #LIEN_PORTAIL_CLIENT#'},
  {id:'M1', n:'Première relance', niv:1, obj:'Facture #FACTURE# échue', jf:true, jr:false, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nSauf erreur de notre part, la facture #FACTURE# (échéance #DATE_ECHEANCE#) présente un solde de #MONTANT_RESTANT# Ar.\nMerci de bien vouloir procéder à son règlement.'},
  {id:'M2', n:'Deuxième relance', niv:2, obj:'Deuxième rappel : facture #FACTURE#', jf:true, jr:true, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nMalgré notre premier rappel, la facture #FACTURE# reste impayée depuis #RETARD_JOURS# jours (solde #MONTANT_RESTANT# Ar).\nVotre relevé de compte est joint : total impayé #TOTAL_IMPAYE# Ar.'},
  {id:'M3', n:'Relance urgente', niv:3, obj:'URGENT – impayé de #TOTAL_IMPAYE# Ar', jf:true, jr:true, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nVotre compte #CODE_CLIENT# présente un impayé de #TOTAL_IMPAYE# Ar, dont la facture #FACTURE# en retard de #RETARD_JOURS# jours.\nSans règlement sous 8 jours, votre dossier sera transmis à notre direction.'},
  {id:'M4', n:'Relance avec engagement non respecté', niv:2, obj:'Engagement de règlement non respecté – #FACTURE#', jf:true, jr:true, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nVous vous étiez engagé à régler la facture #FACTURE#. À ce jour, le solde de #MONTANT_RESTANT# Ar n\'a pas été reçu.\nNous reprenons la procédure de relance.'},
  {id:'M5', n:'Notification de mise en attente ou de litige', niv:0, obj:'Votre dossier #CODE_CLIENT# – relances suspendues', jf:false, jr:false, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nNous avons bien pris en compte votre réclamation concernant la facture #FACTURE#. Les relances sont suspendues pendant son traitement.'},
  {id:'M6', n:'Relevé d\'échéances', niv:0, obj:'Relevé de vos échéances au #DATE_RELEVE#', jf:false, jr:true, dest:'Client', cc:'',
   txt:'Bonjour #CLIENT#,\n\nVeuillez trouver ci-joint le relevé de vos échéances au #DATE_RELEVE#.\nTotal restant dû : #TOTAL_DU# Ar, dont #TOTAL_IMPAYE# Ar échus.\n\nVotre espace client : #LIEN_PORTAIL_CLIENT#'}];
/* Modèles de relevé d'échéances (mise en page du document joint) : textes avec variables, colonnes, couleur, total, pied */
const MREL = () => [
  {id:'MR1', n:'Relevé standard', titre:'Relevé d\'échéances', intro:'Cher client,\nVeuillez trouver ci-dessous le détail des échéances restant à nous devoir.',
   cloture:'Dans l\'attente de votre prochain règlement, veuillez recevoir, cher client, nos sincères salutations.', sig:'Le service recouvrement', totLib:'TOTAL RESTANT À NOUS DEVOIR',
   pied:'', coul:'#a9adb2', ids:true, cRef:true, cMontant:true, cRetard:true, sousTot:true},
  {id:'MR2', n:'Relevé avec rappel des impayés', titre:'Relevé de compte et rappel', intro:'Madame, Monsieur,\nVotre compte #CODE_CLIENT# présente au #DATE_RELEVE# un solde de #TOTAL_DU# Ar, dont #TOTAL_IMPAYE# Ar échus. Le détail figure ci-dessous.',
   cloture:'Nous vous remercions de régulariser les échéances échues dans les meilleurs délais.', sig:'Le service recouvrement', totLib:'SOLDE DÛ',
   pied:'Règlement par virement, chèque ou Mobile Money', coul:'#2E427B', ids:true, cRef:false, cMontant:true, cRetard:true, sousTot:true}];
/* Planifications d'envoi des relevés d'échéances : périodicité, jour, clients ou catégories visés, contenu */
const RELEVES = () => [
  {id:'REL-1', n:'Relevé mensuel', actif:true, per:'Mensuelle', jour:1, cli:'', cat:'', cont:'toutes', mod:'M6', mr:'MR1', next:'', last:''},
  {id:'REL-2', n:'Relevé hebdomadaire grands comptes', actif:true, per:'Hebdomadaire', jour:1, cli:'', cat:'Gros', cont:'toutes', mod:'M6', mr:'MR2', next:'', last:''}];
const ET = (id,n,ordre,trig,j,canal,mod,o) => Object.assign({id:id, n:n, ordre:ordre, trig:trig, j:j, canal:canal, mod:mod, dest:'Client', cc:'', auto:true, notif:'', resp:'', cond:'Facture non soldée', echec:'Nouvelle tentative'}, o||{});
const WORKFLOWS = () => [
  {id:'WF-STD', n:'Workflow standard', actif:true, def:true, aff:{cli:'', cat:'', soc:''}, et:[
    ET('e0','Relance préventive',0,'avant',3,'E-mail','M0'),
    ET('e1','Première relance',1,'apres',1,'E-mail','M1'),
    ET('e2','Deuxième relance',2,'apres',7,'E-mail','M2',{notif:'Commercial'}),
    ET('e3','Troisième relance',3,'apres',15,'E-mail','M3',{notif:'Responsable financier',cc:'Commercial'}),
    ET('e4','Escalade',4,'apres',30,'Tâche','M3',{auto:false, notif:'Responsable financier', resp:'Responsable financier', echec:'Notification interne'})]},
  {id:'WF-GC', n:'Grands comptes', actif:true, def:false, aff:{cli:'', cat:'Gros', soc:''}, et:[
    ET('g0','Rappel courtois',0,'avant',5,'E-mail','M0'),
    ET('g1','Première relance',1,'apres',5,'E-mail','M1',{notif:'Commercial'}),
    ET('g2','Appel du commercial',2,'apres',12,'Appel','M2',{auto:false, dest:'Commercial', resp:'Commercial'}),
    ET('g3','Escalade direction',3,'apres',45,'Tâche','M3',{auto:false, notif:'Responsable financier', resp:'Direction'})]}];
const CLIDEF = {
  'CLI-000142':{mail:'compta@tanacentre.mg', com:'Tiana Randria', cat:'Gros'},
  'CLI-000087':{mail:'epicerie.mahamasina@gmail.com', com:'Fara Rasoa', cat:'Demi-gros'},
  'CLI-000311':{mail:'', com:'Tiana Randria', cat:'Détail'},
  'CLI-000205':{mail:'contact@lejardin.mg', com:'Mialy Rasoanaivo', cat:'Détail'},
  'CLI-000402':{mail:'achats@mellis.mg', com:'Mialy Rasoanaivo', cat:'Demi-gros', bloque:true},
  'CLI-000417':{mail:'finance@vidzar.mg', com:'Fara Rasoa', cat:'Demi-gros'},
  'CLI-000433':{mail:'soraj@moov.mg', com:'Mialy Rasoanaivo', cat:'Détail', litige:true},
  'CLI-000450':{mail:'reservation@lokaro.mg', com:'Tiana Randria', cat:'Détail'},
  'CLI-000468':{mail:'lewis@charcuterie.mg', com:'Fara Rasoa', cat:'Détail'}};
/* Factures de démonstration des scénarios (préventive J-3, retard 1 j, 7 j, 2e facture échue d'Épicerie Mahamasina) */
const FV_DEMO = [['FV-2026-000143','HOTEL LE LOKARO','CLI-000450','18/07/2026','17/08/2026',980000],
  ['FV-2026-000144','VIDZAR DISTRIBUTION','CLI-000417','14/07/2026','13/08/2026',1260000],
  ['FV-2026-000145','CHARCUTERIE LEWIS','CLI-000468','08/07/2026','07/08/2026',560000],
  ['FV-2026-000146','EPICERIE MAHAMASINA','CLI-000087','30/06/2026','30/07/2026',1200000]];
(()=>{ const m=DB.docs.find(d=>d.ty==='FV'); if(!m) return;
  FV_DEMO.forEach(x=>{ if(DB.docs.some(d=>d.n===x[0])) return;
    DB.docs.push(Object.assign({}, m, {n:x[0], t:x[1], tc:x[2], d:x[3], ec:x[4], ttc:x[5], ht:Math.round(x[5]/1.2), rr:x[5], e:2, el:'Validé', ech:null})); }); })();

function neuf(){
  const RL = {v:1, seq:0, p:{jour:DATE_SYS.simIso, heure:'08:00', freq:'Quotidienne', tent:3, delai:15, exp:'recouvrement@softmarket.mg', rf:'R. Andria',
      smtp:{host:'', port:587, user:'', secu:'STARTTLS', mdp:false}, sig:'Service recouvrement – '+DB.societe+'\nTél. 020 22 000 00', ccAuto:'', litige:'Suspendre',
      ouvres:true, mode:'facture', panne:false, socs:[DB.societe], lastRun:''},
    cli:{}, wf:WORKFLOWS(), mod:MODELES(), rel:RELEVES(), mrel:MREL(), fac:{}, q:[], eng:[], h:[], nt:[], f:{}, demo:true};
  /* historique antérieur : relances déjà faites en juin-juillet (alimente graphiques et niveaux) */
  const past = [['FV-2026-000131','CLI-000087',[[1,'2026-06-18'],[2,'2026-06-24'],[3,'2026-07-02']]],
    ['FV-2026-000120','CLI-000311',[[1,'2026-06-29'],[2,'2026-07-05'],[3,'2026-07-13']]],
    ['FV-2026-000125','CLI-000402',[[1,'2026-07-01'],[2,'2026-07-07']]],
    ['FV-2026-000118','CLI-000433',[[1,'2026-06-16'],[2,'2026-06-22'],[3,'2026-06-30']]]];
  past.forEach(([fa,tc,L])=>{ const d=DB.docs.find(x=>x.n===fa); if(!d) return; const s=RL.fac[fa]={niv:-1, done:{}};
    L.forEach(([niv,j])=>{ s.niv=niv; s.last=j; s.done['WF-STD|e'+niv]='hist';
      RL.h.push({id:'H'+(++RL.seq), h:fr(j)+' 08:00', j:j, tc:tc, cl:d.t, fa:[fa], niv:niv, type:'Relance individuelle', canal:'E-mail', dest:(CLIDEF[tc]||{}).mail||'—', mod:'M'+niv, orig:'Moteur automatique', res:'Envoi simulé', mt:d.rr, com:'Historique de démonstration', eng:''}); }); });
  [['2026-06-26',450000,'CLI-000087'],['2026-07-08',820000,'CLI-000142'],['2026-07-21',640000,'CLI-000311'],['2026-08-04',1660000,'CLI-000087'],['2026-08-11',380000,'CLI-000417']]
    .forEach(([j,mt,tc])=>RL.h.push({id:'H'+(++RL.seq), h:fr(j)+' 10:30', j:j, tc:tc, cl:(CLIENTS().find(c=>c.c===tc)||{}).n||tc, fa:[], niv:'', type:'Encaissement constaté', canal:'', dest:'', mod:'', orig:'Moteur automatique', res:'Encaissé', mt:mt, com:'Historique de démonstration', eng:''}));
  RL.h.sort((a,b)=>a.j<b.j?1:-1);
  return RL; }
/* Date de travail du moteur : celle du PC en mode réel (js/date-systeme.js) ; la date simulée, avancée avec
   « Jour suivant », est mise de côté (jourSim) et reprise au retour en mode simulé */
function caler(L){ const p=L.p;
  if(DATE_SYS.reel){ if(!p.jourSim) p.jourSim=p.jour; p.jour=DATE_SYS.iso; }
  else if(p.jourSim){ p.jour=p.jourSim; delete p.jourSim; }
  return L; }
let RL;
try { RL = JSON.parse(STOCKAGE.getItem(KEY)); } catch(e){ RL = null; }
if(!RL || RL.v!==1) RL = neuf();
caler(RL);
/* données enregistrées avant l'ajout des relevés d'échéances */
if(!RL.rel) RL.rel = RELEVES();
if(!RL.mrel) RL.mrel = MREL();
if(!RL.mod.some(m=>m.id==='M6')) RL.mod.push(MODELES().find(m=>m.id==='M6'));
/* M6 non modifié par l'utilisateur : le tableau des échéances passe dans le relevé joint */
{ const m6=RL.mod.find(m=>m.id==='M6'); if(m6 && /ci-dessous le relevé de vos échéances/.test(m6.txt)) m6.txt=MODELES().find(m=>m.id==='M6').txt; }
/* coordonnées de l'émetteur (en-tête des relevés), modifiables dans Paramétrage › Général */
RL.p.ent = RL.p.ent || {adr:'Immeuble Analakely, rue Rainandriamampandry', ville:'101 Antananarivo', tel:'020 22 000 00', nif:'', stat:''};
RL.mod.forEach(m=>{ if(!m.usage) m.usage = m.id==='M6' ? 'releve' : 'relance'; });
X.rlc = RL;
const save = () => { try { STOCKAGE.setItem(KEY, JSON.stringify(RL)); } catch(e){ /* stockage plein ou interdit : la session continue en mémoire */ } };

/* ── Accès aux données ── */
const T = () => RL.p.jour;
const docN = n => DB.docs.find(d=>d.n===n && d.ty==='FV');
const factures = () => DB.docs.filter(d=>d.ty==='FV' && ((+d.rr||0)>0 || RL.fac[d.n]));
const cliNom = tc => (CLIENTS().find(c=>c.c===tc)||{}).n || (DB.docs.find(d=>d.tc===tc)||{}).t || tc;
const cli = tc => RL.cli[tc] || (RL.cli[tc] = Object.assign({mail:'', com:'', cat:'', litige:false, bloque:false, wf:''}, CLIDEF[tc]||{}));
const st = n => RL.fac[n] || (RL.fac[n] = {niv:-1, done:{}});
const echu = d => dif(T(), iso(d.ec||d.d));
const commerciaux = () => (X.col||[]).filter(c=>(c.f||'').includes('Commercial')).map(c=>c.n);
const visible = tc => !limite() || (!!tc && cli(tc).com===user());
const impaye = tc => sum(DB.docs.filter(d=>d.ty==='FV' && d.tc===tc && (+d.rr||0)>0 && echu(d)>0), d=>d.rr);
const recRes = n => ((X.rec||[]).find(r=>r.fa===n)||{}).res || '';
const off = e => e.trig==='avant' ? -e.j : +e.j;
const etapes = wf => wf.et.slice().sort((a,b)=>a.ordre-b.ordre);
const modN = id => RL.mod.find(m=>m.id===id) || RL.mod[0];
const ouvre = j => { if(!RL.p.ouvres) return j; const w=new Date(j+'T00:00:00Z').getUTCDay(); return w===6?add(j,2):w===0?add(j,1):j; };
const wfDe = (c,d) => { const A=RL.wf.filter(w=>w.actif), has=(v,x)=>v&&String(v).split('|').includes(x);
  return A.find(w=>has(w.aff.cli,d.tc)) || (c.wf&&A.find(w=>w.id===c.wf)) || A.find(w=>has(w.aff.cat,c.cat)) || A.find(w=>has(w.aff.soc,DB.societe)) || A.find(w=>w.def) || null; };
const EN_COURS = ['Planifiée','En attente de validation','Échec d\'envoi'];
/* relances en cours d'une facture (les relevés d'échéances, simples informations, n'en font pas partie) */
const pend = n => RL.q.filter(q=>!q.rel && q.fa.includes(n) && EN_COURS.includes(q.st));
const engDe = n => RL.eng.find(e=>e.st==='En attente' && e.fa.includes(n));
/* étape suivante d'une facture pour une relance manuelle (une tâche ou un appel devient un e-mail) */
const etapeManuelle = (d) => { const wf=wfDe(cli(d.tc),d)||RL.wf[0], E=etapes(wf), s=st(d.n), e=E.find(x=>x.ordre>Math.max(0,s.niv))||E[E.length-1];
  return {wf:wf, e:Object.assign({}, e, {auto:true}, e.canal==='Tâche'||e.canal==='Appel'?{canal:'E-mail', dest:'Client'}:{})}; };

function hist(o){ RL.h.unshift(Object.assign({id:'H'+(++RL.seq), h:fr(T())+' '+hm(), j:T(), niv:'', canal:'', dest:'', mod:'', orig:'Moteur automatique', res:'', mt:0, com:'', eng:''}, o)); }
function notif(to, msg, tc){ RL.nt.unshift({id:'N'+(++RL.seq), h:fr(T())+' '+hm(), to:to||RL.p.rf, msg:msg, tc:tc||'', lu:false}); }
function annuler(n, motif){ pend(n).forEach(q=>{ q.fa=q.fa.filter(x=>x!==n); if(!q.fa.length){ q.st='Annulée'; q.exc=motif; } }); }

/* ── Engagements : contrôle à la date prévue ── */
function controlerEngagements(){
  RL.eng.filter(e=>e.st==='En attente').forEach(e=>{
    const docs=e.fa.map(docN).filter(Boolean), paye=sum(docs,d=>(e.rr0[d.n]||0)-(+d.rr||0)), solde=docs.every(d=>!(+d.rr>0));
    if(solde || paye>=e.mt){ e.st='Respecté'; hist({tc:e.tc, cl:cliNom(e.tc), fa:e.fa, type:'Engagement respecté', res:'Clôturée', mt:paye, eng:e.id}); return; }
    if(e.prev>=T()) return;
    const c=cli(e.tc);
    e.st = paye>0 ? 'Partiellement respecté' : 'Non respecté';
    hist({tc:e.tc, cl:cliNom(e.tc), fa:e.fa, type:'Engagement '+e.st.toLowerCase(), res:'Workflow repris', mt:paye, eng:e.id, com:paye>0?'Réglé '+F(paye)+' Ar sur '+F(e.mt)+' Ar':'Aucun règlement reçu au '+fr(e.prev)});
    notif(c.com||RL.p.rf, 'Engagement '+e.id+' '+e.st.toLowerCase()+' · '+cliNom(e.tc)+' · reprise des relances', e.tc);
    notif(RL.p.rf, 'Engagement '+e.id+' '+e.st.toLowerCase()+' · '+cliNom(e.tc), e.tc);
    e.fa.forEach(n=>{ const d=docN(n); if(d && +d.rr>0) st(n).engKo=e.id; }); }); }

/* ── Mise en file d'une relance (unique par étape et par facture) ── */
function enfiler(d, c, wf, e, o){ o=o||{}; const s=st(d.n), key=o.key||(wf.id+'|'+e.id), prog=ouvre(o.prog||T());
  if(s.done[key]) return null;
  const canalMail=e.canal==='E-mail'||e.canal==='E-mail + SMS', destClient=e.dest==='Client';
  let stt = e.auto && e.canal!=='Tâche' && e.canal!=='Appel' ? 'Planifiée' : 'En attente de validation', exc='';
  if(o.valider) stt='En attente de validation';
  if(e.canal==='Tâche'){ exc='Escalade : tâche de suivi à valider ('+(e.resp||'Responsable financier')+')'; notif(e.resp==='Commercial'?c.com:RL.p.rf, 'Tâche de suivi · '+e.n+' · '+d.n+' · '+cliNom(d.tc), d.tc); }
  if(e.canal==='Appel') exc='Appel à passer par '+(e.resp==='Commercial'?(c.com||'le commercial'):(e.resp||'le recouvrement'));
  if(c.bloque){ stt='En attente de validation'; exc='Client bloqué : validation manuelle requise'; }
  if(canalMail && destClient && !c.mail){ stt='En attente de validation'; exc='Client sans adresse e-mail'; notif(c.com||RL.p.rf, 'Client sans adresse e-mail : '+cliNom(d.tc)+' · relance '+d.n+' à traiter', d.tc); }
  const dest = destClient ? (c.mail||'—') : e.dest==='Commercial' ? (c.com||'—') : RL.p.rf;
  const cc = [e.cc==='Commercial'?c.com:e.cc, RL.p.ccAuto].filter(Boolean).join(', ');
  const mod = o.mod || e.mod;
  if(RL.p.mode==='client' && !o.seul){ const q=RL.q.find(x=>x.tc===d.tc && x.niv===e.ordre && x.prog===prog && x.st===stt && x.mod===mod);
    if(q){ if(!q.fa.includes(d.n)) q.fa.push(d.n); s.done[key]=q.id; return q; } }
  const q={id:'RQ-'+String(++RL.seq).padStart(5,'0'), tc:d.tc, fa:[d.n], wf:wf.id, et:e.id, etn:e.n, niv:e.ordre, canal:e.canal, mod:mod, dest:dest, cc:cc,
    prog:prog, st:stt, exc:exc, tent:[], orig:o.orig||'Moteur automatique', cree:fr(T())+' '+hm(), echec:e.echec, perso:o.perso||null};
  RL.q.unshift(q); s.done[key]=q.id;
  if(e.notif && !o.orig) notif(e.notif==='Commercial'?(c.com||RL.p.rf):RL.p.rf, e.n+' · '+d.n+' · '+cliNom(d.tc)+' ('+F(d.rr)+' Ar)', d.tc);
  hist({tc:d.tc, cl:cliNom(d.tc), fa:[d.n], niv:e.ordre, type:'Planification · '+e.n, canal:e.canal, dest:dest, mod:mod, orig:q.orig, res:stt, com:exc, mt:d.rr});
  return q; }

/* ── Traitement d'une facture par le moteur ── */
function planifier(d){ const s=st(d.n), c=cli(d.tc), rr=+d.rr||0; s.exc='';
  if(d.el==='Annulé'||d.el==='Annulée'){ if(s.st!=='Exclue') annuler(d.n,'Facture annulée'); s.st='Exclue'; s.exc='Facture annulée'; return; }
  if(rr<=0){ if(s.st!=='Clôturée'){ annuler(d.n,'Facture soldée'); hist({tc:d.tc, cl:cliNom(d.tc), fa:[d.n], type:'Arrêt des relances', res:'Clôturée', com:'Facture totalement réglée'}); } s.st='Clôturée'; s.next=''; return; }
  if(s.lastRr!=null && rr<s.lastRr){ hist({tc:d.tc, cl:cliNom(d.tc), fa:[d.n], type:'Encaissement constaté', res:'Encaissé', mt:s.lastRr-rr, com:'Règlement partiel : solde restant '+F(rr)+' Ar'}); s.partiel=true; }
  s.lastRr=rr;
  if(s.partiel) s.exc='Règlement partiel : relance du solde ('+F(rr)+' Ar)';
  if(s.excl){ if(s.excl.j && s.excl.j<T()) s.excl=null; else { annuler(d.n,'Exclue du workflow'); s.st='Exclue'; s.exc='Exclue du workflow'+(s.excl.j?' jusqu\'au '+fr(s.excl.j):'')+(s.excl.m?' · '+s.excl.m:''); return; } }
  const lit = s.litige || c.litige || /^Litige/.test(recRes(d.n));
  if(lit && RL.p.litige==='Suspendre'){ annuler(d.n,'Litige'); s.st='Suspendue'; s.exc=s.litige&&s.litige.m ? 'Litige : '+s.litige.m : /^Litige/.test(recRes(d.n)) ? recRes(d.n)+' (recouvrement)' : 'Litige client'; return; }
  const e0=engDe(d.n); if(e0){ annuler(d.n,'Engagement de règlement'); s.st='Suspendue'; s.exc='Engagement '+e0.id+' : règlement prévu le '+fr(e0.prev); return; }
  if(s.susp){ if(s.susp.j && s.susp.j<T()) s.susp=null; else { annuler(d.n,'Suspension manuelle'); s.st='Suspendue'; s.exc='Relances suspendues'+(s.susp.j?' jusqu\'au '+fr(s.susp.j):'')+(s.susp.m?' · '+s.susp.m:''); return; } }
  const wf=wfDe(c,d); if(!wf){ s.st='À relancer'; s.exc='Aucun workflow actif applicable'; return; }
  s.wf=wf.id; const due=iso(d.ec||d.d), delta=dif(T(),due), E=etapes(wf);
  const cand=E.filter(e=>off(e)<=delta && e.ordre>(s.nivMan!=null?s.nivMan:-1) && !s.done[wf.id+'|'+e.id]);
  if(s.engKo){ /* engagement non respecté : reprise immédiate avec le modèle dédié, les étapes échues sont absorbées */
    const e=E.find(x=>x.ordre>=Math.max(1,s.niv))||E[E.length-1], m=RL.mod.find(x=>/engagement/i.test(x.n));
    enfiler(d,c,wf,Object.assign({},e,{auto:true},e.canal==='Tâche'||e.canal==='Appel'?{canal:'E-mail',dest:'Client'}:{}),{key:'eng|'+s.engKo, mod:m?m.id:e.mod});
    cand.forEach(x=>{ s.done[wf.id+'|'+x.id]='reprise'; }); s.engKo=null; }
  else if(cand.length){ cand.slice(0,-1).forEach(e=>{ s.done[wf.id+'|'+e.id]='sautée'; }); enfiler(d,c,wf,cand[cand.length-1]); }
  const nx=E.find(e=>off(e)>delta && !s.done[wf.id+'|'+e.id]); s.next = nx ? ouvre(add(due,off(nx))) : '';
  const P=pend(d.n);
  s.st = P.length ? P[0].st : s.last && s.niv>=0 ? 'Relancée' : delta>=0 ? 'À relancer' : 'Non échue';
  if(P.length && P[0].exc && !s.exc) s.exc=P[0].exc; }

/* ── Envoi : simulation du service SMTP (aucun envoi réel) ── */
function vars(q){ const D=q.fa.map(docN).filter(Boolean), V={};
  V['#CLIENT#']=cliNom(q.tc); V['#CODE_CLIENT#']=q.tc; V['#FACTURE#']=D.map(d=>d.n).join(', '); V['#DATE_FACTURE#']=D.map(d=>d.d).join(', ');
  V['#DATE_ECHEANCE#']=D.map(d=>d.ec||d.d).join(', '); V['#MONTANT_FACTURE#']=F(sum(D,d=>d.ttc)); V['#MONTANT_RESTANT#']=F(sum(D,d=>d.rr));
  V['#RETARD_JOURS#']=String(Math.max(0,...D.map(echu))); V['#TOTAL_IMPAYE#']=F(impaye(q.tc)); V['#LIEN_PORTAIL_CLIENT#']='portail-client/index.html?client='+q.tc;
  V['#DATE_RELEVE#']=fr(T()); V['#TOTAL_DU#']=F(sum(DB.docs.filter(d=>d.ty==='FV'&&d.tc===q.tc&&+d.rr>0),d=>d.rr));
  V['#TABLEAU_ECHEANCES#']=D.map(d=>'• '+d.n+' du '+d.d+' · échéance '+(d.ec||d.d)+' · reste '+F(d.rr)+' Ar'+(echu(d)>0?' · en retard de '+echu(d)+' j':' · à échoir')).join('\n');
  return V; }

/* ── Relevés d'échéances périodiques ── */
const JSEM = ['','lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
const finMois = j => { const d=new Date(j.slice(0,7)+'-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth()+1); d.setUTCDate(0); return d.getUTCDate(); };
/* la date j tombe-t-elle sur la périodicité ? (jour du mois ramené au dernier jour pour les mois courts) */
const tombe = (pl,j) => { const dw=new Date(j+'T00:00:00Z').getUTCDay()||7, dd=+j.slice(8,10), mm=+j.slice(5,7), jr=Math.min(+pl.jour||1, finMois(j));
  return pl.per==='Hebdomadaire' ? dw===+pl.jour : pl.per==='Bimensuelle' ? dd===1||dd===15 : pl.per==='Mensuelle' ? dd===jr : mm%3===1 && dd===jr; };
const prochaine = (pl,apres) => { for(let i=1;i<=400;i++){ const j=add(apres,i); if(tombe(pl,j)) return ouvre(j); } return ''; };
const perLib = pl => pl.per==='Hebdomadaire' ? 'Chaque '+JSEM[+pl.jour] : pl.per==='Bimensuelle' ? 'Le 1er et le 15 du mois'
  : pl.per==='Mensuelle' ? 'Le '+pl.jour+' de chaque mois' : 'Le '+pl.jour+' de janvier, avril, juillet et octobre';
const clientsReleve = pl => { const has=(v,x)=>!v||String(v).split('|').includes(x), G={};
  DB.docs.filter(d=>d.ty==='FV' && +d.rr>0 && (pl.cont!=='echues'||echu(d)>0) && has(pl.cli,d.tc) && has(pl.cat,cli(d.tc).cat))
    .sort((a,b)=>iso(a.ec||a.d)<iso(b.ec||b.d)?-1:1).forEach(d=>(G[d.tc]=G[d.tc]||[]).push(d));
  return G; };
function envoyerReleves(pl, orig){ const G=clientsReleve(pl), L=Object.keys(G);
  L.forEach(tc=>{ const c=cli(tc);
    RL.q.unshift({id:'RQ-'+String(++RL.seq).padStart(5,'0'), tc:tc, fa:G[tc].map(d=>d.n), wf:'', et:'', etn:'Relevé d\'échéances · '+pl.n, niv:0, rel:pl.id, mr:pl.mr||'MR1', canal:'E-mail', mod:pl.mod||'M6',
      dest:c.mail||'—', cc:RL.p.ccAuto||'', prog:T(), st:c.mail?'Planifiée':'En attente de validation', exc:c.mail?'':'Client sans adresse e-mail', tent:[], orig:orig||'Moteur automatique', cree:fr(T())+' '+hm()});
    if(!c.mail) notif(c.com||RL.p.rf, 'Relevé d\'échéances non envoyé : '+cliNom(tc)+' n\'a pas d\'adresse e-mail', tc); });
  pl.last=T();
  hist({tc:'', cl:'—', fa:[], type:'Relevés d\'échéances · '+pl.n, orig:orig||'Moteur automatique', res:'Planifiée', com:L.length+' client(s) · '+(pl.cont==='echues'?'échéances échues':'toutes les échéances ouvertes')});
  return L.length; }
/* à l'échéance de la périodicité : un relevé par client concerné, puis calcul du prochain envoi (une période manquée n'envoie qu'une fois) */
function planifierReleves(){ (RL.rel||[]).forEach(pl=>{ if(!pl.actif) return; if(!pl.next) pl.next=prochaine(pl,add(T(),-1));
  if(pl.next && pl.next<=T()){ envoyerReleves(pl); pl.next=prochaine(pl,T()); } }); }

/* ── Document « Relevé d'échéances » (pièce jointe, aperçu, impression) ──
   Une ligne par échéance : échéancier de la facture (d.ech) s'il existe, sinon l'échéance unique de la facture. */
function lignesReleve(fa){ const L=[];
  fa.map(docN).filter(Boolean).forEach(d=>{ const E=Array.isArray(d.ech)&&d.ech.length ? d.ech : null;
    if(E) E.forEach(e=>{ const r=Math.max(0,(+e.m||0)-(+e.pay||0)); if(r>0) L.push({n:d.n, d:d.d, ref:d.ref||d.rel||'', ec:e.d, m:+e.m||0, r:r}); });
    else L.push({n:d.n, d:d.d, ref:d.ref||d.rel||'', ec:d.ec||d.d, m:+d.ttc||0, r:+d.rr||0}); });
  return L.sort((a,b)=>iso(a.ec)<iso(b.ec)?-1:iso(a.ec)>iso(b.ec)?1:a.n<b.n?-1:1); }
const mrelN = id => (RL.mrel||[]).find(x=>x.id===id) || (RL.mrel||[])[0] || MREL()[0];
function releveDoc(tc, fa, mr, obj){ const M=obj||mrelN(mr), L=lignesReleve(fa), t=(X.tx||{})[tc]||{}, E=RL.p.ent||{}, c0=(t.contacts||[])[0];
  const V=vars({fa:fa, tc:tc}), txt=x=>esc(remplir(x||'',V)), par=x=>txt(x).split('\n').filter(y=>y.trim()).map(y=>'<p>'+y+'</p>').join('');
  const ct=CLIENTS().find(c=>c.c===tc)||{}, j=T(), tot=sum(L,l=>l.r), ech=sum(L.filter(l=>dif(j,iso(l.ec))>0),l=>l.r);
  /* texte blanc sur une couleur foncée, foncé sur une couleur claire */
  const hx=/^#?[0-9a-f]{6}$/i.test(M.coul||'') ? M.coul.replace('#','') : 'a9adb2', lum=(parseInt(hx.slice(0,2),16)*299+parseInt(hx.slice(2,4),16)*587+parseInt(hx.slice(4,6),16)*114)/1000;
  const C=[['Facture N°',l=>esc(l.n)],['Date facture',l=>esc(l.d)]].concat(M.cRef?[['Référence facture',l=>esc(l.ref)]]:[])
    .concat([['Date échéance',(l,r)=>esc(l.ec)+(M.cRetard&&r>0?' <span class="rd-ret">'+r+' j</span>':'')]]).concat(M.cMontant?[['Montant',l=>F(l.m),1]]:[]).concat([['Reste à payer',l=>F(l.r),1]]);
  return '<div class="rlc-doc" style="--rdc:#'+hx+';--rdt:'+(lum<140?'#fff':'#1f2328')+'">'
    +'<div class="rd-top"><div class="rd-emet"><b>'+esc(DB.societe)+'</b><div>'+esc(E.adr||'')+'</div><div>'+esc(E.ville||'')+'</div>'+(E.tel?'<div>Tél. '+esc(E.tel)+'</div>':'')+'</div>'
    +'<div class="rd-dest"><b>'+esc(cliNom(tc))+'</b>'+(c0?'<div>'+esc(c0.nom)+'</div>':'')+'<div>'+esc(t.adresse||'')+'</div><div>'+esc(t.region||'')+'</div><div>'+esc(t.pays||'Madagascar')+'</div></div></div>'
    +(M.ids?'<div class="rd-ids"><div class="rd-pill"><span>Code client</span><b>'+esc(tc)+'</b></div><div class="rd-pill"><span>NIF client</span><b>'+esc(t.nif||'—')+'</b></div>'
      +'<div class="rd-pill"><span>Téléphone</span><b>'+esc(ct.tel||t.tel||'—')+'</b></div></div>':'<div style="height:18px"></div>')
    +'<div class="rd-titre"><h2>'+txt(M.titre||'Relevé d\'échéances')+'</h2><span>'+esc((E.ville||'').replace(/^\d+\s*/,''))+', le '+fr(j)+'</span></div>'
    +par(M.intro)
    +'<table class="rd-tab"><thead><tr>'+C.map(c=>'<th'+(c[2]?' class="r"':'')+'>'+c[0]+'</th>').join('')+'</tr></thead><tbody>'
    +(L.length?L.map(l=>{ const r=dif(j,iso(l.ec)); return '<tr'+(r>0?' class="ech"':'')+'>'+C.map(c=>'<td'+(c[2]?' class="r"':'')+(c[0]==='Date échéance'?' data-ec="1"':'')+'>'+c[1](l,r)+'</td>').join('')+'</tr>'; }).join('')
      :'<tr><td colspan="'+C.length+'" style="text-align:center;padding:14px">Aucune échéance restant due</td></tr>')
    +'</tbody></table>'
    +'<div class="rd-tot"><div class="rd-sub">'+(M.sousTot?'dont échu : <b>'+F(ech)+' Ar</b> · à échoir : <b>'+F(tot-ech)+' Ar</b>':'')+'</div><div class="rd-totb"><span>'+txt(M.totLib||'TOTAL')+'</span><b>'+F(tot)+' Ar</b></div></div>'
    +(M.cloture?'<div style="margin-top:18px">'+par(M.cloture)+'</div>':'')+(M.sig?'<p style="margin-top:14px">'+txt(M.sig)+'</p>':'')
    +'<div class="rd-pied">'+(M.pied?'<span>'+txt(M.pied)+'</span>':'')+'<span>Tél. '+esc(E.tel||'—')+'</span><span>'+esc(RL.p.exp||'')+'</span>'+(E.nif?'<span>NIF '+esc(E.nif)+'</span>':'')+(E.stat?'<span>STAT '+esc(E.stat)+'</span>':'')+'<span>Page 1</span></div></div>'; }
(()=>{ if(document.getElementById('rlc-doc-css')) return; const s=document.createElement('style'); s.id='rlc-doc-css';
  s.textContent='.rlc-doc{background:#fff;color:#1f2328;font-size:12px;line-height:1.45;padding:30px 34px;border:1px solid var(--line,#e3e6ea);border-radius:6px;max-width:820px;margin:0 auto}'
   +'.rlc-doc p{margin:4px 0}.rd-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start}.rd-emet b{font-size:13px}'
   +'.rd-dest{background:#e4e6e9;border-radius:10px;padding:14px 18px;min-width:280px}.rd-dest b{display:block;font-size:13px;margin-bottom:4px}'
   +'.rd-ids{display:flex;gap:10px;margin:14px 0 20px}.rd-pill{display:flex;flex-direction:column;min-width:150px}.rd-pill span{background:var(--rdc,#9aa0a6);color:var(--rdt,#fff);font-weight:700;font-size:10.5px;padding:4px 10px;border-radius:8px 8px 0 0}'
   +'.rd-pill b{background:#e4e6e9;padding:4px 10px;border-radius:0 0 8px 8px;font-weight:500}'
   +'.rd-titre{display:flex;align-items:baseline;gap:30px;margin:8px 0 10px}.rd-titre h2{font-size:28px;font-weight:400;margin:0;letter-spacing:-.3px}.rd-titre span{font-size:11.5px}'
   +'.rd-tab{width:100%;border-collapse:separate;border-spacing:0 2px;margin-top:14px;font-size:11.5px}'
   +'.rd-tab th{background:var(--rdc,#a9adb2);color:var(--rdt,#1f2328);text-align:left;font-weight:700;text-transform:none;letter-spacing:0;font-size:11.5px;padding:5px 8px;border-left:3px solid #fff}.rd-tab th:first-child{border-radius:8px 0 0 8px;border-left:0}.rd-tab th:last-child{border-radius:0 8px 8px 0}'
   +'.rd-tab th.r,.rd-tab td.r{text-align:right}.rd-tab td{padding:2px 8px;background:#eceef0;font-variant-numeric:tabular-nums}.rd-tab tbody tr:nth-child(even) td{background:#f6f7f8}'
   +'.rd-tab tr.ech td[data-ec]{color:#b42318;font-weight:600}.rd-ret{font-size:10px;font-weight:600;color:#b42318;margin-left:4px}'
   +'.rd-tot{display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:12px}.rd-sub{font-size:11px;color:#555}'
   +'.rd-totb{display:flex;gap:40px;background:var(--rdc,#a9adb2);color:var(--rdt,#1f2328);border-radius:8px;padding:6px 12px;font-weight:600}.rd-totb b{font-size:13px}'
   +'.rd-pied{display:flex;flex-wrap:wrap;gap:6px 24px;border-top:1px solid #d0d4d9;margin-top:26px;padding-top:8px;font-size:10.5px;color:#555}.rd-pied span:last-child{margin-left:auto}';
  document.head.appendChild(s); })();
const remplir = (s,V) => String(s||'').replace(/#[A-Z_]+#/g, m=>V[m]!=null?V[m]:m);
function message(q){ const m=modN(q.mod), V=vars(q), p=q.perso||{};
  return {obj:remplir(p.obj||m.obj,V), txt:remplir(p.txt||m.txt,V)+'\n\n'+RL.p.sig, pj:[q.rel?'Relevé d\'échéances '+q.tc+' au '+fr(T())+' (PDF)':'', m.jf?'Facture(s) '+V['#FACTURE#']+' (PDF)':'', m.jr&&!q.rel?'Relevé de compte '+q.tc+' (PDF)':''].filter(Boolean)}; }
function envoyer(q){ const h=fr(T())+' '+hm();
  const D=q.fa.map(docN).filter(d=>d && +d.rr>0);
  if(!D.length){ q.st='Annulée'; q.exc='Factures soldées avant l\'envoi'; return false; }
  q.fa=D.map(d=>d.n);
  if(RL.p.panne){ const n=q.tent.length+1; q.tent.push({h:h, res:'Échec', err:'Serveur SMTP indisponible (connexion refusée)'});
    if(n>=RL.p.tent){ q.st='Échec d\'envoi'; q.retryAt=null; q.exc='Échec définitif après '+n+' tentative(s)';
      notif(RL.p.rf, 'Envoi '+q.id+' en échec définitif · '+cliNom(q.tc)+' · '+(q.echec==='Validation manuelle'?'validation manuelle requise':'à traiter'), q.tc); }
    else { q.st='Échec d\'envoi'; q.retryAt=Date.now()+RL.p.delai*60000; q.exc='Nouvelle tentative '+(n+1)+'/'+RL.p.tent+' prévue à '+new Date(q.retryAt).toTimeString().slice(0,5); }
    hist({tc:q.tc, cl:cliNom(q.tc), fa:q.fa, niv:q.niv, type:'Tentative d\'envoi '+n, canal:q.canal, dest:q.dest, mod:q.mod, orig:q.orig, res:'Échec d\'envoi', com:'Serveur SMTP indisponible', mt:sum(D,d=>d.rr)});
    return false; }
  const M=message(q); q.tent.push({h:h, res:'Envoi simulé', err:''}); q.st='Envoi simulé'; q.exc=''; q.retryAt=null; q.msg=M; q.envoye=h;
  if(!q.rel) q.fa.forEach(n=>{ const s=st(n); s.niv=Math.max(s.niv,q.niv); s.last=T(); });
  hist({tc:q.tc, cl:cliNom(q.tc), fa:q.fa, niv:q.rel?'':q.niv, type:q.rel?'Relevé d\'échéances ('+q.fa.length+' facture(s))':q.fa.length>1?'Relance globale ('+q.fa.length+' factures)':'Relance individuelle', canal:q.canal, dest:q.dest+(q.cc?' · cc '+q.cc:''),
    mod:q.mod, orig:q.orig, res:'Envoi simulé', mt:sum(D,d=>d.rr), com:M.obj, q:q.id});
  return true; }
function traiterFile(force){ let n=0, k=0; const heure = force || hm()>=RL.p.heure;
  RL.q.forEach(q=>{ if(q.st==='Planifiée' && (q.prog<T() || (q.prog===T() && heure))){ envoyer(q)?n++:k++; }
    else if(q.st==='Échec d\'envoi' && q.retryAt && (force||Date.now()>=q.retryAt)){ envoyer(q)?n++:k++; } });
  return {env:n, ech:k}; }

/* ── Moteur ── */
function run(force){ controlerEngagements(); factures().forEach(planifier); planifierReleves(); const r=traiterFile(force);
  factures().forEach(d=>{ const s=RL.fac[d.n]; if(s && EN_COURS.includes(s.st) && !pend(d.n).length) planifier(d); });
  RL.p.lastRun=fr(T())+' '+hm(); save(); return r; }
W.RLS = {run:run, etat:()=>RL, message:message, vars:vars};

/* ── Planificateur (maquette) : fréquence et heure du paramétrage ── */
let derniere='';
setInterval(()=>{ const f=RL.p.freq, cle = f==='Quotidienne' ? T() : f==='Toutes les heures' ? T()+hm().slice(0,2) : T()+hm();
  if(cle===derniere || (f==='Quotidienne' && hm()<RL.p.heure)) return; derniere=cle; run(); if(location.hash.indexOf('#'+R)===0 && !document.querySelector('#overlay .mod')) render(); }, 60000);

/* ══ Actions ══ */
const sel = () => (RL.sel=RL.sel||[]);
W.rlcRun = () => { const r=run(true); render(); toast('Moteur de relance exécuté', r.env+' envoi(s) simulé(s)'+(r.ech?' · '+r.ech+' échec(s)':'')+' · date '+fr(T()), r.ech?'warn':'ok'); };
W.rlcJour = n => { if(DATE_SYS.reel) return toast('Date réelle active','Le moteur suit la date du PC (Paramétrage › Validité)','warn'); RL.p.jour=add(T(),n); const r=run(true); render(); toast('Date simulée : '+fr(T()), r.env+' envoi(s) simulé(s)'+(r.ech?' · '+r.ech+' échec(s)':''), 'ok'); };
W.rlcF = (k,v) => { RL.f[k]=v; save(); render(); };
W.rlcSel = (n,on) => { const L=sel(), i=L.indexOf(n); if(on&&i<0) L.push(n); if(!on&&i>=0) L.splice(i,1); render(); };
W.rlcSelTout = on => { RL.sel = on ? lignesSuivi().filter(l=>+l.d.rr>0).map(l=>l.d.n) : []; render(); };
/* Relance immédiate : une par facture (individuelle) ou une par client (globale, toutes ses factures échues) */
W.rlcEnvoyer = (liste, global) => { if(!peut('envoyer')) return refus('envoi des relances');
  const L=(liste||sel()).map(docN).filter(d=>d && +d.rr>0); if(!L.length) return toast('Aucune facture','Sélectionnez au moins une facture due','err');
  const groupes = {}; L.forEach(d=>{ const k=global?d.tc:d.n; (groupes[k]=groupes[k]||[]).push(d); });
  if(global) Object.keys(groupes).forEach(tc=>DB.docs.filter(d=>d.ty==='FV'&&d.tc===tc&&+d.rr>0&&echu(d)>0).forEach(d=>{ if(!groupes[tc].includes(d)) groupes[tc].push(d); }));
  let ok=0, att=0;
  Object.values(groupes).forEach(D=>{ const d=D[0], c=cli(d.tc), x=etapeManuelle(d);
    /* les e-mails en attente sont remplacés ; une tâche d'escalade ou un appel reste à traiter */
    D.forEach(y=>pend(y.n).filter(q=>q.canal!=='Tâche'&&q.canal!=='Appel').forEach(q=>{ q.fa=q.fa.filter(x=>x!==y.n); if(!q.fa.length){ q.st='Annulée'; q.exc='Remplacée par une relance manuelle'; } }));
    const q=enfiler(d,c,x.wf,x.e,{key:'man|'+(++RL.seq), orig:user(), seul:true});
    if(!q) return; D.slice(1).forEach(y=>{ q.fa.push(y.n); st(y.n).done['man|'+RL.seq]=q.id; });
    if(q.st==='Planifiée'){ envoyer(q)?ok++:att++; } else att++; });
  RL.sel=[]; run(); render();
  toast(global?'Relance globale par client':'Relance individuelle', ok+' envoi(s) simulé(s)'+(att?' · '+att+' en attente (validation ou échec)':''), att?'warn':'ok'); };
W.rlcAction = (n,a) => { const d=docN(n); if(!d||!a) return; const s=st(n);
  const A = {
    client:()=>W.txApercu?txApercu(d.tc):go('/tiers/clients'), facture:()=>go('/document/'+n),
    regler:()=>W.rgDepuisFacture?rgDepuisFacture(n):toast('Saisie des règlements indisponible','','err'),
    envoyer:()=>rlcEnvoyer([n],false), global:()=>rlcEnvoyer([n],true),
    preparer:()=>peut('envoyer')?modal('rlc-prep',n):refus('envoi des relances'), programmer:()=>peut('envoyer')?modal('rlc-prog',n):refus('envoi des relances'),
    suspendre:()=>peut('exception')?modal('rlc-susp',n+'|susp'):refus('gestion des exceptions'), exclure:()=>peut('exception')?modal('rlc-susp',n+'|excl'):refus('gestion des exceptions'),
    litige:()=>peut('exception')?modal('rlc-susp',n+'|litige'):refus('gestion des exceptions'),
    reprendre:()=>{ if(!peut('exception')) return refus('gestion des exceptions'); s.susp=null; s.excl=null; s.litige=null; hist({tc:d.tc, cl:cliNom(d.tc), fa:[n], type:'Reprise des relances', orig:user(), res:'Workflow repris'}); run(); render(); toast('Relances reprises', n,'ok'); },
    niveau:()=>peut('exception')?modal('rlc-niv',n):refus('gestion des exceptions'), engagement:()=>peut('eng')?modal('rlc-eng',d.tc+'|'+n):refus('engagements'),
    historique:()=>modal('rlc-hfac',n) };
  (A[a]||(()=>{}))(); };
xmodal('rlc-prep', n => { const d=docN(n), c=cli(d.tc), x=etapeManuelle(d), m=modN(x.e.mod), V=vars({fa:[n], tc:d.tc});
  return {s:'l', t:'Préparer une relance · '+n+' · '+esc(d.t), b:xnote('La relance est placée dans la file « En attente de validation » : elle part après validation (Historique › File d\'envoi). La signature est ajoutée à l\'envoi.','i')
    +'<div class="frow fr3"><div class="f"><label>Modèle</label><select data-k="pm">'+RL.mod.map(y=>'<option value="'+y.id+'"'+(y.id===m.id?' selected':'')+'>'+esc(y.n)+'</option>').join('')+'</select></div>'
    +fld('Destinataire',esc(c.mail||'— aucune adresse —'),{ro:1})+fld('Niveau','Niveau '+x.e.ordre+' · '+esc(x.e.n),{ro:1})+'</div>'
    +'<div class="f"><label>Objet</label><input data-k="po" value="'+esc(remplir(m.obj,V))+'"></div><div class="f" style="margin-top:8px"><label>Message</label><textarea data-k="pt" rows="9">'+esc(remplir(m.txt,V))+'</textarea></div>',
    f:xpied(1,'rlcPrepOk('+qs(n)+')','Placer en attente de validation')}; });
W.rlcPrepOk = n => { const d=docN(n), c=cli(d.tc), x=etapeManuelle(d);
  const q=enfiler(d,c,x.wf,x.e,{key:'prep|'+(++RL.seq), orig:user(), valider:true, seul:true, mod:g('pm'), perso:{obj:g('po'), txt:g('pt')}});
  save(); xfin(['Relance préparée', (q?q.id:'')+' · en attente de validation']); };
xmodal('rlc-prog', n => ({s:'m', t:'Programmer une relance · '+n, b:'<div class="frow fr2"><div class="f"><label>Date d\'envoi <span class="req">*</span></label><input type="date" data-k="pd" value="'+add(T(),1)+'" min="'+T()+'"></div>'
  +'<div class="f"><label>Heure</label><input type="time" data-k="ph" value="'+RL.p.heure+'" disabled><span class="hint">Heure d\'exécution du moteur</span></div></div><span class="mini">Un jour non ouvré est reporté au jour ouvré suivant si le paramétrage le prévoit.</span>',
  f:xpied(1,'rlcProgOk('+qs(n)+')','Programmer')}));
W.rlcProgOk = n => { const j=g('pd'); if(!j||j<T()) return toast('Date invalide','La date d\'envoi ne peut pas précéder le '+fr(T()),'err');
  const d=docN(n), c=cli(d.tc), x=etapeManuelle(d);
  const q=enfiler(d,c,x.wf,x.e,{key:'prog|'+(++RL.seq), orig:user(), seul:true, prog:j}); save(); xfin(['Relance programmée', q?q.id+' · '+fr(q.prog)+' à '+RL.p.heure:'']); };
xmodal('rlc-susp', a => { const [n,k]=a.split('|'), lb={susp:'Suspendre les relances',excl:'Exclure temporairement du workflow',litige:'Mettre la facture en litige'}[k];
  return {s:'m', t:lb+' · '+n, b:(k==='litige'?xnote('Règle de litige du paramétrage : <b>'+esc(RL.p.litige)+'</b>. Une notification de mise en litige est préparée pour le client.','i'):'')
    +'<div class="frow fr2">'+(k==='litige'?'':'<div class="f"><label>Jusqu\'au</label><input type="date" data-k="sj" min="'+T()+'"><span class="hint">Vide = jusqu\'à reprise manuelle</span></div>')
    +'<div class="f"><label>Motif <span class="req">*</span></label><input data-k="sm" placeholder="'+(k==='litige'?'Produit non conforme, quantité contestée…':'Accord commercial, attente avoir…')+'"></div></div>',
    f:xpied(1,'rlcSuspOk('+qs(a)+')','Confirmer')}; });
W.rlcSuspOk = a => { const [n,k]=a.split('|'), m=g('sm'); if(!m) return toast('Motif obligatoire','Indiquez le motif','err'); const d=docN(n), s=st(n), c=cli(d.tc);
  s[k]={j:g('sj')||'', m:m};
  if(k==='litige' && c.mail){ const m5=RL.mod.find(x=>/litige/i.test(x.n)), wf=wfDe(c,d)||RL.wf[0];
    if(m5) RL.q.unshift({id:'RQ-'+String(++RL.seq).padStart(5,'0'), tc:d.tc, fa:[n], wf:wf.id, et:'', etn:'Notification de litige', niv:0, canal:'E-mail', mod:m5.id, dest:c.mail, cc:'', prog:T(), st:'En attente de validation', exc:'Notification de litige à valider', tent:[], orig:user(), cree:fr(T())+' '+hm()}); }
  hist({tc:d.tc, cl:cliNom(d.tc), fa:[n], type:{susp:'Suspension des relances',excl:'Exclusion du workflow',litige:'Mise en litige'}[k], orig:user(), res:'Suspendue', com:m+(s[k].j?' · jusqu\'au '+fr(s[k].j):'')});
  run(); xfin(['Facture '+n, {susp:'relances suspendues',excl:'exclue du workflow',litige:'mise en litige'}[k]]); };
xmodal('rlc-niv', n => { const d=docN(n), wf=wfDe(cli(d.tc),d)||RL.wf[0], s=st(n);
  return {s:'m', t:'Modifier le niveau de relance · '+n, b:'<div class="f"><label>Niveau atteint</label><select data-k="nv"><option value="-1">Aucune relance</option>'
    +etapes(wf).map(e=>'<option value="'+e.ordre+'"'+(s.niv===e.ordre?' selected':'')+'>Niveau '+e.ordre+' · '+esc(e.n)+'</option>').join('')+'</select><span class="hint">Le workflow reprend à l\'étape suivante.</span></div>',
    f:xpied(1,'rlcNivOk('+qs(n)+')','Enregistrer')}; });
W.rlcNivOk = n => { const d=docN(n), wf=wfDe(cli(d.tc),d)||RL.wf[0], s=st(n), v=+g('nv');
  etapes(wf).forEach(e=>{ const k=wf.id+'|'+e.id; if(e.ordre<=v){ if(!s.done[k]) s.done[k]='manuel'; } else if(s.done[k]==='manuel'||s.done[k]==='sautée') delete s.done[k]; });
  s.niv=v; s.nivMan=v; hist({tc:d.tc, cl:cliNom(d.tc), fa:[n], niv:v, type:'Changement de niveau', orig:user(), res:'Niveau '+v}); run(); xfin(['Niveau modifié', n+' · niveau '+v]); };
xmodal('rlc-hfac', n => ({s:'l', t:'Historique · '+n, b:tabHist(RL.h.filter(h=>(h.fa||[]).includes(n)))}));

/* ── Engagements ── */
xmodal('rlc-eng', a => { const [tc0,n0]=String(a||'|').split('|'), C=[...new Set(factures().filter(d=>+d.rr>0&&visible(d.tc)).map(d=>d.tc))], tc=tc0||C[0]||'';
  const D=DB.docs.filter(d=>d.ty==='FV'&&d.tc===tc&&+d.rr>0), pre=n0?[n0]:D.filter(d=>echu(d)>0).map(d=>d.n);
  return {s:'m', t:'Enregistrer un engagement de règlement', b:xnote('Les relances des factures concernées sont <b>suspendues</b> jusqu\'à la date prévue, puis contrôlées automatiquement.','i')
    +'<div class="f"><label>Client <span class="req">*</span></label><select data-k="ec" onchange="modal(\'rlc-eng\',this.value+\'|\')">'+C.map(c=>'<option value="'+c+'"'+(c===tc?' selected':'')+'>'+esc(cliNom(c))+'</option>').join('')+'</select></div>'
    +'<div class="f" style="margin-top:8px"><label>Factures concernées <span class="req">*</span></label><div style="display:flex;flex-direction:column;gap:4px">'
    +D.map(d=>'<label class="perm"><input type="checkbox" data-fa="'+d.n+'" data-rr="'+d.rr+'"'+(pre.includes(d.n)?' checked':'')+' onchange="rlcEngMt()"> <span><span class="mono">'+d.n+'</span> · reste '+F(d.rr)+' Ar · échéance '+esc(d.ec||d.d)+'</span></label>').join('')+'</div></div>'
    +'<div class="frow fr3" style="margin-top:8px"><div class="f"><label>Date de l\'engagement</label><input type="date" data-k="ed" value="'+T()+'"></div>'
    +'<div class="f"><label>Règlement prévu le <span class="req">*</span></label><input type="date" data-k="ep" value="'+add(T(),7)+'" min="'+T()+'"></div>'
    +'<div class="f"><label>Montant attendu (Ar) <span class="req">*</span></label><input class="num" data-k="em" value="'+sum(D.filter(d=>pre.includes(d.n)),d=>d.rr)+'"></div></div>'
    +'<div class="frow fr2" style="margin-top:8px"><div class="f"><label>Responsable</label><select data-k="er">'+[...new Set([cli(tc).com,...commerciaux()].filter(Boolean))].map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>Commentaire</label><input data-k="eo" placeholder="Appel du client, accord sur l\'échéancier…"></div></div>',
    f:xpied(1,'rlcEngOk()','Enregistrer l\'engagement')}; });
W.rlcEngMt = () => { const t=[...document.querySelectorAll('#overlay [data-fa]:checked')].reduce((s,c)=>s+(+c.dataset.rr),0), e=document.querySelector('#overlay [data-k=em]'); if(e) e.value=t; };
W.rlcEngOk = () => { const fa=[...document.querySelectorAll('#overlay [data-fa]:checked')].map(c=>c.dataset.fa), tc=g('ec'), mt=xnum(g('em')), prev=g('ep');
  if(!fa.length) return toast('Factures obligatoires','Cochez au moins une facture','err');
  if(!prev||prev<T()) return toast('Date invalide','Le règlement prévu ne peut pas précéder le '+fr(T()),'err');
  if(!(mt>0)) return toast('Montant invalide','Le montant attendu doit être positif','err');
  const e=creerEngagement({tc:tc, fa:fa, d:g('ed')||T(), prev:prev, mt:mt, resp:g('er'), com:g('eo'), orig:user()});
  run(); xfin(['Engagement '+e.id+' enregistré','Relances suspendues jusqu\'au '+fr(prev)]); };
function creerEngagement(o){ const e=Object.assign({id:'ENG-'+String(++RL.seq).padStart(4,'0'), st:'En attente', rr0:{}}, o);
  e.fa.forEach(n=>{ const d=docN(n); e.rr0[n]=d?+d.rr||0:0; st(n).engKo=null; });
  RL.eng.unshift(e); hist({tc:e.tc, cl:cliNom(e.tc), fa:e.fa, type:'Engagement de règlement', orig:o.orig||user(), res:'Suspendue', mt:e.mt, eng:e.id, com:'Règlement prévu le '+fr(e.prev)+(e.com?' · '+e.com:'')}); return e; }
W.rlcEngSt = (id,v) => { if(!peut('eng')) return refus('engagements'); const e=RL.eng.find(x=>x.id===id); if(!e) return;
  if(!confirm('Passer l\'engagement '+id+' au statut « '+v+' » ? Les relances reprendront.')) return;
  e.st=v; hist({tc:e.tc, cl:cliNom(e.tc), fa:e.fa, type:'Engagement '+v.toLowerCase(), orig:user(), res:v, eng:e.id}); run(); render(); };

/* ── File d'envoi ── */
W.rlcQ = (id,a) => { const q=RL.q.find(x=>x.id===id); if(!q) return;
  if(a==='voir') return modal('rlc-msg',id);
  if(a==='valider'){ if(!peut('valider') && !(peut('envoyer') && !/bloqué|Escalade/.test(q.exc))) return refus('validation des relances sensibles');
    if(q.canal==='E-mail' && /sans adresse/.test(q.exc)){ const c=cli(q.tc); if(!c.mail) return toast('Adresse e-mail manquante','Renseignez l\'adresse de '+cliNom(q.tc)+' (Paramétrage › Fiches clients) ou traitez par appel','err'); q.dest=c.mail; }
    if(q.canal==='Tâche'||q.canal==='Appel'){ q.st='Clôturée'; q.exc=(q.canal==='Tâche'?'Tâche de suivi validée':'Appel effectué')+' par '+user(); q.valide=user();
      q.fa.forEach(n=>{ const s=st(n); s.niv=Math.max(s.niv,q.niv); s.last=T(); });
      hist({tc:q.tc, cl:cliNom(q.tc), fa:q.fa, niv:q.niv, type:q.canal==='Tâche'?'Escalade validée':'Appel de relance', canal:q.canal, orig:user(), res:'Clôturée', mod:q.mod}); }
    else { q.st='Planifiée'; q.prog=T(); q.valide=user(); envoyer(q); } }
  if(a==='retenter'){ if(!peut('envoyer')) return refus('envoi des relances'); q.tent=q.tent.slice(0, Math.max(0,RL.p.tent-1)); envoyer(q); }
  if(a==='annuler'){ if(!peut('envoyer')) return refus('envoi des relances'); if(!confirm('Annuler l\'envoi '+id+' ?')) return;
    q.st='Annulée'; q.exc='Annulée par '+user(); hist({tc:q.tc, cl:cliNom(q.tc), fa:q.fa, niv:q.niv, type:'Annulation d\'envoi', orig:user(), res:'Annulée'}); }
  run(); render(); };
xmodal('rlc-msg', id => { const q=RL.q.find(x=>x.id===id)||{}, M=q.msg||message(q);
  return {s:'l', t:'Relance '+esc(q.id)+' · '+esc(cliNom(q.tc)), b:'<div class="frow fr3">'+fld('À',esc(q.dest),{ro:1})+fld('Copie',esc(q.cc||'—'),{ro:1})+fld('Canal',esc(q.canal),{ro:1})+'</div>'
    +fld('Objet',esc(M.obj),{ro:1})+'<div class="card" style="white-space:pre-wrap;margin-top:8px;font-size:13px">'+esc(M.txt)+'</div>'
    +(M.pj&&M.pj.length?'<div class="mini" style="margin-top:6px">Pièces jointes : '+M.pj.map(esc).join(' · ')+'</div>':'')
    +(q.rel?'<h4 style="margin:14px 0 6px">Pièce jointe : relevé d\'échéances</h4>'+releveDoc(q.tc,q.fa,q.mr):'')
    +'<h4 style="margin:14px 0 6px">Tentatives</h4>'+xtable(['Date et heure','Résultat','Erreur'],(q.tent||[]).map(t=>[esc(t.h),xb(t.res,t.res==='Échec'?'d':'o'),esc(t.err||'—')]))
    +xnote('Mode simulation : aucun e-mail n\'a quitté la maquette.','w'),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'+(q.rel?'<div class="sp"><button class="b b-p" onclick="etsPrint()">Imprimer le relevé</button></div>':'')}; });

/* ══ Écrans ══ */
const STB = {'Non échue':'n','À relancer':'w','En attente de validation':'w','Planifiée':'i','Relancée':'o','Envoi simulé':'o','Échec d\'envoi':'d','Suspendue':'n','Clôturée':'o','Exclue':'n','Annulée':'n','Encaissé':'o'};
const badge = s => xb(s||'—', STB[s]||'n');
const retard = j => j<=0 ? '<span class="mini">'+(j===0?'échoit ce jour':'dans '+(-j)+' j')+'</span>' : '<b style="color:'+(j>30?'var(--danger)':j>7?'var(--warn)':'var(--info)')+'">'+j+' j de retard</b>';
const barreMoteur = () => '<div class="note note-'+(RL.p.panne?'w':'i')+'" style="margin-bottom:12px"><div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;width:100%">'
  +'<span>'+(DATE_SYS.reel?'Date du PC':'Date simulée')+' <b>'+fr(T())+'</b></span><span>Moteur : '+esc(RL.p.freq.toLowerCase())+' à '+esc(RL.p.heure)+' · dernière exécution '+esc(RL.p.lastRun||'—')+'</span>'
  +'<span>Envoi : <b>simulation</b>'+(RL.p.smtp.host?' (SMTP '+esc(RL.p.smtp.host)+' paramétré pour le futur service backend)':' (aucun serveur SMTP)')+'</span>'
  +(RL.p.panne?'<b style="color:var(--danger)">Panne SMTP simulée</b>':'')
  +'<span style="margin-left:auto;display:flex;gap:6px">'+xbtn('Exécuter le moteur','rlcRun()','s',1)+(DATE_SYS.reel?'':xbtn('Jour suivant ▸','rlcJour(1)','s',1))+'</span></div></div>';
const garde = () => xnote('Votre profil n\'a pas accès aux relances clients : droit « '+PRL.RELANCE_CONSULTATION+' » requis (Paramétrage › Profils et habilitations).','w');
const lecture = p => xnote('Consultation seule : droit « '+PRL[p]+' » requis (Paramétrage › Profils et habilitations).','w');

function lignesSuivi(){ const f=RL.f;
  return factures().filter(d=>visible(d.tc)).map(d=>({d:d, s:st(d.n), c:cli(d.tc), j:echu(d)})).filter(l=>
    (!f.cl||l.d.tc===f.cl) && (!f.com||l.c.com===f.com) && (f.niv==null||f.niv===''||String(l.s.niv)===String(f.niv)) && (!f.st||l.s.st===f.st)
    && (!f.q||sansAccent(l.d.n+' '+l.d.t+' '+l.d.tc).toLowerCase().includes(sansAccent(f.q).toLowerCase()))
    && (f.vue==='tout' || +l.d.rr>0)).sort((a,b)=>b.j-a.j); }
function filtres(o){ const f=RL.f, cls=[...new Set(factures().filter(d=>visible(d.tc)).map(d=>d.tc))];
  return '<div class="filters" style="margin:0 0 12px">'
    +(o.soc?'<div class="f"><label>Société</label>'+xsel([['','Toutes']].concat(RL.p.socs.map(s=>[s,s])),f.soc||'','rlcF(\'soc\',this.value)','170px')+'</div>':'')
    +'<div class="f"><label>Client</label>'+xsel([['','Tous']].concat(cls.map(c=>[c,cliNom(c)])),f.cl||'','rlcF(\'cl\',this.value)','200px')+'</div>'
    +(limite()?'':'<div class="f"><label>Commercial</label>'+xsel([['','Tous']].concat(commerciaux().map(c=>[c,c])),f.com||'','rlcF(\'com\',this.value)','160px')+'</div>')
    +(o.per?'<div class="f"><label>Du</label><input type="date" value="'+(f.du||'2026-06-01')+'" onchange="rlcF(\'du\',this.value)"></div><div class="f"><label>Au</label><input type="date" value="'+(f.au||T())+'" onchange="rlcF(\'au\',this.value)"></div>':'')
    +'<div class="f"><label>Niveau</label>'+xsel([['','Tous'],['-1','Aucune relance'],['0','Niveau 0'],['1','Niveau 1'],['2','Niveau 2'],['3','Niveau 3'],['4','Niveau 4']],f.niv==null?'':f.niv,'rlcF(\'niv\',this.value)','140px')+'</div>'
    +(o.hist ? '<div class="f"><label>Résultat</label>'+xsel([['','Tous']].concat([...new Set(RL.h.map(h=>h.res).filter(Boolean))].map(r=>[r,r])),f.res||'','rlcF(\'res\',this.value)','170px')+'</div>'
        +'<div class="f"><label>Origine</label>'+xsel([['','Toutes'],['m','Moteur automatique'],['u','Utilisateur']],f.ori||'','rlcF(\'ori\',this.value)','160px')+'</div>'
      : '<div class="f"><label>Statut</label>'+xsel([['','Tous']].concat(Object.keys(STB).filter(s=>!['Annulée','Envoi simulé','Encaissé'].includes(s)).map(s=>[s,s])),f.st||'','rlcF(\'st\',this.value)','190px')+'</div>')
    +(o.q?'<div class="f"><label>Recherche</label><input value="'+esc(f.q||'')+'" placeholder="Facture, client…" onchange="rlcF(\'q\',this.value)" style="width:180px"></div>':'')
    +'<div class="f"><label>&nbsp;</label>'+xbtn('Réinitialiser','X.rlc.f={};render()','s')+'</div></div>'; }

/* ── Tableau de bord (présentation ERP SaaS) : composants graphiques SVG ── */
const FK = v => { const a=Math.abs(v); return a>=1e6 ? (v/1e6).toFixed(a>=1e7?0:1).replace('.',',')+' M' : a>=1e3 ? Math.round(v/1e3)+' k' : String(Math.round(v)); };
const ICO = {
  users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-1-1.6-1.7-2.8-1.7-1.7 0-3 1-3 2.3 0 3 6 1.6 6 4.6 0 1.3-1.3 2.4-3 2.4-1.3 0-2.5-.7-3-1.8M12 6v1.5M12 16.6V18"/>',
  send:'<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  hand:'<path d="M4 14h3l4 3h6a2 2 0 0 0 0-4h-4"/><path d="M7 14V9l5-3 6 4"/><path d="M2 12h2v8H2z"/>',
  alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="M12 8v4M12 15h.01"/>',
  doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'};
const ico = (k,c) => '<span class="rdb-ic" style="--c:'+c+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICO[k]+'</svg></span>';
function spark(v,c){ const Wd=120, Hd=34, m=Math.max(1,...v), n=v.length; if(n<2) return '';
  const p=v.map((x,i)=>[(i/(n-1))*Wd, Hd-3-(x/m)*(Hd-8)]), d=p.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' ');
  return '<svg class="rdb-spark" viewBox="0 0 '+Wd+' '+Hd+'" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+' L'+Wd+' '+Hd+' L0 '+Hd+'Z" fill="'+c+'" opacity=".12"/><path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>'; }
function courbes(cats, S){ const Wd=1000, Hd=360, pl=52, pb=28, pt=12, m=Math.max(1,...S.flatMap(s=>s.v)), pas=Math.pow(10,Math.floor(Math.log10(m/4))), top=Math.ceil(m/4/pas)*pas*4, n=cats.length;
  const x=i=>pl+12+i*(Wd-pl-44)/Math.max(1,n-1), y=v=>pt+(Hd-pt-pb)*(1-v/top);
  const lisse = v => v.map((a,i)=>{ if(!i) return 'M'+x(0)+' '+y(a); const x0=x(i-1), x1=x(i), cx=(x0+x1)/2; return 'C'+cx+' '+y(v[i-1])+' '+cx+' '+y(a)+' '+x1+' '+y(a); }).join(' ');
  return '<svg viewBox="0 0 '+Wd+' '+Hd+'" class="rdb-chart" role="img" aria-label="'+esc(S.map(s=>s.l).join(' et ')+' par semaine')+'">'
   +[0,1,2,3,4].map(i=>{ const v=top*i/4; return '<line x1="'+pl+'" x2="'+(Wd-8)+'" y1="'+y(v)+'" y2="'+y(v)+'" class="g"/><text x="'+(pl-8)+'" y="'+(y(v)+3)+'" text-anchor="end">'+FK(v)+'</text>'; }).join('')
   +cats.map((c,i)=>'<text x="'+x(i)+'" y="'+(Hd-7)+'" text-anchor="middle">'+esc(c)+'</text>').join('')
   +S.map(s=>'<path d="'+lisse(s.v)+' L'+x(n-1)+' '+y(0)+' L'+x(0)+' '+y(0)+'Z" fill="'+s.c+'" opacity=".09"/><path d="'+lisse(s.v)+'" fill="none" stroke="'+s.c+'" stroke-width="2.4" stroke-linecap="round"/>'
     +s.v.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3.4" fill="#fff" stroke="'+s.c+'" stroke-width="2"><title>'+esc(s.l+' · semaine du '+cats[i]+' : '+F(v)+' Ar')+'</title></circle>').join('')).join('')+'</svg>'; }
function anneau(items, centre, sous){ const tot=items.reduce((s,i)=>s+i.v,0)||1, Rr=58, C=2*Math.PI*Rr; let o=0;
  return '<div class="rdb-donut"><svg viewBox="0 0 160 160" role="img" aria-label="'+esc(items.map(i=>i.l+' '+i.v).join(', '))+'"><circle cx="80" cy="80" r="'+Rr+'" fill="none" stroke="var(--neutral-100)" stroke-width="16"/>'
   +items.filter(i=>i.v).map(i=>{ const l=i.v/tot*C, s='<circle cx="80" cy="80" r="'+Rr+'" fill="none" stroke="'+i.c+'" stroke-width="16" stroke-dasharray="'+Math.max(0,l-2).toFixed(2)+' '+(C-l+2).toFixed(2)+'" stroke-dashoffset="'+(-o).toFixed(2)+'" transform="rotate(-90 80 80)"><title>'+esc(i.l+' : '+i.v)+'</title></circle>'; o+=l; return s; }).join('')
   +'<text x="80" y="80" text-anchor="middle" class="v">'+centre+'</text><text x="80" y="99" text-anchor="middle" class="s">'+esc(sous)+'</text></svg>'
   +'<div class="rdb-leg">'+items.map(i=>'<div><i style="background:'+i.c+'"></i><span>'+esc(i.l)+'</span><b>'+i.v+'</b></div>').join('')+'</div></div>'; }
const initiales = s => String(s).split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
(()=>{ if(document.getElementById('rdb-css')) return; const s=document.createElement('style'); s.id='rdb-css';
  s.textContent='.rdb{display:flex;flex-direction:column;gap:16px}'
   +'.rdb-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.rdb-r21{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:16px}.rdb-r11{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}'
   +'@media(max-width:1200px){.rdb-g4{grid-template-columns:repeat(2,minmax(0,1fr))}.rdb-r21,.rdb-r11{grid-template-columns:minmax(0,1fr)}}'
   +'.rdb-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:18px 20px;box-shadow:0 1px 2px rgba(36,40,48,.04),0 4px 14px rgba(36,40,48,.03);min-width:0}'
   +'.rdb-ch{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}.rdb-ch h3{margin:0;font-size:14.5px;font-weight:650;color:var(--ink)}.rdb-ch .sub{font-size:12px;color:var(--ink-3);margin-top:2px}'
   +'.rdb-ch .rdb-tot{text-align:right;font-size:12px;color:var(--ink-3)}.rdb-ch .rdb-tot b{display:block;font-size:18px;color:var(--ink);font-variant-numeric:tabular-nums}'
   +'.rdb-kpi{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px 18px 12px;display:flex;flex-direction:column;gap:8px;min-width:0;transition:box-shadow .15s,border-color .15s;box-shadow:0 1px 2px rgba(36,40,48,.04)}'
   +'.rdb-kpi[role=button]{cursor:pointer}.rdb-kpi[role=button]:hover,.rdb-kpi[role=button]:focus-visible{border-color:var(--neutral-300);box-shadow:0 6px 18px rgba(36,40,48,.08);outline:none}'
   +'.rdb-kh{display:flex;align-items:center;gap:10px}.rdb-kh .l{font-size:12.5px;color:var(--ink-3);font-weight:550}'
   +'.rdb-ic{width:34px;height:34px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;color:var(--c);background:color-mix(in srgb,var(--c) 11%,transparent);flex:0 0 34px}.rdb-ic svg{width:18px;height:18px}'
   +'.rdb-v{font-size:26px;font-weight:700;color:var(--ink);letter-spacing:-.4px;font-variant-numeric:tabular-nums;line-height:1.1}.rdb-v small{font-size:13px;font-weight:500;color:var(--ink-3)}'
   +'.rdb-kf{display:flex;justify-content:space-between;align-items:flex-end;gap:8px;min-height:34px}.rdb-kf .sub{font-size:12px;color:var(--ink-3);line-height:1.35}.rdb-spark{width:110px;height:34px;flex:0 0 110px}'
   +'.rdb-pill{display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-weight:650;padding:2px 8px;border-radius:999px;background:var(--neutral-100);color:var(--ink-2)}'
   +'.rdb-pill.up{background:#E7F4EE;color:var(--ok)}.rdb-pill.dn{background:#FBE9EE;color:var(--danger)}.rdb-pill.wa{background:#FDF1E3;color:var(--warn)}'
   +'.rdb-chart{width:100%;height:auto;display:block}.rdb-chart .g{stroke:var(--neutral-100)}.rdb-chart text{font-size:12px;fill:var(--ink-3)}'
   +'.rdb-legend{display:flex;gap:16px;font-size:12px;color:var(--ink-2)}.rdb-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}'
   +'.rdb-donut{display:flex;align-items:center;gap:18px}.rdb-donut svg{width:150px;height:150px;flex:0 0 150px}.rdb-donut .v{font-size:24px;font-weight:700;fill:var(--ink)}.rdb-donut .s{font-size:10.5px;fill:var(--ink-3)}'
   +'.rdb-leg{display:flex;flex-direction:column;gap:7px;flex:1;min-width:0}.rdb-leg div{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink-2)}.rdb-leg i{width:9px;height:9px;border-radius:50%;flex:0 0 9px}.rdb-leg span{flex:1}.rdb-leg b{font-variant-numeric:tabular-nums;color:var(--ink)}'
   +'.rdb-stack{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--neutral-100);gap:2px}.rdb-stack i{display:block;height:100%}'
   +'.rdb-age{display:grid;grid-template-columns:auto 1fr auto auto;gap:9px 14px;margin-top:16px;font-size:12.5px;align-items:center}.rdb-age .d{width:9px;height:9px;border-radius:50%}.rdb-age .m{font-weight:650;text-align:right;font-variant-numeric:tabular-nums;color:var(--ink)}.rdb-age .p{text-align:right;color:var(--ink-3);min-width:42px;font-variant-numeric:tabular-nums}'
   +'.rdb-list{display:flex;flex-direction:column}.rdb-li{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--neutral-100)}.rdb-li:first-child{border-top:0;padding-top:2px}'
   +'.rdb-av{width:34px;height:34px;border-radius:50%;background:var(--neutral-100);color:var(--ink-2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex:0 0 34px}'
   +'.rdb-li .t{flex:1;min-width:0}.rdb-li .t b{display:block;font-size:13px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rdb-li .t span{font-size:11.5px;color:var(--ink-3)}'
   +'.rdb-li .a{text-align:right;font-size:12px;color:var(--ink-3);white-space:nowrap}.rdb-li .a b{display:block;font-size:13.5px;color:var(--ink);font-variant-numeric:tabular-nums}'
   +'.rdb-tags{display:flex;gap:4px;flex-wrap:wrap;margin-top:3px}.rdb-tag{font-size:10.5px;font-weight:600;padding:1px 7px;border-radius:999px;background:#FBE9EE;color:var(--danger)}.rdb-tag.w{background:#FDF1E3;color:var(--warn)}.rdb-tag.n{background:var(--neutral-100);color:var(--ink-2)}'
   +'.rdb-perf{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:6px}.rdb-perf th{font-size:11px;font-weight:600;color:var(--ink-3);text-align:right;padding:6px 4px;border-bottom:1px solid var(--line)}.rdb-perf th:first-child,.rdb-perf td:first-child{text-align:left}'
   +'.rdb-perf td{padding:8px 4px;text-align:right;border-bottom:1px solid var(--neutral-100);font-variant-numeric:tabular-nums}.rdb-bar{height:6px;border-radius:999px;background:var(--neutral-100);overflow:hidden;min-width:70px}.rdb-bar i{display:block;height:100%;border-radius:999px}'
   +'.rdb-empty{font-size:12.5px;color:var(--ink-3);padding:18px 0;text-align:center}';
  document.head.appendChild(s); })();

xscr(R,'Relances clients · tableau de bord',['Tiers','Relances clients','Tableau de bord'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); run();
  const f=RL.f, du=f.du||'2026-06-01', au=f.au||T(), L=lignesSuivi(), ouv=L.filter(l=>+l.d.rr>0), ech=ouv.filter(l=>l.j>0);
  const H=RL.h.filter(h=>h.j>=du && h.j<=au && visible(h.tc) && (!f.cl||h.tc===f.cl) && (!f.com||cli(h.tc).com===f.com) && (f.niv==null||f.niv===''||h.niv===''||String(h.niv)===String(f.niv)));
  const envH=H.filter(h=>h.res==='Envoi simulé'&&!/^Relevé/.test(h.type)), encH=H.filter(h=>h.type==='Encaissement constaté'), Q=RL.q.filter(q=>!q.rel&&visible(q.tc)&&(!f.cl||q.tc===f.cl));
  const C1='var(--accent)', C2='var(--ok)', C3='#C9A227', C4='var(--warn)', C5='var(--danger)';
  const tr=[['Non échues',l=>l.j<=0,C2],['1 à 7 j',l=>l.j>=1&&l.j<=7,'#5B7BC8'],['8 à 15 j',l=>l.j>=8&&l.j<=15,C1],['16 à 30 j',l=>l.j>=16&&l.j<=30,C3],['31 à 60 j',l=>l.j>=31&&l.j<=60,C4],['> 60 j',l=>l.j>60,C5]];
  const risque=[...new Set(ouv.map(l=>l.d.tc))].map(tc=>{ const c=cli(tc), F_=ouv.filter(l=>l.d.tc===tc), m=Math.max(...F_.map(l=>l.j)), eng=RL.eng.some(e=>e.tc===tc&&/Non respecté|Partiellement/.test(e.st));
      return {tc:tc, c:c, m:m, du:sum(F_.filter(l=>l.j>0),l=>l.d.rr), tags:[m>30?['> 30 j de retard','']:null, c.litige?['Litige','w']:null, c.bloque?['Bloqué','n']:null, eng?['Promesse non tenue','']:null].filter(Boolean)}; })
    .filter(r=>r.tags.length).sort((a,b)=>b.du-a.du);
  const sem=[]; for(let i=7;i>=0;i--){ const a=add(au,-7*i-6), b=add(au,-7*i); sem.push({l:fr(a).slice(0,5), a:a, b:b}); }
  const sRel=sem.map(s=>sum(envH.filter(h=>h.j>=s.a&&h.j<=s.b),h=>h.mt)), sEnc=sem.map(s=>sum(encH.filter(h=>h.j>=s.a&&h.j<=s.b),h=>h.mt)), sNb=sem.map(s=>envH.filter(h=>h.j>=s.a&&h.j<=s.b).length);
  const mois=[...new Set(H.map(h=>h.j.slice(0,7)).concat([au.slice(0,7)]))].sort().slice(-4);
  const nomM=m=>['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'][+m.slice(5,7)-1]+' '+m.slice(0,4);
  const perf=mois.map(m=>{ const E=envH.filter(h=>h.j.slice(0,7)===m), Cc=encH.filter(h=>h.j.slice(0,7)===m), r=sum(E,h=>h.mt), c=sum(Cc,h=>h.mt); return {m:nomM(m), n:E.length, r:r, c:c, t:r?Math.round(c/r*100):0}; });
  const parNiv=[[-1,'Aucune relance','var(--neutral-300)'],[0,'Préventive (N0)',C2],[1,'1re relance (N1)','#5B7BC8'],[2,'2e relance (N2)',C1],[3,'3e relance (N3)',C3],[4,'Escalade (N4)',C5]].map(([n,l,c])=>({l:l, c:c, v:ouv.filter(l2=>l2.s.niv===n).length}));
  const excs=ouv.filter(l=>l.s.exc), engA=RL.eng.filter(e=>e.st==='En attente'&&visible(e.tc)), engKo=RL.eng.filter(e=>/Non respecté|Partiellement/.test(e.st)&&visible(e.tc));
  const totO=sum(ouv,l=>l.d.rr), totE=sum(ech,l=>l.d.rr), tauxE=totO?Math.round(totE/totO*100):0;
  const totRel=sum(sRel,v=>v), totEnc=sum(sEnc,v=>v), taux=totRel?Math.round(totEnc/totRel*100):0;
  const dW = sRel[7]-sRel[6], pill = v => v===0 ? '<span class="rdb-pill">stable</span>' : '<span class="rdb-pill '+(v>0?'up':'dn')+'">'+(v>0?'▲':'▼')+' '+FK(Math.abs(v))+'</span>';
  const kpi=(ic,c,l,v,u,sub,sp,href)=>'<div class="rdb-kpi"'+(href?' role="button" tabindex="0" onclick="'+href+'" onkeydown="if(event.key===\'Enter\')this.click()"':'')+'><div class="rdb-kh">'+ico(ic,c)+'<span class="l">'+l+'</span></div>'
    +'<div class="rdb-v">'+v+(u?' <small>'+u+'</small>':'')+'</div><div class="rdb-kf"><span class="sub">'+sub+'</span>'+(sp||'')+'</div></div>';
  const card=(t,sub,body,right)=>'<div class="rdb-card"><div class="rdb-ch"><div><h3>'+t+'</h3>'+(sub?'<div class="sub">'+sub+'</div>':'')+'</div>'+(right||'')+'</div>'+body+'</div>';
  const nav = (k,v,route) => "X.rlc.f=Object.assign({},X.rlc.f,{"+k+":'"+v+"'});go('"+route+"')";
  const todo = Q.filter(q=>q.st==='En attente de validation'||q.st==='Échec d\'envoi').slice(0,6);
  return '<div class="rdb">'+barreMoteur().replace('margin-bottom:12px','margin:0')+'<div class="rdb-card" style="padding:14px 18px 2px">'+filtres({soc:1,per:1}).replace('margin:0 0 12px','margin:0')+'</div>'
   +'<div class="rdb-g4">'
     +kpi('coin',C5,'Créances échues',FK(totE),'Ar',tauxE+' % de l\'encours · '+ech.length+' facture(s)','',"go('"+R+"/suivi')")
     +kpi('users',C1,'Clients à relancer',[...new Set(ech.map(l=>l.d.tc))].length,'',F(totO-totE)+' Ar non échus',spark(sNb,'var(--accent)'),"go('"+R+"/suivi')")
     +kpi('send',C3,'Relances effectuées',envH.length,'',pill(dW)+' sur la semaine',spark(sRel,'#C9A227'),"X.tab.rlch=0;go('"+R+"/historique')")
     +kpi('check',C2,'Taux de recouvrement',taux,'%',F(totEnc)+' Ar encaissés sur 8 sem.',spark(sEnc,'var(--ok)'))
   +'</div><div class="rdb-g4">'
     +kpi('doc',C1,'Relances du jour',Q.filter(q=>q.prog===T()&&q.st!=='Annulée').length,'','<span class="rdb-pill'+(Q.filter(q=>q.st==='En attente de validation').length?' wa':'')+'">'+Q.filter(q=>q.st==='En attente de validation').length+' à valider</span> '+Q.filter(q=>q.st==='Planifiée').length+' planifiée(s)','',"X.tab.rlch=1;go('"+R+"/historique')")
     +kpi('hand',C2,'Promesses en attente',engA.length,'',F(sum(engA,e=>e.mt))+' Ar attendus','',nav('est','En attente',R+'/engagements'))
     +kpi('alert',C4,'Promesses non tenues',engKo.length,'','workflow repris automatiquement','',nav('est','Non respecté',R+'/engagements'))
     +kpi('shield',C5,'Clients à risque élevé',risque.length,'',excs.length+' exception(s) en cours','',"go('"+R+"/suivi')")
   +'</div>'
   +'<div class="rdb-r21">'
     +card('Montants relancés et encaissés','8 dernières semaines',courbes(sem.map(s=>s.l),[{l:'Relancé',c:'var(--accent)',v:sRel},{l:'Encaissé',c:'var(--ok)',v:sEnc}])
        +'<div class="rdb-legend" style="margin-top:6px"><span><i style="background:var(--accent)"></i>Relancé '+F(totRel)+' Ar</span><span><i style="background:var(--ok)"></i>Encaissé '+F(totEnc)+' Ar</span></div>',
        '<div class="rdb-tot">Taux de recouvrement<b>'+taux+' %</b></div>')
     +card('Factures par niveau de relance','Factures ouvertes',anneau(parNiv, ouv.length, 'factures')+'<div class="rdb-ch" style="margin:18px 0 6px"><div><h3>Prochaines relances</h3><div class="sub">Selon les workflows</div></div></div>'+(()=>{ const P=ouv.filter(l=>l.s.next).sort((a,b)=>a.s.next<b.s.next?-1:1).slice(0,3); return P.length?'<div class="rdb-list">'+P.map(l=>'<div class="rdb-li"><span class="rdb-av" style="font-size:10.5px;flex-direction:column;line-height:1"><b>'+l.s.next.slice(8,10)+'</b>'+['janv','févr','mars','avr','mai','juin','juil','août','sept','oct','nov','déc'][+l.s.next.slice(5,7)-1]+'</span><div class="t"><b>'+esc(l.d.t)+'</b><span>'+esc(l.d.n)+' · niveau suivant</span></div><div class="a"><b>'+F(l.d.rr)+'</b>Ar</div></div>').join('')+'</div>':'<div class="rdb-empty">Aucune relance planifiée</div>'; })())
   +'</div><div class="rdb-r11">'
     +card('Balance âgée des créances','Encours ouvert par ancienneté de l\'échéance',
        '<div class="rdb-stack">'+tr.map(t=>{ const v=sum(ouv.filter(t[1]),l=>l.d.rr); return v?'<i style="width:'+(v/(totO||1)*100).toFixed(2)+'%;background:'+t[2]+'" title="'+esc(t[0]+' : '+F(v)+' Ar')+'"></i>':''; }).join('')+'</div>'
        +'<div class="rdb-age">'+tr.map(t=>{ const Lt=ouv.filter(t[1]), v=sum(Lt,l=>l.d.rr); return '<span class="d" style="background:'+t[2]+'"></span><span>'+t[0]+' <span class="mini">· '+Lt.length+' fact.</span></span><span class="m">'+F(v)+' Ar</span><span class="p">'+(totO?Math.round(v/totO*100):0)+' %</span>'; }).join('')+'</div>',
        '<div class="rdb-tot">Encours total<b>'+F(totO)+' Ar</b></div>')
     +card('Performance mensuelle','Montants relancés et encaissés, taux de recouvrement',
        '<table class="rdb-perf"><thead><tr><th>Mois</th><th>Relances</th><th>Relancé</th><th>Encaissé</th><th style="width:130px">Taux</th></tr></thead><tbody>'
        +perf.map(p=>'<tr><td><b>'+esc(p.m)+'</b></td><td>'+p.n+'</td><td>'+F(p.r)+'</td><td>'+F(p.c)+'</td><td><div style="display:flex;align-items:center;gap:8px;justify-content:flex-end"><div class="rdb-bar" style="flex:1"><i style="width:'+Math.min(100,p.t)+'%;background:'+(p.t>=60?'var(--ok)':p.t>=30?'#C9A227':'var(--danger)')+'"></i></div><b>'+p.t+' %</b></div></td></tr>').join('')
        +'</tbody></table>')
   +'</div><div class="rdb-r11">'
     +card('Clients à risque élevé','Retard > 30 jours, litige, blocage ou promesse non tenue',
        risque.length?'<div class="rdb-list">'+risque.slice(0,6).map(r=>'<div class="rdb-li"><span class="rdb-av">'+esc(initiales(cliNom(r.tc)))+'</span><div class="t"><b>'+esc(cliNom(r.tc))+'</b><span>'+esc(r.c.com||'sans commercial')+' · retard max. '+Math.max(0,r.m)+' j</span>'
          +'<div class="rdb-tags">'+r.tags.map(t=>'<span class="rdb-tag '+t[1]+'">'+esc(t[0])+'</span>').join('')+'</div></div><div class="a"><b>'+F(r.du)+' Ar</b>échu</div></div>').join('')+'</div>'
          :'<div class="rdb-empty">Aucun client à risque élevé</div>', '<span class="rdb-pill dn">'+risque.length+'</span>')
     +card('Actions à traiter','Validations en attente et envois en échec',
        (todo.length?'<div class="rdb-list">'+todo.map(q=>'<div class="rdb-li">'+ico(q.st==='Échec d\'envoi'?'alert':q.canal==='Tâche'?'shield':'doc', q.st==='Échec d\'envoi'?C5:C4)
          +'<div class="t"><b>'+esc('N'+q.niv+' · '+(q.etn||q.canal))+'</b><span>'+esc(cliNom(q.tc))+' · '+esc(q.exc||q.st)+'</span></div>'
          +'<div class="a">'+(q.st==='Échec d\'envoi'?xbtn('Relancer l\'envoi','rlcQ('+qs(q.id)+',\'retenter\')','s',1):xbtn('Valider','rlcQ('+qs(q.id)+',\'valider\')','p',1))+'</div></div>').join('')+'</div>'
          :'<div class="rdb-empty">Rien à traiter : toutes les relances sont à jour</div>')
          +'<div class="rdb-ch" style="margin:18px 0 6px"><div><h3>Exceptions en cours</h3><div class="sub">Relances suspendues, exclues ou à valider</div></div><span class="rdb-pill wa">'+excs.length+'</span></div>'
          +(excs.length?'<div class="rdb-list">'+excs.slice(0,5).map(l=>'<div class="rdb-li"><span class="rdb-av">'+esc(initiales(l.d.t))+'</span><div class="t"><b>'+esc(l.d.t)+' · <span class="mono">'+l.d.n+'</span></b><span>'+esc(l.s.exc)+'</span></div><div class="a">'+badge(l.s.st)+'</div></div>').join('')+'</div>':'<div class="rdb-empty">Aucune exception</div>'),
        xbtn('File d\'envoi',"X.tab.rlch=1;go('"+R+"/historique')",'s',1))
   +'</div></div>';
},{sub:'Créances, relances à effectuer, promesses de règlement et performance du recouvrement'});

xscr(R+'/suivi','Suivi des relances',['Tiers','Relances clients','Suivi'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); run();
  const L=lignesSuivi(), S_=sel(), env=peut('envoyer');
  const acts = l => { const s=l.s, o=[['','Actions…'],['client','Détail du compte client'],['facture','Consulter la facture'],['historique','Historique']];
    if(+l.d.rr>0){ if(env) o.push(['envoyer','Envoyer une relance immédiate'],['global','Relance globale du client'],['preparer','Préparer une relance'],['programmer','Programmer une relance'],['regler','Enregistrer un règlement']);
      if(peut('eng')) o.push(['engagement','Enregistrer un engagement']);
      if(peut('exception')) o.push(s.st==='Suspendue'||s.st==='Exclue'?['reprendre','Reprendre les relances']:['suspendre','Suspendre les relances'],['exclure','Exclure temporairement'],['litige','Mettre en litige'],['niveau','Modifier le niveau']); }
    return xsel(o,'','rlcAction('+qs(l.d.n)+',this.value)','150px'); };
  return barreMoteur()+filtres({q:1})
   +'<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">'
   +'<span class="mini">'+S_.length+' facture(s) sélectionnée(s)</span>'
   +(env?xbtn('Relance individuelle de la sélection','rlcEnvoyer(null,false)','p',1)+xbtn('Relance globale par client','rlcEnvoyer(null,true)','s',1):'')
   +(peut('eng')?xbtn('Nouvel engagement',"modal('rlc-eng')",'s',1):'')
   +'<label class="perm" style="margin-left:auto"><input type="checkbox"'+(RL.f.vue==='tout'?' checked':'')+' onchange="rlcF(\'vue\',this.checked?\'tout\':\'\')"> <span>Afficher les factures soldées</span></label></div>'
   +'<div class="rg-tab">'+xtable([' ','Client · commercial','Facture','Échéance · retard','>Montant','>Réglé','>Solde dû','Dernière relance','Niveau','Prochaine','Statut',''],L.map(l=>{ const d=l.d, s=l.s;
     return [+d.rr>0&&env?'<input type="checkbox"'+(S_.includes(d.n)?' checked':'')+' onchange="rlcSel('+qs(d.n)+',this.checked)" aria-label="Sélectionner '+d.n+'">':'',
       '<b>'+esc(d.t)+'</b><div class="mini">'+esc(d.tc)+' · '+esc(l.c.com||'—')+'</div>',
       '<a href="javascript:void 0" onclick="go(\'/document/'+d.n+'\')" class="mono">'+d.n+'</a><div class="mini">du '+esc(d.d)+'</div>',
       esc(d.ec||d.d)+'<div>'+retard(l.j)+'</div>', F(d.ttc), F((+d.ttc||0)-(+d.rr||0)), '<b>'+F(d.rr)+'</b>',
       s.last?fr(s.last):'<span class="mini">—</span>', s.niv>=0?xb('N'+s.niv, s.niv>=3?'d':s.niv>=2?'w':'i'):'<span class="mini">—</span>',
       s.next?fr(s.next):'<span class="mini">—</span>', badge(s.st)+(s.exc?'<div class="mini" style="max-width:190px">'+esc(s.exc)+'</div>':''), acts(l)]; }),
     '<span>'+L.length+' facture(s)</span><span>Solde dû <b>'+F(sum(L,l=>l.d.rr))+' Ar</b></span><span>Échu <b style="color:var(--danger)">'+F(sum(L.filter(l=>l.j>0),l=>l.d.rr))+' Ar</b></span>'
       +(env?'<span>'+xchk(S_.length&&S_.length===L.filter(l=>+l.d.rr>0).length,'rlcSelTout(this.checked)','Tout sélectionner')+'</span>':''))+'</div>';
},{sub:'Factures à relancer · relance individuelle ou globale par client · exceptions et engagements'});

/* ── Workflows ── */
W.rlcWf = (a,id) => { if(a==='modifier'){ RL.wfEd=id; return render(); } if(a==='fermer'){ RL.wfEd=null; return render(); }
  if(!peut('param')) return refus('paramétrage des workflows'); const w=RL.wf.find(x=>x.id===id);
  if(a==='nouveau'){ const n={id:'WF-'+String(++RL.seq).padStart(3,'0'), n:'Nouveau workflow', actif:false, def:false, aff:{cli:'',cat:'',soc:''}, et:[ET('s'+RL.seq,'Première relance',1,'apres',1,'E-mail','M1')]}; RL.wf.push(n); RL.wfEd=n.id; }
  if(a==='dupliquer'){ const c=JSON.parse(JSON.stringify(w)); c.id='WF-'+String(++RL.seq).padStart(3,'0'); c.n=w.n+' (copie)'; c.def=false; c.actif=false; c.et.forEach(e=>{ e.id=e.id+'-'+RL.seq; }); RL.wf.push(c); toast('Workflow dupliqué',c.n+' (inactif)','ok'); }
  if(a==='actif'){ if(w.def && w.actif) return toast('Workflow par défaut','Définissez un autre workflow par défaut avant de désactiver celui-ci','err'); w.actif=!w.actif; }
  if(a==='defaut'){ RL.wf.forEach(x=>x.def=false); w.def=true; w.actif=true; }
  if(a==='supprimer'){ const u=Object.values(RL.fac).some(s=>s.wf===id) || RL.q.some(q=>q.wf===id);
    if(u||w.def) return toast('Suppression impossible', w.def?'Le workflow par défaut ne peut pas être supprimé':'Workflow déjà utilisé par des relances : désactivez-le','err');
    if(!confirm('Supprimer le workflow « '+w.n+' » ?')) return; RL.wf.splice(RL.wf.indexOf(w),1); if(RL.wfEd===id) RL.wfEd=null; }
  save(); render(); };
W.rlcWfSet = (k,v) => { const w=RL.wf.find(x=>x.id===RL.wfEd); if(!w||!peut('param')) return; if(k.indexOf('aff.')===0) w.aff[k.slice(4)]=v; else w[k]=v; save(); };
W.rlcEt = (i,k,v) => { const w=RL.wf.find(x=>x.id===RL.wfEd); if(!w||!peut('param')) return; const e=w.et[i];
  if(k==='del'){ if(w.et.length<2) return toast('Étape obligatoire','Un workflow compte au moins une étape','err'); if(!confirm('Supprimer l\'étape « '+e.n+' » ?')) return; w.et.splice(i,1); }
  else if(k==='add'){ const o=Math.max(...w.et.map(x=>x.ordre))+1; w.et.push(ET('s'+(++RL.seq),'Étape '+o,o,'apres',o*7,'E-mail','M2')); }
  else e[k] = (k==='j'||k==='ordre') ? Math.max(0,parseInt(v,10)||0) : (k==='auto' ? !!v : v);
  save(); render(); };
const frise = w => '<div style="display:flex;align-items:stretch;overflow-x:auto;padding:6px 0">'+etapes(w).map((e,i,A)=>
  '<div style="display:flex;align-items:center"><div style="min-width:132px;border:1px solid var(--line);border-top:3px solid '+(e.ordre>=4?'var(--danger)':e.ordre>=3?'var(--warn)':e.ordre>=1?'var(--accent)':'var(--ok)')+';border-radius:8px;padding:8px 10px">'
  +'<div class="mini">Niveau '+e.ordre+' · <b>J'+(off(e)>=0?'+':'')+off(e)+'</b></div><div style="font-weight:600;font-size:13px">'+esc(e.n)+'</div>'
  +'<div class="mini">'+esc(e.canal)+' · '+(e.auto&&e.canal!=='Tâche'&&e.canal!=='Appel'?'automatique':'validation manuelle')+'</div>'
  +(e.notif?'<div class="mini">Notifie : '+esc(e.notif)+'</div>':'')+'</div>'+(i<A.length-1?'<div style="width:22px;height:2px;background:var(--line)"></div>':'')+'</div>').join('')+'</div>';
function editeurWf(w){ const ro=!peut('param'), dis=ro?' disabled':'', cats=['Détail','Demi-gros','Gros'], cls=CLIENTS().map(c=>[c.c,c.n]);
  const inp=(i,k,v,wd,t)=>'<input'+(t?' type="'+t+'"':'')+' value="'+esc(v)+'" style="width:'+wd+'"'+dis+' onchange="rlcEt('+i+',\''+k+'\',this.value)">';
  const sl=(i,k,v,o,wd)=>'<select style="width:'+wd+'"'+dis+' onchange="rlcEt('+i+',\''+k+'\',this.value)">'+o.map(x=>{ const a=Array.isArray(x)?x:[x,x]; return '<option value="'+esc(a[0])+'"'+(String(a[0])===String(v)?' selected':'')+'>'+esc(a[1])+'</option>'; }).join('')+'</select>';
  return '<div style="display:flex;gap:8px;margin-bottom:12px">'+xbtn('← Workflows','rlcWf(\'fermer\')','s')+'</div>'
    +xgrid(xcard('Workflow · '+esc(w.n)+' '+(w.def?xb('Par défaut','i'):'')+' '+xb(w.actif?'Actif':'Inactif',w.actif?'o':'n'),
      '<div class="frow fr4"><div class="f"><label>Nom</label><input value="'+esc(w.n)+'"'+dis+' onchange="rlcWfSet(\'n\',this.value);render()"></div>'
      +'<div class="f"><label>Clients affectés</label>'+etsMulti('rwc',cls,w.aff.cli,"rlcWfSet('aff.cli',document.querySelector('[data-k=rwc]').value)",'Aucun',ro)+'</div>'
      +'<div class="f"><label>Catégories de clients</label>'+etsMulti('rwk',cats.map(c=>[c,c]),w.aff.cat,"rlcWfSet('aff.cat',document.querySelector('[data-k=rwk]').value)",'Aucune',ro)+'</div>'
      +'<div class="f"><label>Sociétés</label>'+etsMulti('rws',RL.p.socs.map(s=>[s,s]),w.aff.soc,"rlcWfSet('aff.soc',document.querySelector('[data-k=rws]').value)",'Aucune',ro)+'</div></div>'
      +'<span class="mini">Priorité d\'affectation : client › fiche client › catégorie › société › workflow par défaut.</span>'+frise(w),'c12'))
    +'<div style="height:14px"></div>'+xgrid(xcard('Étapes du workflow','<div class="rg-tab">'+xtable(['Ordre','Nom','Déclenchement','Jours','Canal','Modèle','Destinataire','Copie','Envoi','Notification','Responsable','Passage à l\'étape suivante','En cas d\'échec',''],
      w.et.map((e,i)=>[inp(i,'ordre',e.ordre,'52px','number'), inp(i,'n',e.n,'130px'), sl(i,'trig',e.trig,[['avant','avant échéance'],['apres','après échéance']],'120px'), inp(i,'j',e.j,'56px','number'),
        sl(i,'canal',e.canal,['E-mail','E-mail + SMS','SMS','Appel','Tâche'],'100px'), sl(i,'mod',e.mod,RL.mod.map(m=>[m.id,m.n]),'150px'), sl(i,'dest',e.dest,['Client','Commercial','Responsable financier'],'120px'),
        sl(i,'cc',e.cc,[['','—'],'Commercial','Responsable financier'],'110px'), sl(i,'auto',e.auto?'1':'',[['1','Automatique'],['','Validation manuelle']],'130px'),
        sl(i,'notif',e.notif,[['','—'],'Commercial','Responsable financier'],'120px'), sl(i,'resp',e.resp,[['','—'],'Commercial','Responsable financier','Direction','Comptable'],'120px'),
        sl(i,'cond',e.cond,['Facture non soldée','Aucun règlement depuis la relance précédente','Aucun engagement en cours'],'170px'),
        sl(i,'echec',e.echec,['Nouvelle tentative','Notification interne','Validation manuelle'],'140px'), ro?'':xbtn('✕','rlcEt('+i+',\'del\')','s',1)]))+'</div>'
      +(ro?'':'<div style="margin-top:10px">'+xbtn('Ajouter une étape','rlcEt(0,\'add\')','s',1)+'</div>'),'c12')); }
const WF_SCR = () => { if(!acces()) return garde(); const w=RL.wf.find(x=>x.id===RL.wfEd); if(w) return editeurWf(w);
  const ad=peut('param');
  return xnote('Le moteur contrôle chaque jour : échéance atteinte, règlement partiel ou total, retard, engagement non respecté, litige, client bloqué, facture annulée. Il <b>arrête ou suspend</b> les relances quand la situation l\'exige, et ne planifie <b>jamais deux fois</b> la même étape pour une même facture.','i')
    +(ad?'':lecture('RELANCE_PARAMETRAGE'))
    +RL.wf.map(w=>xgrid(xcard(esc(w.n)+' <span class="mini mono">'+w.id+'</span> '+(w.def?xb('Par défaut','i'):'')+' '+xb(w.actif?'Actif':'Inactif',w.actif?'o':'n'),
      frise(w)+'<div class="mini" style="margin:6px 0">Affectation : '+esc([w.aff.cli&&('clients '+w.aff.cli.split('|').map(cliNom).join(', ')), w.aff.cat&&('catégories '+w.aff.cat.split('|').join(', ')), w.aff.soc&&('sociétés '+w.aff.soc.split('|').join(', '))].filter(Boolean).join(' · ')||(w.def?'tous les clients non affectés':'aucune'))
        +' · '+Object.values(RL.fac).filter(s=>s.wf===w.id&&s.st!=='Clôturée').length+' facture(s) en cours</div>','c12',
      '<span style="display:flex;gap:6px">'+xbtn(ad?'Modifier':'Consulter','rlcWf(\'modifier\','+qs(w.id)+')','s',1)+(ad?xbtn('Dupliquer','rlcWf(\'dupliquer\','+qs(w.id)+')','s',1)+xbtn(w.actif?'Désactiver':'Activer','rlcWf(\'actif\','+qs(w.id)+')','s',1)
        +(w.def?'':xbtn('Par défaut','rlcWf(\'defaut\','+qs(w.id)+')','s',1)+xbtn('Supprimer','rlcWf(\'supprimer\','+qs(w.id)+')','d',1)):'')+'</span>'))).join('<div style="height:12px"></div>'); };
xscr(R+'/workflows','Workflows de relance',['Tiers','Relances clients','Workflows'],'TIERS_CONSULTATION',WF_SCR,
  {sub:'Scénarios de relance : étapes, délais, canaux, validations et affectations', acts:()=>peut('param')&&!RL.wfEd?xbtn('Nouveau workflow','rlcWf(\'nouveau\')','p'):''});
/* l'ancien écran « Relances automatiques » renvoie vers les workflows (pas de doublon de fonctionnalité) */
xscr('/tiers/relances-auto','Workflows de relance',['Tiers','Relances clients','Workflows'],'TIERS_CONSULTATION',WF_SCR,{sub:'Les relances automatiques sont gérées par les workflows de relance'});

/* ── Modèles ── */
const VARS = ['#CLIENT#','#CODE_CLIENT#','#FACTURE#','#DATE_FACTURE#','#DATE_ECHEANCE#','#MONTANT_FACTURE#','#MONTANT_RESTANT#','#RETARD_JOURS#','#TOTAL_IMPAYE#','#LIEN_PORTAIL_CLIENT#','#TABLEAU_ECHEANCES#','#TOTAL_DU#','#DATE_RELEVE#'];
const exemple = () => { const d=factures().find(x=>+x.rr>0&&echu(x)>0)||factures()[0]||{n:'',tc:''}; return {fa:[d.n], tc:d.tc}; };
xmodal('rlc-mod', id => { const m=RL.mod.find(x=>x.id===id)||{id:'', n:'Nouveau modèle', niv:1, obj:'', txt:'', jf:true, jr:false, dest:'Client', cc:'', usage:X.rlcModUsage||'relance'}, ro=!peut('modeles'), dis=ro?' disabled':'';
  setTimeout(()=>W.rlcModApercu(),0);
  return {s:'l', t:(m.id?'Modèle d\'e-mail · '+esc(m.n):'Nouveau modèle d\'e-mail'), b:'<div class="frow fr4"><div class="f"><label>Nom <span class="req">*</span></label><input data-k="mn" value="'+esc(m.n)+'"'+dis+'></div>'
    +'<div class="f"><label>Usage</label><select data-k="mu"'+dis+'><option value="relance"'+(m.usage!=='releve'?' selected':'')+'>Relance</option><option value="releve"'+(m.usage==='releve'?' selected':'')+'>Relevé d\'échéances</option></select></div>'
    +'<div class="f"><label>Niveau de relance</label><select data-k="mv"'+dis+'>'+[0,1,2,3,4].map(n=>'<option value="'+n+'"'+(m.niv===n?' selected':'')+'>Niveau '+n+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>Destinataire</label><select data-k="md"'+dis+'>'+['Client','Commercial','Responsable financier'].map(x=>'<option'+(m.dest===x?' selected':'')+'>'+x+'</option>').join('')+'</select></div></div>'
    +'<div class="frow fr2" style="margin-top:8px"><div class="f"><label>Objet <span class="req">*</span></label><input data-k="mo" value="'+esc(m.obj)+'"'+dis+' oninput="rlcModApercu()" onfocus="X.rlcFoc=this"></div>'
    +'<div class="f"><label>Copie</label><input data-k="mc" value="'+esc(m.cc)+'" placeholder="adresse@…"'+dis+'></div></div>'
    +'<div class="f" style="margin-top:8px"><label>Message <span class="req">*</span></label><textarea data-k="mt" rows="8"'+dis+' oninput="rlcModApercu()" onfocus="X.rlcFoc=this">'+esc(m.txt)+'</textarea></div>'
    +(ro?'':'<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;align-items:center"><span class="mini">Insérer :</span>'+VARS.map(v=>'<button class="b b-s b-sm" type="button" onclick="rlcVar(\''+v+'\')">'+v+'</button>').join('')+'</div>')
    +'<div style="display:flex;gap:18px;margin-top:8px"><label class="perm"><input type="checkbox" data-k="mf"'+(m.jf?' checked':'')+dis+'> <span>Joindre les factures</span></label><label class="perm"><input type="checkbox" data-k="mr"'+(m.jr?' checked':'')+dis+'> <span>Joindre le relevé de compte</span></label></div>'
    +'<h4 style="margin:14px 0 6px">Aperçu sur une facture réelle</h4><div id="rlc-ap" class="card" style="white-space:pre-wrap;font-size:13px"></div>',
    f:ro?'<button class="b b-s" onclick="closeModal()">Fermer</button>':xpied(1,'rlcModOk('+qs(m.id)+')','Enregistrer')}; });
W.rlcVar = v => { const e=X.rlcFoc&&document.body.contains(X.rlcFoc)?X.rlcFoc:document.querySelector('#overlay [data-k=mt]'); if(!e) return; const a=e.selectionStart==null?e.value.length:e.selectionStart;
  e.value=e.value.slice(0,a)+v+e.value.slice(e.selectionEnd==null?a:e.selectionEnd); e.focus(); e.selectionStart=e.selectionEnd=a+v.length; rlcModApercu(); };
W.rlcModApercu = () => { const b=document.getElementById('rlc-ap'); if(!b) return; const V=vars(exemple()); b.innerHTML='<b>'+esc(remplir(g('mo'),V))+'</b>\n\n'+esc(remplir(g('mt'),V)+'\n\n'+RL.p.sig); };
W.rlcModOk = id => { if(!peut('modeles')) return refus('gestion des modèles'); if(!g('mn')||!g('mo')||!g('mt')) return toast('Champs obligatoires','Nom, objet et message sont obligatoires','err');
  let m=RL.mod.find(x=>x.id===id); if(!m){ m={id:'M'+(++RL.seq)}; RL.mod.push(m); }
  Object.assign(m, {n:g('mn'), usage:g('mu')||'relance', niv:+g('mv'), dest:g('md'), cc:g('mc'), obj:g('mo'), txt:g('mt'), jf:g('mf'), jr:g('mr')}); save(); xfin(['Modèle enregistré', m.n]); };
W.rlcModDup = id => { if(!peut('modeles')) return refus('gestion des modèles'); const m=RL.mod.find(x=>x.id===id); if(!m) return;
  const c=Object.assign({}, m, {id:'M'+(++RL.seq), n:m.n+' (copie)'}); RL.mod.push(c); save(); render(); modal('rlc-mod', c.id); };
W.rlcModDel = id => { if(!peut('modeles')) return refus('gestion des modèles'); const u=RL.wf.some(w=>w.et.some(e=>e.mod===id)) || (RL.rel||[]).some(p=>p.mod===id);
  if(u) return toast('Modèle utilisé','Ce modèle est affecté à une étape de workflow ou à un relevé d\'échéances','err'); if(!confirm('Supprimer ce modèle ?')) return; RL.mod=RL.mod.filter(m=>m.id!==id); save(); render(); };
const VARS_REL = ['#CLIENT#','#CODE_CLIENT#','#DATE_RELEVE#','#TOTAL_DU#','#TOTAL_IMPAYE#','#LIEN_PORTAIL_CLIENT#'];
const MR_CHK = [['ids','Pastilles code client, NIF, téléphone'],['cRef','Colonne « Référence facture »'],['cMontant','Colonne « Montant »'],['cRetard','Jours de retard sur les échéances échues'],['sousTot','Détail échu / à échoir sous le tableau']];
/* client d'exemple : celui qui a le plus d'échéances ouvertes */
const exRel = () => { const G=clientsReleve({cont:'toutes'}), tc=Object.keys(G).sort((a,b)=>G[b].length-G[a].length)[0]; return tc ? {tc:tc, fa:G[tc].map(d=>d.n)} : null; };
const lireMr = () => { const o={n:g('rmn'), titre:g('rmt'), intro:g('rmi'), cloture:g('rmc'), sig:g('rms'), totLib:g('rml'), pied:g('rmp'), coul:g('rmk')}; MR_CHK.forEach(k=>{ o[k[0]]=g('rm-'+k[0]); }); return o; };
xmodal('rlc-mrel', id => { const m=(RL.mrel||[]).find(x=>x.id===id)||Object.assign({}, MREL()[0], {id:'', n:'Nouveau modèle de relevé'}), ro=!peut('modeles'), dis=ro?' disabled':'';
  const ta=(k,lb,v,rows)=>'<div class="f" style="margin-top:8px"><label>'+lb+'</label><textarea data-k="'+k+'" rows="'+rows+'"'+dis+' oninput="rlcMrApercu()" onfocus="X.rlcFoc=this">'+esc(v||'')+'</textarea></div>';
  const inp=(k,lb,v)=>'<div class="f"><label>'+lb+'</label><input data-k="'+k+'" value="'+esc(v||'')+'"'+dis+' oninput="rlcMrApercu()" onfocus="X.rlcFoc=this"></div>';
  setTimeout(()=>W.rlcMrApercu(),0);
  return {s:'xl', t:(m.id?'Modèle de relevé · '+esc(m.n):'Nouveau modèle de relevé d\'échéances'), b:'<div style="display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:18px;align-items:start">'
    +'<div><div class="frow fr2">'+inp('rmn','Nom du modèle <span class="req">*</span>',m.n)+inp('rmt','Titre du document <span class="req">*</span>',m.titre)+'</div>'
    +ta('rmi','Texte d\'introduction',m.intro,3)+ta('rmc','Formule de clôture',m.cloture,2)
    +'<div class="frow fr2" style="margin-top:8px">'+inp('rms','Signature',m.sig)+inp('rml','Libellé du total',m.totLib)+'</div>'
    +'<div class="frow fr2" style="margin-top:8px">'+inp('rmp','Mention de pied de page',m.pied)
    +'<div class="f"><label>Couleur des en-têtes</label><input type="color" data-k="rmk" value="'+esc(/^#[0-9a-f]{6}$/i.test(m.coul||'')?m.coul:'#a9adb2')+'"'+dis+' oninput="rlcMrApercu()" style="height:36px;padding:2px"></div></div>'
    +(ro?'':'<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:8px;align-items:center"><span class="mini">Insérer :</span>'+VARS_REL.map(v=>'<button class="b b-s b-sm" type="button" onclick="rlcVar(\''+v+'\');rlcMrApercu()">'+v+'</button>').join('')+'</div>')
    +'<div style="display:flex;flex-direction:column;gap:6px;margin-top:12px">'+MR_CHK.map(k=>'<label class="perm"><input type="checkbox" data-k="rm-'+k[0]+'"'+(m[k[0]]?' checked':'')+dis+' onchange="rlcMrApercu()"> <span>'+k[1]+'</span></label>').join('')+'</div></div>'
    +'<div><div class="mini" style="margin-bottom:6px">Aperçu sur un client réel</div><div id="rlc-mrap" style="max-height:62vh;overflow:auto"></div></div></div>',
    f:ro?'<button class="b b-s" onclick="closeModal()">Fermer</button>':xpied(1,'rlcMrOk('+qs(m.id)+')','Enregistrer')}; });
W.rlcMrApercu = () => { const b=document.getElementById('rlc-mrap'), ex=exRel(); if(!b) return; b.innerHTML = ex ? releveDoc(ex.tc, ex.fa, null, lireMr()) : xnote('Aucune échéance ouverte pour l\'aperçu.','i'); };
W.rlcMrOk = id => { if(!peut('modeles')) return refus('gestion des modèles'); const o=lireMr(); if(!o.n||!o.titre) return toast('Champs obligatoires','Le nom du modèle et le titre du document sont obligatoires','err');
  let m=RL.mrel.find(x=>x.id===id); if(!m){ m={id:'MR'+(++RL.seq)}; RL.mrel.push(m); } Object.assign(m,o); save(); xfin(['Modèle de relevé enregistré', m.n]); };
W.rlcMrDup = id => { if(!peut('modeles')) return refus('gestion des modèles'); const m=RL.mrel.find(x=>x.id===id); if(!m) return;
  const c=Object.assign({}, m, {id:'MR'+(++RL.seq), n:m.n+' (copie)'}); RL.mrel.push(c); save(); render(); modal('rlc-mrel', c.id); };
W.rlcMrDel = id => { if(!peut('modeles')) return refus('gestion des modèles'); const u=(RL.rel||[]).filter(p=>(p.mr||'MR1')===id);
  if(u.length) return toast('Modèle utilisé','Affecté à la planification « '+u[0].n+' » : choisissez un autre modèle avant de le supprimer','err');
  if(RL.mrel.length<2) return toast('Suppression impossible','Il faut conserver au moins un modèle de relevé','err');
  if(!confirm('Supprimer ce modèle de relevé ?')) return; RL.mrel=RL.mrel.filter(m=>m.id!==id); save(); render(); };
xscr(R+'/modeles','Modèles de relance et de relevé',['Tiers','Relances clients','Modèles'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); const ed=peut('modeles'), t=xt('rlcm');
  const head=(ed?'':lecture('RELANCE_MODELES'))
    +xtabs('rlcm',['Modèles d\'e-mail ('+RL.mod.length+')','Modèles de relevé d\'échéances ('+RL.mrel.length+')'])+'<div style="height:12px"></div>';
  if(t===1) return head+xnote('Mise en page du <b>relevé d\'échéances</b> joint aux envois périodiques : titre, textes (variables '+VARS_REL.join(' ')+'), colonnes, couleur, libellé du total et pied de page. Chaque planification choisit son modèle.','i')
    +xtable(['Modèle','Titre du document','Colonnes','Couleur','Utilisé par',''],RL.mrel.map(m=>['<b>'+esc(m.n)+'</b>', esc(m.titre),
      ['Facture','Date'].concat(m.cRef?['Référence']:[]).concat(['Échéance']).concat(m.cMontant?['Montant']:[]).concat(['Reste']).join(' · '),
      '<span style="display:inline-block;width:18px;height:18px;border-radius:5px;background:'+esc(m.coul||'#a9adb2')+';border:1px solid var(--line);vertical-align:middle"></span>',
      (RL.rel||[]).filter(p=>(p.mr||'MR1')===m.id).map(p=>esc(p.n)).join('<br>')||'<span class="mini">—</span>',
      '<span style="white-space:nowrap">'+xbtn(ed?'Modifier':'Aperçu',"modal('rlc-mrel',"+qs(m.id)+")",'s',1)+(ed?' '+xbtn('Dupliquer','rlcMrDup('+qs(m.id)+')','s',1)+' '+xbtn('Supprimer','rlcMrDel('+qs(m.id)+')','s',1):'')+'</span>']));
  return head+xnote('Variables disponibles : '+VARS.join(' ')+'. En relance globale, #FACTURE# liste toutes les factures du client.','i')
    +xtable(['Modèle','Usage','Niveau','Objet','Pièces jointes','Utilisé par',''],RL.mod.map(m=>[ '<b>'+esc(m.n)+'</b>', xb(m.usage==='releve'?'Relevé':'Relance',m.usage==='releve'?'i':'n'), 'Niveau '+m.niv, esc(m.obj),
      [m.jf?'factures':'', m.jr?'relevé de compte':''].filter(Boolean).join(' + ')||'—',
      RL.wf.flatMap(w=>w.et.filter(e=>e.mod===m.id).map(e=>w.n+' › '+e.n)).concat((RL.rel||[]).filter(p=>p.mod===m.id).map(p=>'Relevé › '+p.n)).map(esc).join('<br>')||'<span class="mini">—</span>',
      '<span style="white-space:nowrap">'+xbtn(ed?'Modifier':'Aperçu',"modal('rlc-mod',"+qs(m.id)+")",'s',1)+(ed?' '+xbtn('Dupliquer','rlcModDup('+qs(m.id)+')','s',1)+' '+xbtn('Supprimer','rlcModDel('+qs(m.id)+')','s',1):'')+'</span>']));
},{sub:'Modèles d\'e-mail des relances et des relevés · mise en page des relevés d\'échéances',
   acts:()=>peut('modeles')?(xt('rlcm')===1?xbtn('Nouveau modèle de relevé',"modal('rlc-mrel','')",'p'):xbtn('Nouveau modèle d\'e-mail',"X.rlcModUsage='relance';modal('rlc-mod','')",'p')):''});

/* ── Engagements de règlement ── */
const EST = {'En attente':'w','Respecté':'o','Non respecté':'d','Partiellement respecté':'w','Annulé':'n'};
xscr(R+'/engagements','Engagements de règlement',['Tiers','Relances clients','Engagements'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); run();
  const L=RL.eng.filter(e=>visible(e.tc)&&(!RL.f.est||e.st===RL.f.est));
  return xnote('À l\'enregistrement, les relances des factures concernées sont <b>suspendues</b>. À la date prévue, le moteur contrôle les règlements : soldé → <b>respecté</b> et relances clôturées ; partiel → solde recalculé et workflow repris ; aucun règlement → <b>non respecté</b>, reprise automatique et notification du commercial et du responsable financier.','i')
    +'<div class="tabsl">'+[['','Tous']].concat(Object.keys(EST).map(s=>[s,s])).map(x=>'<button class="tabl'+((RL.f.est||'')===x[0]?' on':'')+'" onclick="rlcF(\'est\',\''+x[0]+'\')">'+x[1]+' <span class="mini">'+RL.eng.filter(e=>visible(e.tc)&&(!x[0]||e.st===x[0])).length+'</span></button>').join('')+'</div><div style="height:12px"></div>'
    +xtable(['N°','Client','Factures','Engagé le','Prévu le','>Montant attendu','>Réglé depuis','Responsable','Commentaire','Statut',''],L.map(e=>{ const paye=sum(e.fa.map(docN).filter(Boolean),d=>(e.rr0[d.n]||0)-(+d.rr||0));
      return ['<b class="mono">'+e.id+'</b>', esc(cliNom(e.tc)), e.fa.map(n=>'<span class="mono">'+n+'</span>').join('<br>'), fr(e.d), fr(e.prev), F(e.mt), F(paye), esc(e.resp||'—'), '<span class="mini">'+esc(e.com||'')+'</span>',
        xb(e.st,EST[e.st]), e.st==='En attente'&&peut('eng')?xbtn('Annuler','rlcEngSt('+qs(e.id)+',\'Annulé\')','s',1):'']; }),'<span>'+L.length+' engagement(s)</span><span>Attendu <b>'+F(sum(L.filter(e=>e.st==='En attente'),e=>e.mt))+' Ar</b></span>');
},{sub:'Promesses de paiement des clients et contrôle automatique à la date prévue', acts:()=>peut('eng')?xbtn('Nouvel engagement',"modal('rlc-eng')",'p'):''});

/* ── Relevés d'échéances : planifications ── */
const CONT = {toutes:'Toutes les échéances ouvertes', echues:'Échéances échues uniquement'};
const cibleLib = pl => [pl.cli&&('clients : '+pl.cli.split('|').map(cliNom).join(', ')), pl.cat&&('catégories : '+pl.cat.split('|').join(', '))].filter(Boolean).join(' · ') || 'tous les clients ayant une échéance ouverte';
xmodal('rlc-rel', id => { const pl=(RL.rel||[]).find(x=>x.id===id)||{id:'', n:'Nouveau relevé', actif:true, per:'Mensuelle', jour:1, cli:'', cat:'', cont:'toutes', mod:'M6', mr:'MR1'};
  const hebdo=pl.per==='Hebdomadaire';
  return {s:'l', t:pl.id?'Relevé d\'échéances · '+esc(pl.n):'Nouvelle planification de relevé', b:xnote('À chaque date de la périodicité, le moteur envoie à chaque client concerné un relevé de ses échéances (modèle avec #TABLEAU_ECHEANCES#). Un client sans adresse e-mail déclenche une notification interne.','i')
    +'<div class="frow fr3"><div class="f"><label>Nom <span class="req">*</span></label><input data-k="rn" value="'+esc(pl.n)+'"></div>'
    +'<div class="f"><label>Périodicité <span class="req">*</span></label><select data-k="rp" onchange="rlcRelPer()">'+['Hebdomadaire','Bimensuelle','Mensuelle','Trimestrielle'].map(p=>'<option'+(p===pl.per?' selected':'')+'>'+p+'</option>').join('')+'</select></div>'
    +'<div class="f" id="rlc-rj-s"'+(hebdo?'':' style="display:none"')+'><label>Jour d\'envoi</label><select data-k="rjs">'+[1,2,3,4,5,6,7].map(j=>'<option value="'+j+'"'+(hebdo&&+pl.jour===j?' selected':'')+'>'+JSEM[j]+'</option>').join('')+'</select></div>'
    +'<div class="f" id="rlc-rj-m"'+(hebdo||pl.per==='Bimensuelle'?' style="display:none"':'')+'><label>Jour du mois</label><input type="number" data-k="rjm" min="1" max="31" value="'+(hebdo?1:pl.jour)+'"><span class="hint">31 = dernier jour du mois</span></div>'
    +'<div class="f" id="rlc-rj-b"'+(pl.per==='Bimensuelle'?'':' style="display:none"')+'><label>Jours d\'envoi</label><input readonly value="1er et 15 du mois"></div></div>'
    +'<div class="frow fr2" style="margin-top:8px"><div class="f"><label>Clients</label>'+etsMulti('rrc',CLIENTS().map(c=>[c.c,c.n]),pl.cli,'','Tous les clients')+'</div>'
    +'<div class="f"><label>Catégories de clients</label>'+etsMulti('rrk',[['Détail','Détail'],['Demi-gros','Demi-gros'],['Gros','Gros']],pl.cat,'','Toutes')+'</div></div>'
    +'<div class="frow fr4" style="margin-top:8px"><div class="f"><label>Contenu</label><select data-k="rc">'+Object.keys(CONT).map(k=>'<option value="'+k+'"'+(k===pl.cont?' selected':'')+'>'+CONT[k]+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>Modèle de relevé</label><select data-k="rmr">'+RL.mrel.map(m=>'<option value="'+m.id+'"'+(m.id===(pl.mr||'MR1')?' selected':'')+'>'+esc(m.n)+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>Modèle d\'e-mail</label><select data-k="rm">'+RL.mod.filter(m=>m.usage==='releve'||m.id===pl.mod).concat(RL.mod.filter(m=>m.usage!=='releve'&&m.id!==pl.mod)).map(m=>'<option value="'+m.id+'"'+(m.id===pl.mod?' selected':'')+'>'+esc(m.n)+'</option>').join('')+'</select></div>'
    +'<div class="f"><label>&nbsp;</label><label class="perm"><input type="checkbox" data-k="ra"'+(pl.actif?' checked':'')+'> <span>Envoi automatique actif</span></label></div></div>',
    f:xpied(1,'rlcRelOk('+qs(pl.id)+')','Enregistrer')}; });
W.rlcRelPer = () => { const p=g('rp'), sh=(id,on)=>{ const e=document.getElementById(id); if(e) e.style.display=on?'':'none'; };
  sh('rlc-rj-s',p==='Hebdomadaire'); sh('rlc-rj-m',p==='Mensuelle'||p==='Trimestrielle'); sh('rlc-rj-b',p==='Bimensuelle'); };
W.rlcRelOk = id => { if(!peut('param')) return refus('paramétrage des relevés'); if(!g('rn')) return toast('Nom obligatoire','Indiquez le nom de la planification','err');
  const per=g('rp'), jour = per==='Hebdomadaire' ? +g('rjs') : per==='Bimensuelle' ? 1 : Math.min(31,Math.max(1,parseInt(g('rjm'),10)||1));
  let pl=RL.rel.find(x=>x.id===id); if(!pl){ pl={id:'REL-'+(++RL.seq), last:''}; RL.rel.push(pl); }
  Object.assign(pl, {n:g('rn'), per:per, jour:jour, cli:g('rrc'), cat:g('rrk'), cont:g('rc'), mod:g('rm'), mr:g('rmr')||'MR1', actif:g('ra')});
  pl.next = prochaine(pl, add(T(),-1)); save(); xfin(['Relevé « '+pl.n+' » enregistré', pl.actif?'Prochain envoi le '+fr(pl.next):'Envoi automatique inactif']); };
W.rlcRelAct = (id,a) => { const pl=RL.rel.find(x=>x.id===id); if(!pl) return;
  if(a==='apercu') return modal('rlc-relap',id);
  if(a==='envoyer'){ if(!peut('envoyer')) return refus('envoi des relevés'); if(!confirm('Envoyer maintenant le relevé « '+pl.n+' » à tous les clients concernés ?')) return;
    const n=envoyerReleves(pl,user()), r=traiterFile(true); save(); render(); return toast('Relevés d\'échéances', n+' relevé(s) · '+r.env+' envoi(s) simulé(s)'+(r.ech?' · '+r.ech+' échec(s)':''), r.ech?'warn':'ok'); }
  if(!peut('param')) return refus('paramétrage des relevés');
  if(a==='actif'){ pl.actif=!pl.actif; if(pl.actif) pl.next=prochaine(pl,add(T(),-1)); }
  if(a==='supprimer'){ if(!confirm('Supprimer la planification « '+pl.n+' » ? Les relevés déjà envoyés restent dans l\'historique.')) return; RL.rel.splice(RL.rel.indexOf(pl),1); }
  save(); render(); };
xmodal('rlc-relap', a => { const [id,tc0]=String(a).split('|'), pl=RL.rel.find(x=>x.id===id), G=clientsReleve(pl), L=Object.keys(G), ex=L.includes(tc0)?tc0:L[0];
  return {s:'l', t:'Aperçu · '+esc(pl.n), b:'<div class="mini" style="margin-bottom:8px">'+esc(perLib(pl))+' · '+esc(cibleLib(pl))+' · '+esc(CONT[pl.cont])+' · '+L.length+' client(s) · total '+F(sum(L.flatMap(tc=>G[tc]),d=>d.rr))+' Ar</div>'
    +(ex ? '<div class="filters" style="margin-bottom:10px"><div class="f"><label>Client</label><select onchange="modal(\'rlc-relap\',\''+id+'|\'+this.value)" style="width:320px">'
        +L.map(tc=>'<option value="'+tc+'"'+(tc===ex?' selected':'')+'>'+esc(cliNom(tc))+' · '+G[tc].length+' facture(s) · '+F(sum(G[tc],d=>d.rr))+' Ar'+(cli(tc).mail?'':' · sans e-mail')+'</option>').join('')+'</select></div></div>'
        +releveDoc(ex, G[ex].map(d=>d.n), pl.mr)
      : xnote('Aucun client concerné à ce jour.','i')),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'+(ex?'<div class="sp"><button class="b b-p" onclick="etsPrint()">Imprimer le relevé</button></div>':'')}; });
xscr(R+'/releves','Relevés d\'échéances',['Tiers','Relances clients','Relevés d\'échéances'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); run();
  const ad=peut('param'), env=peut('envoyer'), Q=RL.q.filter(q=>q.rel&&visible(q.tc));
  return barreMoteur()+xnote('Envoi automatique d\'un <b>relevé des échéances</b> à chaque client selon la périodicité choisie (hebdomadaire, bimensuelle, mensuelle, trimestrielle). Le relevé est informatif : il ne change pas le niveau de relance et continue d\'être envoyé pendant un litige ou un engagement.','i')
    +(ad?'':lecture('RELANCE_PARAMETRAGE'))
    +xtable(['Planification','Périodicité','Destinataires','Contenu','Modèle','>Clients','Prochain envoi','Dernier envoi','Actif',''],(RL.rel||[]).map(pl=>{ const n=Object.keys(clientsReleve(pl)).length;
      return ['<b>'+esc(pl.n)+'</b>', esc(perLib(pl)), '<span class="mini">'+esc(cibleLib(pl))+'</span>', esc(CONT[pl.cont]), esc(mrelN(pl.mr).n)+'<div class="mini">e-mail : '+esc(modN(pl.mod).n)+'</div>', n,
        pl.actif&&pl.next?'<b>'+fr(pl.next)+'</b>':'<span class="mini">—</span>', pl.last?fr(pl.last):'<span class="mini">jamais</span>', xb(pl.actif?'Actif':'Inactif',pl.actif?'o':'n'),
        '<span style="white-space:nowrap">'+xbtn('Aperçu','rlcRelAct('+qs(pl.id)+',\'apercu\')','s',1)+(env?' '+xbtn('Envoyer maintenant','rlcRelAct('+qs(pl.id)+',\'envoyer\')','p',1):'')
          +(ad?' '+xbtn('Modifier',"modal('rlc-rel',"+qs(pl.id)+")",'s',1)+' '+xbtn(pl.actif?'Désactiver':'Activer','rlcRelAct('+qs(pl.id)+',\'actif\')','s',1)+' '+xbtn('Supprimer','rlcRelAct('+qs(pl.id)+',\'supprimer\')','s',1):'')+'</span>']; }))
    +'<div style="height:14px"></div>'+xgrid(xcard('Relevés envoyés ('+Q.length+')','<div class="rg-tab">'+xtable(['N°','Date','Client','Planification','>Factures','>Restant dû','Destinataire','Statut',''],Q.map(q=>{ const D=q.fa.map(docN).filter(Boolean);
      return ['<span class="mono">'+q.id+'</span>', esc(q.envoye||q.cree), esc(cliNom(q.tc)), esc((RL.rel.find(p=>p.id===q.rel)||{n:q.etn}).n), q.fa.length, F(sum(D,d=>d.rr)), esc(q.dest),
        badge(q.st)+(q.exc?'<div class="mini">'+esc(q.exc)+'</div>':''), '<span style="white-space:nowrap">'+xbtn('Voir','rlcQ('+qs(q.id)+',\'voir\')','s',1)+(q.st==='En attente de validation'?' '+xbtn('Valider','rlcQ('+qs(q.id)+',\'valider\')','p',1):'')+(q.st==='Échec d\'envoi'?' '+xbtn('Relancer l\'envoi','rlcQ('+qs(q.id)+',\'retenter\')','p',1):'')+'</span>']; }))+'</div>','c12'));
},{sub:'Envoi automatique du relevé des échéances aux clients selon une périodicité', acts:()=>peut('param')?xbtn('Nouvelle planification',"modal('rlc-rel','')",'p'):''});

/* ── Historique, file d'envoi, notifications ── */
function tabHist(H){ return '<div class="rg-tab">'+xtable(['Date et heure','Client','Factures','Niveau','Type','Canal · destinataire','Modèle','Origine','Résultat','Commentaire','Engagement'],H.map(h=>[esc(h.h), esc(h.cl||''), (h.fa||[]).map(n=>'<span class="mono">'+n+'</span>').join('<br>'),
  h.niv===''||h.niv==null?'—':'N'+h.niv, esc(h.type)+(h.mt?'<div class="mini">'+F(h.mt)+' Ar</div>':''), esc(h.canal||'')+(h.dest?'<div class="mini">'+esc(h.dest)+'</div>':''), esc(h.mod?modN(h.mod).n:''), esc(h.orig),
  h.res?badge(h.res):'', '<span class="mini">'+esc(h.com||'')+'</span>'+(h.q?' '+xbtn('Détail','rlcQ('+qs(h.q)+',\'voir\')','s',1):''), esc(h.eng||'')]),'<span>'+H.length+' action(s)</span>')+'</div>'; }
xscr(R+'/historique','Historique des relances',['Tiers','Relances clients','Historique'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); run(); const t=xt('rlch'), f=RL.f;
  const N=RL.nt.filter(n=>!limite()||n.to===user()), nbN=N.filter(n=>!n.lu).length;
  const head=barreMoteur()+xtabs('rlch',['Historique ('+RL.h.filter(h=>visible(h.tc)).length+')','File d\'envoi ('+RL.q.filter(q=>visible(q.tc)&&EN_COURS.includes(q.st)).length+' en cours)','Notifications internes ('+nbN+' non lues)'])+'<div style="height:12px"></div>';
  if(t===1){ const Q=RL.q.filter(q=>visible(q.tc)&&(!f.qst||q.st===f.qst));
    return head+'<div class="filters"><div class="f"><label>Statut d\'envoi</label>'+xsel([['','Tous'],'Planifiée','En attente de validation','Échec d\'envoi','Envoi simulé','Clôturée','Annulée'],f.qst||'','rlcF(\'qst\',this.value)','200px')+'</div></div><div style="height:10px"></div>'
      +'<div class="rg-tab">'+xtable(['N°','Client','Factures','Niveau · étape','Canal · destinataire','Programmée','Tentatives','Statut','Origine',''],Q.map(q=>['<b class="mono">'+q.id+'</b>', esc(cliNom(q.tc)), q.fa.map(n=>'<span class="mono">'+n+'</span>').join('<br>'),
        (q.rel?'Relevé':'N'+q.niv)+'<div class="mini">'+esc(q.etn||'')+'</div>', esc(q.canal)+'<div class="mini">'+esc(q.dest)+(q.cc?' · cc '+esc(q.cc):'')+'</div>', fr(q.prog)+' '+RL.p.heure, (q.tent||[]).length+' / '+RL.p.tent,
        badge(q.st)+(q.exc?'<div class="mini" style="max-width:200px">'+esc(q.exc)+'</div>':''), esc(q.orig)+(q.valide?'<div class="mini">validée par '+esc(q.valide)+'</div>':''),
        '<span style="white-space:nowrap">'+xbtn('Voir','rlcQ('+qs(q.id)+',\'voir\')','s',1)
          +(q.st==='En attente de validation'?' '+xbtn('Valider','rlcQ('+qs(q.id)+',\'valider\')','p',1):'')
          +(q.st==='Échec d\'envoi'?' '+xbtn('Relancer l\'envoi','rlcQ('+qs(q.id)+',\'retenter\')','p',1):'')
          +(EN_COURS.includes(q.st)?' '+xbtn('Annuler','rlcQ('+qs(q.id)+',\'annuler\')','s',1):'')+'</span>']),'<span>'+Q.length+' envoi(s)</span>')+'</div>'; }
  if(t===2) return head+'<div style="margin-bottom:8px">'+xbtn('Tout marquer comme lu','X.rlc.nt.forEach(n=>n.lu=true);RLS.run();render()','s',1)+'</div>'
      +xtable(['Date et heure','Destinataire','Message','Client',''],N.map(n=>[esc(n.h), esc(n.to), (n.lu?'':'<b>')+esc(n.msg)+(n.lu?'':'</b>'), esc(n.tc?cliNom(n.tc):''), n.lu?'<span class="mini">lu</span>':xbtn('Marquer lu',"X.rlc.nt.find(x=>x.id==='"+n.id+"').lu=true;RLS.run();render()",'s',1)]));
  const du=f.du||'2026-06-01', au=f.au||T();
  const H=RL.h.filter(h=>visible(h.tc) && h.j>=du && h.j<=au && (!f.cl||h.tc===f.cl) && (!f.com||cli(h.tc).com===f.com) && (f.niv==null||f.niv===''||String(h.niv)===String(f.niv))
    && (!f.res||h.res===f.res) && (!f.ori||(f.ori==='m'?h.orig==='Moteur automatique':h.orig!=='Moteur automatique')));
  return head+filtres({per:1, hist:1})+tabHist(H);
},{sub:'Traçabilité de chaque relance, file d\'envoi simulée et notifications internes'});

/* ── Paramétrage ── */
W.rlcP = (k,v) => { if(!peut('param')) return refus('paramétrage'); if(k.indexOf('smtp.')===0) RL.p.smtp[k.slice(5)]=v; else RL.p[k]=v; save(); render(); };
W.rlcCli = (tc,k,v) => { if(!peut('param') && !(peut('exception') && (k==='litige'||k==='bloque'))){ render(); return refus('paramétrage'); } const c=cli(tc); c[k]=v;
  if(k==='litige'||k==='bloque') hist({tc:tc, cl:cliNom(tc), fa:[], type:(k==='litige'?'Litige client ':'Blocage client ')+(v?'activé':'levé'), orig:user(), res:v?'Suspendue':'Workflow repris'});
  run(); render(); };
W.rlcMdp = () => { if(!peut('param')) return refus('paramétrage'); const e=document.getElementById('rlc-mdp'); RL.p.smtp.mdp=!!(e&&e.value); if(e) e.value=''; save(); render();
  toast('Mot de passe SMTP', RL.p.smtp.mdp?'Pris en compte pour le futur service d\'envoi : il n\'est ni stocké ni affiché par la maquette':'Effacé','ok'); };
W.rlcSmtpTest = () => toast('Test de connexion SMTP', RL.p.smtp.host ? 'La maquette ne peut pas joindre '+RL.p.smtp.host+' (pas de backend) : les envois restent simulés' : 'Aucun serveur renseigné : mode simulation', 'warn');
W.rlcReset = () => { if(!peut('param')) return refus('paramétrage'); if(!confirm('Réinitialiser les données de démonstration des relances (historique, file, engagements, paramétrage) ?')) return;
  STOCKAGE.removeItem(KEY); RL=X.rlc=caler(neuf()); demoRecouvrement(); run(); render(); toast('Relances réinitialisées','Données de démonstration rechargées','ok'); };
W.rlcTests = () => { const r=tests(); RL.tests=r; save(); render(); const ko=r.filter(t=>!t.ok).length; toast('Scénarios de test', (r.length-ko)+' / '+r.length+' conformes', ko?'err':'ok'); };
xscr(R+'/parametrage','Paramétrage des relances',['Tiers','Relances clients','Paramétrage'],'TIERS_CONSULTATION',()=>{ if(!acces()) return garde(); const t=xt('rlcp'), p=RL.p, ad=peut('param'), dis=ad?'':' disabled';
  const ch=(lb,h,hint)=>'<div class="f"><label>'+lb+'</label>'+h+(hint?'<span class="hint">'+hint+'</span>':'')+'</div>';
  const inp=(k,v,ty,w)=>'<input'+(ty?' type="'+ty+'"':'')+' value="'+esc(v)+'"'+dis+' style="'+(w?'width:'+w:'')+'" onchange="rlcP(\''+k+'\','+(ty==='number'?'+this.value':'this.value')+')">';
  const sl=(k,v,o,fn)=>'<select'+dis+' onchange="'+(fn||'rlcP(\''+k+'\',this.value)')+'">'+o.map(x=>{ const a=Array.isArray(x)?x:[x,x]; return '<option value="'+esc(a[0])+'"'+(String(a[0])===String(v)?' selected':'')+'>'+esc(a[1])+'</option>'; }).join('')+'</select>';
  const head=(ad?'':lecture('RELANCE_PARAMETRAGE'))+xtabs('rlcp',['Général','Service d\'envoi (SMTP)','Fiches clients','Droits et profils','Scénarios de test'])+'<div style="height:12px"></div>';
  if(t===1) return head+xnote('Le mot de passe SMTP n\'est <b>jamais stocké ni affiché</b> par la maquette. Sans service backend, aucun e-mail réel ne part : les envois sont <b>simulés</b> et signalés comme tels.','w')
    +xgrid(xcard('Serveur SMTP','<div class="frow fr4">'+ch('Serveur',inp('smtp.host',p.smtp.host,'','100%'))+ch('Port',inp('smtp.port',p.smtp.port,'number'))+ch('Utilisateur',inp('smtp.user',p.smtp.user))+ch('Sécurité',sl('smtp.secu',p.smtp.secu,['STARTTLS','SSL/TLS','Aucune']))+'</div>'
      +'<div class="frow fr3" style="margin-top:8px">'+ch('Mot de passe','<input type="password" id="rlc-mdp" autocomplete="new-password" placeholder="'+(p.smtp.mdp?'•••••• (défini)':'non défini')+'"'+dis+'>')
      +ch('&nbsp;',ad?xbtn('Enregistrer le mot de passe','rlcMdp()','s'):'')+ch('&nbsp;',xbtn('Tester la connexion','rlcSmtpTest()','s'))+'</div>'
      +'<div class="frow fr3" style="margin-top:8px">'+ch('Adresse d\'expédition',inp('exp',p.exp))+ch('Copie automatique',inp('ccAuto',p.ccAuto),'Ajoutée à chaque envoi')
      +ch('Simulation de panne',xchk(p.panne,ad?'rlcP(\'panne\',this.checked)':'render()','Serveur SMTP indisponible'),'Scénario 8 : échec, nouvelle tentative')+'</div>','c12'));
  if(t===2){ const cls=[...new Set(CLIENTS().map(c=>c.c).concat(factures().map(d=>d.tc)))];
    return head+xnote('Fiche relance de chaque client : adresse e-mail, commercial responsable, catégorie, workflow propre, litige (suspension selon le paramétrage) et blocage (validation manuelle).','i')
      +xtable(['Client','Adresse e-mail','Commercial','Catégorie','Workflow','Litige','Bloqué','>Impayé échu'],cls.map(tc=>{ const c=cli(tc);
        return ['<b>'+esc(cliNom(tc))+'</b><div class="mini">'+tc+'</div>', '<input value="'+esc(c.mail)+'" placeholder="aucune adresse"'+dis+' onchange="rlcCli(\''+tc+'\',\'mail\',this.value.trim())" style="width:210px">',
          xsel([['','—']].concat(commerciaux().map(x=>[x,x])),c.com,'rlcCli(\''+tc+'\',\'com\',this.value)','150px'), xsel([['','—'],'Détail','Demi-gros','Gros'],c.cat,'rlcCli(\''+tc+'\',\'cat\',this.value)','110px'),
          xsel([['','Selon affectation']].concat(RL.wf.map(w=>[w.id,w.n])),c.wf,'rlcCli(\''+tc+'\',\'wf\',this.value)','160px'),
          xchk(c.litige,'rlcCli(\''+tc+'\',\'litige\',this.checked)',''), xchk(c.bloque,'rlcCli(\''+tc+'\',\'bloque\',this.checked)',''), F(impaye(tc))]; })); }
  if(t===3){ const P_=Object.keys(ROLES), a=(r,p)=>PERMS[r]==='*'||(PERMS[r]||[]).indexOf(p)>=0;
    return head+xnote('Les droits du module sont des <b>permissions</b> du groupe « Relances clients », réglées profil par profil dans <b>Paramétrage › Profils et habilitations</b>. Matrice actuelle :','i')
      +'<div class="rg-tab">'+xtable(['Permission'].concat(P_.map(r=>ROLES[r].n)),Object.keys(PRL).map(p=>['<b>'+esc(PRL[p])+'</b><div class="mini mono">'+p+'</div>'].concat(P_.map(r=>a(r,p)?'<b style="color:var(--ok)">✓</b>':'<span class="mini">—</span>'))))+'</div>'
      +'<div style="display:flex;gap:10px;align-items:center;margin-top:10px">'+(can('ADMIN_UTILISATEURS')?xbtn('Modifier les habilitations',"S.profil='"+(S.role==='ADMIN'?(P_.find(r=>r!=='ADMIN')||'ADMIN'):S.role)+"';go('/parametrage/profils')",'p'):'')
      +'<span class="mini">Profil actuel : <b>'+esc(prof())+'</b>'+(limite()?' · périmètre limité aux clients affectés à '+esc(user()):'')+'</span></div>'; }
  if(t===4){ const T_=RL.tests||[];
    return head+xnote('Chaque scénario est exécuté sur une <b>copie isolée</b> des données (facture et client de test), puis les données réelles sont restaurées.','i')
      +'<div style="margin-bottom:10px">'+xbtn('Lancer les scénarios de test','rlcTests()','p')+'</div>'
      +xtable(['#','Scénario','Résultat','Constat'],T_.map((x,i)=>[i+1, esc(x.n), xb(x.ok?'Conforme':'Non conforme',x.ok?'o':'d'), '<span class="mini">'+esc(x.d)+'</span>'])); }
  return head+xgrid(xcard('Moteur de relance','<div class="frow fr4">'+ch('Fréquence d\'exécution',sl('freq',p.freq,['Toutes les minutes','Toutes les heures','Quotidienne']))+ch('Heure d\'exécution',inp('heure',p.heure,'time'))
      +ch('Tentatives d\'envoi',inp('tent',p.tent,'number'))+ch('Délai entre tentatives (min)',inp('delai',p.delai,'number'))+'</div>'
      +'<div class="frow fr4" style="margin-top:8px">'+ch('Workflow par défaut',sl('',(RL.wf.find(w=>w.def)||{}).id,RL.wf.filter(w=>w.actif).map(w=>[w.id,w.n]),'rlcWf(\'defaut\',this.value)'))
      +ch('Mode de relance',sl('mode',p.mode,[['facture','Individuelle par facture'],['client','Globale par client']]),'Regroupe les factures d\'un client au même niveau')
      +ch('Litige client',sl('litige',p.litige,['Suspendre','Continuer les relances']))+ch('Jours non ouvrés',xchk(p.ouvres,ad?'rlcP(\'ouvres\',this.checked)':'render()','Reporter au lundi'))+'</div>'
      +'<div class="frow fr3" style="margin-top:8px">'+ch('Responsable financier (notifications)',sl('rf',p.rf,[...new Set([p.rf,'R. Andria','Mamy Rasolo'].concat(commerciaux()))]))
      +ch(DATE_SYS.reel?'Date du PC':'Date simulée de la maquette','<input type="date" value="'+p.jour+'"'+(DATE_SYS.reel?' disabled':dis)+' onchange="rlcP(\'jour\',this.value);rlcRun()">','Le moteur raisonne à cette date')
      +ch('Sociétés (multi-sociétés)','<input value="'+esc(p.socs.join(', '))+'"'+dis+' onchange="rlcP(\'socs\',this.value.split(\',\').map(s=>s.trim()).filter(Boolean))">','Séparées par des virgules')+'</div>','c12'))
    +'<div style="height:14px"></div>'+xgrid(xcard('Coordonnées de l\'émetteur (en-tête et pied des relevés)','<div class="frow fr4">'
      +['adr','ville','tel','nif','stat'].map((k,i)=>ch(['Adresse','Code postal et ville','Téléphone','NIF','STAT'][i],'<input value="'+esc((p.ent||{})[k]||'')+'"'+dis+' onchange="X.rlc.p.ent.'+k+'=this.value;rlcP(\'ent\',X.rlc.p.ent)">')).join('')+'</div>','c12'))
    +'<div style="height:14px"></div>'+xgrid(xcard('Signature et exclusions','<div class="frow fr2"><div class="f"><label>Signature des e-mails</label><textarea rows="3"'+dis+' onchange="rlcP(\'sig\',this.value)">'+esc(p.sig)+'</textarea></div>'
      +'<div class="f"><label>Règles d\'exclusion appliquées</label><div class="mini" style="line-height:1.7">Facture soldée → arrêt · facture annulée → exclusion · engagement → suspension · litige → '+esc(p.litige.toLowerCase())
      +' · client bloqué → validation manuelle · client sans e-mail → notification interne · envoi en échec → nouvelle tentative ('+p.tent+' max., '+p.delai+' min)</div></div></div>'
      +(ad?'<div style="margin-top:10px">'+xbtn('Réinitialiser les données de démonstration','rlcReset()','d',1)+'</div>':''),'c12'));
},{sub:'Moteur, service d\'envoi, fiches clients, droits et scénarios de test'});

/* ══ Scénarios de test (copie isolée, données réelles restaurées) ══ */
function tests(){
  const sauve=JSON.stringify(RL), docs0=DB.docs.length, rr0=DB.docs.map(d=>[d.rr,d.el]);
  const res=[]; let k=0;
  const fx = () => { RL=X.rlc=JSON.parse(sauve); RL.q=[]; RL.h=[]; RL.nt=[]; RL.eng=[]; RL.fac={}; RL.rel=[]; Object.assign(RL.p,{jour:'2026-08-14', panne:false, mode:'facture', heure:'00:00', litige:'Suspendre', ouvres:false});
    DB.docs.length=docs0; const tc='CLI-TEST'+(++k); RL.cli[tc]={mail:'test@client.mg', com:'Tiana Randria', cat:'Détail', litige:false, bloque:false, wf:'WF-STD'};
    const mk=(n,j,mt)=>{ const d={n:n, ty:'FV', t:'CLIENT TEST '+k, tc:tc, d:fr(add(RL.p.jour,j-30)), ec:fr(add(RL.p.jour,j)), ttc:mt, ht:mt, rr:mt, e:2, el:'Validé'}; DB.docs.push(d); return d; };
    return {tc:tc, mk:mk}; };
  const ok = (n,f) => { try { const r=f(); res.push({n:n, ok:!!r[0], d:r[1]}); } catch(e){ res.push({n:n, ok:false, d:'Erreur : '+e.message}); } };
  const qDe = n => RL.q.filter(q=>q.fa.includes(n) && q.st!=='Annulée');
  try {
  ok('Échéance dans 3 jours → relance préventive programmée', ()=>{ const t=fx(), d=t.mk('FV-TST-1',3,100000); run(); const q=qDe(d.n); return [q.length===1&&q[0].niv===0, q.map(x=>'Niveau '+x.niv+' · '+x.st).join(', ')||'aucune relance']; });
  ok('Retard de 1 jour → première relance', ()=>{ const t=fx(), d=t.mk('FV-TST-2',-1,100000); run(); const q=qDe(d.n); return [q.length===1&&q[0].niv===1&&q[0].st==='Envoi simulé', q.map(x=>'Niveau '+x.niv+' · '+x.st).join(', ')]; });
  ok('Retard de 7 jours → 2e niveau et notification du commercial', ()=>{ const t=fx(), d=t.mk('FV-TST-3',-7,100000); run(); const q=qDe(d.n), n=RL.nt.find(x=>x.to==='Tiana Randria'&&x.msg.includes(d.n));
    return [q.length===1&&q[0].niv===2&&!!n, (q[0]?'Niveau '+q[0].niv:'—')+' · notification '+(n?'« '+n.msg+' »':'absente')]; });
  ok('Règlement partiel → solde mis à jour, relance adaptée', ()=>{ const t=fx(), d=t.mk('FV-TST-4',-7,100000); run(); d.rr=40000; run(); const s=RL.fac[d.n], M=message({fa:[d.n], tc:t.tc, mod:'M2'});
    return [/partiel/.test(s.exc)&&M.txt.includes(F(40000))&&s.st!=='Clôturée', s.exc+' · le message reprend le solde de '+F(40000)+' Ar : '+(M.txt.includes(F(40000))?'oui':'non')]; });
  ok('Engagement de règlement → relances suspendues jusqu\'à la date', ()=>{ const t=fx(), d=t.mk('FV-TST-5',-1,100000); creerEngagement({tc:t.tc, fa:[d.n], d:T(), prev:add(T(),5), mt:100000, resp:'Tiana Randria'}); run();
    return [RL.fac[d.n].st==='Suspendue'&&!qDe(d.n).length, RL.fac[d.n].st+' · '+RL.fac[d.n].exc]; });
  ok('Engagement non respecté → reprise automatique du workflow', ()=>{ const t=fx(), d=t.mk('FV-TST-6',-1,100000); const e=creerEngagement({tc:t.tc, fa:[d.n], d:T(), prev:add(T(),2), mt:100000}); run(); RL.p.jour=add(RL.p.jour,3); run();
    const q=qDe(d.n), n=RL.nt.filter(x=>x.msg.includes(e.id));
    return [e.st==='Non respecté'&&q.length===1&&/engagement/i.test(modN(q[0].mod).n)&&n.length>=2, 'Engagement '+e.st.toLowerCase()+' · '+q.map(x=>modN(x.mod).n+' ('+x.st+')').join(', ')+' · '+n.length+' notification(s)']; });
  ok('Règlement total → arrêt des relances', ()=>{ const t=fx(), d=t.mk('FV-TST-7',-7,100000); run(); d.rr=0; run(); return [RL.fac[d.n].st==='Clôturée'&&!RL.q.some(q=>q.fa.includes(d.n)&&EN_COURS.includes(q.st)), RL.fac[d.n].st]; });
  ok('Serveur SMTP indisponible → échec enregistré, nouvelle tentative', ()=>{ const t=fx(), d=t.mk('FV-TST-8',-1,100000); RL.p.panne=true; run(); const q=qDe(d.n)[0], a=q&&q.st, n1=q&&q.tent.length, ret=q&&!!q.retryAt;
    RL.p.panne=false; q.retryAt=1; run(); return [a==='Échec d\'envoi'&&n1===1&&ret&&q.st==='Envoi simulé'&&q.tent.length===2, '1re tentative : '+a+(ret?' (nouvelle tentative planifiée)':'')+' · 2e tentative : '+q.st]; });
  ok('Plusieurs factures échues → relance globale regroupée', ()=>{ const t=fx(), a=t.mk('FV-TST-9A',-8,100000), b=t.mk('FV-TST-9B',-10,50000); RL.p.mode='client'; run(); const q=qDe(a.n);
    return [q.length===1&&q[0].fa.length===2&&q[0].fa.includes(b.n), q.map(x=>x.id+' : '+x.fa.join(' + ')).join(', ')]; });
  ok('Facture en litige → relances suspendues', ()=>{ const t=fx(), d=t.mk('FV-TST-10',-7,100000); st(d.n).litige={m:'Quantité contestée'}; run();
    return [RL.fac[d.n].st==='Suspendue'&&!qDe(d.n).length, RL.fac[d.n].st+' · '+RL.fac[d.n].exc]; });
  ok('Relevé d\'échéances hebdomadaire → envoi le jour prévu (même en litige), prochain envoi à +7 jours', ()=>{ const t=fx(), a=t.mk('FV-TST-11A',-5,100000), b=t.mk('FV-TST-11B',10,60000);
    RL.cli[t.tc].litige=true;   /* relances suspendues : le relevé, informatif, part quand même sans changer le niveau */
    const pl={id:'REL-T', n:'Test', actif:true, per:'Hebdomadaire', jour:5, cli:t.tc, cat:'', cont:'toutes', mod:'M6', next:'', last:''}; RL.rel=[pl]; run();
    const q=RL.q.filter(x=>x.rel==='REL-T'), m=q[0]&&q[0].msg, n1=q.length; run();
    return [n1===1&&q[0].fa.length===2&&q[0].st==='Envoi simulé'&&m.pj.some(x=>/Relevé d'échéances/.test(x))&&releveDoc(t.tc,q[0].fa).includes(a.n)&&releveDoc(t.tc,q[0].fa).includes(b.n)&&pl.next==='2026-08-21'&&RL.q.filter(x=>x.rel==='REL-T').length===1&&RL.fac[a.n].niv===-1,
      n1+' relevé(s) · '+(q[0]?q[0].fa.join(' + ')+' · '+q[0].st:'—')+' · prochain envoi '+fr(pl.next)+' · 2e exécution le même jour : '+RL.q.filter(x=>x.rel==='REL-T').length+' relevé (pas de doublon)']; });
  ok('Relevé mensuel le 31 → dernier jour des mois courts', ()=>{ fx(); const pl={per:'Mensuelle', jour:31}, a=prochaine(pl,'2026-08-31'), b=prochaine(pl,a), c=prochaine({per:'Trimestrielle', jour:15},'2026-08-14');
    return [a==='2026-09-30'&&b==='2026-10-31'&&c==='2026-10-15', 'après le 31/08 : '+fr(a)+' puis '+fr(b)+' · trimestriel le 15 : '+fr(c)]; });
  } finally { RL=X.rlc=JSON.parse(sauve); DB.docs.length=docs0; DB.docs.forEach((d,i)=>{ d.rr=rr0[i][0]; d.el=rr0[i][1]; }); save(); }
  return res; }
W.RLS.tests = tests;

/* ══ Intégration avec l'existant ══ */
/* Menu Tiers : sous-menu « Relances clients » à la place de « Relances » et « Relances automatiques » */
IC.relanceMail = '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>';
(()=>{ const t=NAV.find(n=>n.id==='tiers'); if(!t) return;
  const items=[['Tableau de bord',R],['Suivi des relances',R+'/suivi'],['Workflows de relance',R+'/workflows'],['Modèles de relance',R+'/modeles'],['Engagements de règlement',R+'/engagements'],['Relevés d\'échéances',R+'/releves'],['Historique des relances',R+'/historique'],['Paramétrage',R+'/parametrage']];
  const i=t.sub.findIndex(s=>s[1]===R); t.sub=t.sub.filter(s=>s[1]!==R && s[1]!=='/tiers/relances-auto');
  t.sub.splice(i<0?t.sub.length:i, 0, ['Relances clients', R, items.map(x=>x[1]).concat(['/tiers/relances-auto']), items, 'relanceMail']); })();
/* Profils et habilitations : compteurs calculés (l'écran d'origine affiche « 7 profils · 32 permissions » en dur,
   alors que des modules ajoutent des permissions : relances, lots, fidélité, validations…) */
(()=>{ const sc=SCR['/parametrage/profils']; if(!sc || sc._rlc) return; sc._rlc=1; const r0=sc.r;
  const nb = () => (typeof TOUTES_PERMS==='function' ? TOUTES_PERMS() : PERM_LIST.flatMap(m=>m[1])).length;
  sc.sub = () => Object.keys(ROLES).length+' profils · '+nb()+' permissions en '+PERM_LIST.length+' groupes · matrice du chapitre 12.2';
  sc.r = function(){ const n=nb(); return r0.apply(this, arguments).replace(/>32 sur 32</g,'>'+n+' sur '+n+'<').replace(/ sur 32</g,' sur '+n+'<'); }; })();
/* « Éditer les relances » (Encours et impayés) ouvre le suivi des relances */
const modal0 = W.modal; W.modal = function(k){ if(k==='relance'){ go(R+'/suivi'); return; } return modal0.apply(this, arguments); };
/* Relance saisie au recouvrement : promesse → engagement de règlement ; litige → facture en litige */
const relance0 = W.validerRelance;
if(relance0) W.validerRelance = function(i){ const r=(X.rec||[])[i], m=document.querySelector('#overlay .mod'), res=m&&m.querySelector('select').value;
  const dt=m&&m.querySelector('[data-k=rdt]')?m.querySelector('[data-k=rdt]').value:'', com=m&&m.querySelector('[data-k=rcm]')?m.querySelector('[data-k=rcm]').value:'';
  const out=relance0.apply(this, arguments), d=r&&docN(r.fa);
  if(d && res==='Promesse de paiement' && iso(dt)>=T() && !engDe(d.n)) creerEngagement({tc:d.tc, fa:[d.n], d:T(), prev:iso(dt), mt:+d.rr||r.reste, resp:r.rv, com:'Saisi au recouvrement', orig:user()});
  if(d && res==='Litige') st(d.n).litige={m:com||'Litige saisi au recouvrement'};
  if(d) run(); return out; };
/* Promesse déjà saisie au recouvrement (données de démonstration) → engagement */
function demoRecouvrement(){ (X.rec||[]).forEach(r=>{ const m=/^Promesse du (\d{2}\/\d{2}\/\d{4})/.exec(r.res||''), d=docN(r.fa);
    if(m && d && +d.rr>0 && !RL.eng.some(e=>e.fa.includes(d.n))) creerEngagement({tc:d.tc, fa:[d.n], d:'2026-08-08', prev:iso(m[1]), mt:+d.rr, resp:r.rv, com:'Promesse saisie au recouvrement', orig:'Recouvrement'}); });
  RL.demo=false; }
if(RL.demo){ demoRecouvrement(); run(); }
})();
