/* ══════════════════════════════════════════════════════════════════
   LIEN AVEC LE PORTAIL CLIENT (portail-client/index.html)
   La maquette Shop joue le rôle de l'ERP.
   1. Publication : à chaque modification (rendu de l'écran, regroupé), un instantané des données
      est écrit dans localStorage['softshop.erp.v1'], lu par le connecteur du portail
      (portail-client/js/lien-shop.js) : clients et encours, articles et tarifs, devis, commandes,
      livraisons, factures, avoirs, règlements, traitement logistique des livraisons
      (préparation WMS, tournée, chargement, sortie, réception).
   2. Échanges du portail vers le Shop : localStorage['softshop.portail.inbox.v1'] (file des actions
      du client) et localStorage['softshop.portail.ack.v1'] (accusés de traitement du Shop) :
      • « commande » : commande passée par le client → reçue dans Point de vente › Ventes en attente
        (aucune pièce créée, stock du panier réservé), alerte « Portail client : nouvelle commande » ;
        « Valider et récupérer » y crée la commande client (BCV) validée, « Refuser » l'écarte
        (accusé « Supprimé » : « Commande non prise en charge » sur le portail) ;
      • « reception » : confirmation des quantités reçues sur un BL → même effet que
        Logistique › Réception client (BL réceptionné, anomalie si écart, alerte) ;
      • « paiement » : paiement en ligne du client (Mobile Money, carte, virement) → Règlements › Paiements en ligne
        (X.mm, « À valider »), alerte ; son état (Affecté avec le n° de règlement, Rejeté) revient au portail par les accusés.
      La maquette Shop ne conserve pas ses données au rechargement : la file est rejouée à chaque
      ouverture (mêmes numéros grâce aux accusés), puis suivie en direct (événement « storage »).
   ══════════════════════════════════════════════════════════════════ */
