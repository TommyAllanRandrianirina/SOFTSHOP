/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — ESPACE D'ADMINISTRATION (entreprise)
   Supervision · Comptes clients · Utilisateurs · Profils et modules · Notifications ·
   Journaux (connexions, accès aux documents, opérations) · Synchronisation ERP ·
   Sécurité · Identité visuelle · Architecture et modèle de données.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, E = P.esc;
P.ADM = {};
P.MENU_ADMIN = [['/a/supervision','Supervision','dash'],['/a/comptes','Comptes clients','users'],['/a/utilisateurs','Utilisateurs','user'],['/a/profils','Profils et modules','shield'],
  ['/a/notifications','Notifications','bell'],['/a/journal','Journaux','log'],['/a/sync','Synchronisation ERP','sync'],['/a/securite','Sécurité','lock'],['/a/identite','Identité visuelle','brush'],['/a/architecture','Architecture','archi']];
const B = () => P.B;
const adm = (t, d) => P.journaliser('Administration', t+(d?' · '+d:''));

/* ══ Supervision ══ */
P.ADM['/a/supervision'] = () => { const b=B(), J=b.journal, auj=J.filter(j=>j.d.indexOf(P.d(new Date()))===0);
  const err=b.syncLogs.filter(s=>!s.ok), dern=b.syncLogs[0]||{};
  return P.page('Supervision du portail', 'État des comptes, des connexions et de la synchronisation avec l\'ERP', '<button class="btn btn-p" onclick="P.syncAdmin()">'+P.ic('sync',16)+' Synchroniser maintenant</button>',
    '<div class="kpis">'+P.kpi('Comptes clients actifs', Object.values(b.comptesPortail).filter(c=>c.actif).length+' / '+P.ERP.comptes.length, '', 'brand', "P.go('/a/comptes')")
      +P.kpi('Utilisateurs actifs', b.utilisateurs.filter(u=>u.actif).length, b.utilisateurs.filter(u=>!u.actif).length+' bloqué(s)', '', "P.go('/a/utilisateurs')")
      +P.kpi('Connexions', J.filter(j=>j.t==='Connexion').length, auj.filter(j=>j.t==='Connexion').length+' aujourd\'hui', 'ok', "P.OG.jr='cnx';P.go('/a/journal')")
      +P.kpi('Échecs de connexion', J.filter(j=>j.t==='Échec de connexion').length, '', 'warn', "P.OG.jr='cnx';P.go('/a/journal')")
      +P.kpi('Accès refusés', J.filter(j=>j.t==='Accès refusé').length, 'tentatives hors droits', J.some(j=>j.t==='Accès refusé')?'bad':'ok', "P.OG.jr='doc';P.go('/a/journal')")
      +P.kpi('Dernière synchronisation', E(b.derniereSync||'—'), dern.ok===false?'en erreur':'réussie', dern.ok===false?'bad':'ok', "P.go('/a/sync')")
      +P.kpi('Erreurs de synchronisation', err.length, 'sur les '+b.syncLogs.length+' dernières', err.length?'warn':'ok', "P.go('/a/sync')")+'</div>'
    +'<div class="grid2">'+P.carte('Dernières opérations', '<ul class="ops">'+J.slice(0,12).map(j=>'<li><span>'+P.badge(j.t)+'</span><span class="op-n">'+E(j.u)+'</span><span class="op-l">'+E(j.det)+'</span><span class="op-d">'+E(j.d)+'</span></li>').join('')+'</ul>')
    +P.carte('Synchronisations récentes', '<ul class="ops">'+b.syncLogs.slice(0,10).map(s=>'<li><span>'+P.badge(s.ok?'OK':'Erreur')+'</span><span class="op-n">'+E(s.mode)+'</span><span class="op-l">'+E(s.msg)+'</span><span class="op-d">'+E(s.d)+'</span></li>').join('')+'</ul>')+'</div>'); };
P.syncAdmin = () => { P.toast('Synchronisation lancée', 'Appel des '+P.API.endpoints.length+' points d\'accès de l\'ERP…', 'info');
  P.synchroniser('À la demande (administrateur)', (ok, det)=>{ adm('Synchronisation à la demande', ok?'réussie':'en erreur'); P.render(); P.toast(ok?'Synchronisation réussie':'Synchronisation en erreur', ok?det.reduce((s,x)=>s+x.nb,0)+' modification(s) reçue(s)':det.filter(x=>!x.ok).map(x=>x.msg).join(' ; '), ok?'ok':'err'); }); };

