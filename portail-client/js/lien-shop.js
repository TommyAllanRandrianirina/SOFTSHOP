/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — CONNECTEUR « MAQUETTE SHOP » (ERP de démonstration)
   Lit l'instantané publié par la maquette SoftShop (js/ext/ext-portail.js, clé
   localStorage['softshop.erp.v1']) et le transforme au format ERP du portail :
   comptes clients, articles et tarifs, devis, commandes (suivi), livraisons, factures
   (règlements, échéances), avoirs, règlements et affectations.
   Le Shop fait foi pour tout ce qu'il contient ; l'historique antérieur (avant le
   01/08/2026) reste celui de js/donnees.js, généré avec les mêmes clients et articles.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, CLE = 'softshop.erp.v1', JOUR = 864e5;
P.SHOP = {cle:CLE, inbox:'softshop.portail.inbox.v1', ack:'softshop.portail.ack.v1', snap:null, actif:false};
const lireJ = (k, def) => { try{ return JSON.parse(localStorage.getItem(k)||'null') || def; }catch(e){ return def; } };
P.inboxShop = () => lireJ(P.SHOP.inbox, []);
P.ackShop = () => lireJ(P.SHOP.ack, {});
/* Envoi d'une action au Shop (file lue par js/ext/ext-portail.js) */
P.envoyerShop = a => { const L=P.inboxShop(); L.push(a); try{ localStorage.setItem(P.SHOP.inbox, JSON.stringify(L)); return true; }catch(e){ return false; } };
P.lireShop = () => { try{ const s=localStorage.getItem(CLE); return s ? JSON.parse(s) : null; }catch(e){ return null; } };
const dt = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? new Date(+m[3], +m[2]-1, +m[1], 10, 0) : null; };
const addJ = (d, n) => new Date(d.getTime()+n*JOUR);
const TVA = 0.2;
const clone = o => Object.assign({}, o);

/* ══ Prix et remise d'un article pour un client, selon la quantité ══
   Même principe que les documents de vente du Shop (prixClient, js/ext/ext-ventes.js) :
   • Prix : hiérarchie paramétrée (Catalogue › Tarifs) — tarif particulier du client, grille de quantités
     du client, grille de quantités de la catégorie — sinon grille tarifaire de la fiche client, sinon tarif standard.
   • Remise : remise particulière du client, grille de remise du client, grille de remise de la catégorie.
   Sans instantané du Shop (données de démonstration) : prix du compte, sans remise. */
const HIER_DEF = {tarif:['Tarif particulier du client (article)','Grille de quantités du client','Grille de quantités de la catégorie','Grille tarifaire de la fiche client, sinon tarif standard'],
  remise:['Remise particulière du client','Grille de remise du client','Grille de remise de la catégorie']};
