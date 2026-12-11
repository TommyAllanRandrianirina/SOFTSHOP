/* ═══════════════════════════════════════════════════════════════════
   RÉCUPÉRATION DEPUIS SOFT EPROCUREMENT (Achats › Demandes d'achat, Bons de commande)
   Soft eprocurement : logiciel de passation des marchés publics (plan de passation des marchés, PPM).
   • Bouton « Récupérer depuis procurement » dans la barre des listes DA et BC (entre « Nouveau » et « Exporter »).
   • Fenêtre : marchés attribués du PPM (référence du marché, ligne du PPM, objet, mode de passation,
     attributaire, date d'attribution, montant), recherche, détail des lignes du marché choisi.
   • « Récupérer » crée la pièce en brouillon (même création que « Nouveau » : nouveauDocAchat) avec le fournisseur
     attributaire, les articles, quantités et prix du marché ; la référence du marché est gardée (d.proc, d.ref, d.origine).
   • Un marché déjà repris dans une pièce du même type est signalé et ne peut pas être repris une seconde fois.
   Liaison simulée : données de démonstration X.proc.marches (aucune API connue de Soft eprocurement).
   ═══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, A = W.DV_API; if(!A || typeof SCR==='undefined') return;
const AUJ = typeof aujourdhui!=='undefined' ? aujourdhui : '14/08/2026';

/* ── Données de démonstration : marchés attribués du PPM 2026 ── */
X.proc = X.proc || {ty:'BC', q:'', sel:''};
X.proc.marches = X.proc.marches || [
  {ref:'MP-2026-014', ppm:'PPM 2026 · ligne 12', objet:'Fourniture de denrées alimentaires (lot 1 : riz et farine)', mode:'Appel d\'offres ouvert',
   ac:'Unité de gestion du projet', frn:'FRN-000021', d:'28/07/2026', lignes:[{a:'ART-00412', q:40, pu:94000}, {a:'ART-01780', q:200, pu:3450}]},
  {ref:'MP-2026-021', ppm:'PPM 2026 · ligne 18', objet:'Fourniture d\'huile et de produits d\'hygiène', mode:'Consultation de prix',
   ac:'Unité de gestion du projet', frn:'FRN-000045', d:'05/08/2026', lignes:[{a:'ART-00087', q:60, pu:27500}, {a:'ART-01230', q:500, pu:1700}]},
  {ref:'MP-2026-027', ppm:'PPM 2026 · ligne 23', objet:'Fournitures scolaires pour les sites bénéficiaires', mode:'Demande de cotation',
   ac:'Unité de gestion du projet', frn:'FRN-000003', d:'11/08/2026', lignes:[{a:'ART-02001', q:1000, pu:2250}, {a:'ART-02110', q:2000, pu:500}]},
  {ref:'MP-2026-033', ppm:'PPM 2026 · ligne 27', objet:'Eau et lait pour les centres de nutrition', mode:'Appel d\'offres restreint',
   ac:'Unité de gestion du projet', frn:'FRN-000045', d:'19/08/2026', lignes:[{a:'ART-01455', q:1200, pu:1100}, {a:'ART-00733', q:300, pu:5400}]}
];
const P = X.proc;
const nomFrn = c => { const t = DB.tiers.find(x=>x.c===c), d = DB.achats.find(x=>x.tc===c && x.t); return t ? t.n : d ? d.t : c; };
const libArt = r => (artDe(r)||{}).d || r;
const montant = m => m.lignes.reduce((s,l)=>s+l.q*l.pu, 0);
const reprise = (m, ty) => DB.achats.find(d=>d.ty===ty && d.proc && d.proc.ref===m.ref);
const TYL = {DA:'demande d\'achat', BC:'bon de commande'};
const visibles = () => { const q = P.q.trim().toLowerCase();
  return P.marches.filter(m=>!q || (m.ref+' '+m.ppm+' '+m.objet+' '+m.mode+' '+nomFrn(m.frn)).toLowerCase().includes(q)); };