/* ══ Comptes clients (ERP → portail) ══ */
P.ADM['/a/comptes'] = () => { const b=B();
  const L=P.ERP.comptes.map(c=>{ const cp=b.comptesPortail[c.id]||{actif:false}, us=b.utilisateurs.filter(u=>u.comptes.includes(c.id)), cx=b.journal.find(j=>j.t==='Connexion'&&us.some(u=>u.id===j.u));
    return {id:c.id, nom:c.nom, soc:P.societe(c.soc).nom, actif:cp.actif, active:cp.active||'—', nbU:us.length, der:cx?cx.d:'—', du:P.situation([c.id]).du}; });
  return P.page('Comptes clients', 'Comptes de l\'ERP ouverts sur le portail · un compte inactif bloque l\'accès de tous ses utilisateurs', '',
    P.carte('', P.table('acomptes', L, [{k:'id', l:'Compte ERP', f:r=>'<b>'+r.id+'</b>'},{k:'nom', l:'Raison sociale'},{k:'soc', l:'Société'},{k:'nbU', l:'Utilisateurs', a:'r'},{k:'du', l:'Restant dû', a:'r', f:r=>P.m(r.du)},{k:'der', l:'Dernière connexion'},{k:'active', l:'Ouvert le'},
      {k:'actif', l:'Portail', f:r=>P.badge(r.actif?'Actif':'Inactif'), v:r=>r.actif?'Actif':'Inactif'},
      {l:'', tri:false, x:false, f:r=>'<button class="btn btn-l" onclick="event.stopPropagation();P.basculerCompte(\''+r.id+'\')">'+(r.actif?'Désactiver':'Activer')+'</button> <button class="btn btn-l" onclick="event.stopPropagation();P.nouvelUtilisateur(\''+r.id+'\')">+ Utilisateur</button>'}],
      {filtres:[{k:'actif', l:'Portail', v:r=>r.actif?'Actif':'Inactif'},{k:'soc', l:'Société', v:r=>r.soc}], export:'comptes-portail'}))
    +P.carte('Rattachement à l\'ERP', '<p class="mini">Les comptes clients, contacts, établissements et conditions proviennent de l\'API <span class="mono">GET /clients/{compte}</span>. Le portail ne crée pas de client : il ouvre l\'accès à un compte existant de l\'ERP et y associe des utilisateurs.</p>')); };
P.basculerCompte = id => { const cp=B().comptesPortail[id]=B().comptesPortail[id]||{actif:false}; cp.actif=!cp.actif; if(cp.actif&&!cp.active) cp.active=P.d(new Date()); adm((cp.actif?'Activation':'Désactivation')+' du compte client', id); P.render(); P.toast(cp.actif?'Compte activé':'Compte désactivé', P.compte(id).nom); };

/* ══ Utilisateurs ══ */
P.ADM['/a/utilisateurs'] = () => { const b=B();
  return P.page('Utilisateurs du portail', 'Association des utilisateurs aux comptes clients de l\'ERP, profils, blocage et réactivation', '<button class="btn btn-p" onclick="P.nouvelUtilisateur()">'+P.ic('users',16)+' Nouvel utilisateur</button>',
    P.carte('', P.table('ausers', b.utilisateurs, [{k:'id', l:'Identifiant', f:r=>'<b>'+E(r.id)+'</b>'},{k:'nom', l:'Nom'},{k:'mail', l:'E-mail'},{k:'profil', l:'Profil', v:r=>P.profilDe(r).lib},{k:'comptes', l:'Comptes clients', v:r=>r.comptes.join(', '), f:r=>r.comptes.map(c=>'<span class="tag">'+c+'</span>').join(' ')},
      {k:'der', l:'Dernière connexion', v:r=>(b.journal.find(j=>j.u===r.id&&j.t==='Connexion')||{}).d||'—'},{k:'actif', l:'État', f:r=>P.badge(r.actif?'Actif':'Bloqué')+(r.motifBlocage&&!r.actif?'<div class="mini">'+E(r.motifBlocage)+'</div>':''), v:r=>r.actif?'Actif':'Bloqué'},
      {l:'', tri:false, x:false, f:r=>'<button class="btn btn-l" onclick="event.stopPropagation();P.ficheUtilisateur(\''+r.id+'\')">Modifier</button> <button class="btn btn-l" onclick="event.stopPropagation();P.bloquer(\''+r.id+'\')">'+(r.actif?'Bloquer':'Réactiver')+'</button> <button class="btn btn-l" onclick="event.stopPropagation();P.reinitMdp(\''+r.id+'\')">Mot de passe</button>'}],
      {filtres:[{k:'profil', l:'Profil', v:r=>P.profilDe(r).lib},{k:'actif', l:'État', v:r=>r.actif?'Actif':'Bloqué'}], export:'utilisateurs-portail'}))); };
