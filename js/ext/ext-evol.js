/* ══════════════════════════════════════════════════════════════════
   ÉVOLUTIONS SOFTSHOP — partie 1
   1. Modules et intégrations (PROCURE grise les achats) · tableaux de bord par thème
      · Production (tableau de bord) · portail Point de vente
   2. Commande téléphone + encaissement caisse par QR (libre-service / picking),
      caisse mobile + clôture, mode APK hors ligne, tournée instantanée,
      affectation par listing
   3. FLEET : véhicules, conducteurs, demandes validées dans FLEET
   Données fictives.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ok = (t,d) => toast(t,d||'','ok'), ko = (t,d) => toast(t,d||'','err'), wa = (t,d) => toast(t,d||'','warn');
const v = k => { const e=document.querySelector('#overlay [data-k='+k+']'); return e?e.value.trim():''; };
const gid = id => { const e=document.getElementById(id); return e?e.value:''; };
const at = id => NAV.findIndex(n=>n.id===id);
const tot = lig => lig.reduce((s,l)=>s+artDe(l[0]).pv*l[1],0);
const lib = lig => lig.map(l=>artDe(l[0]).d+' × '+l[1]).join(', ');
const stBg = s => /encaiss|valid|termin|vendu|visit|clôtur/i.test(s)?'o':/refus|absent|écart/i.test(s)?'d':/attente|préparer|hors/i.test(s)?'w':'i';

const st = document.createElement('style');
st.textContent = '.nav-s.off{opacity:.4;text-decoration:line-through;pointer-events:none}.evoff{opacity:.42;pointer-events:none;filter:grayscale(1)}'
 +'.qrb{background:#fff;padding:10px;border-radius:8px;display:inline-block;border:1px solid var(--line)}'
 +'.chat{display:flex;flex-direction:column;gap:8px;max-height:380px;overflow:auto;padding:6px 2px}.bub{max-width:78%;padding:8px 12px;border-radius:12px;font-size:13px;line-height:1.45}'
 +'.bub.me{align-self:flex-end;background:var(--accent);color:#fff}.bub.ot{align-self:flex-start;background:var(--surface-3);color:var(--ink)}.bub small{display:block;opacity:.7;font-size:10.5px;margin-top:2px}'
 +'.chp{display:inline-block;margin:3px 6px 3px 0;padding:6px 12px;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--ink);cursor:pointer;font-size:12.5px}.chp:hover{border-color:var(--accent);color:var(--accent)}'
 +'.tbar{height:10px;border-radius:5px;background:var(--surface-3);overflow:hidden}.tbar i{display:block;height:100%;background:var(--accent)}';
document.head.appendChild(st);

/* ══ 1. MODULES ET INTÉGRATIONS ══ */
X.mod = {prod:true,pdv:true,fleet:true,acc:true,docs:true,epay:true,procure:false,shopia:true};
const MODS = [
 ['prod','Production','Module à part entière : nomenclatures, ordres et bons de fabrication, tableau de bord dédié.','Menu « Production »'],
 ['pdv','Portail Point de vente','Portail distinct du back-office : accès caissier par code PIN, plein écran, APK hors ligne.','Menu « Point de vente »'],
 ['fleet','FLEET','Véhicules et conducteurs de la flotte ; les demandes de vente sont validées dans FLEET.','Logistique › FLEET'],
 ['acc','ACCOUNTING','Journaux, plan comptable et tiers repris de SoftCompta.','Comptabilité, Tiers'],
 ['docs','DOCS','Gestion documentaire : pièces jointes liées aux tiers et aux documents.','Tiers › Liaisons'],
 ['epay','EPAYEMENT','Paiements électroniques : Mobile Money, carte, lien de paiement.','Tiers › Liaisons, caisse'],
 ['procure','SOFTPROCURE','Si ce module est acquis, les fonctions d’achat de SOFTSHOP sont grisées (désactivées).','Menu « Achats »'],
 ['shopia','SHOPIA','Assistant IA intégré à SOFTAPPLI, en version basique.','Menu « SHOPIA »']];
W.navOff = r => X.mod.procure && r.indexOf('/achats/')===0;
W.navHide = id => (id==='prod'&&!X.mod.prod)||(id==='shopia'&&!X.mod.shopia);
W.evMod = (k,on) => { X.mod[k]=on; render(); wa((MODS.find(m=>m[0]===k)||[])[1]+(on?' activé':' désactivé'),
  k==='procure'?(on?'Les fonctions d’achat de SOFTSHOP sont grisées : la gestion des achats passe par SOFTPROCURE.':'Les achats de SOFTSHOP sont de nouveau actifs.'):''); };
