/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — ACCUEIL
   Poste de travail et file des éléments à traiter.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Poste de travail (ACU-01 à ACU-04) ─────────────────────────── */
SCR['/accueil'] = {
  t:"Poste de travail", bc:['Accueil'],
  sub:()=> ROLES[S.role].u+' · '+ROLES[S.role].n+' · '+DB.site,
  acts:()=>'<button class="b b-s" onclick="go(\'/accueil/a-traiter\')">Voir tout ce qui est à traiter</button>',
  r(){
    const R=S.role, blocs=[];
    const file = alertesVisibles().slice(0,4).map(a=>
      '<div class="al" onclick="ouvrirAlerte('+DB.alertes.indexOf(a)+')" style="border-bottom:1px solid var(--line);padding:10px 0">'
      +'<span class="lvl" style="background:'+(a.l===3?'var(--danger)':a.l===2?'var(--warn)':'var(--info)')+'"></span>'
      +'<div style="flex:1"><div class="t">'+esc(a.t)+'</div><div class="m">'+esc(a.m)+'</div>'
      +'<div class="a">'+esc(a.a)+'</div></div>'
      +'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" stroke-width="2" style="align-self:center"><path d="m9 5 7 7-7 7"/></svg></div>').join('');

    // Bloc « à traiter » commun à tous les profils
    blocs.push('<div class="card c6"><div class="ch"><h3>À traiter</h3>'
      +'<span class="bg bg-d">'+alertesVisibles().filter(a=>a.u).length+' urgents</span>'
      +'<button class="more" onclick="go(\'/accueil/a-traiter\')">Tout voir</button></div>'
      +'<div style="margin-top:-6px">'+file+'</div></div>');

    if(R==='CAISSIER'||R==='RESP_CAISSE'||R==='GERANT'||R==='ADMIN'){
      blocs.push('<div class="card c3 kpi"><div class="l">Ma session de caisse</div>'
        +'<div class="v">'+F(DB.session.fond+DB.session.enc||1484500)+' <span class="u">Ar</span></div>'
        +'<div class="cmp"><span class="bg bg-o">Ouverte depuis '+DB.session.ouverte+'</span></div>'
        +'<div style="margin-top:12px;display:flex;gap:7px;flex-wrap:wrap">'
        +'<button class="b b-p b-sm" onclick="openPOS()">Encaisser</button>'
        +'<button class="b b-s b-sm" onclick="modal(\'mvt-especes\')">Mouvement</button></div></div>');
    }
    if(R==='VENDEUR'||R==='GERANT'||R==='ADMIN'){
      blocs.push('<div class="card c3 kpi"><div class="l">Devis à transformer</div><div class="v">2</div>'
        +'<div class="cmp"><span style="color:var(--ink-2)">dont 1 accepté</span></div>'
        +'<div style="margin-top:12px"><button class="b b-s b-sm" onclick="go(\'/ventes/devis\')">Ouvrir les devis</button></div></div>');
    }
    if(R==='ACHETEUR'||R==='GERANT'||R==='ADMIN'){
      blocs.push('<div class="card c3 kpi"><div class="l">Commandes à réceptionner</div><div class="v">1</div>'
        +'<div class="cmp"><span class="dn">1 en retard</span></div>'
        +'<div style="margin-top:12px"><button class="b b-s b-sm" onclick="go(\'/achats/commandes\')">Ouvrir</button></div></div>');
    }
    if(R==='GEST_STOCK'||R==='ACHETEUR'||R==='GERANT'||R==='ADMIN'){
      blocs.push('<div class="card c3 kpi"><div class="l">Articles sous seuil</div>'
        +'<div class="v" style="color:var(--danger)">3</div>'
        +'<div class="cmp"><span style="color:var(--ink-2)">dont 2 en rupture</span></div>'
        +'<div style="margin-top:12px"><button class="b b-s b-sm" onclick="go(\'/stocks/reste-en-stock\')">Traiter</button></div></div>');
    }
    if((R==='GEST_STOCK'||R==='GERANT'||R==='ADMIN')&&window.logiKpi){ const k=logiKpi();
      blocs.push('<div class="card c3 kpi"><div class="l">Livraisons en cours</div><div class="v">'+k.cours+'</div>'
        +'<div class="cmp"><span style="color:var(--ink-2)">'+k.prep+' à préparer · '+k.camions+' camion(s) à contrôler · '+k.enc+' encaissement(s) à valider</span></div>'
        +'<div style="margin-top:12px"><button class="b b-s b-sm" onclick="go(\'/logistique/dispatch\')">Parcours logistique</button></div></div>'); }
    if(R==='COMPTABLE'||R==='ADMIN'){
      blocs.push('<div class="card c3 kpi"><div class="l">Pièces en brouillon</div><div class="v">1</div>'
        +'<div class="cmp"><span style="color:var(--ink-2)">Période '+DATE_SYS.mois+' ouverte</span></div>'
        +'<div style="margin-top:12px"><button class="b b-s b-sm" onclick="go(\'/comptabilite/pieces\')">Ouvrir le journal</button></div></div>');
    }
    if(R==='RESP_CAISSE'||R==='GERANT'||R==='ADMIN'){
      blocs.push('<div class="card c3 kpi"><div class="l">Sessions à contrôler</div><div class="v">1</div>'
        +'<div class="cmp"><span class="dn">écart −2 500 Ar</span></div>'
        +'<div style="margin-top:12px"><button class="b b-s b-sm" onclick="go(\'/tresorerie/controle\')">Contrôler</button></div></div>');
    }

    // Activité du jour (ACU-03)
    blocs.push('<div class="card c6"><div class="ch"><h3>Activité du jour</h3>'
      +'<span class="mini">comparé au mercredi précédent</span></div>'
      +'<div class="grid g4" style="grid-template-columns:repeat(4,1fr);gap:12px">'
      +[['Chiffre d\'affaires','1 284 500','Ar','up','+12,4 %'],['Tickets','42','','up','+6'],
        ['Panier moyen','30 583','Ar','dn','−3,1 %'],['Espèces','948 000','Ar','','74 %']]
      .map(k=>'<div><div class="l" style="font-size:11px;color:var(--ink-2)">'+k[0]+'</div>'
        +'<div style="font-family:var(--mono);font-size:18px;font-weight:700;font-variant-numeric:tabular-nums">'+k[1]
        +'<span style="font-size:11px;color:var(--ink-3);font-weight:500"> '+k[2]+'</span></div>'
        +'<div class="'+(k[3]||'mini')+'" style="font-size:11px">'+k[4]+'</div></div>').join('')
      +'</div></div>');

    // Raccourcis (ACU-04)
    const rc = {
      CAISSIER:[['Ouvrir une session','modal:ouvrir-session'],['Encaisser','pos'],["Mouvement d'espèces",'modal:mvt-especes'],['Tickets du jour','/point-de-vente/tickets']],
      VENDEUR:[['Nouveau devis','modal:nouveau-doc'],['Nouvelle facture','/ventes/documents/FV/nouveau'],['Nouveau client','modal:client-rapide'],['Encours','/tiers/encours']],
      ACHETEUR:[["Demande d'achat",'modal:nouveau-doc'],['Bon de commande','modal:nouveau-doc'],['Réception','modal:nouveau-doc'],['Fournisseurs','/tiers/fournisseurs']],
      GEST_STOCK:[['Entrée de stock','modal:mvt-stock'],['Sortie de stock','modal:mvt-stock'],['Transfert','modal:transfert'],['Inventaire','/stocks/inventaires']],
      COMPTABLE:[['Nouvelle pièce','/comptabilite/pieces/nouveau'],['Lettrage','/comptabilite/lettrage'],['Balance','/comptabilite/balance'],['Clôture','/comptabilite/cloture']],
      RESP_CAISSE:[['Contrôler','/tresorerie/controle'],['Clôturer','/tresorerie/sessions'],['Journal de caisse','/tresorerie/journal'],['Caisse itinérante','/reglements/caisse-itinerante']]
    }[R] || [['Pilotage','/pilotage'],['Factures','/ventes/factures'],['Reste en stock','/stocks/reste-en-stock'],['Encours','/tiers/encours']];
    blocs.push('<div class="card c12"><div class="ch"><h3>Mes raccourcis</h3>'
      +'<span class="mini">jusqu\'à 8 · conservés d\'une session à l\'autre</span></div>'
      +'<div class="chips">'+rc.map(x=>'<button class="fchip" onclick="'
      +(x[1]==='pos'?'openPOS()':x[1].startsWith('modal:')?"modal('"+x[1].slice(6)+"')":"go('"+x[1]+"')")
      +'">'+esc(x[0])+'</button>').join('')
      +'<button class="fchip" onclick="toast(\'Épinglage\',\'Écrit sys_.Raccourcis (ACU-04)\')" style="border-style:dashed">+ Épingler</button></div></div>');

    return '<div class="grid">'+blocs.join('')+'</div>';
  }
};