P.ficheUtilisateur = (id, compte) => { const b=B(), u=id?b.utilisateurs.find(x=>x.id===id):{id:'', nom:'', mail:'', profil:'CONSULTATION', comptes:compte?[compte]:[], actif:true};
  P.modal(id?'Modifier '+E(id):'Nouvel utilisateur', '<div class="form"><div class="fr"><label>Identifiant<input id="u-id" value="'+E(u.id)+'"'+(id?' disabled':'')+'></label><label>Nom<input id="u-nom" value="'+E(u.nom)+'"></label></div>'
    +'<div class="fr"><label>E-mail<input id="u-mail" type="email" value="'+E(u.mail)+'"></label><label>Profil<select id="u-pf">'+b.profils.map(p=>'<option value="'+p.id+'"'+(p.id===u.profil?' selected':'')+'>'+E(p.lib)+'</option>').join('')+'</select></label></div>'
    +'<p class="lbl">Comptes clients autorisés (isolation : l\'utilisateur ne voit que les données de ces comptes)</p><div class="checks">'+P.ERP.comptes.map(c=>'<label class="chk"><input type="checkbox" value="'+c.id+'"'+(u.comptes.includes(c.id)?' checked':'')+'> '+E(c.id+' · '+c.nom)+'</label>').join('')+'</div></div>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.enregUtilisateur('+(id?'\''+id+'\'':'null')+')">'+(id?'Enregistrer':'Créer et envoyer l\'invitation')+'</button>'); };
P.nouvelUtilisateur = compte => P.ficheUtilisateur(null, compte);
P.enregUtilisateur = id => { const b=B(), v=k=>document.getElementById(k).value.trim(), C=[...document.querySelectorAll('#overlay .checks input:checked')].map(x=>x.value);
  if(!v('u-nom')||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('u-mail'))) return P.toast('Champs obligatoires','Nom et e-mail valide','err'); if(!C.length) return P.toast('Associez au moins un compte client','','err');
  if(id){ Object.assign(b.utilisateurs.find(x=>x.id===id), {nom:v('u-nom'), mail:v('u-mail'), profil:v('u-pf'), comptes:C}); adm('Modification de l\'utilisateur', id); }
  else { const nid=v('u-id').toLowerCase(); if(!/^[a-z0-9._-]{3,}$/.test(nid)) return P.toast('Identifiant invalide','3 caractères minimum : lettres, chiffres, point, tiret','err'); if(b.utilisateurs.some(x=>x.id===nid)) return P.toast('Identifiant déjà utilisé','','err');
    b.utilisateurs.push({id:nid, nom:v('u-nom'), mail:v('u-mail'), mdp:'demo', profil:v('u-pf'), comptes:C, actif:true, cree:P.d(new Date())}); adm('Création de l\'utilisateur', nid); }
  P.fermer(); P.render(); P.toast(id?'Utilisateur modifié':'Utilisateur créé', id?'':'E-mail d\'activation envoyé · mot de passe de démonstration : demo'); };
P.bloquer = id => { const u=B().utilisateurs.find(x=>x.id===id);
  if(u.actif) return P.modal('Bloquer '+E(id), '<div class="form"><label>Motif du blocage<input id="u-motif" value="Bloqué par l\'administrateur"></label><p class="mini">L\'utilisateur ne peut plus se connecter jusqu\'à sa réactivation.</p></div>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.confBloquer(\''+id+'\')">Bloquer</button>');
  u.actif=true; u.motifBlocage=''; adm('Réactivation de l\'utilisateur', id); P.render(); P.toast('Utilisateur réactivé', id); };