const palier = (liste, who, q) => { const e=(liste||[]).find(x=>x.who===who); return e ? (e.p||[]).filter(p=>q>=p.q).sort((a,b)=>b.q-a.q)[0]||null : null; };
P.prixClient = (c, ref, q) => { q=Math.max(1, Math.round(+q||1)); const a=(c.articles||[]).find(x=>x.ref===ref); if(!a) return null;
  const T=c.tarifs;
  if(!T || !T.regles){ const p=a.pu!=null?a.pu:a.puBase; return {base:a.puBase||p, prix:p, src:'Tarif du compte', rem:0, srcRem:'', net:p}; }
  const R=T.regles, H=R.hier||HIER_DEF, pv=a.puBase, g=T.gr&&T.gr.px&&T.gr.px[ref];
  const res={base:pv, prix:g!=null?g:pv, src:g!=null?'Grille tarifaire « '+T.gr.lib+' »':'Tarif standard', rem:0, srcRem:''};
  for(const h of H.tarif){
    if(h.indexOf('particulier')>=0){ const t=(T.tarCl||[]).find(x=>x.cl===T.nom && x.r===ref); if(t){ res.prix=t.prix; res.src='Tarif particulier'; break; } }
    else if(h.indexOf('du client')>=0){ const p=palier(R.tarGr,'cl:'+T.nom,q); if(p){ res.prix=Math.round(pv*p.coef); res.src='Prix dégressif client (dès '+p.q+')'; break; } }
    else if(h.indexOf('catégorie')>=0){ const p=palier(R.tarGr,'cat:'+a.fam,q); if(p){ res.prix=Math.round(pv*p.coef); res.src='Prix dégressif '+a.fam+' (dès '+p.q+')'; break; } }
    else break; }
  for(const h of H.remise){
    if(h.indexOf('particulière')>=0){ const t=(R.remCl||[]).find(x=>x.cl===T.nom); if(t){ res.rem=t.pct; res.srcRem='Remise client'; break; } }
    else if(h.indexOf('du client')>=0){ const p=palier(R.remGr,'cl:'+T.nom,q); if(p){ res.rem=p.pct; res.srcRem='Remise quantité (dès '+p.q+')'; break; } }
    else if(h.indexOf('catégorie')>=0){ const p=palier(R.remGr,'cat:'+a.fam,q); if(p){ res.rem=p.pct; res.srcRem='Remise '+a.fam+' (dès '+p.q+')'; break; } } }
  res.net=Math.round(res.prix*(1-res.rem/100)); return res; };
/* Quantité maximale commandable : disponible du Shop + ce que le panier du compte y a déjà réservé.
   Infinity si l'article n'est pas géré en stock (ou sans instantané du Shop). */
P.maxArt = (c, ref) => { const a=(c.articles||[]).find(x=>x.ref===ref); if(!a || a.dispo==null) return Infinity; return a.dispo + ((c.resa||{})[ref]||0); };
/* Prochain palier plus avantageux (prix dégressif ou remise de quantité) au-delà de la quantité q */
P.palierSuivant = (c, ref, q) => { const T=c.tarifs, a=(c.articles||[]).find(x=>x.ref===ref); if(!T || !T.regles || !a) return null;
  const R=T.regles, W=['cl:'+T.nom,'cat:'+a.fam], S=new Set();
  [R.tarGr, R.remGr].forEach(L=>(L||[]).filter(e=>W.includes(e.who)).forEach(e=>(e.p||[]).forEach(p=>{ if(p.q>q) S.add(p.q); })));
  const cur=P.prixClient(c, ref, q).net;
  for(const s of [...S].sort((x,y)=>x-y)){ const r=P.prixClient(c, ref, s); if(r.net<cur) return {q:s, net:r.net}; }
  return null; };