xscr('/parametrage/modules','Modules et intégrations',['Paramétrage','Modules'],'REFERENTIEL_GESTION',()=>
  xnote('Chaque module de l’écosystème Softwell se branche ici. <b>SOFTPROCURE</b> : dès qu’il est activé, les écrans d’achat de SOFTSHOP restent visibles mais grisés, la saisie des achats se fait dans SOFTPROCURE.','i')
  +xtable(['Module','Rôle dans SOFTSHOP','Impact sur les menus','Statut','Activé'],MODS.map(m=>['<b>'+m[1]+'</b>',m[2],m[3],
    X.mod[m[0]]?xb('Actif','o'):xb('Inactif','n'),xchk(X.mod[m[0]],"evMod('"+m[0]+"',this.checked)",'')])),
  {sub:'Production, portail Point de vente, FLEET, ACCOUNTING, DOCS, EPAYEMENT, SOFTPROCURE, SHOPIA'});

/* ══ 1b. TABLEAUX DE BORD PAR THÈME (onglets) ══ */
xscr('/pilotage/tableaux','Tableaux de bord par thème',['Pilotage','Tableaux par thème'],'RAPPORTS_CONSULTATION',()=>{
  const th=['Commercial','Achats et approvisionnement','Stocks et logistique','Production','Trésorerie et recouvrement','Équipe et tâches'], i=xt('tb');
  const enc=DB.tiers.filter(t=>t.t==='C'), s=a=>enc.reduce((x,t)=>x+(t[a]||0),0), rup=DB.articles.filter(a=>a.q<=0).length, bas=DB.articles.filter(a=>a.q>0&&a.q<a.s).length, tc=X.tch||[];
  const K=[
   [['Chiffre d’affaires du mois','48,2 M','Ar','+6,4 % vs mois dernier'],['Marge brute','31,8','%','+0,9 pt'],['Panier moyen','86 400','Ar','Boutiques'],['Commandes mobiles','142','','dont 38 par QR']],
   [['Demandes d’achat ouvertes','7','','2 à valider'],['Commandes en retard','3','','Fournisseurs'],['Dossiers import','2','','Frais d’approche à saisir'],['Prix de revient moyen','+4,1','%','vs dernier achat']],
   [['Articles en rupture',String(rup),'','Stock ≤ 0'],['Sous le seuil',String(bas),'','À réapprovisionner'],['Transferts en transit','2','','Dépôt à dépôt'],['Livraisons du jour','11','','9 livrées · 2 en cours']],
   [['OF en cours','6','','2 en retard'],['Rendement matière','94,2','%','Cible 95 %'],['Consommations du mois','12,6 M','Ar',''],['Rebuts','1,8','%','−0,3 pt']],
   [['Créances clients',F(s('enc')),'Ar',''],['Échues > 30 j',F(s('r30')+s('r60')+s('r90')),'Ar','Hors à échoir'],['Relances envoyées','18','','7 promesses'],['Encaissements du jour','3,1 M','Ar','Caisses + mobile']],
   [['Tâches ouvertes',String(tc.filter(t=>t.st!=='Fait').length),'',''],['En retard',String(tc.filter(t=>t.st==='En retard').length),'','À relancer'],['Terminées cette semaine',String(tc.filter(t=>t.st==='Fait').length),'',''],['Collaborateurs actifs',String(X.col.length),'','']]];
  const lien=['/pilotage/tb/ventes','/achats/documents','/pilotage/tb/stocks','/production/tableau','/pilotage/tb/encaissement','/pilotage/taches-equipe'];
  return xtabs('tb',th)+xgrid(K[i].map(k=>xkpi(k[0],k[1],k[2],k[3])).join(''))
   +xgrid(xcard('Détail du thème « '+th[i]+' »','<div style="padding:4px 2px">Les indicateurs ci-dessus se recalculent à partir des mêmes données que les écrans détaillés. Ouvrez l’écran correspondant pour agir.<div style="margin-top:10px">'+xbtn('Ouvrir le détail',"go('"+lien[i]+"')",'p')+'</div></div>','c12'));
},{sub:'Un onglet par grand thème : commercial, achats, stocks et logistique, production, trésorerie, équipe'});

/* ══ 1c. PRODUCTION : tableau de bord dédié ══ */
xscr('/production/tableau','Tableau de bord Production',['Production','Tableau de bord'],'STOCK_GESTION',()=>
  xgrid(xkpi('OF en cours','6','','2 en retard')+xkpi('Produits finis du mois','3 840','U','+8 %')+xkpi('Rendement matière','94,2','%','Cible 95 %')+xkpi('Rebuts','1,8','%','−0,3 pt'))
  +xgrid(xcard('Consommation de matières',xtable(['Matière première','>Prévu','>Consommé','>Écart'],[['Farine T55','1 200 kg','1 236 kg','<span style="color:var(--warn)">+3,0 %</span>'],['Sucre roux','640 kg','632 kg','−1,3 %'],['Huile Soavita 5 L','90 U','90 U','0 %'],['Emballage carton','800 U','812 U','+1,5 %']]),'c8')
   +xcard('Accès',xbtn('Ordres de fabrication',"go('/production/ordres')",'s')+'<br><br>'+xbtn('Nomenclatures',"go('/production/nomenclatures')",'s')+'<br><br>'+xbtn('Bons de fabrication',"go('/production/bons')",'s'),'c4')),
  {sub:'Production : module à part entière avec son propre menu et son tableau de bord'});