/* ── Fenêtre « Récupérer depuis procurement » ── */
W.procOuvrir = ty => { P.ty = ty; P.q = ''; P.sel = ''; modal('procurement'); };
W.procRecherche = el => { const pos = el.selectionStart; P.q = el.value; renderOverlay();
  const i = document.getElementById('proc-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } };
W.procChoisir = r => { P.sel = r; renderOverlay(); };

xmodal('procurement', () => {
  const L = visibles(), m = P.marches.find(x=>x.ref===P.sel), deja = m && reprise(m, P.ty);
  return {s:'l', t:'Récupérer depuis Soft eprocurement', b:
    xnote('Marchés <b>attribués</b> du plan de passation des marchés (PPM) dans <b>Soft eprocurement</b>. Le marché choisi crée '
      +(P.ty==='DA'?'une demande d\'achat':'un bon de commande')+' en brouillon : fournisseur attributaire, articles, quantités et prix du marché. '
      +'La référence du marché reste attachée à la pièce.', 'i')
    +'<div class="f" style="margin:12px 0"><input class="inp" id="proc-q" style="width:100%" placeholder="Référence du marché, ligne du PPM, objet, attributaire…" value="'+esc(P.q)+'" oninput="procRecherche(this)"></div>'
    +'<table class="tbl" style="width:100%"><thead><tr><th style="width:28px"></th><th>Marché</th><th>Objet</th><th>Attributaire</th>'
      +'<th>Attribué le</th><th class="num">Montant HT</th><th>État</th></tr></thead><tbody>'
    +(L.length ? L.map(x=>{ const r = reprise(x, P.ty);
      return '<tr style="cursor:pointer'+(x.ref===P.sel?';background:var(--bg-2, #eef3fb)':'')+'" onclick="procChoisir(\''+esc(x.ref)+'\')">'
        +'<td><input type="radio" name="proc-m"'+(x.ref===P.sel?' checked':'')+'></td>'
        +'<td style="white-space:nowrap"><b>'+esc(x.ref)+'</b><br><span class="mini">'+esc(x.ppm)+'</span></td>'
        +'<td>'+esc(x.objet)+'<br><span class="mini">'+esc(x.mode)+'</span></td>'
        +'<td>'+esc(nomFrn(x.frn))+'<br><span class="mini">'+esc(x.frn)+'</span></td><td>'+esc(x.d)+'</td>'
        +'<td class="num" style="white-space:nowrap">'+F(montant(x))+'</td>'
        +'<td>'+(r ? '<span class="bg bg-n">Repris · '+esc(r.n)+'</span>' : '<span class="bg bg-o">Disponible</span>')+'</td></tr>'; }).join('')
      : '<tr><td colspan="7" style="text-align:center;color:var(--ink-3)">Aucun marché attribué ne correspond à la recherche</td></tr>')
    +'</tbody></table>'
    +(m ? '<div class="card" style="margin-top:14px"><div class="ch"><h3>Lignes du marché '+esc(m.ref)+'</h3></div>'
      +'<table class="tbl" style="width:100%"><thead><tr><th>Article</th><th>Désignation</th><th class="num">Quantité</th><th class="num">P.U. HT</th><th class="num">Montant HT</th></tr></thead><tbody>'
      +m.lignes.map(l=>'<tr><td>'+esc(l.a)+'</td><td>'+esc(libArt(l.a))+'</td><td class="num">'+FQ(l.q)+'</td><td class="num">'+F(l.pu)+'</td><td class="num">'+F(l.q*l.pu)+'</td></tr>').join('')
      +'</tbody></table>'
      +(deja ? xnote('Ce marché a déjà été repris dans '+esc(deja.n)+'. Ouvrez cette pièce pour la compléter.', 'w') : '')+'</div>' : ''),
    f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
      +'<button class="b b-p"'+(m && !deja ? '' : ' disabled')+' onclick="procRecuperer()">Récupérer dans un'+(P.ty==='DA'?'e ':' ')+TYL[P.ty]+'</button></div>'};
});

/* ── Création de la pièce à partir du marché ── */
W.procRecuperer = () => {
  const m = P.marches.find(x=>x.ref===P.sel); if(!m) return toast('Marché requis','Choisissez un marché attribué','err');
  const r = reprise(m, P.ty); if(r) return toast('Marché déjà repris', m.ref+' · '+r.n, 'err');
  closeModal(); nouveauDocAchat(P.ty, m.frn);
  const d = DB.achats[0]; if(!d || d.ty!==P.ty) return;
  d.proc = {ref:m.ref, ppm:m.ppm, objet:m.objet, mode:m.mode, d:m.d};
  d.ref = m.ref; d.origine = 'Soft eprocurement · '+m.ref+' · '+m.ppm;
  d.lignes = m.lignes.map(l=>({a:l.a, q:l.q, nb:l.q, cond:null, puUA:false, pu:l.pu, manuel:true, rem:0, remManuel:false, srcTxt:'Prix du marché '+m.ref}));
  if(d.catCpt==null) d.catCpt = ''; A.recalc(d); d.rr = 0;
  if(d.hist) d.hist.push({dt:AUJ+' '+heure(), u:d.cr, ev:'Création', note:'Récupérée depuis Soft eprocurement · '+m.ref});
  render();
  toast((P.ty==='DA'?'Demande d\'achat':'Bon de commande')+' récupéré'+(P.ty==='DA'?'e':'')+' depuis procurement',
    d.n+' · '+m.ref+' · '+nomFrn(m.frn)+' · '+m.lignes.length+' ligne(s)', 'ok');
};

/* ── Bouton dans la barre des listes DA et BC ── */
const BTN = ty => '<button class="b b-s" onclick="procOuvrir(\''+ty+'\')">Récupérer depuis procurement</button>';
[['DA','/achats/demandes-achat'], ['BC','/achats/commandes']].forEach(([ty, rt])=>{ const s = SCR[rt]; if(!s || !s.acts) return;
  const a = s.acts; s.acts = function(){ const h = a.apply(this, arguments); if(!can('DOCUMENTS_ACHAT_GESTION')) return h;
    const i = h.indexOf('<button class="b b-s" onclick="modal(\'export\')">');
    return i<0 ? h+BTN(ty) : h.slice(0,i)+BTN(ty)+h.slice(i); }; });
})();