/* Construit P.ERP = historique généré (P.ERP_GEN) + données du Shop */
P.lierShop = snap => {
  const G = P.ERP_GEN;
  if(!snap || !Array.isArray(snap.docs)){ P.ERP = G; P.SHOP.actif=false; P.SHOP.snap=null; return null; }
  const D = {societes:G.societes, articles:G.articles, etapes:G.etapes, comptes:[], devis:[], commandes:[], livraisons:[], factures:[], avoirs:[], reglements:[], releves:G.releves.slice()};
  /* ── Comptes : fiche du Shop (nom, téléphone, plafond), complétée par la fiche détaillée de l'ERP ── */
  const genC = id => G.comptes.find(c=>c.id===id);
  const articles = snap.articles.map(a=>({ref:a.r, lib:a.d, u:String(a.u||'').toLowerCase(), fam:a.c||'Divers', puBase:a.pv, tva:a.tva!=null?+a.tva:20, img:a.img||'', pub:a.pub!==false, dispo:a.dispo==null?null:+a.dispo}));
  P.SHOP.resMin = snap.resMin || 60;
  snap.clients.forEach(sc=>{ const g=genC(sc.c), c = g ? clone(g) : {id:sc.c, soc:'SM', cat:'Client', tarif:'Standard', coef:1, delai:30, mode:'Virement', commercial:'Service commercial', telCom:'+261 20 22 123 45', nif:'—', stat:'—',
      etabs:[{id:sc.c+'-1', nom:'Siège', adr:'Antananarivo'}], contacts:[{nom:sc.n, fonction:'Contact principal', tel:sc.tel||'', mail:''}]};
    c.nom = sc.n; c.plafond = sc.pl!=null ? Math.max(0, +sc.pl||0) : (c.plafond||0);   /* plafond du Shop ; 0 = aucun plafond */ c.telShop = sc.tel; c.source='shop';
    /* tarifs autorisés : prix du Shop, tarif particulier du client prioritaire */
    /* Conditions tarifaires du client, identiques aux documents de vente du Shop (voir P.prixClient) */
    c.tarifs = {nom:sc.n, gr:sc.gr||null, tarCl:snap.tarCl||[], regles:snap.tarifs||null};
    /* Seuls les articles marqués « Publier sur le portail client » dans leur fiche du Shop */
    c.articles = articles.filter(a=>a.pub).map(a=>Object.assign({}, a));
    c.resa = (snap.resaPortail||{})[sc.c] || {};   /* stock déjà réservé par le panier de ce compte */
    c.articles.forEach(a=>{ const r=P.prixClient(c, a.ref, 1); a.pu=r.prix; a.particulier=r.src==='Tarif particulier'; });
    D.comptes.push(c); });
  G.comptes.filter(g=>!D.comptes.some(c=>c.id===g.id)).forEach(g=>D.comptes.push(g));
  const cpt = id => D.comptes.find(c=>c.id===id);
  /* ── Historique : pièces générées antérieures au 01/08/2026 ── */
  const CUT = new Date(2026, 7, 1);
  ['devis','commandes','livraisons','factures','avoirs'].forEach(k=>{ D[k] = G[k].filter(x=>x.date<CUT || !snap.clients.some(c=>c.c===x.compte)); });
  /* règlements de l'historique : conservés dès que leurs factures le sont (paiements postérieurs inclus) */
  D.reglements = G.reglements.filter(r=>r.aff.every(a=>D.factures.some(f=>f.n===a.fac)));
  /* ── Pièces du Shop ── */
  const docs = snap.docs.filter(d=>d.tc && cpt(d.tc) && (d.el!=='Brouillon' || (d.ty==='BCV' && d.portail)) && dt(d.d));
  const LV = snap.liv || {}, ACKS = P.ackShop(), INB = P.inboxShop();
  const lignes = d => (d.lignes||[]).map(l=>{ const pu=Math.round(l.pu*(1-(l.rem||0)/100)); return {ref:l.a, lib:l.lib, u:String(l.u||'').toLowerCase(), q:l.q, pu:pu, ht:pu*l.q}; });
  const mt = (d, L) => { const ht = d.ht || L.reduce((s,l)=>s+l.ht,0), ttc = d.ttc || Math.round(ht*(1+TVA)); return {ht:ht, tva:ttc-ht, ttc:ttc}; };
  const base = d => { const c=cpt(d.tc); return {n:d.n, compte:d.tc, soc:c.soc, etab:c.etabs[0].id, date:dt(d.d), src:'shop', refCli:d.ref||''}; };
  /* Livraisons */
  docs.filter(d=>d.ty==='BLV').forEach(d=>{ const L0=lignes(d), lv=LV[d.n]||null, cmd=d.source||(lv&&lv.cmd)||'';
    const st = d.el==='Livré'||d.el==='Partiel'||/^Livré/.test(d.el)||(lv&&lv.st===3) ? 'Livré' : d.el==='En livraison'||(lv&&lv.st===2) ? 'En cours de livraison' : 'Planifié';
    /* lignes : celles de la logistique (quantités à livrer) si disponibles, sinon celles de la pièce */
    const L = lv && lv.lignes && lv.lignes.length ? lv.lignes.map(x=>{ const p=L0.find(l=>l.ref===x.a), a=articles.find(y=>y.ref===x.a); return {ref:x.a, lib:x.lib, u:String(x.u||'').toLowerCase(), q:x.q, pu:p?p.pu:(a?a.puBase:0)}; }) : L0;
    const rec = lv && lv.recues, rp = lv && lv.recepPortail;
    const dP = (lv && lv.date && dt(lv.date+'/'+dt(d.d).getFullYear())) || dt(d.d);
    const enAtt = INB.find(a=>a.type==='reception' && a.bl===d.n && !ACKS[a.id]);
    D.livraisons.push(Object.assign(base(d), {cmd:cmd, datePrevue:dP, statut:st, dateLivraison:st==='Livré'?dP:null,
      lignes:L.map(l=>({ref:l.ref, lib:l.lib, u:l.u, qCmd:l.q, qLiv:rec&&rec[l.ref]?rec[l.ref].q:l.q, pu:l.pu, motif:rec&&rec[l.ref]?rec[l.ref].motif:''})),
      transport:{t:'Flotte SOFTMARKET', v:lv&&lv.veh?lv.veh+(lv.vehType?' ('+lv.vehType+')':''):lv&&lv.tour?'tournée '+lv.tour:'à affecter', c:lv&&lv.ch?'chauffeur '+lv.ch:''}, lv:null,
      recep:st==='Livré'?(lv&&lv.anom||d.el==='Partiel'||/anomalie/.test(d.el)?'Reçu avec réserve':'Reçu conforme'):'', facture:null,
      logi:lv, confirmePortail:rp||null, recepEnAttente:enAtt||null})); });
  /* Commandes et suivi */
  docs.filter(d=>d.ty==='BCV').forEach(d=>{ const L=lignes(d), j=dt(d.d), BL=D.livraisons.filter(b=>b.cmd===d.n);
    const liv = BL.filter(b=>b.statut==='Livré'), qL = ref => liv.reduce((s,b)=>s+((b.lignes.find(x=>x.ref===ref)||{}).qLiv||0),0);
    const c = Object.assign(base(d), mt(d,L), {devis:null, commercial:d.cr||cpt(d.tc).commercial, lignes:L.map(l=>Object.assign({}, l, {qLiv:Math.min(l.q, qL(l.ref))})), etapes:[], livraisons:BL.map(b=>b.n), factures:[]});
    if(d.el==='Transformé' && !liv.length) c.lignes.forEach(l=>l.qLiv=l.q);
    const E = (e, x, q, obs, docsL) => c.etapes.push({etape:e, date:x, qte:q, obs:obs||'', docs:docsL||[]}), qt=c.lignes.reduce((s,l)=>s+l.q,0);
    E('Commande enregistrée', j, qt, d.portail ? 'Commande passée sur le portail client'+(d.el==='Brouillon'?' · enregistrée dans SoftShop en brouillon, en attente de validation par le service commercial':'') : 'Commande saisie dans SoftShop par '+(d.cr||'le commercial'));
    if(d.portail){ c.portail=d.portail; c.obs=d.obs||''; c.dateSouhaitee=d.dl||''; if(c.commercial==='Portail client') c.commercial=cpt(d.tc).commercial; }
    if(d.el==='Brouillon'){ c.statut='En attente de validation'; }
    else if(d.el==='Annulé'){ E('Commande annulée', addJ(j,0.1), qt, 'Annulée dans SoftShop'); c.statut='Annulée'; }
    else { E('Commande validée', addJ(j,0.1), qt, 'Validée par '+c.commercial);
      const enRoute=BL.find(b=>b.statut==='En cours de livraison'), plan=BL.find(b=>b.statut==='Planifié');
      if(BL.length||['Transformé','Partiellement transformé'].includes(d.el)){ E('En préparation', addJ(j,0.5), qt, 'Préparation au dépôt '+(d.dep||'')); E('Préparation terminée', addJ(j,0.8), qt, ''); }
      if(plan) E('En attente d\'expédition', plan.date, qt, 'Livraison planifiée', [plan.n]);
      if(enRoute) E('En cours de livraison', enRoute.date, qt, enRoute.transport.v, [enRoute.n]);
      const qLiv=c.lignes.reduce((s,l)=>s+l.qLiv,0), dl=(liv[liv.length-1]||{}).dateLivraison||addJ(j,1);
      if(qLiv>=qt && qt){ E('Livrée', dl, qt, 'Livraison complète', liv.map(b=>b.n)); c.statut='Livrée'; }
      else if(qLiv>0 || d.el==='Partiellement transformé'){ E('Livraison partielle (reliquat)', dl, qLiv, 'Reliquat de '+(qt-qLiv)+' unité(s)', liv.map(b=>b.n)); c.statut='Livrée partiellement'; }
      else c.statut = enRoute?'En cours de livraison':plan?'En attente d\'expédition':BL.length?'Préparation terminée':'Validée'; }
    c.etapes.sort((a,b)=>a.date-b.date);
    D.commandes.push(c); });
  /* Devis (les brouillons ne sont pas publiés au client) */
  docs.filter(d=>d.ty==='DV').forEach(d=>{ const L=lignes(d), j=dt(d.d), v=addJ(j,30);
    const cmd = docs.find(x=>x.ty==='BCV' && x.source===d.n);
    D.devis.push(Object.assign(base(d), mt(d,L), {validite:v, lignes:L, objet:'Devis '+d.n, commande:cmd?cmd.n:null,
      statut: cmd||d.se==='Accepté' ? 'Accepté' : d.se==='Refusé' ? 'Refusé' : v<P.REF ? 'Expiré' : 'En attente'})); });
  /* Factures, avoirs */
  docs.filter(d=>d.ty==='FV').forEach(d=>{ const L=lignes(d), j=dt(d.d), c=cpt(d.tc);
    const f = Object.assign(base(d), mt(d,L), {echeance:dt(d.ec)||addJ(j,c.delai||30), cmd:'', bl:'', lignes:L, avoirs:[], aff:[]});
    if(d.source && /^BCV-/.test(d.source)) f.cmd=d.source;
    if(d.source && /^BLV-/.test(d.source)){ f.bl=d.source; const b=D.livraisons.find(x=>x.n===d.source); if(b){ b.facture=f.n; f.cmd=b.cmd; } }
    const cm = D.commandes.find(x=>x.n===f.cmd); if(cm) cm.factures.push(f.n);
    f._rr = d.rr; D.factures.push(f); });
  docs.filter(d=>d.ty==='FRV'||d.ty==='AV').forEach(d=>{ const L=lignes(d);
    D.avoirs.push(Object.assign(base(d), mt(d,L), {facture:d.source||'', motif:d.ty==='FRV'?'Facture de retour':'Avoir commercial', lignes:L})); });
  /* Règlements saisis dans le Shop (Ventes › Règlements clients) */
  snap.reglements.filter(r=>r.tc && cpt(r.tc) && dt(r.date)).forEach(r=>{ const c=cpt(r.tc);
    D.reglements.push({n:r.ref, compte:r.tc, soc:c.soc, date:dt(r.date), mode:r.mode||'Virement', ref:'Saisi dans SoftShop', montant:r.montant, src:'shop',
      aff:r.imp.filter(x=>D.factures.some(f=>f.n===x.fac)).map(x=>({fac:x.fac, montant:x.m}))}); });
  D.reglements.filter(r=>r.src==='shop').forEach(r=>r.aff.forEach(a=>{ const f=D.factures.find(x=>x.n===a.fac); if(f) f.aff.push({rg:r.n, date:r.date, montant:a.montant}); }));
  /* Factures du Shop payées sans règlement détaillé : règlement constaté (reste à régler du Shop) */
  D.factures.filter(f=>f.src==='shop').forEach(f=>{ const paye = f._rr==null ? 0 : Math.max(0, f.ttc-f._rr), aff=f.aff.reduce((s,a)=>s+a.montant,0);
    if(paye-aff>1){ const r={n:'RG-'+f.n, compte:f.compte, soc:f.soc, date:f.date>P.REF?P.REF:f.date, mode:cpt(f.compte).mode||'Virement', ref:'Règlement enregistré dans SoftShop', montant:paye-aff, src:'shop', aff:[{fac:f.n, montant:paye-aff}]};
      D.reglements.push(r); f.aff.push({rg:r.n, date:r.date, montant:r.montant}); } });
  /* Situation des factures */
  D.factures.forEach(f=>{ if(f.src!=='shop') return; f.avoirs=D.avoirs.filter(a=>a.facture===f.n).map(a=>a.n); f.avoirTtc=D.avoirs.filter(a=>a.facture===f.n).reduce((s,a)=>s+a.ttc,0); f.regle=f.aff.reduce((s,a)=>s+a.montant,0);
    f.reste = f._rr!=null ? Math.max(0, f._rr) : Math.max(0, f.ttc-f.avoirTtc-f.regle);
    f.statut = f.reste<=0 ? 'Réglée' : f.echeance<P.REF ? 'Échue' : (f.regle>0||f.avoirTtc>0) ? 'Partiellement réglée' : 'Non réglée'; });
  /* Commandes passées sur le portail et pas encore traitées par le Shop (Shop fermé) */
  INB.filter(a=>a.type==='commande' && !ACKS[a.id] && cpt(a.compte)).forEach(a=>{ const c=cpt(a.compte), j=P.REF;
    const L=a.lignes.map(x=>{ const ar=c.articles.find(y=>y.ref===x.ref)||{}; return {ref:x.ref, lib:ar.lib||x.ref, u:ar.u||'', q:x.q, pu:x.pu, ht:x.q*x.pu, qLiv:0}; }), ht=L.reduce((s,l)=>s+l.ht,0);
    D.commandes.push({n:a.id, compte:a.compte, soc:c.soc, etab:a.etab||c.etabs[0].id, date:j, src:'portail', refCli:a.refCli||'', ht:ht, tva:Math.round(ht*TVA), ttc:Math.round(ht*(1+TVA)), devis:null, commercial:c.commercial,
      lignes:L, etapes:[{etape:'Commande enregistrée', date:j, qte:L.reduce((s,l)=>s+l.q,0), obs:'Transmise depuis le portail le '+a.le+' · en attente de prise en charge par SoftShop', docs:[]}], livraisons:[], factures:[], statut:'Transmise', portail:a.id, obs:a.obs||'', dateSouhaitee:a.dateSouhaitee||''}); });
  ['devis','commandes','livraisons','factures','avoirs','reglements','releves'].forEach(k=>D[k].sort((a,b)=>b.date-a.date));
  /* Fidélité : programme, points et bons d'achat propres à chaque compte client (publiés par le Shop) */
  D.fidelite = snap.fidelite || null;
  P.ERP = D; P.SHOP.actif=true; P.SHOP.snap=snap;
  return {docs:docs.length, clients:snap.clients.length, publie:snap.publie};
};
/* Empreinte pour détecter les modifications entre deux synchronisations */
P.empreinteShop = snap => !snap||!Array.isArray(snap.docs) ? {} : Object.fromEntries(snap.docs.map(d=>[d.n, d.el+'|'+d.rr+'|'+d.ttc]).concat((snap.reglements||[]).map(r=>[r.ref, String(r.montant)]))
  .concat(Object.keys(snap.liv||{}).map(n=>{ const l=snap.liv[n]; return ['LOG '+n, l.st+'|'+l.wms+'|'+l.tour+'|'+l.tourSt+'|'+(l.recepPortail?1:0)]; }))
  /* fidélité : solde des points et état des bons d'achat */
  .concat(Object.keys((snap.fidelite||{}).comptes||{}).map(c=>['FID '+c, String(snap.fidelite.comptes[c].solde)]))
  .concat(((snap.fidelite||{}).bons||[]).map(b=>['BA '+b.n, b.etat+'|'+b.usage])));
P.lierShop(P.lireShop());
})();