(function(){
  const W = window, CLE = 'softshop.erp.v1', INBOX = 'softshop.portail.inbox.v1', ACK = 'softshop.portail.ack.v1';
  const lireJ = (k, def) => { try{ return JSON.parse(localStorage.getItem(k)||'null') || def; }catch(e){ return def; } };
  const ecrireJ = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
  const clients = () => (typeof CLIENTS==='function' ? CLIENTS() : (DB.tiers||[]).filter(t=>t.t==='C'));
  const codeClient = nom => (clients().find(c=>c.n===nom)||{}).c || '';
  const art = r => (typeof artDe==='function' ? artDe(r) : {}) || {};
  const maintenant = () => (typeof heureNow==='function' ? heureNow() : new Date().toLocaleString('fr-FR'));
  const AUJ = aujourdhui;

  /* ── Démonstration : une livraison de BOUTIQUE TANA CENTRE en cours de livraison (confirmable depuis le portail) ── */
  if(X.liv && !X.liv.some(l=>l.n==='BLV-2026-000316')){
    X.liv.push({n:'BLV-2026-000316', cmd:'', cl:'BOUTIQUE TANA CENTRE', date:'14/08', kg:380, m3:1.4, st:2, tour:'TRN-2026-0041', due:518400, l:[['ART-00087',8],['ART-01230',120]]});
    const t=(X.tour||[]).find(x=>x.id==='TRN-2026-0041'); if(t){ t.ld.push('BLV-2026-000316'); t.sc.push('BLV-2026-000316'); }
    if(W.syncBlv) W.syncBlv();
  }

  /* Lignes d'une pièce : saisies, détaillées (FV-2026-000142) ou de démonstration (mêmes règles que les écrans) */
  const lignesDe = d => {
    if(Array.isArray(d.lignes)) return d.lignes.map(l=>({a:l.a, lib:art(l.a).d||l.a, u:art(l.a).u||'', q:+l.q||0, pu:+l.pu||0, rem:+l.rem||0}));
    if(d.n==='FV-2026-000142' && typeof LIGNES!=='undefined') return LIGNES.filter(l=>l.a).map(l=>({a:l.a, lib:l.d, u:l.u, q:+l.q||0, pu:+l.pu||0, rem:parseFloat(String(l.rem||0).replace(',','.'))||0}));
    try{ return (typeof lignesDemo==='function' && d.ht ? lignesDemo(d) : []).map(l=>({a:l.a, lib:l.d, u:l.u, q:+l.q||0, pu:+l.pu||0, rem:0})); }catch(e){ return []; }
  };
  /* Traitement logistique d'un bon de livraison (Logistique, WMS, chargement, sécurité) */
  const logistique = l => {
    const tr=(X.tour||[]).find(t=>t.id===l.tour), v=tr&&(X.veh||[]).find(x=>x.im===tr.veh), w=W.wmsEtat?W.wmsEtat(l):{t:'—'};
    const sortie=tr&&(X.secuLog||[]).find(s=>s[1]===tr.id&&/Sortie/.test(s[3]));
    const fb=(X.fb||[]).find(f=>f.liv===l.n);
    return {cmd:l.cmd||'', st:l.st, tour:l.tour||'', date:l.date, kg:l.kg||0, zone:tr?tr.zone:'', tourSt:tr?tr.st:null, veh:tr?tr.veh:'', ch:v?v.ch:'', vehType:v?v.type:'',
      wms:w.t, wmsK:w.k, vague:l.vague||w.v||'', prepare:!!(l.pret||l.prepare||l.st>=2), sortie:sortie?{h:sortie[0], par:sortie[2], r:sortie[3], m:sortie[4]}:null,
      anom:!!l.anom, pod:l.pod||null, recepPortail:l.recepPortail||null, recues:l.recues||null, fb:fb?{note:fb.note, avis:fb.avis, h:fb.h}:null,
      lignes:(l.l||[]).map(x=>({a:x[0], lib:art(x[0]).d||x[0], u:art(x[0]).u||'', q:x[1]}))};
  };
  const ARTL = () => typeof ARTS==='function' ? ARTS() : DB.articles;
  /* Grille tarifaire de la fiche client (base des documents de vente) : prix des articles qui y figurent */
  const grilleDe = nom => { if(typeof W.prixVenteClient!=='function') return null; const px={}; let lib=null;
    ARTL().forEach(a=>{ const p=W.prixVenteClient(nom, a.r); if(p.grille) lib=p.grille; if(p.src==='grille') px[a.r]=p.prix; });
    return lib ? {lib:lib, px:px} : null; };
  /* ══ Stock disponible pour le portail et réservations ══
     Disponible = Σ (réel − réservé) des dépôts, hors quarantaine (Stocks › Stock disponible).
     • Panier du portail : localStorage[PANIERS] = {compte: {q:{réf:qté}, user, ts}} écrit par le portail à chaque
       changement ; chaque quantité réserve le stock (X.rsv + DB.stkDep[réf][dépôt].rs), expire après RES_MIN minutes.
     • Commande transmise : la réservation du panier est transférée à la commande, libérée quand la commande
       est annulée, supprimée ou transformée (livraison). */
  const PANIERS = 'softshop.portail.paniers.v1', RES_MIN = 60, ORDRE_DEP = ['DEP-VENTE','DEP-RESERVE'];
  const stkArt = r => { const a=artDe(r); if(a.q===null || a.q===undefined) return null;
    if(!DB.stkDep[r]) DB.stkDep[r] = {'DEP-VENTE':{re:Math.max(0,+a.q||0), en:0, so:0, rs:0}}; return DB.stkDep[r]; };
  W.dispoPortail = r => { const m=stkArt(r); if(!m) return null; return Math.max(0, Object.keys(m).filter(d=>d!=='DEP-QUAR').reduce((s,d)=>s+m[d].re-m[d].rs, 0)); };
  const hm = t => { const d=new Date(t); return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
  /* Réserve q unités de r (dépôt de vente d'abord, puis les dépôts les mieux pourvus) ; renvoie la quantité réservée */
  const reserver = (r, q, cle, doc, exp) => { const m=stkArt(r); if(!m || !(q>0)) return 0; X.rsv = X.rsv || []; let reste=q;
    const deps = Object.keys(m).filter(d=>d!=='DEP-QUAR').sort((x,y)=>{ const ix=ORDRE_DEP.indexOf(x), iy=ORDRE_DEP.indexOf(y); return (ix<0?9:ix)-(iy<0?9:iy) || (m[y].re-m[y].rs)-(m[x].re-m[x].rs); });
    deps.forEach(d=>{ const dsp=m[d].re-m[d].rs, k=Math.min(reste, Math.max(0,dsp)); if(k<=0) return; m[d].rs+=k; reste-=k;
      X.rsv.unshift({id:'RSV-P'+String(Date.now()).slice(-5)+X.rsv.length, r:r, q:k, dep:d, doc:doc, cre:hm(Date.now()), exp:exp, liv:0, mode:'livre', cle:cle}); });
    return q-reste; };
  const liberer = cle => { X.rsv = (X.rsv||[]).filter(x=>{ if(x.cle!==cle) return true; const s=DB.stkDep[x.r]&&DB.stkDep[x.r][x.dep]; if(s) s.rs=Math.max(0, s.rs-x.q); return false; }); };
  const cliNom = c => (clients().find(x=>x.c===c)||{n:c}).n;
  /* Rapproche les réservations des paniers publiés par le portail (appelé à chaque changement et chaque minute) */
  const appliques = {};   /* compte → signature du panier réservé */
  W.syncPaniers = () => { const P0=lireJ(PANIERS,{}), now=Date.now(); let ch=false;
    const comptes = new Set(Object.keys(P0).concat(Object.keys(appliques)));
    comptes.forEach(c=>{ const p=P0[c], actif = p && p.q && (now-(+p.ts||0)) < RES_MIN*60000,
        sig = actif ? JSON.stringify(Object.keys(p.q).sort().map(r=>[r,p.q[r]])) : '';
      if((appliques[c]||'')===sig) return; ch=true; liberer('PAN:'+c); delete appliques[c];
      if(!sig || sig==='[]') return;
      Object.keys(p.q).forEach(r=>{ if(p.q[r]>0) reserver(r, +p.q[r], 'PAN:'+c, 'Panier portail · '+cliNom(c)+(p.user?' ('+p.user+')':''), hm((+p.ts||now)+RES_MIN*60000)); });
      appliques[c]=sig; });
    if(ch){ W.publierPortail(); if(typeof render==='function' && /^#\/stocks\//.test(location.hash)) render(); }
    return ch; };
  /* Réservations des commandes du portail : libérées quand la commande n'est plus en attente de livraison */
  const libererCommandes = () => { [...new Set((X.rsv||[]).filter(x=>/^CMD:/.test(x.cle||'')).map(x=>x.cle))].forEach(k=>{
    const d=DB.docs.find(x=>x.n===k.slice(4)); if(!d || ['Annulé','Transformé','Supprimé','Livré'].includes(d.el)) liberer(k); }); };
  const resaPaniers = () => { const o={}; (X.rsv||[]).forEach(x=>{ if(!/^PAN:/.test(x.cle||'')) return; const c=x.cle.slice(4); (o[c]=o[c]||{})[x.r]=((o[c]||{})[x.r]||0)+x.q; }); return o; };
  function instantane(){
    const liv = {}; (X.liv||[]).forEach(l=>{ liv[l.n]=logistique(l); });
    return {v:2, publie:new Date().toISOString(), aujourdhui:AUJ, societe:DB.societe,
      clients: clients().map(c=>({c:c.c, n:c.n, tel:c.tel||'', pl:c.pl||0, enc:c.enc||0, gr:grilleDe(c.n)})),
      articles: ARTL().map(a=>({r:a.r, d:a.d, c:a.c, u:a.u, pv:a.pv, tva:a.tva!=null?a.tva:20, img:W.artImage?W.artImage(a.r):'',
        pub:W.artPublie?W.artPublie(a.r):true, dispo:W.dispoPortail(a.r)})),
      resaPortail: resaPaniers(), resMin: RES_MIN,
      tarCl: (X.tarCl||[]).map(t=>({cl:t.cl, r:t.r, prix:t.prix})),
      /* Règles de prix des documents de vente (prixClient, ext-ventes.js) : le portail applique le même calcul */
      tarifs: {hier:X.hier||null, tarGr:X.tarGr||[], remCl:X.remCl||[], remGr:X.remGr||[]},
      docs: DB.docs.filter(d=>['DV','BCV','BLV','FV','FRV','AV'].includes(d.ty)).map(d=>({n:d.n, ty:d.ty, d:d.d||d.date||'', ec:d.ec||'', tc:d.tc||d.clientId||codeClient(d.t||d.client),
        t:d.t||d.client||'', dep:d.dep||'', site:d.site||'', ht:+d.ht||0, ttc:+d.ttc||0, rr:d.rr!=null?+d.rr:null, el:d.el||d.etat||'', se:d.se||'', ref:d.ref||'', cr:d.cr||'',
        source:d.source||'', liens:d.liens||[], portail:d.portail||'', obs:d.obs||'', dl:d.dl||'', lignes:lignesDe(d)})),
      reglements: (DB.reglements||[]).filter(r=>(r.type||'C')==='C' && r.etat!=='Annulé').map(r=>({ref:r.ref, date:r.date||'', tc:r.clientId||codeClient(r.client), mode:String(r.mode||'').split(' · ')[0], montant:+r.montant||0,
        imp:(r.imputations||[]).map(x=>({fac:x.facture, m:+x.montant||0}))})),
      liv: liv, fidelite: fideliteSnap()};
  }
  /* Fidélité propre à chaque client : programme, solde et historique des points (X.pts), carte, bons d'achat
     réservés au client (X.bons). Le portail n'affiche que les comptes de l'utilisateur connecté. */
  function fideliteSnap(){ const F=W.FID_API, BA=W.BA_API; if(!F || !F.P) return null; const P=F.P;
    const comptes={}; clients().forEach(c=>{ const p=(X.pts||{})[c.c]; const carte=(P.cartes||{})[c.c]||''; if(!p && !carte) return;
      const h=(p&&p.h)||[], solde=(p&&p.solde)||0, der=h.find(x=>x[2]>0);
      comptes[c.c]={solde:solde, valeur:solde>=P.seuil?F.valeurPts(solde):0, carte:carte, expire:der&&F.plusMois?F.plusMois(der[0],P.validite):'', h:h.slice(0,30).map(x=>[x[0],x[1],+x[2]||0])}; });
    const bons=(X.bons||[]).filter(b=>b.cl).map(b=>({n:b.n, m:+b.m||0, tc:codeClient(b.cl), emis:b.emis||'', valid:b.valid||'', etat:BA&&BA.etat?BA.etat(b):b.st, usage:b.usage||''})).filter(b=>b.tc);
    return {programme:{nom:P.nom||'Programme fidélité', code:P.code||'', actif:P.actif!==false, debut:P.debut, fin:P.fin, validite:P.validite, seuil:P.seuil, conv:P.conv}, comptes:comptes, bons:bons}; }
  /* L'état des commandes reçues du portail est reporté dans les accusés (validation, suppression…) */
  const majAccuses = () => { const ack=lireJ(ACK,{}); let m=false;
    Object.keys(ack).forEach(id=>{ const a=ack[id];
      if(a.type==='paiement'){ const p=(X.mm||[]).find(x=>x.id===id); if(p && (a.etat!==p.lie || (a.rg||'')!==(p.rg||''))){ a.etat=p.lie; a.rg=p.rg||''; a.motif=p.motif||''; m=true; } return; }
      if(a.type!=='commande'||!a.n) return; const d=DB.docs.find(x=>x.n===a.n&&x.portail===id), et=d?d.el:'Supprimé';
      if(a.etat!==et){ a.etat=et; if(d){ a.ht=+d.ht||0; a.ttc=+d.ttc||0; } m=true; } });
    if(m) ecrireJ(ACK, ack); };
  W.publierPortail = () => { try{ majAccuses(); libererCommandes(); localStorage.setItem(CLE, JSON.stringify(instantane())); return true; }catch(e){ return false; } };

  /* ══ Actions reçues du portail ══ */
  const A = () => W.DV_API;
  /* Commandes du portail en attente de validation (Point de vente › Ventes en attente) : {a:action, recu}.
     Sans accusé tant qu'elles attendent : le portail les affiche « Transmise ». */
  const VA = X.vaPortail = X.vaPortail || [];
  /* Contrôle de crédit fait sur le portail (non bloquant) : motifs de l'accord du service commercial */
  const motifsCredit = k => k ? [k.nbEchu?k.nbEchu+' échéance(s) échue(s) : '+F(k.echu)+' Ar':'', k.dep?'dépassement du plafond ('+F(k.plafond)+' Ar) : '+F(k.dep)+' Ar':''].filter(Boolean).join(' · ') : '';
  function appliquerCommande(a, prev, silencieux){
    if(prev && prev.etat==='Supprimé') return prev;                       /* commande refusée (ou brouillon supprimé) dans le Shop : non recréée */
    if(!prev || !prev.n) return mettreEnAttente(a, silencieux);
    return creerCommande(a, prev);
  }
  function mettreEnAttente(a, silencieux){
    const cl = clients().find(c=>c.c===a.compte); if(!cl) return {ok:false, type:'commande', msg:'Client '+a.compte+' inconnu dans SoftShop'};
    if(VA.some(v=>v.a.id===a.id)) return null;
    VA.unshift({a:a, recu:maintenant()});
    /* Le stock réservé par le panier passe sur la vente en attente */
    W.syncPaniers(); liberer('PAN:'+cl.c); delete appliques[cl.c];
    (a.lignes||[]).forEach(x=>{ if(x.ref && x.q>0) reserver(x.ref, +x.q, 'ATT:'+a.id, 'Vente en attente '+a.id+' · portail · '+cl.n, 'Validation'); });
    const k=a.controle, motifs=motifsCredit(k);
    DB.alertes.unshift({l:motifs?3:2, t:motifs?'Portail client : commande soumise à accord commercial':'Portail client : nouvelle commande', m:a.id+' · '+cl.n+' · '+F(a.ttc||0)+' Ar TTC · passée par '+a.userNom+(motifs?' · '+motifs:'')+' · à valider dans Ventes en attente', a:silencieux?'portail':'à l\'instant', r:'/point-de-vente/attente', u:silencieux?0:1});
    if(!silencieux && typeof toast==='function') toast('Nouvelle commande du portail client', a.id+' · '+cl.n+' · '+F(a.ttc||0)+' Ar TTC · dans Point de vente › Ventes en attente', motifs?'warn':'ok');
    return null;                                                          /* pas d'accusé : en attente */
  }
  function creerCommande(a, prev){
    const cl = clients().find(c=>c.c===a.compte); if(!cl) return {ok:false, type:'commande', msg:'Client '+a.compte+' inconnu dans SoftShop'};
    let n = prev && prev.n; if(!n || DB.docs.some(x=>x.n===n && x.portail!==a.id)) n = A() ? A().prochainNo('BCV') : 'BCV-2026-9'+String(Date.now()).slice(-5);
    if(DB.docs.some(x=>x.n===n)) return Object.assign({}, prev, {ok:true});
    const val = prev && prev.etat && prev.etat!=='Brouillon';
    const d = {n:n, ty:'BCV', tyl:'Commande client', sens:1, d:AUJ, ec:'', t:cl.n, tc:cl.c, dep:'DEP-VENTE', ref:a.refCli||a.id, ht:0, tva:0, ttc:0, rr:0,
      e:val?2:1, el:val?prev.etat:'Brouillon', rel:0, cr:'Portail client', site:'Analakely', saisie:true, lignes:[], portail:a.id, obs:a.obs||'', dl:a.dateSouhaitee||'',
      origine:'Portail client · '+a.userNom+' ('+a.user+') · '+(a.etabNom||'')};
    if(A()){ d.gr=A().grDefaut(d); d.catCpt=A().cptDefaut(d); }
    (a.lignes||[]).forEach(x=>{ let l=null; try{ l = A() ? A().calcPrev(d, {r:x.ref, c:'', q:x.q, pu:null, rem:null}).l : null; }catch(e){ l=null; }
      d.lignes.push(l && l.a ? l : {a:x.ref, q:x.q, pu:x.pu||art(x.ref).pv||0, rem:0}); });
    try{ if(A()) A().recalc(d); }catch(e){ d.ht=(a.lignes||[]).reduce((s,x)=>s+x.q*(x.pu||0),0); d.ttc=Math.round(d.ht*1.2); }
    DB.docs.unshift(d);
    /* Le stock réservé par le panier passe sur la commande */
    W.syncPaniers(); liberer('PAN:'+cl.c); delete appliques[cl.c]; liberer('ATT:'+a.id);
    d.lignes.forEach(l=>{ if(l.a && l.q>0) reserver(l.a, +l.q, 'CMD:'+n, 'Commande '+n+' · portail · '+cl.n, 'Livraison'); });
    /* Contrôle de crédit fait sur le portail (non bloquant) : la commande attend l'accord du service commercial */
    const k=a.controle, motifs=motifsCredit(k);
    if(motifs){ d.accordCom = {motifs:motifs, echu:k.echu||0, dep:k.dep||0}; d.obs = 'Soumise à l\'accord du service commercial — '+motifs+(d.obs?' · '+d.obs:''); }
    return {ok:true, type:'commande', n:n, etat:d.el, ht:+d.ht||0, ttc:+d.ttc||0, client:cl.n, msg:'Commande client '+n+' créée'};
  }
  /* Ventes en attente : validation (commande client créée puis validée par les contrôles des documents de vente) ou refus */
  const ecrireAccuse = (id, r) => { const ack=lireJ(ACK,{}); r.traite=maintenant(); ack[id]=r; ecrireJ(ACK, ack); };
  W.PORTAIL_VA = {
    liste: () => VA,
    valider: id => { const i=VA.findIndex(v=>v.a.id===id); if(i<0) return null;
      const r=creerCommande(VA[i].a, null); if(!r.ok){ toast('Validation impossible', r.msg, 'err'); return null; }
      VA.splice(i,1); if(W.docvValider) W.docvValider(r.n);
      const d=DB.docs.find(x=>x.n===r.n); r.etat=d?d.el:r.etat; ecrireAccuse(id, r); W.publierPortail(); return r.n; },
    refuser: (id, motif) => { const i=VA.findIndex(v=>v.a.id===id); if(i<0) return false; VA.splice(i,1); liberer('ATT:'+id);
      ecrireAccuse(id, {ok:false, type:'commande', etat:'Supprimé', msg:'Commande '+id+' refusée par SoftShop'+(motif?' : '+motif:'')}); W.publierPortail(); return true; }
  };
  /* Démonstration : deux commandes SOFTMARKET reçues du portail, en attente de validation */
  [{id:'PC-DEMO01', compte:'CLI-000142', etabNom:'Siège', refCli:'BC-TANA-0815', user:'tana.achats', userNom:'Fara Rabe', le:AUJ.slice(0,10)+' 08:12', obs:'Livraison avant midi',
     lignes:[{ref:'ART-00412', q:3, pu:118000},{ref:'ART-01230', q:48, pu:2400}], ttc:Math.round((3*118000+48*2400)*1.2), controle:null},
   {id:'PC-DEMO02', compte:'CLI-000205', etabNom:'Restaurant', refCli:'', user:'jardin.econome', userNom:'Lova Randria', le:AUJ.slice(0,10)+' 09:27', obs:'',
     lignes:[{ref:'ART-00087', q:4, pu:34500},{ref:'ART-00920', q:12, pu:18900}], ttc:Math.round((4*34500+12*18900)*1.2), controle:{nbEchu:1, echu:540000, plafond:0, dep:0}}
  ].forEach(a=>{ try{ mettreEnAttente(Object.assign({type:'commande'}, a), true); }catch(e){ /* données de démonstration facultatives */ } });
  /* Paiement en ligne : à valider dans Règlements › Paiements en ligne (ext-reglements.js). Au rejeu de la file,
     l'état « Affecté » n'est repris que si le règlement existe encore (la maquette ne conserve pas ses documents) */
  function appliquerPaiement(a, prev){
    const cl = clients().find(c=>c.c===a.compte); if(!cl) return {ok:false, type:'paiement', msg:'Client '+a.compte+' inconnu dans SoftShop'};
    X.mm = X.mm || [];
    if(!X.mm.some(x=>x.id===a.id)){ const rg = prev && prev.rg && DB.reglements.some(r=>r.ref===prev.rg) ? prev.rg : '';
      const M = {mvola:['MVola','Telma'], orange:['Orange Money','Orange'], airtel:['Airtel Money','Airtel'], carte:['Carte bancaire','Visa / Mastercard'], virement:['Virement',a.banque||'']}[a.moyen] || [a.moyen,''];
      X.mm.unshift({id:a.id, src:'Portail', d:String(a.le||AUJ).slice(0,10), mode:M[0], op:M[1], moyen:a.moyen, tel:a.tel||'', banque:a.banque||'', tx:a.ref||a.id, m:+a.montant||0,
        tc:cl.c, cl:cl.n, docs:a.docs||[], par:a.userNom||'', fa:(a.docs||[]).map(d=>d.n).join(', '), lie:rg?'Affecté':prev&&prev.etat==='Rejeté'?'Rejeté':'À valider', rg:rg, motif:prev&&prev.etat==='Rejeté'?prev.motif||'':''});
      if(!prev) DB.alertes.unshift({l:2, t:'Portail client : paiement en ligne à valider', m:a.id+' · '+cl.n+' · '+M[0]+' · '+F(a.montant)+' Ar · '+(a.docs||[]).map(d=>d.n).join(', '), a:'à l\'instant', r:'/reglements/mobile-money', u:1}); }
    const p = X.mm.find(x=>x.id===a.id);
    return {ok:true, type:'paiement', etat:p.lie, rg:p.rg||'', motif:p.motif||'', montant:p.m, client:cl.n, msg:a.id+' · '+cl.n+' · '+F(p.m)+' Ar · à valider dans Règlements › Paiements en ligne'};
  }
  function appliquerReception(a, prev){
    const l=(X.liv||[]).find(x=>x.n===a.bl); if(!l) return {ok:false, type:'reception', bl:a.bl, msg:'Bon de livraison '+a.bl+' introuvable dans la logistique SoftShop'};
    if(codeClient(l.cl)!==a.compte) return {ok:false, type:'reception', bl:a.bl, msg:'Ce bon de livraison n\'appartient pas au compte '+a.compte};
    if(l.recepPortail && l.recepPortail.id===a.id) return prev;
    if(l.st===3) return {ok:false, type:'reception', bl:a.bl, msg:'Bon de livraison déjà réceptionné dans SoftShop'};
    if(l.st<2) return {ok:false, type:'reception', bl:a.bl, msg:'Le bon de livraison n\'est pas encore parti en livraison (statut : '+['Brouillon','Validé'][l.st]+')'};
    const rec={}, ecarts=[]; (a.lignes||[]).forEach(x=>{ rec[x.ref]={q:x.qRecue, motif:x.motif||''}; });
    (l.l||[]).forEach(x=>{ const r=rec[x[0]]; if(r && r.q!==x[1]) ecarts.push(art(x[0]).d+' : '+r.q+'/'+x[1]+(r.motif?' ('+r.motif+')':'')); });
    l.st=3; l.anom=ecarts.length>0; l.recues=rec;
    l.pod={sig:false, note:'Réception confirmée sur le portail client par '+a.userNom+(a.obs?' · '+a.obs:''), photo:false, portail:true};
    l.recepPortail={id:a.id, par:a.userNom, user:a.user, le:a.le, obs:a.obs||'', ecarts:ecarts};
    if(a.note) (X.fb=X.fb||[]).unshift({liv:l.n, cl:l.cl, note:a.note, avis:a.obs||'', lv:'Portail client', h:a.le});
    if(W.syncBlv) W.syncBlv();
    DB.alertes.unshift(l.anom ? {l:3, t:'Portail client : réception avec écart', m:l.n+' · '+l.cl+' · '+ecarts.join(' ; '), a:prev?'portail':'à l\'instant', r:'/logistique/livraisons', u:prev?0:1}
      : {l:1, t:'Portail client : réception confirmée', m:l.n+' · '+l.cl+' · quantités conformes, confirmées par '+a.userNom, a:prev?'portail':'à l\'instant', r:'/logistique/livraisons', u:prev?0:1});
    return {ok:true, type:'reception', bl:l.n, anom:l.anom, ecarts:ecarts, msg:l.anom?'Réception enregistrée avec écart':'Réception conforme enregistrée'};
  }
  const faits = new Set();
  W.traiterPortail = (silencieux) => {
    const L=lireJ(INBOX,[]), ack=lireJ(ACK,{}), nv=[], nVA=VA.length;
    L.forEach(a=>{ if(faits.has(a.id)) return; faits.add(a.id); const prev=ack[a.id];
      let r; try{ r = a.type==='commande' ? appliquerCommande(a, prev, silencieux) : a.type==='reception' ? appliquerReception(a, prev) : a.type==='paiement' ? appliquerPaiement(a, prev) : null; }catch(e){ r={ok:false, type:a.type, msg:'Erreur de traitement : '+e.message}; }
      if(!r) return; if(!prev){ r.traite=maintenant(); nv.push(r); } else r.traite=prev.traite||r.traite;
      ack[a.id]=r; });
    ecrireJ(ACK, ack);
    if(VA.length!==nVA && !nv.length && !silencieux && typeof render==='function') render();   /* nouvelle vente en attente */
    if(nv.length && !silencieux){ if(typeof render==='function') render();
      nv.forEach(r=>{ if(typeof toast==='function') toast(r.type==='commande'?'Nouvelle commande du portail client':r.type==='paiement'?'Paiement en ligne du portail client':'Réception confirmée sur le portail client',
        r.ok?(r.type==='commande'?r.n+' · '+r.client+' · '+F(r.ttc)+' Ar TTC':r.type==='paiement'?r.msg:r.bl+' · '+r.msg):r.msg, r.ok?(r.anom||r.type==='paiement'?'warn':'ok'):'err'); }); }
    W.publierPortail(); return nv;
  };
  W.addEventListener('storage', e=>{ if(e.key===INBOX) W.traiterPortail(); else if(e.key===PANIERS) W.syncPaniers(); });
  setInterval(()=>W.syncPaniers(), 60000);   /* expiration des paniers inactifs */

  /* Publication après chaque rendu (regroupée) */
  const rOrig = W.render; let t = null;
  W.render = function(){ const r = rOrig.apply(this, arguments); clearTimeout(t); t = setTimeout(W.publierPortail, 600); return r; };
  /* À l'ouverture : rejoue la file du portail (sans toast) puis publie, une fois tous les écrans chargés */
  W.traiterPortail(true); W.syncPaniers();
  W.addEventListener('load', () => setTimeout(() => { W.traiterPortail(true); W.syncPaniers(); W.publierPortail(); }, 0));
})();
