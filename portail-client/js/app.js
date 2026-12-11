/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — APPLICATION
   Connexion (verrouillage après échecs, mot de passe oublié), session (déconnexion après
   inactivité), routeur, mise en page client et administration, sélecteur de compte,
   centre de notifications, synchronisation automatique, identité visuelle.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, E = P.esc;
P.charger();
const app = document.getElementById('app');
P.S.essais = {};

/* ── Identité visuelle ── */
P.appliquerMarque = () => { const m=P.B.marque, r=document.documentElement.style;
  /* anciennes couleurs par défaut du portail → charte du Shop (marine 700 / or 300) */
  if(String(m.couleur).toLowerCase()==='#1f3a8a' && String(m.accent).toLowerCase()==='#d97706'){ m.couleur='#2E427B'; m.accent='#E1C340'; if(P.sauver) P.sauver(); } r.setProperty('--brand', m.couleur); r.setProperty('--accent', m.accent); document.title = m.nom+' · '+m.sousTitre; };
P.appliquerMarque();

/* ── Navigation ── */
P.route = () => decodeURIComponent((location.hash||'').slice(1)) || '';
P.go = r => { if(P.route()===r) P.render(); else location.hash = r; window.scrollTo(0,0); };
window.addEventListener('hashchange', () => { P.fermer(); P.render(); window.scrollTo(0,0); });
const resoudre = (table, r) => { if(table[r]) return [table[r], null];
  const m=/^(\/[^/]+(?:\/[^/]+)?)\/([^/]+)$/.exec(r); if(m && table[m[1]+'/:n']) return [table[m[1]+'/:n'], m[2]];
  const m2=/^(\/[^/]+)\/(.+)$/.exec(r); if(m2 && table[m2[1]+'/:n']) return [table[m2[1]+'/:n'], m2[2]]; return [null, null]; };

/* ══ Connexion ══ */
const DEMO = [['tana.admin','demo','Administrateur client · BOUTIQUE TANA CENTRE'],['tana.compta','demo','Comptable · factures, règlements, relevé'],['tana.achats','demo','Acheteur · devis, commandes, livraisons'],['groupe.direction','demo','RESTAURANT LE JARDIN + HOTEL LE LOKARO · 2 comptes, 2 sociétés'],['jardin.econome','demo','Acheteur · RESTAURANT LE JARDIN'],['mahamasina','demo','Utilisateur bloqué (démonstration)'],['admin','admin','Administrateur du portail (entreprise)']];
const ecranConnexion = msg => { const m=P.B.marque;
  return '<div class="login"><div class="login-g"><div class="logo-b grand">'+E(m.logo)+'</div><h1>'+E(m.nom)+'</h1><p>'+E(m.sousTitre)+'</p><ul><li>'+P.ic('cmd',18)+' Suivi de vos commandes et livraisons</li><li>'+P.ic('fac',18)+' Factures, règlements et échéancier</li><li>'+P.ic('rel',18)+' Relevé de compte et documents PDF</li><li>'+P.ic('bell',18)+' Notifications par e-mail</li></ul><p class="mini">Données synchronisées avec l\'ERP · connexion sécurisée HTTPS</p></div>'
    +'<div class="login-f"><form onsubmit="event.preventDefault();P.connecter()" autocomplete="on"><h2>Connexion à votre espace</h2>'
    +(msg?'<div class="alerte" role="alert">'+msg+'</div>':'')
    +'<label>Identifiant<input id="l-id" autocomplete="username" required autofocus></label><label>Mot de passe<input id="l-mdp" type="password" autocomplete="current-password" required></label>'
    +'<button class="btn btn-p btn-big" type="submit">Se connecter</button><button type="button" class="btn btn-l" onclick="P.oubli()">Mot de passe oublié ?</button></form>'
    +(P.fidPublic?'<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--neutral-200,#e5e7eb)"><button type="button" class="btn btn-l" style="width:100%" onclick="P.fidPublic()">'+P.ic('gift',16)+' Consulter mes points de fidélité · sans connexion</button></div>':'')
    +'<div class="demo"><h4>Comptes de démonstration</h4>'+DEMO.map(d=>'<button class="demo-b" onclick="P.remplir(\''+d[0]+'\',\''+d[1]+'\')"><b>'+d[0]+'</b><span>'+E(d[2])+'</span></button>').join('')+'<p class="mini">Mot de passe : demo (admin : admin) · date de référence des données : '+P.d(P.REF)+'</p>'+sourceDonnees()+'</div></div></div>'; };
