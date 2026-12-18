/* ══════════════════════════════════════════════════════════════════
   MENUS LATÉRAUX EN SOUS-MENUS (sur le modèle du Paramétrage)
   Chaque module est rangé en sous-menus repliables, chacun avec son icône ;
   les entrées restées seules reçoivent aussi une icône.
     Pilotage     : Tableaux de bord · Équipe et rapports
     Portail PDV  : Vente au comptoir · Libre-service · Portail et paramètres
     Logistique   : Livraisons · Entrepôt · Référentiels de livraison
     Règlements   : Règlements · (Clôture POS, avec Paiements en ligne · Encaissement itinérant)
     Tiers        : Fichiers tiers · Recouvrement
     Catalogue    : Articles et prix · Classement · Étiquettes
     Comptabilité : Plan et journaux · Taxes et devises · Comptabilisation
     Accueil, SHOPIA, Achats, Ventes, Stocks : icônes sur les entrées simples
   Même format que ext-menus.js :
     sous-menu     = [libellé, 1re route, toutes les routes, [[libellé, route, routes liées], …], icône]
     entrée simple = [libellé, route, routes liées, , icône]
   Les routes ne changent pas. Chargé en dernier, après toutes les extensions
   qui ajoutent des entrées aux menus (validations, lots, états personnalisés…).
   ══════════════════════════════════════════════════════════════════ */
