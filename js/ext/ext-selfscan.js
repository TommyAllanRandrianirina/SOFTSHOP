/* ══════════════════════════════════════════════════════════════════
   PANIER CLIENT · SCAN EN RAYON (Self-Scanning)
   Le client constitue lui-même son panier avec un terminal portable
   (scan code-barres / QR), valide, reçoit un n° de commande + QR ;
   le caissier le récupère depuis le point de vente existant
   (« Récupérer une commande client »), contrôle, encaisse, ticket.
   Coexiste avec la vente classique en caisse : rien n'est remplacé,
   seuls un bouton et un bandeau sont ajoutés à l'écran de caisse.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const ST={K:'En préparation (picking)',C:'En cours de constitution',V:'En attente de validation',A:'Validée / En attente de caisse',T:'En cours de traitement en caisse',E:'Encaissée / Vente finalisée',X:'Annulée',P:'Expirée'};
const STK={}; STK[ST.C]='n'; STK[ST.K]='w'; STK[ST.V]='i'; STK[ST.A]='w'; STK[ST.T]='i'; STK[ST.E]='o'; STK[ST.X]='d'; STK[ST.P]='d';
const hh = () => new Date().toTimeString().slice(0,5);
const stamp = () => aujourdhui.slice(0,5)+' '+hh();
const art = r => DB.articles.find(a=>a.r===r);
const ean = r => '6'+String(r).replace(/\D/g,'').padStart(11,'0').slice(-11)+'0';
/* Le QR embarque le contenu de la commande (références + quantités + contrôle d'intégrité) : il se lit en caisse même sans connexion. */
const hash = t => { let h=7; for(const ch of t) h=(h*31+ch.charCodeAt(0))>>>0; return h.toString(36).toUpperCase(); };
const cmdCode = c => { const b='SOFTSHOP/CMD/'+c.id+'|t='+c.term+'|n='+totTtc(c)+'|l='+c.l.map(x=>x[0]+':'+x[1]).join(',')+(SS.cfg.cle?'|k='+c.cle:''); return b+'|h='+hash(b); };
const ligs = c => c.l.map(x=>({r:x[0],q:x[1],a:art(x[0])})).filter(x=>x.a);
const prix = (c,x) => c.snap?(c.snap[x.r]||x.a.pv):x.a.pv;
const totHt = c => ligs(c).reduce((s,x)=>s+x.q*prix(c,x),0);
const totTtc = c => Math.round(totHt(c)*1.2);
const nbArt = c => c.l.reduce((s,x)=>s+x[1],0);
const ouverte = c => c.st===ST.A||c.st===ST.T;
const FIN = c => c.st===ST.E||c.st===ST.X||c.st===ST.P;
const SS = X.ss = {
  seq:5, seqOff:1, cur:null, off:false, term:'T-02', f:'*', q:'',
  cfg:{abandon:30,attente:120,modif:true,remise:true,cle:true},
  cmds:[
    {id:'SC-0001',term:'T-01',cl:'Client de passage',l:[['ART-00412',1],['ART-01230',4]],st:ST.A,age:12,cle:'4821',sync:true,hist:[['14/08 08:41','Terminal T-01','Panier ouvert'],['14/08 08:52','Terminal T-01','Panier validé · QR généré · transmis au point de vente']]},
    {id:'SC-0002',term:'Smartphone client',cl:'Client de passage',l:[['ART-00087',2],['ART-01230',2]],st:ST.A,age:95,cle:'7305',sync:true,hist:[['14/08 08:10','Smartphone client','Panier ouvert'],['14/08 08:19','Smartphone client','Panier validé · QR généré · transmis au point de vente']]},
    {id:'SC-0003',term:'T-03',cl:'Client de passage',l:[['ART-00412',2]],st:ST.E,age:0,cle:'1190',sync:true,ticket:'TK-2026-004810',caisse:'Caisse 1',hist:[['14/08 07:55','Terminal T-03','Panier validé · QR généré'],['14/08 08:02','Hery Rakoto · Caisse 1','Commande chargée en caisse'],['14/08 08:04','Hery Rakoto · Caisse 1','Encaissée · ticket TK-2026-004810']]},
    {id:'SC-0004',term:'T-02',cl:'Client de passage',l:[['ART-00087',1]],st:ST.P,age:180,cle:'6642',sync:true,hist:[['14/08 06:30','Terminal T-02','Panier ouvert'],['14/08 09:30','Système','Expirée : panier non validé depuis plus de 30 min']]}
  ]};