const sourceDonnees = () => P.SHOP.actif ? '<p class="mini src-ok">'+P.ic('plug',14)+' Données liées à la maquette SoftShop · publiées le '+E(new Date(P.SHOP.snap.publie).toLocaleString('fr-FR'))+'</p>'
  : '<p class="mini src-ko">'+P.ic('plug',14)+' Maquette SoftShop non détectée : données de démonstration. Ouvrez une fois ../index.html (SoftShop) dans ce navigateur pour lier les données.</p>';
P.remplir = (i, m) => { document.getElementById('l-id').value=i; document.getElementById('l-mdp').value=m; P.connecter(); };
P.connecter = () => {
  const id=document.getElementById('l-id').value.trim().toLowerCase(), mdp=document.getElementById('l-mdp').value, B=P.B;
  const ad=B.admins.find(a=>a.id===id);
  if(ad){ if(ad.mdp!==mdp) return echec(id); P.S.user={id:ad.id, nom:ad.nom, comptes:[]}; P.S.admin=true; P.S.comptes=[]; P.journaliser('Connexion', 'Connexion à l\'administration'); return demarrer('/a/supervision'); }
  const u=B.utilisateurs.find(x=>x.id===id);
  if(!u || u.mdp!==mdp) return echec(id);
  if(!u.actif){ B.journal.unshift({d:P.fmtD(new Date()), u:u.id, c:u.comptes.join(', '), t:'Échec de connexion', det:'Compte bloqué : '+(u.motifBlocage||''), ip:'41.188.12.45'}); P.sauver();
    app.innerHTML=ecranConnexion('Votre accès est bloqué. '+E(u.motifBlocage||'')+'<br>Contactez votre commercial ou '+E(B.config.mailExpediteur)+'.'); return; }
  const comptes=u.comptes.filter(c=>(B.comptesPortail[c]||{}).actif);
  if(!comptes.length){ app.innerHTML=ecranConnexion('Le compte client associé à votre accès est désactivé sur le portail.'); return; }
  P.S.essais[id]=0; P.S.user=u; P.S.admin=false; P.S.comptes=comptes; P.S.compteSel=comptes.length>1?'*':comptes[0];
  P.journaliser('Connexion', 'Connexion réussie'); demarrer('/dashboard');
  const nl=P.nonLues(); if(nl) P.toast('Bienvenue '+u.nom.split(' ')[0], nl+' notification(s) non lue(s)');
};
const echec = id => { const B=P.B, n=P.S.essais[id]=(P.S.essais[id]||0)+1, u=B.utilisateurs.find(x=>x.id===id);
  B.journal.unshift({d:P.fmtD(new Date()), u:id||'inconnu', c:'', t:'Échec de connexion', det:'Identifiant ou mot de passe incorrect (tentative '+n+')', ip:'41.188.12.45'}); P.sauver();
  if(u && n>=B.config.tentativesMax){ u.actif=false; u.motifBlocage='Verrouillé après '+n+' tentatives de connexion échouées'; P.sauver(); app.innerHTML=ecranConnexion('Compte verrouillé après '+n+' tentatives. Utilisez « Mot de passe oublié » ou contactez l\'administrateur.'); return; }
  app.innerHTML=ecranConnexion('Identifiant ou mot de passe incorrect'+(u?' · '+(B.config.tentativesMax-n)+' tentative(s) restante(s)':'')+'.'); };