P.confBloquer = id => { const u=B().utilisateurs.find(x=>x.id===id); u.actif=false; u.motifBlocage=document.getElementById('u-motif').value; adm('Blocage de l\'utilisateur', id+' · '+u.motifBlocage); P.fermer(); P.render(); P.toast('Utilisateur bloqué', id); };
P.reinitMdp = id => { const u=B().utilisateurs.find(x=>x.id===id); adm('Réinitialisation du mot de passe', id); P.toast('Lien de réinitialisation envoyé', u.mail+' · valable 1 heure'); };

/* ══ Profils et modules ══ */
P.ADM['/a/profils'] = () => { const b=B(), M=P.MODULES, fixe=k=>['dashboard','profil'].includes(k);
  return P.page('Profils et modules', 'Droits d\'accès par profil et modules ouverts sur le portail', '<button class="btn btn-s" onclick="P.nouveauProfil()">+ Nouveau profil</button>',
    P.carte('Modules accessibles sur le portail', '<p class="mini">Un module désactivé disparaît pour tous les utilisateurs, quel que soit leur profil.</p><div class="checks">'+M.map(m=>'<label class="chk"><input type="checkbox"'+(b.config.modulesActifs.includes(m.k)?' checked':'')+(fixe(m.k)?' disabled':'')+' onchange="P.modActif(\''+m.k+'\',this.checked)"> '+E(m.l)+'</label>').join('')+'</div>')
    +P.carte('Droits par profil', '<div class="tbl-sc"><table class="tbl mat"><thead><tr><th>Module</th>'+b.profils.map(p=>'<th class="c">'+E(p.lib)+'</th>').join('')+'</tr></thead><tbody>'
      +M.map(m=>'<tr><td>'+E(m.l)+'</td>'+b.profils.map(p=>'<td class="c"><input type="checkbox" aria-label="'+E(p.lib)+' : '+E(m.l)+'"'+(p.modules.includes(m.k)?' checked':'')+(fixe(m.k)?' disabled':'')+' onchange="P.droit(\''+p.id+'\',\''+m.k+'\',this.checked)"></td>').join('')+'</tr>').join('')
      +'<tr><td><b>Gère les utilisateurs de son compte</b></td>'+b.profils.map(p=>'<td class="c"><input type="checkbox" aria-label="'+E(p.lib)+' : gestion des utilisateurs"'+(p.gereUtilisateurs?' checked':'')+' onchange="P.droitU(\''+p.id+'\',this.checked)"></td>').join('')+'</tr>'
      +'<tr><td>Utilisateurs</td>'+b.profils.map(p=>'<td class="c">'+b.utilisateurs.filter(u=>u.profil===p.id).length+'</td>').join('')+'</tr></tbody></table></div>')); };
P.modActif = (k, on) => { const L=B().config.modulesActifs, i=L.indexOf(k); if(on&&i<0) L.push(k); if(!on&&i>=0) L.splice(i,1); adm((on?'Activation':'Désactivation')+' du module', k); P.toast('Module '+(on?'activé':'désactivé'), (P.MODULES.find(m=>m.k===k)||{}).l); };
P.droit = (p, k, on) => { const pf=B().profils.find(x=>x.id===p), i=pf.modules.indexOf(k); if(on&&i<0) pf.modules.push(k); if(!on&&i>=0) pf.modules.splice(i,1); adm('Droit '+(on?'accordé':'retiré'), pf.lib+' · '+k); };
P.droitU = (p, on) => { B().profils.find(x=>x.id===p).gereUtilisateurs=on; adm('Gestion des utilisateurs '+(on?'accordée':'retirée'), p); };
P.nouveauProfil = () => P.modal('Nouveau profil', '<div class="form"><div class="fr"><label>Code<input id="pf-id" placeholder="ex. LOGISTIQUE"></label><label>Libellé<input id="pf-lib" placeholder="ex. Responsable logistique"></label></div></div>',
  '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.creerProfil()">Créer</button>');
P.creerProfil = () => { const id=document.getElementById('pf-id').value.trim().toUpperCase(), lib=document.getElementById('pf-lib').value.trim();
  if(!/^[A-Z0-9_]{3,}$/.test(id)||!lib) return P.toast('Code et libellé obligatoires','','err'); if(B().profils.some(p=>p.id===id)) return P.toast('Code déjà utilisé','','err');
  B().profils.push({id:id, lib:lib, modules:['dashboard','notifications','profil'], gereUtilisateurs:false}); adm('Création du profil', id); P.fermer(); P.render(); };

