/* ══════════════════════════════════════════════════════════════════
   MENUS VENTES ET ACHATS EN SOUS-MENUS
   Ventes : Documents de ventes · Tournée · Fidélisation · Commissions
   Achats : Documents d'achat · Frais d'approche
   Paramétrage : Organisation · Utilisateurs et accès · Règles de gestion · Étiquettes et impression · Système et données
   Stocks : Documents de stock (entrées, sorties, transferts, réservations) · Inventaire (réévaluation,
            campagnes d'inventaire, inventaire à date)
   Sous-menu = [libellé, 1re route, toutes les routes, [[libellé, route], …], icône]
   Entrée simple = [libellé, route, routes liées, , icône]   (rendu par renderNav, app.js)
   Les routes ne changent pas (liens existants inchangés). Chargé après toutes les extensions
   qui complètent ces menus.
   ══════════════════════════════════════════════════════════════════ */
(function(){
  /* Icônes des sous-menus (même tracé que les icônes du menu latéral) */
  IC.docv    = '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>';
  IC.tournee = '<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>';
  IC.fidel   = '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>';
  IC.commis  = '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6.5v11"/>';
  IC.approche= '<path d="M2 17h13V6H2z"/><path d="M15 9h4l3 3v5h-7"/><circle cx="6" cy="18.5" r="1.8"/><circle cx="18" cy="18.5" r="1.8"/><path d="M6 10h5M6 13h3"/>';

  const PLAN = {
    ventes: {
      groupes: [
        ['Documents de ventes', ['/ventes/devis','/ventes/commandes','/ventes/bons-livraison','/ventes/factures',
                                 '/ventes/retours','/ventes/avoirs','/ventes/documents'], 'docv'],
        ['Tournée',      ['/ventes/tournee-instantanee','/ventes/commande-mobile'], 'tournee'],
        ['Fidélisation', ['/ventes/fidelite','/ventes/bons-achat'], 'fidel']
      ],
      simples: {'/ventes/commissions':'commis'},
      lib: {'/ventes/tournee-instantanee':'Tournées commerciales', '/ventes/commande-mobile':'Application mobile',
            '/ventes/fidelite':'Fidélité client', '/ventes/bons-achat':'Bons d\'achat'}
    },
    achats: {
      groupes: [
        ['Documents d\'achat', ['/achats/demandes-achat','/achats/commandes','/achats/receptions','/achats/reception-bc',
                                '/achats/retours','/achats/factures','/achats/documents'], 'docv']
      ],
      simples: {'/achats/import':'approche'},
      lib: {'/achats/import':'Frais d\'approche'}
    },
    /* Stocks : Documents de stock · Situation du stock · Inventaire ; les autres écrans restent des entrées simples */
    stocks: {
      groupes: [
        ['Documents de stock', ['/stocks/entrees','/stocks/sorties','/stocks/transferts','/stocks/reservations'], 'docv'],
        ['Situation du stock', ['/stocks/reste-en-stock','/stocks/seuils','/stocks/disponible'], 'situ'],
        ['Inventaire', ['/stocks/reevaluation','/stocks/inventaires','/stocks/inventaire-date'], 'invent']
      ],
      simples: {},
      lib: {}
    },
    /* Règlements : Clôture POS (cycle de caisse du point de vente, repris de l'ancien menu Trésorerie), dont les paiements en ligne
       du portail client (ext-reglements.js), et
       Encaissement itinérant (livreurs, recouvreurs) avec sa clôture de caisse */
    regl: {
      groupes: [
        ['Clôture POS', ['/tresorerie/sessions','/tresorerie/etat-de-caisse','/tresorerie/mouvements','/tresorerie/controle',
                         '/tresorerie/fermeture','/tresorerie/cloture','/tresorerie/journal','/reglements/mobile-money'], 'caisse'],
        ['Encaissement itinérant', ['/logistique/encaissements','/logistique/recouvrement','/reglements/caisse-itinerante'], 'itin']
      ],
      simples: {},
      lib: {'/reglements/mobile-money':'Paiements en ligne', '/logistique/encaissements':'Encaissement livreur', '/logistique/recouvrement':'Recouvrement', '/reglements/caisse-itinerante':'Clôture caisse itinérante'}
    },
    /* Paramétrage : sous-menus définis dans ext-core.js (PARAM_GROUPES), à côté des entrées qu'ils regroupent */
    param: {
      groupes: PARAM_GROUPES,
      simples: {}, lib: {}
    }
  };
  IC.collab = '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.9.3 5 2.6 5 5.8"/>';
  IC.itin = '<rect x="2" y="7" width="15" height="10" rx="1.5"/><circle cx="9.5" cy="12" r="2.2"/><path d="M17 10h3l2 3v4h-5"/><circle cx="6" cy="19" r="1.5"/><circle cx="19" cy="19" r="1.5"/>';
  IC.caisse ='<rect x="3" y="10" width="18" height="10" rx="1.5"/><path d="M6 10V6h8v4M3 15h18M8 4h6"/><circle cx="17" cy="7" r="1"/>';
  IC.orga   = '<path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16"/><path d="M14 10h5a1 1 0 0 1 1 1v10"/><path d="M8 8h2M8 12h2M8 16h2M3 21h18"/>';
  IC.regles = '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>';
  IC.etiq   = '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20v.01M17 17v4"/>';
  IC.systeme= '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>';
  IC.situ = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
  IC.invent ='<path d="M9 4h6v3H9z"/><path d="M9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3"/><path d="m8.5 13 2 2 4-4"/>';

  /* Menu Trésorerie supprimé : ses écrans de caisse passent dans Règlements (sous-menu Clôture POS) ;
     « Comptes de trésorerie » et « Remises en banque » sont retirés de l'application */
  (()=>{ const tr=NAV.find(n=>n.id==='treso'), rg=NAV.find(n=>n.id==='regl'); if(!tr||!rg) return;
    const SUPPR=['/tresorerie/comptes','/tresorerie/remises'];
    tr.sub.filter(s=>!SUPPR.includes(s[1])).forEach(s=>{ if(!rg.sub.some(x=>x[1]===s[1])) rg.sub.push(s); });
    NAV.splice(NAV.indexOf(tr),1);
    SUPPR.forEach(r=>{ delete SCR[r]; });
    rg.perm=null; })();   /* accès filtré écran par écran (voir plus bas) : le caissier garde la Clôture POS */

  Object.keys(PLAN).forEach(id=>{
    const m = NAV.find(n=>n.id===id); if(!m) return;
    const P = PLAN[id], pris = new Set();
    const nom = s => { if(P.lib[s[1]]) s[0]=P.lib[s[1]]; return s; };
    const sub = P.groupes.map(([g, routes, ic])=>{
      const items = routes.map(r=>{ const s=m.sub.find(x=>x[1]===r); pris.add(r); return nom([ (s&&s[0])||r, r, (s&&s[2])||[] ]); });
      return [g, items[0][1], items.reduce((a,s)=>a.concat(s[1], s[2]), []), items, ic];
    });
    /* Entrées restantes après les sous-menus, avec leur icône éventuelle en 5e position */
    const reste = s => { nom(s); if(P.simples[s[1]]){ s[2]=s[2]||[]; s[4]=P.simples[s[1]]; } return s; };
    /* enPlace : le sous-menu prend la place de sa 1re entrée au lieu d'être placé en tête */
    m.sub = P.enPlace ? m.sub.map(s=>sub.find(g=>g[1]===s[1]) || (pris.has(s[1]) ? null : reste(s))).filter(Boolean)
                      : sub.concat(m.sub.filter(s=>!pris.has(s[1])).map(reste));

    /* Fil d'Ariane : Menu › sous-menu › écran, ou Menu › écran */
    sub.forEach(g=>g[3].forEach(s=>{ const e=SCR[s[1]]; if(e) e.bc=[m.lb, g[0], s[0]]; }));
    Object.keys(P.lib).forEach(r=>{ const e=SCR[r]; if(e && e.bc.length===2) e.bc=[m.lb, P.lib[r]]; });
  });

  /* Encaissement livreur et Recouvrement : uniquement dans Règlements › Encaissement itinérant (routes inchangées) */
  (()=>{ const E=['/logistique/encaissements','/logistique/recouvrement'];
    ['logi','treso'].forEach(id=>{ const m=NAV.find(n=>n.id===id); if(m) m.sub=m.sub.filter(s=>!E.includes(s[1])); }); })();

  /* Règlements : chaque utilisateur ne voit que les écrans autorisés par ses droits
     (caissier : Clôture POS ; responsable de caisse, gérant : tout). Menu masqué s'il ne reste rien. */
  (()=>{ const rg=NAV.find(n=>n.id==='regl'); if(!rg) return;
    const ok = r => { const e=SCR[r]; return !!e && ecranAutorise(S.role, r, e.perm||''); };
    /* renderNav est défini par app.js, chargé après ce fichier : installation dès qu'il existe */
    const installer = () => { const nav0 = window.renderNav; if(typeof nav0!=='function' || nav0.rgFiltre) return false;
      const f = function(){ const full=rg.sub, r0=rg.r, idx=NAV.indexOf(rg);
        const vis = full.map(s=>{ if(!s[3]) return ok(s[1])?s:null; const it=s[3].filter(x=>ok(x[1])); return it.length?[s[0], it[0][1], s[2], it, s[4]]:null; }).filter(Boolean);
        rg.sub=vis; if(vis.length) rg.r=vis[0][1]; else if(idx>=0) NAV.splice(idx,1);
        try{ return nav0.apply(this, arguments); } finally { rg.sub=full; rg.r=r0; if(!vis.length && idx>=0) NAV.splice(idx,0,rg); } };
      f.rgFiltre=true; window.renderNav=f; return true; };
    if(!installer()) document.addEventListener('DOMContentLoaded', ()=>{ if(installer() && document.getElementById('side')) window.renderNav(); }); })();

  /* Section Règlements : présentation compacte des tableaux (classe rg-tab, ext-enc-reglement.js) sur tous ses écrans */
  (()=>{ const rg=NAV.find(n=>n.id==='regl'); if(!rg) return;
    const R=[]; rg.sub.forEach(s=>{ (s[3]||[s]).forEach(x=>R.push(x[1])); });
    R.forEach(r=>{ const e=SCR[r]; if(!e||e.rgTab) return; const r0=e.r; e.rgTab=true;
      e.r=function(){ const h=r0.apply(this, arguments); return typeof h==='string' && h.indexOf('class="rg-tab"')<0 ? '<div class="rg-tab">'+h+'</div>' : h; }; }); })();

  /* Frais d'approche : titre de l'écran */
  if(SCR['/achats/import']) SCR['/achats/import'].t = 'Frais d\'approche';
})();