const demarrer = r => { P.S.derniereActivite=Date.now(); P.S.alerteSession=false; P.TS={}; P.OG={}; P.F={per:'12m', du:'', au:'', soc:'', etab:''}; if(location.hash==='#'+r) P.render(); else location.hash=r; P.planifierSync(); };
P.deconnecter = msg => { if(P.S.user) P.journaliser('Déconnexion', msg||'Déconnexion'); P.S.user=null; P.S.admin=false; P.S.comptes=[]; P.fermer(); history.replaceState(null,'',location.pathname); app.innerHTML=ecranConnexion(msg?E(msg):''); };

/* Mot de passe oublié : code envoyé par e-mail (simulé), nouveau mot de passe */
P.oubli = () => P.modal('Mot de passe oublié', '<div class="form"><p class="mini">Saisissez votre identifiant ou votre e-mail : un code de réinitialisation valable 15 minutes vous est envoyé.</p><label>Identifiant ou e-mail<input id="o-id"></label></div>',
  '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.oubliCode()">Envoyer le code</button>', 's');
P.oubliCode = () => { const v=document.getElementById('o-id').value.trim().toLowerCase(), u=P.B.utilisateurs.find(x=>x.id===v||x.mail.toLowerCase()===v);
  P.S.reinit = u ? {id:u.id, code:String(100000+Math.floor(Math.random()*900000))} : null;
  if(u) P.toast('E-mail envoyé (simulation)', 'À '+u.mail+' · code '+P.S.reinit.code, 'info');
  P.modal('Réinitialiser le mot de passe', '<div class="form"><p class="mini">Si l\'identifiant existe, un code a été envoyé à l\'adresse e-mail associée.</p><label>Code reçu<input id="o-code" inputmode="numeric"></label><label>Nouveau mot de passe<input id="o-m1" type="password" autocomplete="new-password"></label><label>Confirmation<input id="o-m2" type="password" autocomplete="new-password"></label><p class="mini">'+P.B.config.mdpMin+' caractères minimum, une majuscule, un chiffre et un caractère spécial.</p></div>',
    '<button class="btn btn-s" onclick="P.fermer()">Annuler</button><span class="sp"></span><button class="btn btn-p" onclick="P.oubliValider()">Réinitialiser</button>', 's'); };
P.oubliValider = () => { const r=P.S.reinit, g=id=>document.getElementById(id).value;
  if(!r || g('o-code').trim()!==r.code) return P.toast('Code incorrect','','err');
  if(!P.mdpOk(g('o-m1'))) return P.toast('Mot de passe trop faible','','err'); if(g('o-m1')!==g('o-m2')) return P.toast('Les deux saisies diffèrent','','err');
  const u=P.B.utilisateurs.find(x=>x.id===r.id); u.mdp=g('o-m1'); if(/tentatives/.test(u.motifBlocage||'')){ u.actif=true; u.motifBlocage=''; } P.S.essais[u.id]=0;
  P.B.journal.unshift({d:P.fmtD(new Date()), u:u.id, c:u.comptes.join(', '), t:'Modification', det:'Réinitialisation du mot de passe par e-mail', ip:'41.188.12.45'}); P.sauver();
  P.fermer(); P.toast('Mot de passe réinitialisé', 'Connectez-vous avec votre nouveau mot de passe'); };