const caisseur = () => (S.caissier||'Hery Rakoto')+' · '+(S.caisseNo||'Caisse 1');
/* Commandes « picking après commande » (Commande par QR) : recopiées ici pour être récupérées en caisse comme les paniers du scan en rayon */
function cqSync(id){ const Q=(X.cq&&X.cq.cmds)||[]; Q.filter(q=>!id||q.id===id).forEach(q=>{ let c=SS.cmds.find(x=>x.id===q.id);
    if(!c){ c={id:q.id,term:'Commande par QR',cl:q.cl,l:q.lig.map(x=>x.slice()),st:ST.K,age:0,cle:'—',sync:true,cq:true,mail:q.mail,hist:[[aujourdhui.slice(0,5)+' '+(q.h||'00:00'),'Commande par QR','Commande validée · QR envoyé à '+(q.mail||'—')+' · picking à préparer']]}; SS.cmds.push(c); }
    if(c.st!==ST.T){ const n=q.st==='À préparer'?ST.K:q.st==='À encaisser'?ST.A:q.st==='Encaissée'?ST.E:c.st; if(n!==c.st){ if(n===ST.A) log(c,'Magasinier','Picking terminé · commande prête, disponible en caisse'); c.st=n; } } }); }
const C = id => { if(/^CQ-/.test(id||'')) cqSync(id); return SS.cmds.find(c=>c.id===id); };
window.ssCmdCode = id => cmdCode(C(id));
const log = (c,who,txt) => c.hist.push([stamp(),who,txt]);
const cur = () => SS.cur?C(SS.cur):null;

/* ── Terminal client : constitution du panier ── */
window.ssNouveau = () => { const id=SS.off?'SC-'+SS.term.replace(/-/g,'')+'-'+String(SS.seqOff++).padStart(4,'0'):'SC-'+String(SS.seq++).padStart(4,'0'); const c={id:id,term:SS.term,cl:'Client de passage',l:[],st:ST.C,age:0,cle:String(1000+Math.floor(Math.random()*8999)),sync:true,hist:[]}; log(c,'Terminal '+SS.term,'Panier ouvert'); SS.cmds.unshift(c); SS.cur=id; render(); return c; };
window.ssScanOuvrir = () => modal('ss-scan');
window.ssScan = code => { code=String(code||'').trim(); if(!code){ toast('Code vide','Scannez ou saisissez un code','err'); return; }
  /* QR d'étiquette article (clés lisibles, lien ou JSON) : on en extrait la référence */
  if(code[0]==='{'){ try{ code=String(JSON.parse(code).ref||code); }catch(e){} }
  const m=/^SOFTSHOP\/ART\/([^|]+)/i.exec(code)||/\/a\/([^?|\/]+)/i.exec(code); if(m) code=decodeURIComponent(m[1]);
  /* code-barres d'un conditionnement de vente : ajoute sa quantité (Catalogue › Conditionnements) */
  const cd=window.condParEan&&window.condParEan(code), qt=cd?cd.qte:1; if(cd) code=cd.art;
  const a=DB.articles.find(x=>x.r.toLowerCase()===code.toLowerCase()||ean(x.r)===code||(window.cbArticle&&cbArticle(x.r)&&cbArticle(x.r)===code));
  if(!a){ toast('Code inconnu','« '+code+' » ne correspond à aucun article (RG01). Utilisez la recherche manuelle.','err'); return; }
  if(a.q!==null&&a.q<=0){ toast('Article indisponible',a.d+' : stock épuisé','warn'); return; }
  let c=cur(); if(!c||c.st!==ST.C) c=ssNouveau();
  const l=c.l.find(x=>x[0]===a.r); if(l) l[1]+=qt; else c.l.push([a.r,qt]);
  closeModal(); render(); toast('Article ajouté',a.d+' · '+F(a.pv)+' Ar'+(cd?' · '+cd.lib+' = '+qt+' unités':'')+(l?' · quantité '+l[1]:'')); };