/* ══ Notifications ══ */
P.ADM['/a/notifications'] = () => { const b=B();
  return P.page('Paramétrage des notifications', 'Événements notifiés aux clients dans le portail et par e-mail', '',
    '<div class="grid2 g-60-40">'+P.carte('Événements', '<div class="tbl-sc"><table class="tbl"><thead><tr><th>Événement</th><th class="c">Actif</th></tr></thead><tbody>'+b.notifTypes.map(t=>'<tr><td>'+E(t.l)+'</td><td class="c"><input type="checkbox" aria-label="'+E(t.l)+'"'+(t.actif?' checked':'')+' onchange="P.notifActif(\''+t.k+'\',this.checked)"></td></tr>').join('')+'</tbody></table></div>'
      +'<div class="form"><div class="fr"><label>Expéditeur des e-mails<input value="'+E(b.config.mailExpediteur)+'" onchange="P.B.config.mailExpediteur=this.value;P.sauver()"></label></div><p class="mini">Chaque utilisateur choisit ensuite dans son profil ce qu\'il reçoit dans le portail et par e-mail.</p></div>')
    +P.carte('Aperçu de l\'e-mail « Nouvelle facture »', '<div class="mail"><div class="mail-h">'+E(b.marque.nom)+' · '+E(b.marque.sousTitre)+'</div><div class="mail-b"><p>Bonjour,</p><p>Une nouvelle facture est disponible dans votre espace client :</p><p><b>FAC-2026-000245</b> · 1 254 000 Ar TTC · échéance le 13/09/2026</p><p><span class="lk">Consulter la facture</span></p><p class="mini">Vous recevez cet e-mail selon vos préférences de notification. Expéditeur : '+E(b.config.mailExpediteur)+'</p></div></div>')+'</div>'); };
P.notifActif = (k, on) => { B().notifTypes.find(t=>t.k===k).actif=on; adm('Notification '+(on?'activée':'désactivée'), k); };

/* ══ Journaux ══ */
const cleD = d => { const m=/^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(d)||[]; return m.length?m[3]+m[2]+m[1]+m[4]+m[5]:d; };
P.ADM['/a/journal'] = () => { const J=B().journal, og=P.OG.jr||'tout';
  const L = og==='cnx' ? J.filter(j=>['Connexion','Déconnexion','Échec de connexion'].includes(j.t)) : og==='doc' ? J.filter(j=>['Consultation','Téléchargement','Export','Accès refusé'].includes(j.t)) : og==='adm' ? J.filter(j=>['Administration','Modification'].includes(j.t)) : J;
  return P.page('Journaux', 'Traçabilité des connexions, des accès aux documents et des opérations', '',
    P.onglets('jr', [['tout','Toutes les opérations',J.length],['cnx','Connexions'],['doc','Accès aux documents'],['adm','Administration']], og)
    +P.carte('', P.table('jr-'+og, L, [{k:'d', l:'Date', s:r=>cleD(r.d)},{k:'t', l:'Événement', f:r=>P.badge(r.t), v:r=>r.t},{k:'u', l:'Utilisateur'},{k:'c', l:'Compte'},{k:'det', l:'Détail'},{k:'ip', l:'Adresse IP'}],
      {filtres:[{k:'t', l:'Événement', v:r=>r.t},{k:'u', l:'Utilisateur', v:r=>r.u}], export:'journal-'+og, parPage:15, ligneCl:r=>r.t==='Accès refusé'?'bad':''}))); };