(function(){
  if(typeof NAV==='undefined' || typeof IC==='undefined') return;

  /* Icônes (même tracé que celles du menu latéral : 24×24, trait) */
  const ICONES = {
    poste   : '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    atraiter: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 3 3 5-6"/>',
    valid   : '<path d="M12 3 4 6v6c0 4.4 3.4 8 8 9 4.6-1 8-4.6 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    tdb     : '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    rapport : '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 17v-3M12 17v-6M16 17v-2"/>',
    libre   : '<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3"/><path d="M7 9v6M10 9v6M13 9v6M17 9v6"/>',
    reglage : '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    livr    : '<path d="M2 7h12v10H2z"/><path d="M14 10h4l4 4v3h-8"/><circle cx="6" cy="18" r="1.8"/><circle cx="18" cy="18" r="1.8"/>',
    entrepot: '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-9h10v9M7 15h10M7 18h10"/>',
    refliv  : '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    lot     : '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    regl    : '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    mobile  : '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    tiers   : '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3.2 3.2 0 0 1 0 6.3M18 14.3c1.8.8 3 2.8 3 5.7"/>',
    relance : '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    tag     : '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    classe  : '<path d="M3 6h7v5H3zM14 6h7v5h-7zM3 15h7v5H3zM14 15h7v5h-7z"/>',
    livre   : '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    devise  : '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9z"/>',
    analyse : '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-6"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    aide    : '<path d="M12 3 13.8 8.2 19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    msg     : '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    ecriture: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M10 9v12M13 13h4M13 17h4"/>'
  };
  Object.keys(ICONES).forEach(k=>{ if(!IC[k]) IC[k]=ICONES[k]; });

  /* groupes : [libellé, routes, icône] ; simples : route → icône */
  const PLAN = {
    accueil: { simples:{'/accueil':'poste','/accueil/a-traiter':'atraiter','/accueil/validations':'valid'} },
    pilotage: { groupes:[
      ['Tableaux de bord', ['/pilotage','/pilotage/tb/ventes','/pilotage/tb/stocks','/pilotage/tb/encaissement'], 'tdb'],
      ['Équipe et rapports', ['/pilotage/taches-equipe','/pilotage/rapports','/pilotage/etats-perso'], 'rapport'] ] },
    pos: { groupes:[
      ['Vente au comptoir', ['/point-de-vente','/point-de-vente/tickets','/point-de-vente/attente','/point-de-vente/retour'], 'caisse'],
      ['Libre-service', ['/point-de-vente/self-scan','/point-de-vente/commande-qr'], 'libre'] ],
      simples:{'/point-de-vente/portail':'reglage'} },
    achats: { simples:{'/achats/import':'approche'} },
    ventes: { simples:{'/ventes/commissions':'commis'} },
    logi: { groupes:[
      ['Livraisons', ['/logistique/livraisons','/logistique/picking','/logistique/transbordement'], 'livr'],
      ['Entrepôt', ['/logistique/wms'], 'entrepot'],
      ['Référentiels de livraison', ['/logistique/zones','/logistique/vehicules','/logistique/conducteurs','/logistique/parametres'], 'refliv'] ] },
    stocks: { simples:{'/stocks/lots':'lot'} },
    regl: { groupes:[
      ['Règlements', ['/reglements/saisie','/reglements/encaissements','/reglements/decaissements','/reglements/factures'], 'regl'] ],
      simples:{} },   /* Paiements en ligne : dans le sous-menu Clôture POS (ext-menus.js) */
    tiers: { groupes:[
      ['Fichiers tiers', ['/tiers/clients','/tiers/fournisseurs','/tiers/liaisons'], 'tiers'],
      ['Recouvrement', ['/tiers/encours','/tiers/relances','/tiers/relances-auto'], 'relance'] ] },
    cata: { groupes:[
      ['Articles et prix', ['/catalogue/articles','/catalogue/tarifs','/catalogue/promotions','/catalogue/historique-achats'], 'tag'],
      ['Classement', ['/catalogue/gammes','/catalogue/categories','/catalogue/unites'], 'classe'] ],
      simples:{'/catalogue/etiquettes':'etiq'} },
    compta: { groupes:[
      ['Plan et journaux', ['/comptabilite/plan-comptable','/comptabilite/plans-analytiques','/comptabilite/journaux','/comptabilite/categories-comptables'], 'livre'],
      ['Taxes et devises', ['/comptabilite/codes-taxe','/comptabilite/devises'], 'devise'],
      ['Comptabilisation', ['/comptabilite/tableau-de-bord','/comptabilite/generation','/comptabilite/ecritures','/comptabilite/variation-stock','/comptabilite/schemas'], 'ecriture'] ] },
    shopia: { simples:{'/shopia':'analyse','/shopia/questions':'question','/shopia/assistant':'aide','/shopia/messagerie':'msg'} }
  };

  /* Un sous-menu ne reprend que les écrans présents dans le menu ; vide, il n'est pas créé */
  Object.keys(PLAN).forEach(id=>{
    const m = NAV.find(n=>n.id===id); if(!m || !m.sub) return;
    const P = PLAN[id], pris = new Set();
    const groupes = (P.groupes||[]).map(([g, routes, ic])=>{
      const items = routes.map(r=>m.sub.find(x=>!x[3] && x[1]===r)).filter(Boolean)
                          .map(s=>{ pris.add(s[1]); return [s[0], s[1], s[2]||[]]; });
      if(!items.length) return null;
      return [g, items[0][1], items.reduce((a,s)=>a.concat(s[1], s[2]), []), items, ic];
    }).filter(Boolean);
    const reste = m.sub.filter(s=>!pris.has(s[1])).map(s=>{
      if(!s[3] && P.simples && P.simples[s[1]]){ s[2]=s[2]||[]; s[4]=P.simples[s[1]]; }
      return s;
    });
    /* Ordre : sous-menus créés ici, puis sous-menus et entrées déjà présents
       (Règlements : ses sous-menus Clôture POS et Encaissement itinérant suivent le nouveau sous-menu) */
    m.sub = groupes.concat(reste);
    /* Le module ouvre son premier écran */
    if(groupes.length && !m.sub.some(s=>s[1]===m.r || (s[2]||[]).indexOf(m.r)>=0)) m.r = m.sub[0][1];
    /* Fil d'Ariane : Menu › sous-menu › écran */
    groupes.forEach(g=>g[3].forEach(s=>{ const e=SCR[s[1]]; if(e) e.bc=[m.lb, g[0], s[0]]; }));
  });

  /* Le menu est déjà affiché (app.js le dessine au chargement) : on le redessine */
  if(typeof renderNav==='function' && document.getElementById('side')) renderNav();
})();