/* ─── File des éléments à traiter (ACU-02) ───────────────────────── */
SCR['/accueil/a-traiter'] = {
  t:"À traiter", bc:['Accueil','À traiter'],
  sub:()=>'Liste unique triée par criticité — une action traitée disparaît automatiquement',
  r(){
    const al=alertesVisibles();
    if(S.state==='empty'||!al.length) return emptyState('Rien à traiter','Aucune alerte ouverte ni document en attente sur votre périmètre. Bonne journée.','<button class="b b-s" onclick="go(\'/pilotage\')">Voir le pilotage</button>');
    return '<div class="tw"><table><thead><tr><th>Nature</th><th>Élément</th><th>Ancienneté</th><th>Action attendue</th><th class="r">Criticité</th><th></th></tr></thead><tbody>'
    + al.map(a=>'<tr class="clk" onclick="ouvrirAlerte('+DB.alertes.indexOf(a)+')">'
      +'<td><span class="mini">'+(a.l===3?'ALERTE':'SUIVI')+'</span></td>'
      +'<td><b>'+esc(a.t)+'</b><br><span style="color:var(--ink-2);font-size:12px">'+esc(a.m)+'</span></td>'
      +'<td class="mono">'+esc(a.a)+'</td>'
      +'<td style="font-size:12.5px;color:var(--accent)">'+esc(a.r)+'</td>'
      +'<td class="n">'+(a.l===3?'<span class="bg bg-d">Critique</span>':a.l===2?'<span class="bg bg-w">Avertissement</span>':'<span class="bg bg-i">Information</span>')+'</td>'
      +'<td class="act"><button class="ra" title="Mettre en sommeil" onclick="event.stopPropagation();mettreEnSommeil('+DB.alertes.indexOf(a)+')">⏱</button></td></tr>').join('')
    +'</tbody></table>'+pager(al.length,al.length)+'</div>'
    +'<div class="note note-i" style="margin-top:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
    +'<div><b>Source :</b> <code style="font-family:var(--mono)">sys_.vw_FileATraiter</code> — unifie alertes ouvertes, documents en attente de validation, sessions fermées non contrôlées et échecs d\'envoi.</div></div>';
  }
};