/* ══ Session : déconnexion après inactivité ══ */
['mousemove','keydown','click','touchstart','scroll'].forEach(ev=>document.addEventListener(ev, ()=>{ P.S.derniereActivite=Date.now(); if(P.S.alerteSession){ P.S.alerteSession=false; P.fermer(); } }, {passive:true}));
setInterval(()=>{ if(!P.S.user) return; const lim=P.B.config.inactiviteMin*60000, ina=Date.now()-P.S.derniereActivite;
  if(ina>=lim) return P.deconnecter('Session expirée après '+P.B.config.inactiviteMin+' minute(s) d\'inactivité. Reconnectez-vous.');
  if(ina>=lim-60000 && !P.S.alerteSession){ P.S.alerteSession=true; P.modal('Votre session va expirer', '<p>Sans activité, vous serez déconnecté dans moins d\'une minute.</p>', '<span class="sp"></span><button class="btn btn-p" onclick="P.S.derniereActivite=Date.now();P.S.alerteSession=false;P.fermer()">Rester connecté</button>', 's'); }
}, 5000);

/* ══ Lien en direct avec la maquette Shop : toute publication du Shop (autre onglet) met le portail à jour ══ */
window.addEventListener('storage', e=>{ if(e.key!==P.SHOP.cle) return; if(!P.S.user){ P.lierShop(P.lireShop()); return; }
  P.synchroniser('Temps réel (maquette Shop)', (ok, det, m)=>{ if(m && m.n){ if(!document.querySelector('#overlay .mod')) P.render(); P.toast('Données mises à jour depuis SoftShop', m.n+' modification(s) : '+m.liste.slice(0,3).join(', ')+(m.n>3?'…':''), 'info'); } }); });

/* ══ Synchronisation automatique ══ */
const majBandeau = () => { const s=document.getElementById('sync-etat'); if(s) s.textContent=(P.SHOP.actif?'SoftShop':'ERP')+' · '+(P.B.derniereSync||'—'); };
P.planifierSync = () => { clearInterval(P._sync); P._sync=setInterval(()=>{ if(P.S.user) P.synchroniser('Automatique', majBandeau); }, P.B.config.syncAutoMin*60000); };
P.actualiser = () => { const b=document.getElementById('btn-sync'); if(b) b.classList.add('tourne');
  P.synchroniser('À la demande ('+P.S.user.id+')', ok=>{ P.render(); P.toast(ok?'Données à jour':'Actualisation partielle', ok?'Synchronisé avec '+(P.SHOP.actif?'la maquette SoftShop':'l\'ERP')+' · '+P.B.derniereSync:'Certaines données n\'ont pas pu être rafraîchies ; les dernières données connues restent affichées', ok?'ok':'warn'); }); };