/* ══ 1d. PORTAIL POINT DE VENTE ══ */
X.pdv = {sep:true,pin:true,plein:true,apk:true};
W.pdvSet = (k,x) => { X.pdv[k]=x; render(); };
xscr('/point-de-vente/portail','Portail Point de vente',['Point de vente','Portail'],'VENTE_CREATION',()=>
  xnote('Le Point de vente est un <b>portail distinct</b> du back-office : le caissier se connecte par code PIN et ne voit ni les stocks, ni les achats, ni le paramétrage.','i')
  +xgrid(xcard('Paramètres du portail',
     xtable(['Option','Actif'],[['Portail séparé du back-office (adresse dédiée)',xchk(X.pdv.sep,"pdvSet('sep',this.checked)",'')],['Connexion caissier par code PIN',xchk(X.pdv.pin,"pdvSet('pin',this.checked)",'')],['Plein écran à l’ouverture',xchk(X.pdv.plein,"pdvSet('plein',this.checked)",'')],['Application APK (mode hors ligne)',xchk(X.pdv.apk,"pdvSet('apk',this.checked)",'')]]),'c8')
   +xcard('Accès',(X.pdv.sep?'<div class="mini">Adresse du portail</div><div class="mono" style="margin-bottom:12px">https://pdv.softshop.local</div>':'<div class="mini" style="margin-bottom:12px">Le point de vente reste dans l’application de gestion.</div>')
     +xbtn('Ouvrir le portail',"go('/point-de-vente')",'p')+'<br><br>'+xbtn('Commande par QR',"go('/point-de-vente/commande-qr')",'s'),'c4')),
  {sub:'Portail caissier distinct : PIN, plein écran, APK'});

/* ══ 2. COMMANDE TÉLÉPHONE + ENCAISSEMENT PAR QR ══ */
const cq = X.cq = {mode:'picking',cl:'Client de passage',panier:[],seq:3,off:false,fond:50000,clot:[],pay:{'Espèces':0,'Carte':0,'Mobile Money':0},
 cmds:[{id:'CQ-0001',cl:'Client de passage',mode:'picking',mail:'client.passage@exemple.mg',lig:[['ART-01455',6],['ART-00920',1]],st:'À encaisser',sync:true,h:'09:12'},
       {id:'CQ-0002',cl:'BOUTIQUE TANA CENTRE',mode:'picking',mail:'achats@boutique-tana.mg',lig:[['ART-00412',12]],st:'À préparer',sync:true,h:'09:40'}]};
function qr(code,sz){ let h=0; for(const c of code) h=(h*31+c.charCodeAt(0))>>>0; const n=21, e=sz/n; let r='';
  const f=(x,y)=>'<rect x="'+x*e+'" y="'+y*e+'" width="'+7*e+'" height="'+7*e+'" fill="#000"/><rect x="'+(x+1)*e+'" y="'+(y+1)*e+'" width="'+5*e+'" height="'+5*e+'" fill="#fff"/><rect x="'+(x+2)*e+'" y="'+(y+2)*e+'" width="'+3*e+'" height="'+3*e+'" fill="#000"/>';
  const zone=(x,y)=>(x<8&&y<8)||(x>12&&y<8)||(x<8&&y>12);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){ if(zone(x,y)) continue; h=(h*1103515245+12345)>>>0; if(h&0x10000) r+='<rect x="'+x*e+'" y="'+y*e+'" width="'+e+'" height="'+e+'" fill="#000"/>'; }
  return '<span class="qrb"><svg width="'+sz+'" height="'+sz+'" viewBox="0 0 '+sz+' '+sz+'">'+r+f(0,0)+f(14,0)+f(0,14)+'</svg></span>'; }
W.cqMode = m => { cq.mode=m; render(); };
W.cqAdd = () => { const r=gid('cqA'), q=xnum(gid('cqQ')); if(q<=0) return ko('Quantité invalide'); const l=cq.panier.find(x=>x[0]===r); if(l) l[1]+=q; else cq.panier.push([r,q]); render(); };
W.cqDel = i => { cq.panier.splice(i,1); render(); };
W.cqValider = () => { if(!cq.panier.length) return ko('Panier vide','Ajoutez au moins un article.');
  const mail=(gid('cqM')||'').trim(); if(!mail) return ko('E-mail obligatoire','Saisissez l\'adresse e-mail où envoyer le QR code.'); if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return ko('E-mail invalide','Vérifiez l\'adresse saisie.');
  const c={id:'CQ-'+String(cq.seq++).padStart(4,'0'),cl:gid('cqC')||'Client de passage',mode:'picking',mail:mail,lig:cq.panier.slice(),st:'À préparer',sync:!cq.off,h:new Date().toTimeString().slice(0,5),env:cq.off?null:new Date().toTimeString().slice(0,5)};
  cq.cmds.unshift(c); cq.panier=[]; render(); modal('cq-qr',c.id); ok('Commande enregistrée',c.id+' · QR code '+(cq.off?'à envoyer à '+mail+' dès le retour du réseau':'envoyé à '+mail)+' · picking à préparer avant encaissement'); };
