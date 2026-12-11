/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — ERP FICTIF (données de démonstration)
   Génère, de façon reproductible (graine fixe), les données que l'ERP exposerait par API :
   sociétés, comptes clients, établissements, contacts, articles et tarifs autorisés,
   devis, commandes (workflow), bons de livraison, factures, avoirs, règlements et
   affectations, relevés. Date de référence : 14/08/2026.
   Remplacement par l'ERP réel : voir js/api.js (P.API.mode = 'rest').
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P = window.P || {};
const REF = new Date(2026, 7, 14, 10, 0); P.REF = REF;
const JOUR = 864e5;
const addJ = (d, n) => new Date(d.getTime() + n * JOUR);
const age = d => Math.floor((REF - d) / JOUR);
function graine(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const R = graine(20260814);
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = a => a[Math.floor(R() * a.length)];
const TVA = 0.20;

const SOCIETES = [
  {id:'SM',  nom:'SOFTMARKET SARL', ville:'Antananarivo', adr:'Lot II M 85, Analakely, Antananarivo 101', tel:'+261 20 22 123 45', mail:'contact@softmarket.mg', nif:'4001234567', stat:'46901 11 2015 0 01234', rib:'BNI Madagascar · 00005 00001 01234567890 12'},
  {id:'SMD', nom:'SOFTMARKET DISTRIBUTION', ville:'Toamasina', adr:'Boulevard Joffre, Toamasina 501', tel:'+261 20 53 321 00', mail:'toamasina@softmarket.mg', nif:'4007654321', stat:'46901 31 2019 0 00456', rib:'BOA Madagascar · 00009 05000 98765432100 45'}
];

const SNAP = (()=>{ try{ return JSON.parse(localStorage.getItem('softshop.erp.v1')); }catch(e){ return null; } })();
const ARTICLES_DEMO = [
  {ref:'ART-00412', lib:'Riz Makalioka 25 kg', u:'sac', pu:112000, fam:'Épicerie'},
  {ref:'ART-00551', lib:'Sucre roux 1 kg', u:'kg', pu:4800, fam:'Épicerie'},
  {ref:'ART-01780', lib:'Farine de blé 1 kg', u:'kg', pu:3900, fam:'Épicerie'},
  {ref:'ART-00087', lib:'Huile Soavita 5 L', u:'bidon', pu:38500, fam:'Épicerie'},
  {ref:'ART-00733', lib:'Pâtes spaghetti 500 g', u:'paquet', pu:3200, fam:'Épicerie'},
  {ref:'ART-00300', lib:'Haricots secs 1 kg', u:'kg', pu:6200, fam:'Épicerie'},
  {ref:'ART-00920', lib:'Lait concentré 397 g', u:'boîte', pu:5400, fam:'Épicerie'},
  {ref:'ART-01100', lib:'Café Malagasy moulu 250 g', u:'paquet', pu:9500, fam:'Épicerie'},
  {ref:'ART-01105', lib:'Thé noir 100 sachets', u:'boîte', pu:7800, fam:'Épicerie'},
  {ref:'ART-03001', lib:'Saucisson sec 500 g', u:'pièce', pu:24000, fam:'Frais'},
  {ref:'ART-01455', lib:'Eau Vive 1,5 L (pack 6)', u:'pack', pu:12600, fam:'Boissons'},
  {ref:'ART-01510', lib:'Coca-Cola 1,5 L (pack 6)', u:'pack', pu:25800, fam:'Boissons'},
  {ref:'ART-01500', lib:'Bière THB 65 cl (casier 12)', u:'casier', pu:54000, fam:'Boissons'},
  {ref:'ART-03008', lib:'Rhum arrangé vanille 70 cl', u:'bouteille', pu:45000, fam:'Boissons'},
  {ref:'ART-01230', lib:'Savon Sunlight 250 g', u:'pièce', pu:1650, fam:'Hygiène'},
  {ref:'ART-02300', lib:'Lessive en poudre 1 kg', u:'paquet', pu:8900, fam:'Hygiène'},
  {ref:'ART-02210', lib:'Papier toilette (lot de 12)', u:'lot', pu:14500, fam:'Hygiène'},
  {ref:'ART-02001', lib:'Cahier 100 pages', u:'pièce', pu:2500, fam:'Papeterie'}
];
/* Articles et prix de la maquette Shop quand elle a publié ses données (même référentiel) */
const ARTICLES = SNAP && Array.isArray(SNAP.articles) && SNAP.articles.length ? SNAP.articles.map(a=>({ref:a.r, lib:a.d, u:String(a.u||'').toLowerCase(), pu:a.pv, fam:a.c||'Divers'})) : ARTICLES_DEMO;

const COMPTES = [
  {id:'CLI-000142', nom:'BOUTIQUE TANA CENTRE', soc:'SM', cat:'Grossiste', tarif:'Demi-gros', coef:0.95, delai:30, mode:'Virement', plafond:30000000,
   commercial:'Tiana Randria', telCom:'+261 34 05 111 22', nif:'3002145870', stat:'47111 11 2012 0 04512', comportement:'moyen', volume:1.3, familles:['Épicerie','Boissons','Hygiène','Papeterie'],
   etabs:[{id:'E142-1',nom:'Boutique Analakely',adr:'12 rue Rainandriamampandry, Analakely, Antananarivo'},{id:'E142-2',nom:'Dépôt Behoririka',adr:'Lot IVG 45, Behoririka, Antananarivo'}],
   contacts:[{nom:'Hanta Rakotomalala',fonction:'Gérante',tel:'+261 34 12 345 67',mail:'hanta@tanacentre.mg'},{nom:'Lalaina Andriamanana',fonction:'Comptable',tel:'+261 33 22 456 78',mail:'compta@tanacentre.mg'},{nom:'Feno Razafy',fonction:'Responsable achats',tel:'+261 32 07 889 90',mail:'achats@tanacentre.mg'}]},
  {id:'CLI-000205', nom:'RESTAURANT LE JARDIN', soc:'SM', cat:'Restauration', tarif:'Hôtellerie', coef:0.97, delai:45, mode:'Virement', plafond:20000000,
   commercial:'Rado Andria', telCom:'+261 34 05 333 44', nif:'2001987650', stat:'55101 11 2008 0 00987', comportement:'bon', volume:0.9, familles:['Épicerie','Boissons','Frais','Hygiène'],
   etabs:[{id:'E205-1',nom:'Restaurant Ankorondrano',adr:'Rue Ravoninahitriniarivo, Ankorondrano, Antananarivo'}],
   contacts:[{nom:'Jean-Marc Ravelo',fonction:'Gérant',tel:'+261 34 20 100 00',mail:'direction@lejardin.mg'},{nom:'Nirina Rasoa',fonction:'Économe',tel:'+261 34 20 100 05',mail:'achats@lejardin.mg'}]},
  {id:'CLI-000450', nom:'HOTEL LE LOKARO', soc:'SMD', cat:'Hôtellerie', tarif:'Hôtellerie', coef:0.97, delai:45, mode:'Chèque', plafond:15000000,
   commercial:'Mamy Rasolo', telCom:'+261 34 05 555 66', nif:'2001987651', stat:'55101 31 2010 0 00321', comportement:'retard', volume:0.7, familles:['Épicerie','Boissons','Frais'],
   etabs:[{id:'E450-1',nom:'Hôtel Le Lokaro',adr:'Libanona, Tolagnaro'},{id:'E450-2',nom:'Restaurant de la plage',adr:'Plage de Libanona, Tolagnaro'}],
   contacts:[{nom:'Jean-Marc Ravelo',fonction:'Directeur du groupe',tel:'+261 34 20 100 00',mail:'direction@lejardin.mg'},{nom:'Soa Rabe',fonction:'Intendante',tel:'+261 32 44 210 11',mail:'intendance@lelokaro.mg'}]},
  {id:'CLI-000087', nom:'EPICERIE MAHAMASINA', soc:'SM', cat:'Détaillant', tarif:'Détail', coef:1.0, delai:15, mode:'Mobile Money', plafond:5000000,
   commercial:'Tiana Randria', telCom:'+261 34 05 111 22', nif:'3009876540', stat:'47111 11 2017 0 07788', comportement:'retard', volume:0.5, familles:['Épicerie','Hygiène','Boissons'],
   etabs:[{id:'E087-1',nom:'Épicerie Mahamasina',adr:'Lot 45 bis, Mahamasina, Antananarivo'}],
   contacts:[{nom:'Rivo Andrianasolo',fonction:'Propriétaire',tel:'+261 34 77 654 32',mail:'epicerie.mahamasina@gmail.com'}]}
];

/* Numérotation par type et par année */
const SEQ = {};
const num = (ty, d) => { const y=d.getFullYear(), k=ty+y; SEQ[k]=(SEQ[k]|| ({DV:150,BCV:300,BLV:280,FAC:120,AV:10,RG:90,LV:500}[ty]||1))+1; return ty+'-'+y+'-'+String(SEQ[k]).padStart(6,'0'); };
const QTE = u => ({sac:[3,25],kg:[20,150],bidon:[4,30],paquet:[10,120],boîte:[12,96],pièce:[10,150],pack:[5,60],casier:[2,20],bouteille:[3,24],lot:[4,30]}[u]||[5,50]);
const ETAPES = ['Commande enregistrée','Commande validée','En préparation','Préparation terminée','En attente d\'expédition','En cours de livraison','Livrée'];
const STATUT_CMD = ['Enregistrée','Validée','En préparation','Préparation terminée','En attente d\'expédition','En cours de livraison','Livrée'];
const TRANSP = [{t:'Flotte SOFTMARKET',v:'4521 TBA',c:'R. Andriamanana'},{t:'Flotte SOFTMARKET',v:'1290 TBB',c:'J. Rakoto'},{t:'Transports Ravinala',v:'7744 TAD',c:'H. Solo'}];
const montants = lignes => { const ht=lignes.reduce((s,l)=>s+l.ht,0), tva=Math.round(ht*TVA); return {ht:ht, tva:tva, ttc:ht+tva}; };
const ligne = (a, q, coef) => { const pu=Math.round(a.pu*coef/10)*10; return {ref:a.ref, lib:a.lib, u:a.u, q:q, pu:pu, ht:pu*q}; };

const D = {societes:SOCIETES, articles:ARTICLES, comptes:COMPTES, devis:[], commandes:[], livraisons:[], factures:[], avoirs:[], reglements:[], releves:[], etapes:ETAPES};

COMPTES.forEach(c=>{
  const artsF = ARTICLES.filter(a=>c.familles.indexOf(a.fam)>=0), arts = artsF.length>=4 ? artsF : ARTICLES;
  c.articles = arts.map(a=>({ref:a.ref, lib:a.lib, u:a.u, fam:a.fam, puBase:a.pu, pu:Math.round(a.pu*c.coef/10)*10}));
  const debut = new Date(2025, 8, 1);
  for(let m=0; m<12; m++){
    const mois = new Date(debut.getFullYear(), debut.getMonth()+m, 1);
    const nb = Math.max(1, Math.round((ri(2,4)) * c.volume)), dates = [];
    for(let k=0; k<nb; k++) dates.push(new Date(mois.getFullYear(), mois.getMonth(), ri(1, 28), ri(8,16), ri(0,59)));
    /* commandes des deux dernières semaines : toutes les étapes du suivi sont représentées */
    if(m===11) for(let k=0, n=ri(3,5); k<n; k++){ const d=addJ(REF, -ri(0,13)); d.setHours(ri(8,9), ri(0,59)); dates.push(d); }
    dates.sort((a,b)=>a-b).forEach(d=>{
      if(d > REF) return;
      const etab = pick(c.etabs), nl = ri(2,5), choix = arts.slice().sort(()=>R()-0.5).slice(0,nl);
      const lignes = choix.map(a=>{ const [q0,q1]=QTE(a.u); return ligne(a, Math.max(1,Math.round(ri(q0,q1)*Math.max(.6,c.volume))), c.coef); });
      const refCli = 'BC-'+c.id.slice(-3)+'-'+String(ri(100,999));
      /* Devis préalable (65 %) */
      let devis = null;
      if(R() < 0.65){ const dd=addJ(d, -ri(3,10)); devis={n:num('DV',dd), compte:c.id, soc:c.soc, etab:etab.id, date:dd, validite:addJ(dd,30), refCli:refCli, lignes:lignes.map(l=>Object.assign({},l)), statut:'Accepté', commande:null, objet:'Approvisionnement '+etab.nom};
        Object.assign(devis, montants(devis.lignes)); D.devis.push(devis); }
      /* Étape atteinte selon l'ancienneté */
      const a = age(d); let s, annule=false;
      if(a>=14){ s=6; if(R()<0.04) annule=true; } else if(a>=7) s = R()<0.7?6:5; else if(a>=4) s = pick([3,4,5]); else if(a>=2) s = pick([1,2]); else if(a>=1) s=1; else s=0;
      const partiel = s>=5 && !annule && R()<0.2;
      const reliquatLivre = partiel && s===6 && (a>60 || R()<0.45);
      const cmd = {n:num('BCV',d), compte:c.id, soc:c.soc, etab:etab.id, date:d, refCli:refCli, devis:devis?devis.n:null, commercial:c.commercial,
        lignes:lignes.map(l=>Object.assign({}, l, {qLiv:0})), etapes:[], livraisons:[], factures:[], obs:''};
      Object.assign(cmd, montants(cmd.lignes));
      if(devis) devis.commande = cmd.n;
      const off = [0, 0, 1, 2, 2, 3, 4], qTot = cmd.lignes.reduce((x,l)=>x+l.q,0);
      if(annule){ cmd.etapes.push({etape:ETAPES[0], date:d, qte:qTot, obs:'Commande reçue par '+pick(['e-mail','téléphone','le commercial']), docs:[]});
        cmd.etapes.push({etape:'Commande annulée', date:addJ(d,1), qte:qTot, obs:'Annulée à la demande du client', docs:[]}); cmd.statut='Annulée'; D.commandes.push(cmd); return; }
      let prec = d;   /* dates d'étapes strictement croissantes (au moins 1 h d'écart) */
      for(let i=0;i<=Math.min(s,4);i++){ let dt=addJ(d, off[i]+(i?R()*0.3:0)); if(i && dt<=prec) dt=new Date(prec.getTime()+36e5*(1+R()*3)); prec=dt;
        cmd.etapes.push({etape:ETAPES[i], date:dt>REF?REF:dt, qte:qTot, obs:['Commande reçue par '+pick(['e-mail','téléphone','le commercial','le portail client']),'Validée par '+c.commercial+' · encours vérifié','Préparation au dépôt central · vague VAG-'+ri(20,99),'Colisage terminé · '+ri(2,9)+' palette(s)','Mise à quai · quai EX-0'+ri(1,3)][i], docs:[]}); }
      cmd.statut = STATUT_CMD[Math.min(s,4)];
      /* Livraisons */
      if(s===4){ const bl={n:num('BLV',addJ(d,2)), compte:c.id, soc:c.soc, etab:etab.id, cmd:cmd.n, date:addJ(d,2), datePrevue:addJ(d, ri(3,6)), statut:'Planifié',
          lignes:cmd.lignes.map(l=>({ref:l.ref, lib:l.lib, u:l.u, qCmd:l.q, qLiv:l.q, pu:l.pu})), transport:pick(TRANSP), lv:null};
        D.livraisons.push(bl); cmd.livraisons.push(bl.n); cmd.etapes[cmd.etapes.length-1].docs.push(bl.n); }
      if(s>=5){
        const d1=addJ(d,3); const q1 = cmd.lignes.map(l=> partiel && R()<0.6 ? Math.max(1, Math.round(l.q*(0.5+R()*0.35))) : l.q);
        const bl1={n:num('BLV',d1), compte:c.id, soc:c.soc, etab:etab.id, cmd:cmd.n, date:d1, datePrevue:addJ(d,4), statut:s===6?'Livré':'En cours de livraison', dateLivraison:s===6?addJ(d,4):null,
          lignes:cmd.lignes.map((l,i)=>({ref:l.ref, lib:l.lib, u:l.u, qCmd:l.q, qLiv:q1[i], pu:l.pu})), transport:pick(TRANSP), lv:num('LV',d1), recep:s===6?pick(['Reçu conforme','Reçu conforme','Reçu avec réserve : 1 carton abîmé']):''};
        if(partiel && q1.every((q,i)=>q===cmd.lignes[i].q) && cmd.lignes[0].q>1){ q1[0]=Math.max(1,cmd.lignes[0].q-ri(1,Math.max(1,Math.floor(cmd.lignes[0].q/3)))); bl1.lignes[0].qLiv=q1[0]; }
        D.livraisons.push(bl1); cmd.livraisons.push(bl1.n);
        if(s===6) cmd.lignes.forEach((l,i)=>l.qLiv=q1[i]);
        cmd.etapes.push({etape:ETAPES[5], date:d1, qte:q1.reduce((x,q)=>x+q,0), obs:'Départ camion '+bl1.transport.v+' · chauffeur '+bl1.transport.c, docs:[bl1.n, bl1.lv]});
        if(s===6){
          const reste = cmd.lignes.reduce((x,l)=>x+(l.q-l.qLiv),0);
          if(reste>0){ cmd.etapes.push({etape:'Livraison partielle (reliquat)', date:addJ(d,4), qte:cmd.lignes.reduce((x,l)=>x+l.qLiv,0), obs:'Reliquat de '+reste+' unité(s) : rupture de stock temporaire', docs:[bl1.n]});
            if(reliquatLivre){ const d2=addJ(d, ri(9,20)); if(d2<=REF){
                const bl2={n:num('BLV',d2), compte:c.id, soc:c.soc, etab:etab.id, cmd:cmd.n, date:d2, datePrevue:d2, statut:'Livré', dateLivraison:addJ(d2,1)>REF?d2:addJ(d2,1), reliquat:true,
                  lignes:cmd.lignes.filter(l=>l.q>l.qLiv).map(l=>({ref:l.ref, lib:l.lib, u:l.u, qCmd:l.q, qLiv:l.q-l.qLiv, pu:l.pu})), transport:pick(TRANSP), lv:num('LV',d2), recep:'Reçu conforme'};
                D.livraisons.push(bl2); cmd.livraisons.push(bl2.n); cmd.lignes.forEach(l=>l.qLiv=l.q);
                cmd.etapes.push({etape:ETAPES[6], date:bl2.dateLivraison, qte:bl2.lignes.reduce((x,l)=>x+l.qLiv,0), obs:'Reliquat livré · commande soldée', docs:[bl2.n, bl2.lv]}); } }
            cmd.statut = cmd.lignes.some(l=>l.qLiv<l.q) ? 'Livrée partiellement' : 'Livrée';
          } else { cmd.etapes.push({etape:ETAPES[6], date:addJ(d,4), qte:qTot, obs:bl1.recep, docs:[bl1.n]}); cmd.statut='Livrée'; }
        } else cmd.statut='En cours de livraison';
      }
      D.commandes.push(cmd);
    });
    /* Devis isolés (non transformés) */
    if(R()<0.55){ const dd=new Date(mois.getFullYear(), mois.getMonth(), ri(1,28), 10); if(dd<=REF){
      const choix=arts.slice().sort(()=>R()-0.5).slice(0,ri(2,4)), lg=choix.map(a=>{ const [q0,q1]=QTE(a.u); return ligne(a, ri(q0,q1), c.coef); });
      const val=addJ(dd,30), st = val<REF ? pick(['Expiré','Refusé','Expiré']) : pick(['En attente','En attente','Envoyé']);
      const dv={n:num('DV',dd), compte:c.id, soc:c.soc, etab:pick(c.etabs).id, date:dd, validite:val, refCli:'', lignes:lg, statut:st, commande:null, objet:pick(['Proposition promotion boissons','Réassort trimestriel','Offre fin d\'année','Proposition nouvelles références'])};
      Object.assign(dv, montants(lg)); D.devis.push(dv); } }
  }
});

/* Factures : une par livraison livrée */
D.livraisons.filter(b=>b.statut==='Livré').sort((a,b)=>a.dateLivraison-b.dateLivraison).forEach(b=>{
  const c=COMPTES.find(x=>x.id===b.compte), d=b.dateLivraison;
  const lg=b.lignes.map(l=>({ref:l.ref, lib:l.lib, u:l.u, q:l.qLiv, pu:l.pu, ht:l.pu*l.qLiv}));
  const f={n:num('FAC',d), compte:b.compte, soc:b.soc, etab:b.etab, date:d, echeance:addJ(d,c.delai), cmd:b.cmd, bl:b.n, lignes:lg, avoirs:[], aff:[]};
  Object.assign(f, montants(lg)); D.factures.push(f); b.facture=f.n;
  const cmd=D.commandes.find(x=>x.n===b.cmd); if(cmd) cmd.factures.push(f.n);
});
/* Avoirs (≈ 7 % des factures) */
D.factures.forEach(f=>{ if(R()>0.07) return; const d=addJ(f.date, ri(4,15)); if(d>REF) return; const l=pick(f.lignes), q=Math.max(1, Math.round(l.q*(0.1+R()*0.2)));
  const motif=pick(['Retour marchandise endommagée','Erreur de quantité facturée','Remise commerciale accordée','Produit non conforme']);
  const av={n:num('AV',d), compte:f.compte, soc:f.soc, etab:f.etab, date:d, facture:f.n, motif:motif, lignes:[{ref:l.ref, lib:l.lib, u:l.u, q:q, pu:l.pu, ht:l.pu*q}]};
  Object.assign(av, montants(av.lignes)); D.avoirs.push(av); f.avoirs.push(av.n); });

/* Règlements : comportement de paiement par compte, paiements groupés et partiels, affectations */
const MODES = {Virement:'VIR', Chèque:'CHQ', 'Mobile Money':'MVOLA', Espèces:'ESP'};
COMPTES.forEach(c=>{
  const intents=[];
  D.factures.filter(f=>f.compte===c.id).forEach(f=>{
    const avTtc=D.avoirs.filter(a=>a.facture===f.n).reduce((s,a)=>s+a.ttc,0), du=f.ttc-avTtc;
    const dec = c.comportement==='bon' ? ri(-12,3) : c.comportement==='moyen' ? ri(-6,18) : ri(3,55);
    const dp=addJ(f.echeance, dec); if(dp>REF || du<=0) return;
    if(R()<0.13){ const p1=Math.round(du*(0.4+R()*0.2)); intents.push({f:f, m:p1, d:dp}); const d2=addJ(dp, ri(10,30)); if(d2<=REF) intents.push({f:f, m:du-p1, d:d2}); }
    else intents.push({f:f, m:du, d:dp});
  });
  intents.sort((a,b)=>a.d-b.d);
  let cur=null;
  intents.forEach(it=>{
    if(cur && (it.d-cur.date)/JOUR<=4 && cur.aff.length<4){ cur.aff.push({fac:it.f.n, montant:it.m}); cur.montant+=it.m; cur.date=it.d; }
    else { cur={n:null, compte:c.id, soc:c.soc, date:it.d, mode:R()<0.8?c.mode:pick(Object.keys(MODES)), montant:it.m, aff:[{fac:it.f.n, montant:it.m}]}; D.reglements.push(cur); }
  });
});
D.reglements.sort((a,b)=>a.date-b.date).forEach(r=>{ r.n=num('RG',r.date); const p=MODES[r.mode];
  r.ref = p==='CHQ' ? 'Chèque n° '+ri(1000000,9999999)+' · '+pick(['BNI','BOA','BFV-SG','BMOI']) : p==='VIR' ? 'Virement '+pick(['BNI','BOA','BFV-SG'])+' · réf. '+ri(100000,999999) : p==='MVOLA' ? 'MVola · transaction '+ri(10000000,99999999) : 'Reçu caisse n° '+ri(1000,9999);
  r.aff.forEach(a=>{ const f=D.factures.find(x=>x.n===a.fac); f.aff.push({rg:r.n, date:r.date, montant:a.montant}); }); });

/* Situation de chaque facture */
D.factures.forEach(f=>{ f.avoirTtc=D.avoirs.filter(a=>a.facture===f.n).reduce((s,a)=>s+a.ttc,0); f.regle=f.aff.reduce((s,a)=>s+a.montant,0);
  f.reste=Math.max(0, f.ttc-f.avoirTtc-f.regle);
  f.statut = f.reste<=0 ? 'Réglée' : f.echeance<REF ? 'Échue' : f.regle>0||f.avoirTtc>0 ? 'Partiellement réglée' : 'Non réglée'; });

/* Relevés mensuels mis à disposition (1er du mois suivant) */
COMPTES.forEach(c=>{ for(let m=0;m<11;m++){ const d=new Date(2025, 8+m+1, 1, 6); if(d>REF) break; const fin=addJ(d,-1);
  D.releves.push({n:'REL-'+c.id.slice(-6)+'-'+fin.getFullYear()+String(fin.getMonth()+1).padStart(2,'0'), compte:c.id, soc:c.soc, date:d, du:new Date(fin.getFullYear(), fin.getMonth(), 1), au:fin}); } });

['devis','commandes','livraisons','factures','avoirs','reglements','releves'].forEach(k=>D[k].sort((a,b)=>b.date-a.date));
P.ERP = D; P.ERP_GEN = D;
P.ERP_ETAPES = ETAPES;
})();