/* ══ Synchronisation ERP ══ */
P.ADM['/a/sync'] = () => { const b=B(), c=b.config;
  return P.page('Synchronisation avec l\'ERP', 'L\'ERP est la source de référence : le portail lit ses données par API REST et conserve un cache', '<button class="btn btn-p" onclick="P.syncAdmin()">'+P.ic('sync',16)+' Synchroniser maintenant</button>',
    P.carte('Source des données', P.SHOP.actif ? '<p>'+P.ic('plug',16)+' <b>Liée à la maquette SoftShop</b> (../index.html) : clients, articles et tarifs, devis, commandes, livraisons, factures, avoirs et règlements du Shop. Dernière publication le <b>'+E(new Date(P.SHOP.snap.publie).toLocaleString('fr-FR'))+'</b> · '+P.SHOP.snap.clients.length+' clients · '+P.SHOP.snap.docs.length+' pièces · '+P.SHOP.snap.reglements.length+' règlement(s) saisi(s). L\'historique antérieur au 01/08/2026 vient de l\'ERP de démonstration, avec les mêmes clients et articles.</p><p class="mini">Toute modification faite dans SoftShop (facture, livraison, règlement…) est publiée automatiquement et reprise ici en direct, ou à la prochaine synchronisation.</p>'
      : '<p>'+P.ic('plug',16)+' <b>Maquette SoftShop non détectée</b> : le portail affiche les données de démonstration. Ouvrez la maquette SoftShop (../index.html) dans ce navigateur : elle publie ses données et le portail s\'y relie aussitôt.</p>')
    +'<div class="grid2">'+P.carte('Paramètres', '<div class="form"><div class="fr"><label>Mode du connecteur<select onchange="P.API.mode=this.value;P.toast(\'Mode du connecteur\', this.value===\'rest\'?\'API REST : branchement réel non disponible en démonstration\':this.value===\'shop\'?\'Maquette SoftShop\':\'Données de démonstration\')">'+(P.SHOP.actif?'<option value="shop"'+(P.API.mode==='shop'?' selected':'')+'>Maquette SoftShop (liée)</option>':'')+'<option value="demo"'+(P.API.mode==='demo'?' selected':'')+'>Démonstration (données fictives)</option><option value="rest"'+(P.API.mode==='rest'?' selected':'')+'>API REST de l\'ERP</option></select></label><label>URL de l\'API<input value="'+E(P.API.baseUrl)+'" onchange="P.API.baseUrl=this.value"></label></div>'
      +'<div class="fr"><label>Synchronisation automatique (minutes)<input type="number" min="5" value="'+c.syncAutoMin+'" onchange="P.B.config.syncAutoMin=Math.max(5,+this.value);P.sauver();P.planifierSync()"></label><label>Durée de vie du cache (minutes)<input type="number" min="1" value="'+c.cacheTtlMin+'" onchange="P.B.config.cacheTtlMin=Math.max(1,+this.value);P.sauver()"></label></div>'
      +'<label class="chk"><input type="checkbox"'+(c.simulerErreurs?' checked':'')+' onchange="P.B.config.simulerErreurs=this.checked;P.sauver()"> Simuler des erreurs ponctuelles (démonstration de la supervision)</label>'
      +'<p class="mini">Authentification : '+E(P.API.auth)+'. Synchronisation incrémentale par date de modification et flux d\'événements (mises à jour, suppressions). Nouvelle tentative automatique ×3 avec délai croissant.</p></div>')
    +P.carte('État', '<dl class="dl"><dt>Dernière synchronisation</dt><dd>'+E(b.derniereSync||'—')+'</dd><dt>Âge du cache</dt><dd>'+P.cacheAge()+' min · durée de vie '+c.cacheTtlMin+' min</dd><dt>Synchronisation automatique</dt><dd>toutes les '+c.syncAutoMin+' min</dd><dt>Erreurs récentes</dt><dd>'+b.syncLogs.filter(s=>!s.ok).length+'</dd></dl>')+'</div>'
    +P.carte('Historique des échanges', P.table('sync', b.syncLogs, [{k:'d', l:'Date', s:r=>cleD(r.d)},{k:'mode', l:'Déclenchement'},{k:'ent', l:'Données'},{k:'nb', l:'Modifications', a:'r'},{k:'ms', l:'Durée', a:'r', f:r=>P.n(r.ms)+' ms'},{k:'ok', l:'Résultat', f:r=>P.badge(r.ok?'OK':'Erreur'), v:r=>r.ok?'OK':'Erreur'},{k:'msg', l:'Message'},
      {l:'', tri:false, x:false, f:r=>r.ok?'':'<button class="btn btn-l" onclick="event.stopPropagation();P.syncAdmin()">Relancer</button>'}], {filtres:[{k:'ok', l:'Résultat', v:r=>r.ok?'OK':'Erreur'}], ligneCl:r=>r.ok?'':'bad', parPage:10, export:'historique-synchronisation'}))
    +P.carte('Points d\'accès de l\'API ERP', '<div class="tbl-sc"><table class="tbl"><thead><tr><th>Données</th><th>Requête</th><th>Contenu</th></tr></thead><tbody>'+P.API.endpoints.map(e=>'<tr><td><b>'+e[0]+'</b></td><td class="mono">'+E(e[1])+'</td><td>'+E(e[2])+'</td></tr>').join('')+'</tbody></table></div>')); };