W.cqRenvoyer = id => { const c=cq.cmds.find(x=>x.id===id); if(!c) return; if(cq.off) return ko('Pas de connexion','L\'envoi du courriel est impossible hors ligne.'); c.env=new Date().toTimeString().slice(0,5); render(); ok('QR code renvoyé',c.id+' · '+c.mail); };
xmodal('cq-qr',id=>{ const c=cq.cmds.find(x=>x.id===id), code=window.ssCmdCode?ssCmdCode(c.id):c.id;
  return {s:'m',t:'QR code de la commande '+c.id,b:'<div style="text-align:center">'+qr(code,180)+'<div class="mono" style="font-size:18px;margin-top:8px">'+c.id+'</div><div class="mini">'+esc(c.cl)+' · '+F(tot(c.lig))+' Ar</div><div style="margin-top:8px">'+xb(c.st,stBg(c.st))+'</div></div>'
    +'<div style="border:1px solid var(--line);border-radius:8px;padding:10px;margin-top:12px;font-size:12.5px"><div class="mini">Courriel '+(c.env?'envoyé à '+c.env:'en attente d\'envoi (hors ligne)')+'</div><div><b>À :</b> '+esc(c.mail||'—')+'</div><div><b>Objet :</b> Votre commande '+c.id+' · QR code de récupération</div><div class="mini" style="margin-top:6px">Bonjour, votre commande ('+esc(lib(c.lig))+') est en préparation. Présentez le QR code ci-joint à la caisse : il contient votre commande et sera lu directement par le caissier.</div></div>',
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-p" onclick="cqRenvoyer(\''+c.id+'\')">Renvoyer par e-mail</button>'}; });
W.cqCk = (id,r) => { const c=cq.cmds.find(x=>x.id===id); c.ck=c.ck||{}; c.ck[r]=!c.ck[r]; cqFin(c); };
W.cqCkAll = id => { const c=cq.cmds.find(x=>x.id===id); c.ck={}; c.lig.forEach(l=>c.ck[l[0]]=true); cqFin(c); };
const cqFin = c => { if(c.lig.every(l=>(c.ck||{})[l[0]])){ closeModal(); W.cqPrep(c.id); } else { render(); modal('cq-pick',c.id); } };
xmodal('cq-pick',id=>{ const c=cq.cmds.find(x=>x.id===id), n=c.ck||{};
  return {s:'m',t:'Picking · '+c.id,b:'<div class="note note-i"><div>'+esc(c.cl)+' · cochez chaque article préparé. Quand tout est coché, la commande est marquée prête.</div></div>'
   +xtable(['','Article','>Qté'],c.lig.map(l=>['<input type="checkbox" '+(n[l[0]]?'checked ':'')+'onchange="cqCk(\''+c.id+'\',\''+l[0]+'\')">',esc(artDe(l[0]).d),l[1]])),
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-p" onclick="cqCkAll(\''+c.id+'\')">Tout cocher</button>'}; });
W.cqPrep = id => { const c=cq.cmds.find(x=>x.id===id); c.st='À encaisser'; render(); ok('Préparation terminée',id+' · prête à l’encaissement'); };
W.cqScan = () => { const code=gid('cqS').trim().toUpperCase(); const c=cq.cmds.find(x=>x.id===code); if(!c) return ko('Code QR inconnu',code||'Saisissez ou scannez un code.');
  if(c.st==='À préparer') return ko('Commande en préparation','Le picking n’est pas terminé.'); if(c.st==='Encaissée') return ko('Déjà encaissée',code); modal('cq-enc',c.id); };
xmodal('cq-enc',id=>{ const c=cq.cmds.find(x=>x.id===id); return {s:'s',t:'Encaisser '+c.id,b:'<div class="note note-i"><div>'+esc(c.cl)+' · '+esc(lib(c.lig))+'</div></div><div class="frow fr2">'+fld('Montant à encaisser',F(tot(c.lig))+' Ar',{ro:1})+fld('Mode de paiement','',{sel:['Espèces','Carte','Mobile Money'],k:'cqm'})+'</div>',f:xpied(1,"cqEnc('"+c.id+"')",'Encaisser')}; });
W.cqEnc = id => { const c=cq.cmds.find(x=>x.id===id), m=v('cqm')||'Espèces'; c.st='Encaissée'; c.pay=m; c.sync=c.sync&&!cq.off; cq.pay[m]+=tot(c.lig); xfin(['Encaissement enregistré',id+' · '+F(tot(c.lig))+' Ar · '+m+(cq.off?' · à synchroniser':'')]); };
W.cqOff = on => { cq.off=on; render(); wa(on?'Mode hors ligne':'Connexion rétablie',on?'Les commandes et encaissements sont gardés sur l’appareil.':'Pensez à synchroniser les opérations en attente.'); };
W.cqSync = () => { const n=cq.cmds.filter(c=>!c.sync).length; if(cq.off) return ko('Pas de connexion','Rétablissez la connexion pour synchroniser.'); cq.cmds.forEach(c=>c.sync=true); render(); ok('Synchronisation terminée',n+' opération(s) envoyée(s) au serveur'); };
xmodal('cq-clot',()=>{ const att=cq.fond+cq.pay['Espèces']; return {s:'m',t:'Clôture journalière de la caisse mobile',b:'<div class="frow fr3">'+fld('Fond de caisse',F(cq.fond)+' Ar',{ro:1})+fld('Espèces encaissées',F(cq.pay['Espèces'])+' Ar',{ro:1})+fld('Espèces attendues',F(att)+' Ar',{ro:1})+'</div><div class="frow fr2">'+fld('Espèces comptées',att,{num:1,req:1,k:'ccp'})+fld('Justification de l’écart','',{k:'cjs',ph:'Obligatoire si écart'})+'</div>',f:xpied(1,'cqClot()','Clôturer la journée')}; });
W.cqClot = () => { const att=cq.fond+cq.pay['Espèces'], c=xnum(v('ccp')), e=c-att;
  if(Math.abs(e)>0&&!v('cjs')) return ko('Justification obligatoire','Un écart de '+F(e)+' Ar doit être justifié.');
  cq.clot.unshift({d:aujourdhui,esp:cq.pay['Espèces'],car:cq.pay['Carte'],mm:cq.pay['Mobile Money'],att:att,cpt:c,ecart:e,j:v('cjs')||'—'});
  cq.pay={'Espèces':0,'Carte':0,'Mobile Money':0}; cq.cmds=cq.cmds.filter(x=>x.st!=='Encaissée'); xfin(['Journée clôturée','Écart '+F(e)+' Ar · chiffres remis à zéro']); };
W.cqClotAsk = () => { const n=cq.cmds.filter(c=>!c.sync).length; if(n) return ko('Opérations non synchronisées',n+' opération(s) en attente : synchronisez avant de clôturer.'); modal('cq-clot'); };
xscr('/point-de-vente/commande-qr','Commande mobile et encaissement par QR',['Point de vente','Commande par QR'],'VENTE_CREATION',()=>{
  const i=xt('cq')||0, A=ARTS().slice(0,12), att=cq.cmds.filter(c=>!c.sync).length;
  const ban = cq.off?xnote('<b>Mode hors ligne (APK)</b> : '+att+' opération(s) en attente de synchronisation.','w'):'';
  let b='';
  if(i===0) b=xnote('Commande avec <b>picking après commande</b> : le client commande, saisit son <b>e-mail</b> pour recevoir le <b>QR code</b>, le magasinier prépare les articles, puis le client présente le QR à la caisse (« Récupérer une commande client »). Le libre-service se fait par le <b>scan en rayon</b>.','i')
   +'<div class="frow fr2" style="margin:10px 0"><div class="f"><label>Client</label><select id="cqC">'+['Client de passage'].concat(CLIENTS().slice(0,8).map(c=>c.n)).map(n=>'<option>'+esc(n)+'</option>').join('')+'</select></div>'
   +'<div class="f"><label>E-mail du client <span class="req">*</span></label><input id="cqM" type="email" placeholder="client@exemple.mg" autocomplete="off"></div></div>'
   +'<div style="display:flex;gap:8px;align-items:flex-end;margin-bottom:10px"><div class="f" style="flex:1"><label>Article</label><select id="cqA">'+A.map(a=>'<option value="'+a.r+'">'+esc(a.d)+' · '+F(a.pv)+' Ar</option>').join('')+'</select></div><div class="f" style="width:90px"><label>Quantité</label><input id="cqQ" class="num" value="1"></div>'+xbtn('Ajouter',"cqAdd()",'s')+'</div>'
   +xtable(['Article','>Qté','>Prix','>Total',''],cq.panier.map((l,k)=>[esc(artDe(l[0]).d),l[1],F(artDe(l[0]).pv),F(artDe(l[0]).pv*l[1]),xbtn('Retirer','cqDel('+k+')','s',1)]),'<span>Total : <b>'+F(tot(cq.panier))+' Ar</b></span>')
   +'<div style="margin-top:10px">'+xbtn('Valider et envoyer le QR par e-mail',"cqValider()",'p')+'</div>';
  else if(i===1) b=xnote('Liste des commandes passées avec leur statut. Le QR code peut être renvoyé au client par e-mail ; l’encaissement se fait à la caisse (« Récupérer une commande client »).','i')
   +xtable(['#Code','Client','E-mail','Contenu','>Montant','Statut',''],cq.cmds.map(c=>['<b>'+c.id+'</b>',esc(c.cl),esc(c.mail||'—'),esc(lib(c.lig)),F(tot(c.lig)),xb(c.st,stBg(c.st))+(c.sync?'':' '+xb('Hors ligne','w')),
      (c.st==='À encaisser'?xbtn('Encaisser',"modal('cq-enc','"+c.id+"')",'p',1)+' ':'')+(c.st!=='Encaissée'?xbtn('QR / e-mail',"modal('cq-qr','"+c.id+"')",'s',1):'')] ));
  else if(i===2) b=xnote('Cliquez sur une commande pour afficher ses articles et les cocher. Quand tout est coché, la commande est marquée prête : elle est disponible pour l’encaissement et la livraison à la caisse.','i')+xtable(['#Code','Client','Articles','Pointés','Statut',''],cq.cmds.filter(c=>c.mode==='picking').map(c=>{ const n=(c.ck||{}), k=c.lig.filter(l=>n[l[0]]).length; return ['<span style="cursor:pointer" onclick="modal(\'cq-pick\',\''+c.id+'\')"><b>'+c.id+'</b></span>',esc(c.cl),esc(lib(c.lig)),k+' / '+c.lig.length,xb(c.st,stBg(c.st)),c.st==='À préparer'?xbtn('Préparer',"modal('cq-pick','"+c.id+"')",'p',1):'']; }));
  else b=xnote('L’<b>application APK</b> garde commandes et encaissements sur l’appareil quand le réseau tombe, puis les envoie au serveur au retour de la connexion. ','i')
   +'<div style="display:flex;gap:8px;margin:10px 0">'+xbtn(cq.off?'Rétablir la connexion':'Simuler une coupure réseau',"cqOff("+(!cq.off)+")",cq.off?'p':'s')+xbtn('Synchroniser ('+att+')',"cqSync()",'s')+'</div>'
   +xtable(['#Code','Client','>Montant','Statut','Synchro'],cq.cmds.map(c=>['<b>'+c.id+'</b>',esc(c.cl),F(tot(c.lig)),xb(c.st,stBg(c.st)),c.sync?xb('Envoyée','o'):xb('En attente','w')]));
  return ban+xtabs('cq',['Prise de commande','Liste des commandes','Picking','Mode hors ligne (APK)'])+b;
},{sub:'Commande, liste des commandes, picking, APK hors ligne'});

/* ══ 2b. TOURNÉE INSTANTANÉE (principe TIKO/Ma) ══ */
const tk = X.tk = {veh:'4521 TBA',col:'Jean Rakoto',ouv:false,clot:false,stock:{},ventes:[],etat:{}};
function tkStops(){ const o=[]; CLIENTS().forEach(c=>{ ((X.lieux&&X.lieux[c.c])||[]).filter(l=>l.actif!==false).forEach(l=>o.push({cl:c.n,code:c.c,lieu:l.nom,zone:(typeof zoneDe==='function'?zoneDe(l.lat,l.lon):'')})); }); return o.slice(0,8); }
tk.arts = ['ART-01455','ART-00920','ART-01230','ART-00087'];
tk.arts.forEach(r=>tk.stock[r]=60);
W.tkOuvrir = () => { tk.ouv=true; tk.clot=false; render(); ok('Tournée ouverte',tk.veh+' · stock embarqué chargé'); };
W.tkVisite = (k,s) => { tk.etat[k]=s; render(); ok('Passage enregistré',s); };
xmodal('tk-cmd',k=>{ const s=tkStops()[k]; return {s:'m',t:'Commande instantanée · '+s.cl+' — '+s.lieu,b:'<div class="frow fr3">'+fld('Article','',{sel:tk.arts.map(r=>artDe(r).d),k:'tka'})+fld('Quantité','1',{num:1,k:'tkq'})+fld('Paiement','',{sel:['Espèces','Mobile Money','À crédit'],k:'tkp'})+'</div>'+xnote('La vente est prise sur le stock embarqué du véhicule ; elle est facturée au retour de tournée.','i'),f:xpied(1,'tkSaisir('+k+')','Valider la vente')}; });
W.tkSaisir = k => { const s=tkStops()[k], a=tk.arts.find(r=>artDe(r).d===v('tka')), q=xnum(v('tkq')); if(q<=0) return ko('Quantité invalide');
  if(tk.stock[a]<q) return ko('Stock embarqué insuffisant',artDe(a).d+' : '+tk.stock[a]+' restant(s)'); tk.stock[a]-=q; tk.ventes.push({cl:s.cl,lieu:s.lieu,a:a,q:q,p:v('tkp'),mt:artDe(a).pv*q}); tk.etat[k]='Visité';
  xfin(['Vente instantanée enregistrée',s.cl+' · '+q+' × '+artDe(a).d+' · '+F(artDe(a).pv*q)+' Ar']); };
W.tkCloturer = () => { const n=tk.ventes.length; tk.clot=true; tk.ouv=false; render(); ok('Tournée clôturée',n+' vente(s) à facturer · stock restant retourné au dépôt'); };
xscr('/ventes/tournee-instantanee','Tournée avec commande instantanée',['Ventes','Tournée instantanée'],'DOCUMENTS_VENTE_GESTION',()=>{
  const S_=tkStops(); const total=tk.ventes.reduce((s,x)=>s+x.mt,0);
  return xnote('Principe <b>TIKO/Ma</b> : le vendeur-livreur part avec un stock embarqué, passe chez les clients (lieux de livraison avec position GPS) et <b>saisit la commande sur place</b>. Au retour, le stock restant est rapatrié et les ventes sont facturées.','i')
  +xgrid(xkpi('Véhicule',tk.veh,'','')+xkpi('Vendeur',tk.col,'','')+xkpi('Ventes de la tournée',F(total),'Ar',tk.ventes.length+' vente(s)')+xkpi('Statut',tk.ouv?'En cours':tk.clot?'Clôturée':'Non ouverte','',''))
  +'<div style="margin:10px 0">'+(tk.ouv?xbtn('Clôturer la tournée',"tkCloturer()",'p'):xbtn('Ouvrir la tournée',"tkOuvrir()",'p'))+'</div>'
  +xgrid(xcard('Arrêts de la tournée',xtable(['Client','Lieu de livraison','Zone','Passage',''],S_.map((s,k)=>[esc(s.cl),esc(s.lieu),esc(s.zone),xb(tk.etat[k]||'À visiter',stBg(tk.etat[k]||'')),
     tk.ouv?xbtn('Saisir la commande',"modal('tk-cmd',"+k+")",'p',1)+' '+xbtn('Absent',"tkVisite("+k+",'Absent')",'s',1):''])),'c8')
   +xcard('Stock embarqué',xtable(['Article','>Restant'],tk.arts.map(r=>[esc(artDe(r).d),tk.stock[r]])),'c4'));
},{sub:'Saisie de commande sur place, stock embarqué, clôture de tournée'});

/* ══ 2c. AFFECTATION PAR LISTING ══ */
const ACTS = {Commerciale:'Commercial',Livraison:'Livreur',Recouvrement:'Recouvreur',Relance:'Recouvreur'};
const aff = X.aff = {Commerciale:{},Livraison:{},Recouvrement:{},Relance:{}}; X.affSel = new Set();
CLIENTS().forEach((c,i)=>{ aff.Commerciale[c.c]=i%2?'Fara Rasoa':'Tiana Randria'; aff.Livraison[c.c]=i%2?'Solo Rabary':'Jean Rakoto'; if(i%3===0) aff.Recouvrement[c.c]='Fara Rasoa'; });
W.affSel = (c,on) => { on?X.affSel.add(c):X.affSel.delete(c); };
W.affTout = on => { X.affSel=new Set(on?CLIENTS().map(c=>c.c):[]); render(); };
W.affDo = clear => { const act=Object.keys(ACTS)[xt('aff')], col=gid('affC'); if(!X.affSel.size) return ko('Aucun client sélectionné');
  X.affSel.forEach(c=>{ if(clear) delete aff[act][c]; else aff[act][c]=col; }); const n=X.affSel.size; X.affSel=new Set(); render(); ok(clear?'Affectation retirée':'Affectation enregistrée',n+' client(s)'+(clear?'':' → '+col)); };
xscr('/pilotage/affectations','Affectation par listing',['Pilotage','Affectations'],'RAPPORTS_CONSULTATION',()=>{
  const act=Object.keys(ACTS)[xt('aff')], cols=X.col.filter(c=>c.f.includes(ACTS[act])); const L=CLIENTS();
  const non=L.filter(c=>!aff[act][c.c]).length;
  return xnote('Une même liste de clients sert à affecter un collaborateur pour chaque activité : <b>commerciale, livraison, recouvrement, relance</b>. Cochez des clients puis affectez-les en une fois.','i')
   +xtabs('aff',Object.keys(ACTS))
   +'<div style="display:flex;gap:8px;align-items:flex-end;margin:10px 0;flex-wrap:wrap"><div class="f" style="width:240px"><label>Collaborateur ('+ACTS[act]+')</label><select id="affC">'+cols.map(c=>'<option>'+esc(c.n)+'</option>').join('')+'</select></div>'
   +xbtn('Affecter la sélection',"affDo(false)",'p')+xbtn('Retirer l’affectation',"affDo(true)",'s')+xbtn('Tout sélectionner',"affTout(true)",'s')+xbtn('Désélectionner',"affTout(false)",'s')
   +'<span class="mini" style="margin-left:auto">'+X.affSel.size+' sélectionné(s) · '+non+' client(s) sans affectation</span></div>'
   +xtable(['','Code','Client','Zone','>Encours','Responsable actuel'],L.map(c=>['<input type="checkbox" '+(X.affSel.has(c.c)?'checked':'')+' onchange="affSel(\''+c.c+'\',this.checked)">','<span class="mono">'+c.c+'</span>',esc(c.n),esc((X.gps[c.n]||{}).zone||'—'),F(c.enc||0),aff[act][c.c]?esc(aff[act][c.c]):xb('Non affecté','w')]));
},{sub:'Commerciale, livraison, recouvrement, relance'});

/* ══ 3. FLEET ══ */
const fl = X.fl = {seq:3,dem:[
 {id:'DF-0001',veh:'4521 TBA',cond:'Jean Rakoto',art:'ART-01455',q:12,mot:'Dotation eau de la tournée',st:'En attente de validation FLEET'},
 {id:'DF-0002',veh:'3380 TAB',cond:'Solo Rabary',art:'ART-01230',q:6,mot:'Entretien du camion',st:'Validée par FLEET'}],
 cd:{'Jean Rakoto':{permis:'B, C',exp:'03/2029',ref:'FLT-C-0007'},'Solo Rabary':{permis:'B, C',exp:'11/2027',ref:'FLT-C-0011'},'Paul Andria':{permis:'C, EC',exp:'06/2026',ref:''}}};
X.veh.forEach((x,i)=>{ if(x.fleet==null) x.fleet=i<2?'FLT-V-00'+(i+1)+'4':''; });
const conds = () => X.col.filter(c=>c.f.includes('Chauffeur')||c.f.includes('Livreur'));
W.flLierV = i => { X.veh[i].fleet='FLT-V-'+String(100+i*7+3).padStart(4,'0'); render(); ok('Véhicule lié à FLEET',X.veh[i].im+' · '+X.veh[i].fleet); };
W.flLierC = n => { fl.cd[n]=Object.assign({permis:'B',exp:'12/2028'},fl.cd[n]||{},{ref:'FLT-C-'+String(20+Object.keys(fl.cd).length).padStart(4,'0')}); render(); ok('Conducteur lié à FLEET',n); };
const estLie = n => !!(fl.cd[n]&&fl.cd[n].ref);
xmodal('fl-new',()=>({s:'m',t:'Demande de vente vers FLEET',b:xnote('La demande est saisie dans SOFTSHOP ; elle est <b>validée dans FLEET</b>. La vente n’est générée qu’après validation.','i')
  +'<div class="frow fr2">'+fld('Véhicule','',{sel:X.veh.map(x=>x.im),k:'fv'})+fld('Conducteur','',{sel:conds().map(c=>c.n),k:'fc'})+'</div><div class="frow fr3">'+fld('Article','',{sel:ARTS().slice(0,10).map(a=>a.d),k:'fa'})+fld('Quantité','1',{num:1,k:'fq'})+fld('Motif','',{k:'fm',req:1})+'</div>',f:xpied(1,'flCreer()','Envoyer à FLEET')}));
W.flCreer = () => { const ve=X.veh.find(x=>x.im===v('fv')), cn=v('fc'), a=ARTS().find(x=>x.d===v('fa')), q=xnum(v('fq'));
  if(!v('fm')) return ko('Motif obligatoire'); if(q<=0) return ko('Quantité invalide');
  if(!ve.fleet) return ko('Véhicule non lié à FLEET',ve.im+' doit d’abord être rattaché à FLEET.'); if(!estLie(cn)) return ko('Conducteur non lié à FLEET',cn+' doit d’abord être rattaché à FLEET.');
  fl.dem.unshift({id:'DF-'+String(fl.seq++).padStart(4,'0'),veh:ve.im,cond:cn,art:a.r,q:q,mot:v('fm'),st:'En attente de validation FLEET'}); xfin(['Demande envoyée à FLEET',ve.im+' · '+cn]); };
W.flDec = (id,s) => { const d=fl.dem.find(x=>x.id===id); d.st=s; render(); (s.indexOf('Refus')>=0?wa:ok)('Décision FLEET',id+' · '+s); };
W.flVente = id => { const d=fl.dem.find(x=>x.id===id); d.st='Vente générée'; d.fv='FV-FLT-'+id.slice(3); render(); ok('Vente générée',d.fv+' · '+F(artDe(d.art).pv*d.q)+' Ar'); };
/* ══ Menus ══ */
(function(){
  const a=id=>NAV[at(id)];
  a('pilotage').sub.splice(1,0,['Tableaux par thème','/pilotage/tableaux']); a('pilotage').sub.push(['Affectation par listing','/pilotage/affectations']);
  a('prod').sub.unshift(['Tableau de bord','/production/tableau']);
  a('pos').lb='Portail point de vente'; a('pos').sub.unshift(['Portail et paramètres','/point-de-vente/portail']); a('pos').sub.push(['Commande par QR','/point-de-vente/commande-qr']);
  a('ventes').sub.push(['Tournée instantanée','/ventes/tournee-instantanee']);
  /* Entrée de menu FLEET retirée de la maquette (l'écran reste accessible par lien interne). */
})();
})();