window.ssQte = (r,d) => { const c=cur(), l=c&&c.l.find(x=>x[0]===r); if(!l) return; l[1]+=d; if(l[1]<=0) c.l=c.l.filter(x=>x[0]!==r); render(); };
window.ssSupp = r => { const c=cur(); if(!c) return; c.l=c.l.filter(x=>x[0]!==r); render(); toast('Article retiré',art(r).d); };
window.ssSaisie = () => { const el=document.querySelector('#overlay [data-k=ssq]'); ssScan(el?el.value:''); };
xmodal('ss-scan',()=>({s:'m',t:'Scanner un article',
  b:'<div style="text-align:center;margin-bottom:10px"><div style="display:inline-block;width:260px;height:110px;border:2px solid var(--accent);border-radius:8px;position:relative;background:#111"><div style="position:absolute;left:0;right:0;top:50%;height:2px;background:#22C55E"></div><div style="color:#fff;font-size:12px;padding-top:8px">Placez le code-barres ou le QR dans le cadre</div></div></div>'
   +xnote('Maquette : le scan est simulé. Saisissez le code-barres, la référence ou le QR de l\'article, ou choisissez un article du rayon.','i')
   +'<div class="f" style="margin-top:10px"><label>Code lu</label><input data-k="ssq" placeholder="ex. '+ean('ART-00412')+' ou ART-00412" style="width:100%" onkeydown="if(event.key===\'Enter\')ssSaisie()"></div>'
   +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;max-height:170px;overflow:auto">'+DB.articles.filter(a=>a.q===null||a.q>0).slice(0,10).map(a=>'<button class="b b-s b-sm" onclick="ssScan(\''+a.r+'\')">'+esc(a.d)+'</button>').join('')+'</div>',
  f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-p" onclick="ssSaisie()">Valider le scan</button>'}));
/* recherche et ajout manuel (code illisible) */
window.ssRech = v => { SS.q=v; renderOverlay(); };
window.ssManuel = () => { SS.q=''; modal('ss-manuel'); };
xmodal('ss-manuel',()=>{ const q=sansAccent(SS.q||''), L=DB.articles.filter(a=>!q||sansAccent(a.r+' '+a.d).includes(q)).slice(0,8);
  return {s:'m',t:'Recherche manuelle d\'un article',b:'<div class="f"><label>Désignation ou référence</label><input value="'+esc(SS.q||'')+'" placeholder="Code illisible ? tapez le nom de l\'article" style="width:100%" oninput="ssRech(this.value)" autofocus></div><div style="height:8px"></div>'
    +xtable(['Réf.','Désignation','>Prix',''],L.map(a=>['<span class="mono">'+a.r+'</span>',esc(a.d),F(a.pv)+' Ar',xbtn('Ajouter','ssScan(\''+a.r+'\')','p',1)])),f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });

/* ── Validation en deux temps : vérification puis confirmation / QR ── */
window.ssTerminer = () => { const c=cur(); if(!c||!c.l.length){ toast('Panier vide','Scannez au moins un article','warn'); return; } c.st=ST.V; log(c,'Terminal '+c.term,'Fin des achats · en attente de validation par le client'); render(); };
window.ssModifier = () => { const c=cur(); if(c&&c.st===ST.V&&c.sync!==false){ c.st=ST.C; render(); } };
window.ssConfirmer = () => { const c=cur(); if(!c||!c.l.length) return;
  c.snap={}; c.l.forEach(x=>c.snap[x[0]]=art(x[0]).pv); c.age=0;                       /* prix figés depuis la base du point de vente (RG03) */
  if(SS.off){ c.sync=false; c.st=ST.A; log(c,'Terminal '+c.term,'Panier validé hors ligne · QR autonome généré (contient la commande) · transmission en attente'); render(); toast('Commande validée hors ligne',c.id+' · le QR contient la commande : présentez-le en caisse','warn'); modal('ss-qr',c.id); return; }
  c.sync=true; c.st=ST.A; log(c,'Terminal '+c.term,'Panier validé · QR '+c.id+' généré · transmis au point de vente'); render(); toast('Commande validée',c.id+' · disponible en caisse'); modal('ss-qr',c.id); };
window.ssAbandon = () => { const c=cur(); if(!c) return; c.st=ST.X; log(c,'Terminal '+c.term,'Panier abandonné par le client'); SS.cur=null; render(); toast('Panier annulé',c.id); };
window.ssFermerCur = () => { SS.cur=null; render(); };
xmodal('ss-qr',id=>{ const c=C(id); return {s:'m',t:'Commande '+c.id,b:'<div style="text-align:center">'+chQr(cmdCode(c),180)+'<div class="mono" style="font-size:20px;margin-top:8px"><b>'+c.id+'</b></div><div class="mini">'+(SS.cfg.cle?'Code de contrôle '+c.cle+' · ':'')+F(totTtc(c))+' Ar TTC · '+nbArt(c)+' article(s)</div><div style="margin-top:8px">'+xb(c.st,STK[c.st])+'</div><div class="mini" style="margin-top:8px">Présentez ce QR code au caissier : il contient la commande et se lit en caisse '+(c.sync===false?'<b>sans attendre la synchronisation</b>':'même sans connexion')+'. Valable '+SS.cfg.attente+' min.</div><div class="mono" style="font-size:10px;margin-top:8px;word-break:break-all;color:var(--ink-3)">'+esc(cmdCode(c))+'</div></div>',f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-s" onclick="window.print()">Imprimer</button>'}; });

/* ── Synchronisation du terminal ── */
window.ssOff = on => { SS.off=on; render(); toast(on?'Terminal hors ligne':'Connexion rétablie',on?'Le scan et la constitution du panier continuent : catalogue et prix sont embarqués':'Synchronisez les commandes en attente',on?'warn':'ok'); };
window.ssSync = () => { if(SS.off){ toast('Pas de connexion','Rétablissez la connexion pour synchroniser','err'); return; }
  const L=SS.cmds.filter(c=>c.sync===false||c.sync==='qr'); L.forEach(c=>{ if(c.st===ST.A){ c.age=0; log(c,'Synchronisation','Commande transmise au système central · disponible en caisse'); } else log(c,'Synchronisation','Rapprochée avec la caisse : commande déjà traitée via le QR code (aucun doublon créé)'); c.sync=true; }); render(); toast('Synchronisation terminée',L.length+' commande(s) transmise(s) au point de vente'); };

/* ── Temps, expiration, annulation ── */
window.ssTemps = m => { SS.cmds.forEach(c=>{ if(!FIN(c)) c.age+=m; }); render(); toast('Temps écoulé','+ '+m+' minutes simulées'); };
window.ssExpirer = () => { let n=0; SS.cmds.forEach(c=>{ const lim=(c.st===ST.C||c.st===ST.V)?SS.cfg.abandon:c.st===ST.A?SS.cfg.attente:null; if(lim!=null&&c.age>lim&&c.sync!==false){ c.st=ST.P; log(c,'Système','Expirée : '+(lim===SS.cfg.attente?'non récupérée en caisse':'panier abandonné')+' (> '+lim+' min)'); if(SS.cur===c.id) SS.cur=null; n++; } }); render(); toast('Commandes expirées traitées',n+' commande(s) expirée(s)',n?'warn':'ok'); };
window.ssAnnuler = id => { const c=C(id); if(c.st===ST.T){ toast('Commande en caisse','Libérez-la en caisse avant de l\'annuler','err'); return; } if(c.st===ST.E){ toast('Déjà encaissée','Une vente finalisée ne s\'annule pas ici : utilisez Retour et remboursement','err'); return; }
  c.st=ST.X; log(c,'Administrateur','Commande annulée'); if(SS.cur===id) SS.cur=null; render(); toast('Commande annulée',id); };
window.ssF = v => { SS.f=v; render(); };
window.ssCfg = (k,v) => { SS.cfg[k]=v; render(); };
xmodal('ss-det',id=>{ const c=C(id); return {s:'l',t:'Commande '+c.id,b:'<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:12px">'+chQr(cmdCode(c),84)+'<div style="line-height:1.7"><span class="mini">Statut</span> '+xb(c.st,STK[c.st])+'<br><span class="mini">Origine</span> <b>'+esc(c.term)+'</b> · <span class="mini">Montant TTC</span> <b>'+F(totTtc(c))+' Ar</b>'+(c.ticket?'<br><span class="mini">Ticket</span> <b class="mono">'+c.ticket+'</b> · '+esc(c.caisse||''):'')+'</div></div>'
    +xtable(['Réf.','Désignation','>Qté','>Prix unitaire','>Total'],ligs(c).map(x=>['<span class="mono">'+x.r+'</span>',esc(x.a.d),String(x.q),F(prix(c,x)),F(prix(c,x)*x.q)]),'<b>'+F(totHt(c))+'</b> HT · <b>'+F(totTtc(c))+'</b> TTC')
    +'<div style="height:12px"></div><b>Traçabilité</b><div style="height:6px"></div>'+xtable(['Date','Acteur','Opération'],c.hist.map(h=>h.map(esc))),f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });

/* ── Écran d'administration et simulateur de terminal ── */
function phone(){ const c=cur();
  const tel=inner=>'<div style="width:340px;max-width:100%;margin:0 auto;border:9px solid #18244F;border-radius:34px;background:var(--ground,#F8FAFD);overflow:hidden">'
    +'<div style="background:#18244F;color:#fff;padding:12px 16px;display:flex;align-items:center;gap:8px"><b style="font-family:var(--display)">Panier client</b><span style="font-size:11px;opacity:.8">Analakely · '+esc(SS.term)+'</span><span style="margin-left:auto;font-size:11px;padding:2px 8px;border-radius:10px;background:'+(SS.off?'#B45309':'#047857')+'">'+(SS.off?'Hors ligne':'En ligne')+'</span></div>'+inner+'</div>';
  if(!c) return tel('<div style="padding:34px 20px;text-align:center"><h3 style="margin:8px 0">Faites vos courses en autonomie</h3><p class="mini" style="margin-bottom:16px">Scannez les articles en rayon, vérifiez votre panier puis présentez le QR à la caisse.</p>'+xbtn('Commencer mes achats','ssNouveau()','p')+'</div>');
  const L=ligs(c), ttc=totTtc(c), tete='<div style="padding:10px 16px 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b class="mono">'+c.id+'</b>'+xb(c.st,STK[c.st])+(SS.off?'<span class="mini">Catalogue embarqué · fonctionne sans réseau</span>':'')+'</div>';
  const lignes=L.length?L.map(x=>{ const p=prix(c,x), edit=c.st===ST.C;
    return '<div style="background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 12px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:13px">'+esc(x.a.d)+'</b><b>'+F(p*x.q)+'</b></div><div class="mini">'+x.r+' · '+F(p)+' Ar'+(x.a.u?' / '+esc(x.a.u):'')+'</div>'
      +(edit?'<div style="display:flex;align-items:center;gap:8px;margin-top:8px"><button class="b b-s b-sm" onclick="ssQte(\''+x.r+'\',-1)" aria-label="Moins">−</button><b style="min-width:24px;text-align:center">'+x.q+'</b><button class="b b-s b-sm" onclick="ssQte(\''+x.r+'\',1)" aria-label="Plus">+</button><button class="b b-g b-sm" style="margin-left:auto" onclick="ssSupp(\''+x.r+'\')">Supprimer</button></div>':'<div class="mini" style="margin-top:4px">Quantité : <b>'+x.q+'</b></div>')+'</div>'; }).join('')
    :'<div class="mini" style="text-align:center;padding:36px 16px">Panier vide : scannez un article.</div>';
  const total='<div style="border-top:1px solid var(--line);background:#fff;padding:12px 16px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>'+nbArt(c)+' article(s)</span><b style="font-size:20px;font-family:var(--display)">'+F(ttc)+' Ar</b></div><div class="mini">Total TTC en temps réel · prix du point de vente</div>';
  let bas;
  if(c.st===ST.C) bas=total+'<div style="display:flex;gap:8px;margin-top:10px"><button class="b b-p" style="flex:1;justify-content:center" onclick="ssScanOuvrir()">Scanner un article</button><button class="b b-s" onclick="ssManuel()" title="Recherche manuelle">Recherche</button></div><button class="b b-s" style="width:100%;justify-content:center;margin-top:8px" onclick="ssTerminer()"'+(L.length?'':' disabled')+'>Terminer mes achats</button><button class="b b-g" style="width:100%;justify-content:center;margin-top:4px" onclick="ssAbandon()">Abandonner</button></div>';
  else if(c.st===ST.V) bas=total+(c.sync===false?'<div class="note note-w" style="margin:10px 0 0"><div>Validation enregistrée hors ligne : en attente de synchronisation.</div></div>':'<div style="display:flex;gap:8px;margin-top:10px"><button class="b b-s" onclick="ssModifier()">Modifier</button><button class="b b-p" style="flex:1;justify-content:center" onclick="ssConfirmer()">Confirmer et générer le QR</button></div>')+'</div>';
  else if(ouverte(c)||c.st===ST.E) bas='<div style="padding:14px 16px;text-align:center;background:#fff">'+chQr(cmdCode(c),140)+'<div class="mono" style="font-size:18px"><b>'+c.id+'</b></div><div class="mini">'+(SS.cfg.cle?'Code '+c.cle+' · ':'')+F(ttc)+' Ar TTC</div><div style="margin-top:8px" class="mini">'+(c.st===ST.A?(c.sync===false?'Hors ligne : ce QR contient votre commande. Présentez-le au caissier.':'Présentez ce QR au caissier.'):c.st===ST.T?'Votre commande est en cours de traitement en caisse.':'Merci ! Ticket '+esc(c.ticket||'')+'.')+'</div>'+(c.st===ST.E?'<div style="margin-top:8px">'+xbtn('Nouveau panier','ssFermerCur()','p',1)+'</div>':'')+'</div>';
  else bas='<div style="padding:18px 16px;text-align:center;background:#fff"><b>'+c.st+'</b><div class="mini" style="margin:6px 0 10px">Ce panier n\'est plus utilisable.</div>'+xbtn('Nouveau panier','ssFermerCur()','p',1)+'</div>';
  return tel(tete+'<div style="max-height:280px;overflow:auto;padding-bottom:6px">'+lignes+'</div>'+bas); }
const FILT=[['*','Tous les statuts']].concat(Object.keys(STK).map(k=>[k,k]));
xscr('/point-de-vente/self-scan','Panier client · scan en rayon',['Point de vente','Panier client (scan en rayon)'],'VENTE_CREATION',()=>{
  cqSync(); const t=xt('ss'), att=SS.cmds.filter(c=>c.sync===false).length, viaQr=SS.cmds.filter(c=>c.sync==='qr').length; let b='';
  if(t===0) b=xgrid(xcard('Terminal client (simulation)',phone(),'c4')
  );
  else if(t===1){ const L=SS.cmds.filter(c=>SS.f==='*'||c.st===SS.f);
    b=xgrid(xkpi('En attente de caisse',SS.cmds.filter(c=>c.st===ST.A).length,'','validées')+xkpi('En traitement en caisse',SS.cmds.filter(c=>c.st===ST.T).length,'','')+xkpi('Encaissées',SS.cmds.filter(c=>c.st===ST.E).length,'','ventes finalisées')+xkpi('Annulées / expirées',SS.cmds.filter(c=>c.st===ST.X||c.st===ST.P).length,'','à traiter'))
     +'<div class="filters" style="margin:12px 0;gap:8px">'+xsel(FILT,SS.f,"ssF(this.value)",'290px')+xbtn('Simuler +30 min',"ssTemps(30)",'s',1)+xbtn('Traiter les commandes expirées','ssExpirer()','s',1)+'</div>'
     +xtable(['N° commande','Origine','>Articles','>Montant TTC','Statut','>Âge','Synchro',''],L.map(c=>['<b class="mono">'+c.id+'</b>',esc(c.term),String(nbArt(c)),F(totTtc(c)),xb(c.st,STK[c.st]),FIN(c)?'—':c.age+' min',c.sync===false?xb('Hors ligne · en attente','w'):c.sync==='qr'?xb('Reçue par QR','i'):xb('Transmise','o'),xbtn('Détail',"modal('ss-det','"+c.id+"')",'s',1)+(!FIN(c)&&c.st!==ST.T?' '+xbtn('Annuler','ssAnnuler(\''+c.id+'\')','g',1):'')])); }
  else b=xgrid(xcard('Synchronisation du terminal',xnote(SS.off?'Terminal <b>hors ligne</b> : le scan, le panier et la validation continuent à fonctionner (catalogue et prix embarqués). '+att+' commande(s) en attente de transmission.':'Terminal <b>en ligne</b> : chaque validation est transmise immédiatement au système central.','i')+'<div class="mini" style="margin-top:8px">Le QR code contient la commande (références, quantités, contrôle d\'intégrité) : la caisse la charge sans attendre la synchronisation. À la reconnexion, les commandes sont rapprochées sans doublon'+(viaQr?' ('+viaQr+' déjà reçue(s) par QR)':'')+'.</div>'+'<div style="display:flex;gap:8px;margin-top:10px">'+xbtn(SS.off?'Rétablir la connexion':'Simuler une coupure réseau','ssOff('+(!SS.off)+')',SS.off?'p':'s')+xbtn('Synchroniser ('+att+')','ssSync()','s')+'</div>','c6')
     +xcard('Expiration des commandes (RG07)','<div class="f"><label>Panier non validé considéré abandonné après (min)</label>'+xsel(['15','30','60'],String(SS.cfg.abandon),"ssCfg('abandon',+this.value)",'120px')+'</div><div class="f" style="margin-top:8px"><label>Commande validée non récupérée en caisse expire après (min)</label>'+xsel(['60','120','240'],String(SS.cfg.attente),"ssCfg('attente',+this.value)",'120px')+'</div>','c6')
     +xcard('Droits en caisse et sécurité',xchk(SS.cfg.modif,'ssCfg(\'modif\',this.checked)','Le caissier peut ajouter, retirer ou modifier des quantités')+'<div style="height:8px"></div>'+xchk(SS.cfg.remise,'ssCfg(\'remise\',this.checked)','Remises autorisées sur une commande client')+'<div style="height:8px"></div>'+xchk(SS.cfg.cle,'ssCfg(\'cle\',this.checked)','Code de contrôle associé au QR (sécurisation)'),'c6')
     +xcard('Règles appliquées',['RG01 · chaque code doit correspondre à un article existant','RG02 · un scan ajoute l\'article ou incrémente sa quantité','RG03 · prix lus dans la base du point de vente','RG04 · n° de commande unique (SC-xxxx)','RG05 · une commande ne s\'encaisse qu\'une seule fois (verrou dès le chargement en caisse)','RG06 · traçabilité : chaque étape est journalisée','RG07 · paniers abandonnés et commandes expirées identifiés','RG08 · stock mis à jour par la validation de la vente, comme en caisse classique'].map(x=>'<div class="mini" style="padding:5px 0;border-bottom:1px solid var(--line)">'+x+'</div>').join(''),'c6'));
  return xtabs('ss',['Terminal client','Commandes clients ('+SS.cmds.length+')','Paramètres et synchronisation'])+'<div style="height:12px"></div>'+b;
},{sub:'Le client scanne ses articles en rayon, valide son panier et présente le QR à la caisse · coexiste avec la vente classique'});
(function(){ const p=NAV.find(n=>n.id==='pos'); if(p&&!p.sub.some(s=>s[1]==='/point-de-vente/self-scan')) p.sub.push(['Panier client (scan en rayon)','/point-de-vente/self-scan']); })();

/* ── Caisse : « Récupérer une commande client » ── */
window.ssAttente = () => { cqSync(); return SS.cmds.filter(c=>c.st===ST.A&&c.sync!==false); };
/* Lecture du contenu embarqué dans le QR (références, quantités, contrôle d'intégrité) */
function lireQr(code){ if(code.indexOf('SOFTSHOP/CMD/')!==0||code.indexOf('|')<0) return null;
  const i=code.lastIndexOf('|h='), body=code.slice(0,i), h=code.slice(i+3); if(i<0||hash(body)!==h) return {err:'QR altéré ou illisible : contrôle d\'intégrité invalide'};
  const f={}; body.split('|').slice(1).forEach(x=>{ const k=x.slice(0,x.indexOf('=')); f[k]=x.slice(x.indexOf('=')+1); });
  const l=(f.l||'').split(',').filter(Boolean).map(x=>{ const y=x.split(':'); return [y[0],+y[1]||0]; });
  return {id:body.split('|')[0].replace('SOFTSHOP/CMD/',''),term:f.t||'Terminal',n:+f.n||0,k:f.k,l:l}; }
window.ssCharger = code => { code=String(code||'').trim(); let c=null, q=lireQr(code), viaQr=false;
  if(q){ if(q.err){ toast('QR refusé',q.err,'err'); return; }
    const inconnu=q.l.find(x=>!art(x[0])); if(inconnu){ toast('Article inconnu',inconnu[0]+' n\'existe pas dans le point de vente (RG01)','err'); return; }
    c=C(q.id); if(c&&SS.cfg.cle&&q.k&&c.cle!==q.k){ toast('Code de contrôle invalide',q.id,'err'); return; }
    if(!c){ c={id:q.id,term:q.term,cl:'Client de passage',l:q.l.map(x=>x.slice()),st:ST.A,age:0,cle:q.k||'—',sync:'qr',hist:[[stamp(),'Caisse 1','Commande importée depuis le contenu du QR code (terminal hors ligne, non transmise au système central)']]}; SS.cmds.unshift(c); }
    viaQr=true; }
  else { const m=/^(?:SOFTSHOP\/CMD\/)?(SC-\d{4}|SC-T\d+-\d{4}|CQ-\d{4}|\d{1,4})$/i.exec(code); const id=m?(/^\d+$/.test(m[1])?'SC-'+m[1].padStart(4,'0'):m[1].toUpperCase()):''; c=id&&C(id);
    if(c&&c.sync===false){ toast('Commande non transmise',c.id+' a été validée hors ligne : scannez son QR code pour charger le contenu','warn'); return; } }
  if(!c){ toast('Commande introuvable',code?'« '+code.slice(0,40)+' » : aucune commande ne correspond':'Scannez le QR ou saisissez le numéro','err'); return; }
  if(c.st===ST.E){ toast('Déjà encaissée',c.id+' · ticket '+(c.ticket||'—')+' : une commande ne s\'encaisse qu\'une fois','err'); return; }
  if(c.st===ST.T){ toast('Commande en cours de traitement',c.id+' est déjà chargée sur '+(c.caisse||'une caisse'),'err'); return; }
  if(c.st===ST.X||c.st===ST.P){ toast(c.st,c.id+' ne peut plus être encaissée','err'); return; }
  if(c.st===ST.K){ toast('Commande en préparation',c.id+' : le picking n\'est pas terminé, elle sera disponible en caisse dès que le magasinier l\'aura marquée prête','warn'); return; }
  if(c.st!==ST.A){ toast('Panier non validé',c.id+' : le client n\'a pas encore validé son panier ('+c.st+')','warn'); return; }
  if(c.age>SS.cfg.attente&&c.sync!==false&&c.sync!=='qr'){ ssExpirer(); toast('Commande expirée',c.id+' dépasse '+SS.cfg.attente+' min','err'); return; }
  if(S.ssCmd){ toast('Commande déjà chargée',S.ssCmd+' est en cours : encaissez-la ou libérez-la','warn'); return; }
  if(S.cart.length){ toast('Panier en cours','Mettez la vente en cours en attente (F6) avant de récupérer une commande client','warn'); return; }
  const hors=c.sync===false; if(hors) c.sync='qr';
  S.cart=ligs(c).map(x=>({r:x.r,d:x.a.d,pv:x.a.pv,q:x.q,u:x.a.u||'U'})); S.client=c.cl; S.ssCmd=c.id; S.ssInit=c.l.map(x=>x.slice());
  c.st=ST.T; c.caisse=S.caisseNo||'Caisse 1'; c.snap=null; log(c,caisseur(),'Commande chargée en caisse'+(viaQr?' à partir du contenu du QR code'+(hors?' (terminal hors ligne : transmission différée)':''):'')+' · verrouillée');
  const ttc=Math.round(S.cart.reduce((a,l)=>a+l.q*l.pv,0)*1.2); closeModal(); renderPOS();
  toast('Commande chargée',c.id+' · '+S.cart.length+' ligne(s) lue(s) '+(viaQr?'dans le QR code':'dans le système')+' · '+F(ttc)+' Ar TTC');
  if(q&&q.n&&q.n!==ttc) toast('Écart de prix détecté','Terminal : '+F(q.n)+' Ar · caisse : '+F(ttc)+' Ar. Les prix de la caisse s\'appliquent (RG03).','warn'); };
window.ssScanQr = id => ssCharger(cmdCode(C(id)));
window.ssLiberer = silencieux => { const c=C(S.ssCmd); if(c&&c.st===ST.T){ c.st=ST.A; c.caisse=null; log(c,caisseur(),'Commande libérée sans encaissement'); } S.ssCmd=null; S.ssInit=null; if(silencieux!==true){ S.cart=[]; S.client=null; renderPOS(); toast('Commande libérée','Elle redevient disponible en caisse'); } };
window.ssSaisieCaisse = () => { const el=document.querySelector('#overlay [data-k=ssn]'); ssCharger(el?el.value:''); };
xmodal('ss-recup',()=>{ const L=ssAttente();
  return {s:'m',t:'Récupérer une commande client',b:'<div class="f"><label>Scanner le QR de récupération ou saisir le numéro de commande</label><input data-k="ssn" placeholder="SC-0001" style="width:100%" autofocus onkeydown="if(event.key===\'Enter\')ssSaisieCaisse()"></div>'
    +''+xnote('Le scan du QR charge directement le contenu de la commande (articles et quantités), même si le terminal du client n\'a pas pu se synchroniser.','i')+'<div style="height:10px"></div><b>Commandes en attente de caisse ('+L.length+')</b><div style="height:6px"></div>'
    +(L.length?xtable(['N° commande','Origine','>Articles','>Montant TTC','>Âge',''],L.map(c=>['<b class="mono">'+c.id+'</b>',esc(c.term),String(nbArt(c)),F(totTtc(c)),c.age+' min',xbtn('Charger','ssCharger(\''+c.id+'\')','p',1)])):'<div class="mini">Aucune commande en attente.</div>')
    +'<div style="height:12px"></div><b>Simulation : QR présentés par les clients</b><div style="height:6px"></div><div style="display:flex;flex-wrap:wrap;gap:6px">'+SS.cmds.filter(c=>c.st===ST.A).map(c=>xbtn('QR '+c.id+(c.sync===false?' (hors ligne)':''),'ssScanQr(\''+c.id+'\')','s',1)).join('')+'</div>',
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-p" onclick="ssSaisieCaisse()">Charger la commande</button>'}; });
/* Greffe sur l'écran de caisse existant (aucun remplacement) */
{ const o=window.renderPOS; window.renderPOS=function(){ o.apply(this,arguments);
    const caisse=document.querySelector('.pos .poscash'), pays=caisse&&caisse.querySelector('.pays');
    if(pays){ const b=document.createElement('div'); b.className='pacts'; b.style.cssText='padding-bottom:10px'; b.innerHTML='<button class="b b-s pact" onclick="modal(\'ss-recup\')">'+(typeof icP==='function'?icP('box'):'')+'Récupérer une commande client (F9)'+(ssAttente().length?' <span class="bg bg-w" style="margin-left:auto">'+ssAttente().length+'</span>':'')+'</button>'; caisse.insertBefore(b,pays); }
    if(S.ssCmd){ const c=C(S.ssCmd), z=document.querySelector('.pos .poscart .cart');
      if(z&&c){ const n=document.createElement('div'); n.className='note note-i'; n.style.margin='8px'; n.innerHTML='<div><b>Commande client '+c.id+'</b> · '+esc(c.term)+' · traitement en caisse<br><span class="mini">Contrôlez les quantités et les prix'+(SS.cfg.modif?' : corrections autorisées.':' : modifications non autorisées.')+'</span><div style="margin-top:6px"><button class="b b-s b-sm" onclick="ssLiberer()">Libérer la commande</button></div></div>'; z.insertBefore(n,z.firstChild); }
      if(!SS.cfg.modif) document.querySelectorAll('.pos .poscart .qb').forEach(x=>{ x.disabled=true; x.title='Modification non autorisée sur une commande client'; }); } }; }
{ const o=window.encaisser; window.encaisser=function(){ const id=S.ssCmd, av=CAISSE.tickets, lig=S.cart.map(l=>[l.r,l.q]), init=S.ssInit; o.apply(this,arguments);
    if(id&&CAISSE.tickets>av){ const c=C(id); if(!c||c.st===ST.E) return; const ec=[]; lig.forEach(l=>{ const i=(init||[]).find(x=>x[0]===l[0]); if(!i) ec.push('+ '+l[0]+' × '+l[1]); else if(i[1]!==l[1]) ec.push(l[0]+' '+i[1]+' → '+l[1]); }); (init||[]).forEach(i=>{ if(!lig.some(l=>l[0]===i[0])) ec.push('− '+i[0]); });
      c.l=lig.map(l=>l.slice()); c.snap={}; lig.forEach(l=>c.snap[l[0]]=art(l[0]).pv); c.st=ST.E; if(c.cq){ const q=(X.cq.cmds||[]).find(x=>x.id===c.id); if(q){ q.st='Encaissée'; q.pay='Caisse'; } } c.ticket='TK-2026-00'+(CAISSE.prochain-1); c.caisse=S.caisseNo||'Caisse 1';
      log(c,caisseur(),'Encaissée · ticket '+c.ticket+(ec.length?' · corrections en caisse : '+ec.join(', '):'')); log(c,'Système','Stock mis à jour par la validation de la vente (règle habituelle)'); S.ssCmd=null; S.ssInit=null; } }; }
{ const o=window.clearCart; window.clearCart=function(){ if(S.ssCmd){ ssLiberer(); return; } o.apply(this,arguments); }; }
{ const o=window.mettreEnAttente; window.mettreEnAttente=function(){ if(S.ssCmd){ toast('Commande client en cours','Encaissez-la ou libérez-la : elle ne peut pas être mise en attente','warn'); return; } o.apply(this,arguments); }; }
{ const o=window.closePOS; window.closePOS=function(){ if(S.ssCmd){ ssLiberer(true); S.cart=[]; S.client=null; } o.apply(this,arguments); }; }
document.addEventListener('keydown',e=>{ if(POS&&e.key==='F9'&&!MODAL){ e.preventDefault(); modal('ss-recup'); } });
})();