/* ══ Sécurité ══ */
P.ADM['/a/securite'] = () => { const c=B().config;
  return P.page('Sécurité et sessions', 'Règles appliquées à tous les utilisateurs du portail', '',
    P.carte('', '<div class="form"><div class="fr"><label>Déconnexion après inactivité (minutes)<input type="number" min="1" max="120" value="'+c.inactiviteMin+'" onchange="P.B.config.inactiviteMin=Math.max(1,+this.value);P.sauver();P.toast(\'Délai d\\\'inactivité enregistré\', this.value+\' min\')"></label><label>Longueur minimale du mot de passe<input type="number" min="6" value="'+c.mdpMin+'" onchange="P.B.config.mdpMin=Math.max(6,+this.value);P.sauver()"></label></div>'
      +'<div class="fr"><label>Tentatives avant verrouillage<input type="number" min="3" value="'+c.tentativesMax+'" onchange="P.B.config.tentativesMax=Math.max(3,+this.value);P.sauver()"></label></div></div>'
      +'<ul class="liste">'+['Communications chiffrées en HTTPS (TLS 1.2+), en-têtes HSTS et CSP','Mots de passe hachés (Argon2id) côté serveur, jamais stockés en clair','Jeton de session signé, invalidé à la déconnexion et après inactivité','Isolation stricte : chaque requête API filtre sur les comptes clients de l\'utilisateur ; les documents sont servis par identifiant contrôlé côté serveur','Journalisation des connexions, consultations, téléchargements et refus d\'accès','API ERP protégée (OAuth 2.0, liste blanche d\'IP, limitation de débit)','Sauvegarde quotidienne chiffrée de la base du portail, conservée 30 jours'].map(x=>'<li>'+P.ic('check',16)+' '+x+'</li>').join('')+'</ul>'
      +'<div class="fa"><button class="btn btn-s" onclick="if(confirm(\'Réinitialiser toutes les données du portail de démonstration ?\')){P.reinitialiser();P.deconnecter(\'Démonstration réinitialisée\');}">Réinitialiser la démonstration</button></div>')); };

/* ══ Identité visuelle ══ */
P.ADM['/a/identite'] = () => { const m=B().marque;
  return P.page('Identité visuelle', 'Logo, nom et couleurs du portail', '',
    '<div class="grid2">'+P.carte('Paramètres', '<div class="form"><div class="fr"><label>Nom affiché<input value="'+E(m.nom)+'" oninput="P.marque(\'nom\',this.value)"></label><label>Sous-titre<input value="'+E(m.sousTitre)+'" oninput="P.marque(\'sousTitre\',this.value)"></label></div>'
      +'<div class="fr"><label>Logo (initiales)<input maxlength="3" value="'+E(m.logo)+'" oninput="P.marque(\'logo\',this.value)"></label><label>Couleur principale<input type="color" value="'+E(m.couleur)+'" oninput="P.marque(\'couleur\',this.value)"></label><label>Couleur d\'accent<input type="color" value="'+E(m.accent)+'" oninput="P.marque(\'accent\',this.value)"></label></div>'
      +'<div class="fa"><button class="btn btn-s" onclick="P.marqueDefaut()">Couleurs par défaut</button></div></div>')
    +P.carte('Aperçu', '<div class="apercu-marque"><div class="am-side"><div class="logo-b">'+E(m.logo)+'</div><b>'+E(m.nom)+'</b><span>'+E(m.sousTitre)+'</span></div><div class="am-c"><button class="btn btn-p">Bouton principal</button> '+P.badge('Réglée')+' <span class="lk">Lien</span></div></div>')+'</div>'); };
P.marque = (k, v) => { B().marque[k]=v; P.sauver(); P.appliquerMarque(); clearTimeout(P._tm); P._tm=setTimeout(()=>P.render(), 500); };
P.marqueDefaut = () => { Object.assign(B().marque, {couleur:'#2E427B', accent:'#E1C340'}); P.sauver(); P.appliquerMarque(); P.render(); };