/* ══ Mise en page ══ */
P.basculerMenu = () => document.body.classList.toggle('menu-ouvert');
const nav = (items, r) => items.map(i=>{ const on = r===i[0] || r.indexOf(i[0]+'/')===0; return '<a href="#'+i[0]+'" class="nav-i'+(on?' on':'')+'"'+(on?' aria-current="page"':'')+' onclick="document.body.classList.remove(\'menu-ouvert\')">'+P.ic(i[2],19)+'<span>'+E(i[1])+'</span>'+(i[3]?'<span class="nb">'+i[3]+'</span>':'')+'</a>'; }).join('');
P.render = () => {
  if(!P.S.user){ app.innerHTML=ecranConnexion(''); return; }
  let r=P.route(); const admin=P.S.admin, m=P.B.marque;
  if(admin && r.indexOf('/a/')!==0) r='/a/supervision';
  if(!admin && (r.indexOf('/a/')===0 || !r)) r='/dashboard';
  let [fn, arg] = resoudre(admin?P.ADM:P.ECR, r);
  if(!admin && fn){ const mod=r.split('/')[1]; if(P.MODULES.some(x=>x.k===mod) && !P.peut(mod)){ P.toast('Module non autorisé', 'Votre profil n\'a pas accès à ce module', 'err'); r='/dashboard'; [fn,arg]=resoudre(P.ECR, r); } }
  if(!fn){ r=admin?'/a/supervision':'/dashboard'; [fn,arg]=resoudre(admin?P.ADM:P.ECR, r); }
  const nl = admin ? 0 : P.nonLues();
  const items = admin ? P.MENU_ADMIN : P.MODULES.filter(x=>P.peut(x.k) && x.k!=='notifications').map(x=>['/'+x.k, x.l, x.ic, 0]);   /* Notifications : accessibles par la cloche du bandeau, pas dans le menu */
  let contenu=''; try{ contenu = fn(arg); }catch(e){ console.error(e); contenu='<div class="card refus"><h2>Erreur d\'affichage</h2><p class="mini">'+E(e.message)+'</p></div>'; }
  const u=P.S.user, multiC=!admin&&P.S.comptes.length>1;
  app.innerHTML = '<a class="skip" href="#contenu" onclick="event.preventDefault();document.getElementById(\'contenu\').focus()">Aller au contenu</a>'
    +'<aside class="side" aria-label="Menu principal"><div class="brand"><div class="logo-b">'+E(m.logo)+'</div><div><b>'+E(m.nom)+'</b><span>'+(admin?'Administration du portail':E(m.sousTitre))+'</span></div></div><nav>'+nav(items, r)+'</nav>'
    +'<div class="side-f"><button class="nav-i" onclick="P.deconnecter()">'+P.ic('out',19)+'<span>Déconnexion</span></button></div></aside>'
    +'<div class="voile" onclick="P.basculerMenu()"></div>'
    +'<div class="corps"><header class="top"><button class="btn-ic burger" aria-label="Menu" onclick="P.basculerMenu()">'+P.ic('menu',22)+'</button>'
      +(multiC?'<label class="sel-compte">'+P.ic('users',16)+'<select aria-label="Compte client" onchange="P.choisirCompte(this.value)"><option value="*">Tous mes comptes ('+P.S.comptes.length+')</option>'+P.S.comptes.map(c=>'<option value="'+c+'"'+(P.S.compteSel===c?' selected':'')+'>'+E(P.compte(c).nom)+'</option>').join('')+'</select></label>'
        :(!admin?'<span class="compte-u">'+P.ic('users',16)+' <span class="cu-n">'+E(P.compte(P.S.comptes[0]).nom)+'</span> <span class="mini">· '+P.S.comptes[0]+'</span></span>':'<span class="compte-u">'+P.ic('shield',16)+' Espace d\'administration</span>'))
      +'<span class="sp"></span>'
      +(!admin?'<button class="sync" id="btn-sync" onclick="P.actualiser()" title="Actualiser depuis l\'ERP">'+P.ic('sync',16)+'<span id="sync-etat">'+(P.SHOP.actif?'SoftShop':'ERP')+' · '+E(P.B.derniereSync||'—')+'</span></button>'
        +'<button class="btn-ic cloche" aria-label="Notifications ('+nl+' non lues)" onclick="P.go(\'/notifications\')">'+P.ic('bell',21)+(nl?'<span class="pt-nb">'+(nl>99?'99+':nl)+'</span>':'')+'</button>':'')
      +'<button class="user" onclick="'+(admin?'P.deconnecter()':'P.go(\'/profil\')')+'" title="'+(admin?'Déconnexion':'Mon profil')+'"><span class="av">'+E(u.nom.split(' ').map(x=>x[0]).join('').slice(0,2))+'</span><span class="un"><b>'+E(u.nom)+'</b><span>'+(admin?'Administrateur':E(P.profilDe(u).lib))+'</span></span></button></header>'
    +'<main id="contenu" tabindex="-1">'+contenu+'</main>'
    +'<footer class="pied">'+E(m.nom)+' · '+E(m.sousTitre)+' · connexion sécurisée · déconnexion automatique après '+P.B.config.inactiviteMin+' min d\'inactivité · données issues de l\'ERP (référence '+P.d(P.REF)+')</footer></div>';
  if(P._focus){ const el=document.getElementById(P._focus.id); if(el){ el.focus(); try{ el.setSelectionRange(P._focus.pos, P._focus.pos); }catch(e){} } P._focus=null; }
};

P.render();
})();