/* ══ Architecture ══ */
const boite = (t, x, y, w, c) => '<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="58" rx="10" fill="'+c+'" stroke="#94a3b8"/>'+t.map((l,i)=>'<text x="'+(x+w/2)+'" y="'+(y+(t.length===1?34:24+i*17))+'" text-anchor="middle" class="'+(i?'ab2':'ab1')+'">'+E(l)+'</text>').join('')+'</g>';
const fl = (x1,y1,x2,y2,t) => '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="#64748b" stroke-width="1.8" marker-end="url(#fl)"/>'+(t?'<text x="'+((x1+x2)/2)+'" y="'+((y1+y2)/2-6)+'" text-anchor="middle" class="ax">'+E(t)+'</text>':'');
P.ADM['/a/architecture'] = () => P.page('Architecture et intégration ERP', 'Schéma technique, flux et modèle de données du portail', '',
  P.carte('Schéma d\'architecture', '<div class="tbl-sc"><svg viewBox="0 0 980 300" class="archi" role="img" aria-label="Architecture du portail client"><defs><marker id="fl" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8z" fill="#64748b"/></marker></defs>'
    +boite(['Navigateur client','ordinateur · tablette · mobile'],10,120,160,'#eef2ff')+boite(['Frontend Web','application responsive'],215,120,150,'#dbeafe')
    +boite(['API REST du portail','authentification · droits · isolation'],410,120,190,'#dcfce7')+boite(['Connecteur ERP','synchronisation · cache · erreurs'],650,40,180,'#fef3c7')
    +boite(['Gestion documentaire','PDF de l\'ERP, accès contrôlé'],650,200,180,'#fae8ff')+boite(['ERP','source de référence'],870,120,100,'#fee2e2')
    +boite(['Base du portail','utilisateurs · droits · journal · cache'],410,225,190,'#f1f5f9')+boite(['Service e-mail','notifications'],215,225,150,'#ecfeff')
    +fl(170,149,213,149,'HTTPS')+fl(365,149,408,149,'JSON · JWT')+fl(600,140,648,75,'')+fl(600,160,648,225,'')+fl(830,69,868,140,'API REST · OAuth 2.0')+fl(830,229,868,160,'')+fl(505,178,505,223,'')+fl(410,250,367,250,'')
    +'</svg></div>')
  +'<div class="grid2">'+P.carte('Principes', '<ul class="liste">'+['L\'ERP reste la source de référence : aucune saisie commerciale, logistique ou financière dans le portail','Lecture par API REST sécurisée ; cache local à durée de vie courte pour les performances','Synchronisation incrémentale automatique et à la demande ; suppressions reçues par flux d\'événements','Chaque requête du portail filtre sur les comptes clients de l\'utilisateur (isolation)','Documents PDF générés par l\'ERP, servis par le portail après contrôle du compte','Développement modulaire : chaque module du menu est indépendant et activable','Prototype : js/donnees.js simule l\'ERP ; js/api.js porte le connecteur (mode « rest » à brancher)'].map(x=>'<li>'+x+'</li>').join('')+'</ul>')
  +P.carte('Modèle de données du portail', '<div class="tbl-sc"><table class="tbl"><thead><tr><th>Table</th><th>Contenu</th></tr></thead><tbody>'+[['utilisateur','id, nom, e-mail, hachage du mot de passe, profil, actif, motif de blocage, création'],['utilisateur_compte','utilisateur ↔ compte client ERP (droits d\'accès aux données)'],['compte_portail','compte client ERP, actif, date d\'ouverture'],['profil · profil_module','profils et modules autorisés'],['notification · preference_notification','notifications émises, lues ; canaux portail et e-mail par utilisateur'],['journal','date, utilisateur, compte, type, détail, adresse IP'],['session','jeton, utilisateur, dernière activité, expiration'],['sync_log · sync_curseur','échanges avec l\'ERP, erreurs, curseurs incrémentaux'],['cache_*','copie temporaire des données ERP avec date de validité'],['parametre','identité visuelle, sécurité, synchronisation']].map(r=>'<tr><td class="mono">'+r[0]+'</td><td>'+r[1]+'</td></tr>').join('')+'</tbody></table></div>')+'</div>'
  +P.carte('Données lues dans l\'ERP', '<div class="grid3"><div><h4>Commerciales</h4><p class="mini">Clients et contacts · articles et tarifs autorisés · devis · commandes · factures · avoirs</p></div><div><h4>Logistiques</h4><p class="mini">Bons de livraison · détails des livraisons · quantités commandées et livrées · reliquats · états d\'avancement</p></div><div><h4>Financières</h4><p class="mini">Échéances · règlements et affectations · soldes · encours · relevés de compte</p></div></div>'));
})();
