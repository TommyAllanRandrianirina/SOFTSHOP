/* ══════════════════════════════════════════════════════════════════
   DOCUMENTS D'ACHAT — MÊME AFFICHAGE ET MÊME CRÉATION QUE LES VENTES
   Demande d'achat (DA), Bon de commande (BC), Réception (BRC), Bon de retour (BRF), Facture d'achat (FA).
   • Listes : patron commun des documents (filtres, colonnes, totaux, actions 🖨 ⇄ ⋯),
     barre « Nouveau · Exporter · Colonnes » identique sur chaque liste.
   • « Nouveau » crée la pièce en brouillon et ouvre directement son écran de saisie,
     au même format que la saisie d'une pièce de vente (ligne de saisie, conditionnement,
     remise, code taxe, pied détaillé). Prix proposé : prix du fournisseur, sinon prix d'achat de la fiche article.
   • Taxe : code taxe de la catégorie comptable « Achat » choisie, sinon taux de l'article.
   • Bon de retour : montants portés au crédit du fournisseur (négatifs).
   Chargé après ext-docs-vente.js (DV_API) et avant ext-docs-actions.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, A = W.DV_API; if(!A) return;
const TYPES = {
  DA: {l:'Demande d\'achat',  liste:'/achats/demandes-achat', t:'Demandes d\'achat', f:1},
  BC: {l:'Bon de commande',   liste:'/achats/commandes',      t:'Bons de commande'},
  BRC:{l:'Réception',         liste:'/achats/receptions',     t:'Réceptions', f:1},
  BRF:{l:'Bon de retour',     liste:'/achats/retours',        t:'Bons de retour'},
  FA: {l:'Facture d\'achat',  liste:'/achats/factures',       t:'Factures d\'achat', f:1}
};
const AUJ = '14/08/2026';
const MOTIFS = ['Produit endommagé','Erreur de livraison','Non conforme à la commande','Date limite dépassée','Surplus de livraison'];
const DEPOTS = ['DEP-ACHAT','DEP-RESERVE','DEP-VENTE'];
LISTE_TYPE.BRF = ['Achats','Bons de retour'];
const fem = ty => TYPES[ty] && TYPES[ty].f ? 'e' : '';

/* ── Calculs (mêmes règles que les ventes : DV_API) ── */
const docA = n => DB.achats.find(x=>x.n===n);
/* Prix d'achat de la fiche article (champ « Prix d'achat »), à défaut CMUP */
DB.articles.forEach(a=>{ if(a.pa===undefined) a.pa = a.cmup || null; });
const prixAchat = r => { const a=artDe(r); return a.pa>0 ? a.pa : (a.cmup || Math.round((a.pv||0)*.7)); };
const libPrixFiche = r => artDe(r).pa>0 ? 'Prix d\'achat de la fiche article' : 'CMUP (prix d\'achat de la fiche non renseigné)';
function calc(d){ if(d.catCpt==null) d.catCpt=''; A.recalc(d); d.rr = d.ty==='FA' && d.e!==6 ? d.ttc : 0; }
const txDe = (d,r) => A.txArt(d,r);
const txTitre = (d,tx) => tx.id==='article' ? 'Aucune catégorie comptable sur la pièce : taux de la fiche article'
  : 'Code taxe de la catégorie comptable « '+d.catCpt+' »'+(tx.lib?' — '+tx.lib:'');
const ttcL = (d,l) => { const tx=txDe(d,l.a), ht=A.htL(l); return ht + (tx.typeTaux==='Quantite' ? tx.taux*l.q/A.coursDe(d) : ht*tx.taux/100); };
/* Devise de saisie (DV_API) : montants affichés dans la devise de la pièce, contre-valeur en Ar */
const FM = A.FM, symb = A.symb, k = d => A.coursDe(d);
/* ── Conditionnement d'achat : unité d'achat du fournisseur de la pièce (fiche article › fournisseurs)
   ou unité de vente de l'article. La Qté est saisie en unité de vente (stock) ;
   nombre d'unités d'achat (l.nb, base du montant) = Qté × qté de conditionnement / qté stock vente. ── */
const FQr = v => String(Math.round(v*10000)/10000).replace('.',',');
function condsAchat(d, r){
  const e = (typeof ART_EXT!=='undefined' && ART_EXT[r]) || {}, uv = A.uniteArt(r);
  return (e.fournisseurs||[]).map((f,i)=>({f:f, i:i}))
    .filter(x=>x.f.id===d.tc && x.f.uniteAchatId && +x.f.qteAchat>0 && +x.f.qteVente>0)
    .sort((a,b)=>(b.f.principal?1:0)-(a.f.principal?1:0))
    .map(({f,i})=>{ const ua=f.uniteAchatAbr||f.uniteAchatId, qa=+f.qteAchat, qv=+f.qteVente, ratio=qv/qa;
      return {id:'F-'+f.id+'-'+i, lib:ua, qte:ratio, fourn:f.id, ua:ua, qa:qa, qv:qv, prix:+f.prix||null, ref:f.refArt||'',
        tip:'Unité d\'achat fournisseur : '+FQr(qa)+' '+ua+' = '+FQr(qv)+' '+uv+(qa!==1 ? ' · 1 '+ua+' = '+FQr(ratio)+' '+uv : '')}; });
}
const condDefaut = (d, r) => { const c = condsAchat(d, r)[0]; return c ? c.id : ''; };
/* Prix proposé :
   • unité d'achat du fournisseur choisie : P.U. de l'UNITÉ D'ACHAT (prix fournisseur, sinon prix d'achat de la fiche
     × correspondance) ; montant = Qté en unité d'achat × P.U. ; entrée en stock = Qté ;
   • unité de vente : prix d'achat de la fiche article par unité de vente ; montant = Qté × P.U. */
const prixLigne = (d, r, cond) => A.enDevise(d, cond && cond.fourn ? (cond.prix || prixAchat(r)*cond.qte) : prixAchat(r));
const srcDe = (cond, r) => cond && cond.fourn ? (cond.prix ? 'Prix fournisseur : '+F(cond.prix)+' Ar / '+cond.ua : libPrixFiche(r)+' × '+FQr(cond.qte)+' = prix par '+cond.ua) : libPrixFiche(r);
const reprix = d => d.lignes.forEach(l=>{ if(!l.manuel){ l.pu = prixLigne(d, l.a, l.cond); } });
const srcLib = l => (l.manuel ? '<span style="color:var(--warn)">prix modifié</span>' : '<span style="color:var(--ink-3)">'+esc(l.srcTxt||libPrixFiche(l.a))+'</span>')
  + (l.cond && l.cond.fourn ? ' · <span style="color:var(--ink-3)">'+FQr(l.nb!=null?l.nb:l.q)+' '+esc(l.cond.ua)+' = '+FQr(l.q)+' '+esc(A.uniteArt(l.a))+'</span>' : '')
  + (+l.rem ? ' · rem. '+String(l.rem).replace('.',',')+' %' : '');
function calcPrev(d, o){
  const cond = condsAchat(d, o.r).find(c=>c.id===o.c)||null, q = o.q!=null ? +o.q||0 : (o.nb||0)*(cond?cond.qte:1);   /* o.nb : 1 unité d'achat par défaut */
  const l = {a:o.r, q:q, nb:cond ? q/cond.qte : q, cond:cond, puUA:!!(cond && cond.fourn), pu:o.pu!=null?o.pu:prixLigne(d, o.r, cond), manuel:o.pu!=null, rem:o.rem!=null?o.rem:0, remManuel:o.rem!=null,
    srcTxt:srcDe(cond, o.r)};
  return {l:l, q:q, ht:A.htL(l), tx:txDe(d, o.r), ttc:ttcL(d,l)};
}
/* Rappel du calcul sous la ligne de saisie */
function convTxt(d, r, cond, nb, q){
  const uv = A.uniteArt(r);
  if(cond) return '<b>Unité d\'achat fournisseur</b> · '+esc(cond.tip)+' — achat de <b>'+FQr(nb)+' '+esc(cond.ua)+'</b> au P.U. HT par '+esc(cond.ua)
    +' · entrée en stock : <b>'+FQr(q)+' '+esc(uv)+'</b>'+(cond.prix ? ' · prix fournisseur '+F(cond.prix)+' Ar / '+esc(cond.ua)+' (soit '+F(cond.prix/cond.qte)+' Ar / '+esc(uv)+')' : '');
  const n = condsAchat(d, r).length;
  return '<b>Unité de vente</b> ('+esc(uv)+') · Qté saisie en '+esc(uv)
    +(!d.tc ? '' : n ? '' : ' · aucune unité d\'achat rattachée à ce fournisseur pour cet article (fiche article › Logistique › Fournisseurs)');
}
const prochainNo = ty => { const m = DB.achats.filter(x=>x.ty===ty).map(x=>+((String(x.n).match(/(\d+)$/)||[0,0])[1]));
  return ty+'-2026-'+String(Math.max(0,...m)+1).padStart(6,'0'); };

/* ── Données : demandes d'achat et bons de retour repris au format des pièces ── */
DB.achats.forEach(d=>{ if(d.ty==='DA'){ if(d.dep==null) d.dep=d.depot||'DEP-ACHAT'; if(d.rr==null) d.rr=0; if(d.ec==null) d.ec=typeof d.ech==='string'?d.ech:'';
  /* « ech » des données DA = date d'échéance (texte) ; ext-param y attend l'échéancier (liste) */
  if(d.ech!=null && !Array.isArray(d.ech)) delete d.ech; if(d.rel==null) d.rel=d.e===3?1:0; } });
/* ext-achats-plus range ses bons de retour dans window.DB, objet distinct de la base DB de data.js */
((W.DB && W.DB.retoursFrn) || DB.retoursFrn || []).forEach(r=>{
  if(DB.achats.some(d=>d.n===r.n)) return;
  const ok = r.etat==='Validé', doc = {n:r.n, ty:'BRF', tyl:'Bon de retour', sens:-1, d:r.d, ec:'', t:r.fnm, tc:r.frn, site:r.site, dep:'DEP-ACHAT',
    ref:'', motif:r.motif, avoir:r.avoir, catCpt:'', remG:0, e:ok?2:1, el:ok?'Validé':'Brouillon', rel:0, rr:0, cr:'N. Rabe', saisie:true};
  doc.lignes = lignesDemo({n:r.n, ht:r.ht}).map(l=>({a:l.a, q:l.q, nb:l.q, cond:null, pu:l.pu, rem:0, manuel:true, remManuel:true, srcTxt:'Prix du retour'}));
  calc(doc); DB.achats.push(doc);
});

/* ── Fournisseurs : fiches tiers + fournisseurs déjà présents dans les pièces ── */
const FRNS = () => { const m = new Map();
  DB.tiers.filter(t=>t.t==='F').forEach(t=>m.set(t.c, t.n));
  DB.achats.forEach(d=>{ if(d.tc && d.t && !m.has(d.tc)) m.set(d.tc, d.t); });
  return [...m].map(([c,n])=>({c:c, n:n})).sort((a,b)=>a.n.localeCompare(b.n)); };
const frnDe = c => FRNS().find(f=>f.c===c);
/* Fournisseur facultatif sur la demande d'achat : demandé à la transformation en bon de commande (ext-docs-actions.js) */
const frnOblig = d => d.ty!=='DA';
/* Prix unitaire facultatif sur la demande d'achat : à la transformation, le prix manquant est repris de la fiche article (ext-docs-actions.js) */
const puOblig = d => d.ty!=='DA';

/* ── « Nouveau » : brouillon, écran de saisie ouvert directement ── */
/* brouillon : pièce vide du type (non enregistrée), reprise par l'import Excel des documents (ext-imports.js) */
const brouillon = ty => ({n:prochainNo(ty), ty:ty, tyl:TYPES[ty].l, sens:ty==='BRF'?-1:1, d:AUJ, ec:'', liv:'', t:'', tc:'', dep:'DEP-ACHAT', ref:'', catCpt:'', remG:0,
    motif:ty==='BRF'?MOTIFS[0]:undefined, ht:0, tva:0, ttc:0, rr:0, e:1, el:'Brouillon', rel:0, cr:'R. Andria', site:'Analakely', saisie:true, lignes:[]});
W.nouveauDocAchat = function(ty, frn){
  ty = TYPES[ty] ? ty : 'BC';
  const d = brouillon(ty), n = d.n;
  DB.achats.unshift(d);
  go('/document/'+n);
  if(frn) achatFrn(n, frn);
  else toast(TYPES[ty].l+' en brouillon', n+(ty==='DA'?' · ajoutez les lignes (fournisseur facultatif)':' · choisissez le fournisseur puis ajoutez les lignes'),'ok');
};
MODALS['nouveau-doc-achat'] = () => ({s:'m', t:'Nouveau document d\'achat', b:
  '<div class="f"><label>Type de document <span class="req">*</span></label>'
  +A.choixTypes('nda-ty', TYPES, 'BC')+'</div>'
  +'<div class="f" style="margin-top:12px"><label>Fournisseur</label><select id="nda-frn"><option value="">Choisir plus tard</option>'
  +FRNS().map(f=>'<option value="'+esc(f.c)+'">'+esc(f.c+' · '+f.n)+'</option>').join('')+'</select>'
  +'<span class="hint">Facultatif : modifiable dans la pièce tant qu\'elle est en brouillon.</span></div>',
  f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
    +'<button class="b b-p" onclick="achatCreerChoix()">Créer et saisir</button></div>'});
W.achatCreerChoix = () => { const t=document.querySelector('input[name="nda-ty"]:checked'), c=document.getElementById('nda-frn');
  const ty=t?t.value:'BC', f=c?c.value:''; closeModal(); nouveauDocAchat(ty, f); };

/* ── Listes : patron commun, barre d'actions identique sur chaque liste ── */
const barre = ty => () => (can('DOCUMENTS_ACHAT_GESTION') ? '<button class="b b-p" onclick="'+(ty?'nouveauDocAchat(\''+ty+'\')':'modal(\'nouveau-doc-achat\')')+'">Nouveau</button>' : '')
  +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
  +'<button class="b b-s" onclick="modal(\'colonnes\')">Colonnes</button>';
function liste(k, titre, ty, data){
  const s = listeDocs({achat:true, k:k, t:titre, perm:'DOCUMENTS_ACHAT_GESTION', bc:['Achats', ty?TYPES[ty].t:'Tous les documents'], tiersLabel:'Fournisseur', data:data});
  const r = s.r; s.r = function(){ return r.apply(this, arguments).replace(/nouveauDocAchat\(\)/g, ty ? 'nouveauDocAchat(\''+ty+'\')' : 'modal(\'nouveau-doc-achat\')'); };
  s.acts = barre(ty); SCR[k] = s;
}
Object.keys(TYPES).forEach(ty=>liste(TYPES[ty].liste, TYPES[ty].t, ty, ()=>DB.achats.filter(d=>d.ty===ty)));
liste('/achats/documents', 'Tous les documents d\'achat', '', ()=>DB.achats);

/* ── Historique des prix d'achat : même présentation que la liste des articles (Catalogue › Articles) ── */
/* Historique de démonstration : prix TTC constatés sur les factures d'achat de juin à août 2026.
   Les factures d'achat validées ensuite ajoutent leurs lignes en tête (validation de la pièce). */
if(!DB.historiquePrixAchat || !DB.historiquePrixAchat.length){
  const fr = FRNS(), jours = ['05/06/2026','24/06/2026','10/07/2026','29/07/2026','11/08/2026'], coef = [0.97, 0.99, 1, 1.02, 1.04];
  const H = []; let k = 0;
  DB.articles.filter(a=>+a.cmup>0).forEach((a,i)=>{ jours.forEach((j,n)=>{ if((i+n)%3===2) return;
    const f = fr.length ? fr[(i+n)%fr.length] : {n:'Fournisseur', c:''}, tva = a.tva!=null ? +a.tva : 20;
    H.push({article:a.r, designation:a.d, prixTTC:Math.round(a.cmup*coef[n]*(1+tva/100)/10)*10, unite:A.uniteArt(a.r), date:j, fournisseur:f.n, fournisseurId:f.c,
      facture:'FA-2026-'+String(40+(k++)%36).padStart(6,'0'), devise:'Ar', demo:true}); }); });
  DB.historiquePrixAchat = H;
}
/* Dernier prix d'achat TTC de la fiche article (par unité de vente) : prix de la facture d'achat la plus récente */
const isoD = s => { const p=String(s||'').split('/'); return p.length===3 ? p[2]+'-'+p[1]+'-'+p[0] : ''; };
const majDernierPA = (a, h) => { if(!a || !(h.prixTTC>0)) return;
  if(a.paTTCDate && isoD(a.paTTCDate) > isoD(h.date)) return;           /* une facture plus récente fait déjà foi */
  a.paTTC = h.prixTTC; a.paTTCDate = h.date; a.paTTCSrc = h.facture+' · '+h.fournisseur+(h.cond?' · acheté par '+h.cond:'');
  if(W.ART_PV_CUR && W.ART_PV_CUR.r===a.r) W.ART_PV_CUR.paTTC = h.prixTTC; };
DB.historiquePrixAchat.slice().sort((x,y)=>isoD(x.date).localeCompare(isoD(y.date))).forEach(h=>majDernierPA(artDe(h.article), h));
const HPA0 = () => ({q:'', frn:'', du:'', au:'', min:'', max:''});
window.HPA_FILTRE = window.HPA_FILTRE && 'q' in window.HPA_FILTRE ? window.HPA_FILTRE : HPA0();
window.hpaFiltre = (k,v) => { HPA_FILTRE[k]=v; render(); };
window.hpaRecherche = el => { const pos=el.selectionStart; HPA_FILTRE.q=el.value; render(); const i=document.getElementById('hpa-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } };
window.hpaReset = () => { HPA_FILTRE=HPA0(); render(); };
window.hpaVoirArticle = r => { if(typeof ART==='undefined') return; ART.cur=r; ART.mode='edit'; window.ART_EXT_CUR=null; go('/catalogue/articles'); };
xscr('/catalogue/historique-achats','Historique des prix d\'achat',['Catalogue','Historique des prix d\'achat'],'CATALOGUE_CONSULTATION',()=>{
  const H=(DB.historiquePrixAchat||[]).slice().sort((x,y)=>isoD(y.date).localeCompare(isoD(x.date))), f=HPA_FILTRE, q=String(f.q||'').toLowerCase();
  /* prix précédent du même article (tous fournisseurs) pour l'évolution */
  const prec = (x,i) => H.slice(i+1).find(y=>y.article===x.article);
  const L=H.map((x,i)=>Object.assign({}, x, {_p:prec(x,i)})).filter(x=>{ const p=+x.prixTTC||0, d=isoD(x.date);
    return (!q || (x.article+' '+(x.designation||'')+' '+(x.facture||'')).toLowerCase().includes(q)) && (!f.frn || x.fournisseur===f.frn)
      && (!f.du || d>=f.du) && (!f.au || d<=f.au) && (f.min==='' || p>=+f.min) && (f.max==='' || p<=+f.max); });
  const frns=[...new Set(H.map(x=>x.fournisseur).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
  const entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px"><h3 style="margin:0;font-size:17px;font-weight:700">Prix d\'achat TTC</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+H.length+'</span></div>'
    +'<div style="display:flex;gap:8px"><button class="b b-s" onclick="hpaReset()">Réinitialiser</button><button class="b b-s" onclick="modal(\'export\')">Exporter</button></div></div>';
  const champ = (lib, html, w) => '<div style="'+(w?'flex:1;min-width:'+w+'px':'min-width:140px')+'"><label class="label-sm">'+lib+'</label>'+html+'</div>';
  const filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +champ('RECHERCHE', '<input class="inp" style="width:100%" placeholder="Référence, désignation, facture…" value="'+esc(f.q)+'" id="hpa-q" oninput="hpaRecherche(this)">', 200)
    +champ('FOURNISSEUR', '<select class="inp" onchange="hpaFiltre(\'frn\',this.value)"><option value="">Tous</option>'+frns.map(n=>'<option'+(f.frn===n?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>')
    +champ('DU', '<input class="inp" type="date" style="width:150px" value="'+esc(f.du)+'" onchange="hpaFiltre(\'du\',this.value)">')
    +champ('AU', '<input class="inp" type="date" style="width:150px" value="'+esc(f.au)+'" onchange="hpaFiltre(\'au\',this.value)">')
    +champ('PRIX TTC (AR)', '<span style="display:inline-flex;gap:4px;align-items:center"><input class="inp" type="number" min="0" placeholder="min." aria-label="Prix TTC minimum" style="width:90px" value="'+esc(f.min)+'" onchange="hpaFiltre(\'min\',this.value)">'
      +'<span style="color:var(--ink-3)">à</span><input class="inp" type="number" min="0" placeholder="max." aria-label="Prix TTC maximum" style="width:90px" value="'+esc(f.max)+'" onchange="hpaFiltre(\'max\',this.value)"></span>')+'</div>';
  const evol = x => { if(!x._p || !+x._p.prixTTC) return '<span style="color:var(--ink-4)">—</span>'; const e=Math.round((x.prixTTC-x._p.prixTTC)/x._p.prixTTC*1000)/10;
    return e===0 ? '<span style="color:var(--ink-3)">=</span>' : '<span style="color:'+(e>0?'var(--err)':'var(--ok)')+'" title="Prix précédent : '+F(x._p.prixTTC)+' Ar le '+esc(x._p.date)+'">'+(e>0?'+':'')+String(e).replace('.',',')+' %</span>'; };
  const tbody = L.map(x=>'<tr style="cursor:pointer" onclick="hpaVoirArticle(\''+esc(x.article)+'\')">'
    +'<td style="white-space:nowrap">'+esc(x.date||'')+'</td>'
    +'<td><span class="mono" style="font-size:12px">'+esc(x.article)+'</span></td>'
    +'<td>'+esc(x.designation||'')+'</td>'
    +'<td>'+esc(x.fournisseur||'')+'</td>'
    +'<td><span class="mono" style="font-size:12px;white-space:nowrap">'+esc(x.facture||'—')+'</span></td>'
    +'<td style="text-align:right;white-space:nowrap"><b>'+F(x.prixTTC)+' Ar</b> <span class="mini">/ '+esc(x.unite||A.uniteArt(x.article))+'</span>'
      +(x.cond?'<br><span class="mini" title="Prix de la facture ramené à l\'unité de vente">acheté par '+esc(x.cond)+'</span>':'')+'</td>'
    +'<td style="text-align:right">'+evol(x)+'</td>'
    +'<td class="act"><button class="b b-s b-sm" onclick="event.stopPropagation();hpaVoirArticle(\''+esc(x.article)+'\')">Voir</button></td></tr>').join('');
  const moy = L.length ? Math.round(L.reduce((s,x)=>s+(+x.prixTTC||0),0)/L.length) : 0;
  return '<div>'+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden"><div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%"><thead><tr><th>Date</th><th>Référence</th><th>Désignation</th><th>Fournisseur</th><th>Facture</th>'
    +'<th style="text-align:right">Prix d\'achat TTC (unité de vente)</th><th style="text-align:right">Évolution</th><th></th></tr></thead>'
    +'<tbody>'+(tbody||'<tr><td colspan="8"style="text-align:center;padding:28px;color:var(--ink-3)">Aucun prix ne correspond aux filtres.</td></tr>')+'</tbody></table></div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' prix · '+new Set(L.map(x=>x.article)).size+' article(s) · '+new Set(L.map(x=>x.fournisseur)).size+' fournisseur(s) · prix TTC moyen '+F(moy)+' Ar'
    +'</div></div></div>';
},{sub:'Prix d\'achat unitaire de stock TTC = Montant TTC de la ligne de facture d\'achat ÷ Qté'});

/* ── Saisie de la pièce (brouillon) / consultation (validée) ── */
function saisieHtml(d){
  calc(d);
  const modif = d.e===1, ro = modif ? '' : ' readonly', dis = modif ? '' : ' disabled', sens = d.sens===-1 ? -1 : 1, n = d.n;
  const etapes = ['Brouillon','Validé', d.ty==='FA'?'Facturé':d.ty==='BRF'?'Avoir reçu':'Transformé', d.ty==='FA'?'Réglé':'Clôturé'], atteint = d.e===1?1:2;
  const frs = FRNS(), f = frnDe(d.tc);
  return '<div class="note '+(modif?'note-i':'note-o')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12v4"/></svg>'
    +'<div>'+(modif ? '<b>'+esc(d.tyl)+' en brouillon.</b> '+(sens<0?'Les montants seront portés au crédit du fournisseur. ':'')+'Tous les champs restent modifiables jusqu\'à la validation (DOC-07). Numéro provisoire, attribué définitivement à la validation.'
                    : '<b>'+esc(d.tyl)+' validé'+fem(d.ty)+'.</b> Pièce en lecture seule.'+(d.avoir?' Avoir fournisseur reçu : <b>'+esc(d.avoir)+'</b>.':''))+'</div></div>'
    +'<div style="display:flex;gap:6px;align-items:center;margin-bottom:16px;flex-wrap:wrap">'
    +etapes.map((e,i)=>'<span style="display:flex;align-items:center;gap:6px"><span class="bg '+(i<atteint?'bg-i':'bg-n')+'" style="opacity:'+(i<atteint?1:.5)+'">'+e+'</span>'
      +(i<3?'<span style="color:var(--line-2)">→</span>':'')+'</span>').join('')+'</div>'
    +'<div class="grid">'
    +'<div class="card c12"><div class="ch"><h3>En-tête</h3></div>'
      +'<div class="frow fr3"><div class="f"><label>N° de pièce</label><input value="'+esc(n)+'" readonly><span class="hint">'+(modif?'Numéro provisoire':'Numéro définitif')+(d.origine?' · origine : '+esc(d.origine):'')+'</span></div>'
      +'<div class="f"><label>Date du document <span class="req">*</span></label>'+A.champDate(d,'d',modif,'acSet','achatDateDoc')+'</div>'
      +(d.ty==='FA'
        ? '<div class="f"><label>Date d\'échéance</label>'+A.champDate(d,'ec',modif,'acSet')+'</div>'
        : '<div class="f"><label>'+(d.ty==='BRF'?'Date de retour':'Date de livraison prévue')+'</label>'+A.champDate(d,'liv',modif,'acSet')+'</div>')+'</div>'
      +'<div class="frow fr3"><div class="f"><label>Fournisseur '+(frnOblig(d)?'<span class="req">*</span>':'<span class="mini">(facultatif)</span>')+'</label>'
        +'<select'+dis+' onchange="achatFrn(\''+n+'\',this.value)"><option value="">'+(frnOblig(d)?'— Choisir un fournisseur —':'— Aucun fournisseur —')+'</option>'
        +frs.map(x=>'<option value="'+esc(x.c)+'"'+(x.c===d.tc?' selected':'')+'>'+esc(x.c+' · '+x.n)+'</option>').join('')+'</select>'
        +(f?'<span class="hint">Fiche fournisseur '+esc(f.c)+'</span>':frnOblig(d)?'':'<span class="hint">Facultatif : demandé à la transformation en bon de commande</span>')+'</div>'
      +'<div class="f"><label>Référence fournisseur</label><input value="'+esc(d.ref||'')+'" placeholder="N° de pièce du fournisseur"'+ro+' oninput="acSet(\''+n+'\',\'ref\',this.value)"></div>'
      /* Catégorie comptable : saisie dans « Informations générales » (ext-doc-lieux.js), même donnée d.catCpt */
      +(d.ty==='BRF'
        ? '<div class="f"><label>Motif du retour <span class="req">*</span></label><select'+dis+' onchange="acSet(\''+n+'\',\'motif\',this.value)">'
          +MOTIFS.concat(MOTIFS.includes(d.motif)||!d.motif?[]:[d.motif]).map(m=>'<option'+(m===d.motif?' selected':'')+'>'+esc(m)+'</option>').join('')+'</select></div>'
        : '<div class="f"><label>Prix des lignes</label><input value="Prix fournisseur, sinon prix d\'achat de la fiche article" readonly><span class="hint">Conditionnement fournisseur s\'il existe, sinon unité de la fiche · modifiable ligne par ligne</span></div>')+'</div>'
      +A.champsDevise(d, modif, 'achatDevise', 'achatCours')
      /* Un seul site et un seul dépôt par pièce (Paramétrage › Dépôts ; LIEUX, ext-doc-lieux.js) */
      +'<div class="frow fr3">'+(W.LIEUX ? LIEUX.champs(d, modif, 'a') : '<div class="f"><label>Site</label><input value="'+esc(d.site||'')+'" readonly></div><div class="f"><label>Dépôt</label><input value="'+esc(d.dep||'')+'" readonly></div>')
      /* Acheteur : collaborateur de type Acheteur (Paramétrage › Collaborateurs) ; par défaut celui du compte connecté */
      +(W.collabChamp ? (modif&&!d.acheteur&&collabDefaut(['Acheteur'])?(d.acheteur=collabDefaut(['Acheteur'])):0, collabChamp('Acheteur',['Acheteur'],d.acheteur||'',"acSet('"+n+"','acheteur',this.value);render()",modif,{hint:d.cr?'Créé par '+esc(d.cr):''}))
        : '<div class="f"><label>Acheteur</label><input value="'+esc(d.cr||'')+'" readonly></div>')+'</div>'
    +'</div>'
    +'<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes</h3>'
      +'<span class="mini">'+(modif?'Prix fournisseur, sinon prix d\'achat de la fiche article ; remise et code taxe ; modifiables ligne par ligne':'Lecture seule')+'</span>'+A.btnChamps('achat')+'</div>'
      +(modif ? ligneSaisie(d)+(W.LIEUX ? LIEUX.repartSaisie(d, 'ac', X.acEdit&&X.acEdit.n===d.n ? d.lignes[X.acEdit.i] : null) : '') : '')
      +A.tableLignes(d, {dom:'achat', pre:'ac', modif:modif, edit:(X.acEdit&&X.acEdit.n===n)?X.acEdit.i:null, empl:W.LIEUX?LIEUX.colonne(d,'a'):null,
          fn:{q:'acQ', pu:'acPU', puAr:'acPUAr', rem:'acRem', edit:'acEdit', del:'acDel'}, ttc:(d,l)=>ttcL(d,l)*sens, tx:(d,l)=>txDe(d,l.a), src:srcLib,
          vide:'Aucune ligne : '+(d.tc||!frnOblig(d)?'ajoutez un article ci-dessus.':'choisissez d\'abord le fournisseur, puis ajoutez les articles.')})
      +'<div class="tfoot"><span>'+d.lignes.length+' ligne(s)</span><span>Total des lignes HT <b id="ac-tot-ht2">'+FM(d,((d.brut||0)-(d.remL||0))*sens)+' '+symb(d)+'</b></span><span>TTC <b id="ac-tot-ttc2">'+FM(d,d.lignes.reduce((t,l)=>t+ttcL(d,l),0)*sens)+' '+symb(d)+'</b></span></div>'
    +'</div>'
    +piedHtml(d, modif)
    +'</div>';
}
function ligneSaisie(d){
  const AR = ARTS(), E = (X.acEdit && X.acEdit.n===d.n) ? X.acEdit : null, le = E ? d.lignes[E.i] : null;
  const ar = le ? le.a : (AR[0] && AR[0].r), ci = le ? (le.cond ? le.cond.id : '') : condDefaut(d, ar), o0 = le ? {q:le.q} : {nb:1};
  const pv = calcPrev(d, Object.assign({r:ar, c:ci, pu:le&&le.manuel?le.pu:null, rem:le&&le.remManuel?le.rem:null}, o0));
  return A.saisieLigne(d, {dom:'achat', pre:'ac', arts:AR, ar:ar, ci:ci, pv:pv, le:le, editIndex:E?E.i:null,
    fn:{add:'acAdd', art:'acArt', prev:'acPrev', annuler:'acEditAnnuler'}, optsCond:optsCond(d, ar, ci),
    puTitre:pv.l.puUA ? 'P.U. HT par '+pv.l.cond.ua+' (unité d\'achat du fournisseur) ; montant = Qté en '+pv.l.cond.ua+' × P.U. ; modifiable' : 'Prix d\'achat de la fiche article, par unité de vente ; modifiable', remTitre:'Remise fournisseur ; modifiable', txLib:A.txLib, txTitre:txTitre(d,pv.tx)})
    +'<div id="ac-add-conv" class="mini" style="margin:-4px 16px 10px;padding:6px 10px;background:var(--neutral-100);border-radius:6px;line-height:1.5">'+convTxt(d, ar, pv.l.cond, pv.l.nb, pv.q)+'</div>';
}
/* Options : unités d'achat du fournisseur de la pièce, puis unité de vente de l'article */
const optsCond = (d, r, sel) => { if(!r) return '<option value="">Unité</option>';
  const uv = A.uniteArt(r), F_ = condsAchat(d, r);
  return (F_.length ? '<optgroup label="Unité d\'achat fournisseur">'
      + F_.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===sel?' selected':'')+' title="'+esc(c.tip)+'">'+esc(c.ua+' (×'+FQr(c.qte)+' '+uv+')')+'</option>').join('')+'</optgroup>' : '')
    + '<optgroup label="Unité de vente"><option value=""'+(sel?'':' selected')+'>'+esc(uv)+'</option></optgroup>'; };
const taxesHtml = d => (d.taxes||[]).map(g=>'<div class="tr"><span>'+esc(g.tx.id==='article'?'TVA':g.tx.id)+' '+A.tauxLib(g.tx)
    +(g.tx.typeTaux==='Quantite'?'':' sur '+FM(d,g.base))+'</span><b>'+FM(d,g.m)+'</b></div>').join('')
  || '<div class="tr"><span>Taxes</span><b>0</b></div>';
function piedHtml(d, modif){
  const tr = (l,id,v,st) => '<div class="tr"'+(st?' style="'+st+'"':'')+'><span>'+l+'</span><b id="'+id+'">'+v+'</b></div>';
  const remG = +d.remG ? String(d.remG).replace('.',',') : '', sens = d.sens===-1 ? -1 : 1;
  return '<div class="card c12" id="ac-pied"><div class="ch"><h3>Pied</h3><span class="mini">totaux calculés à partir des lignes</span></div>'
    +'<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,440px);gap:28px;align-items:start">'
    +'<div class="mini" style="line-height:1.6">Total brut = somme des Qté en unité d\'achat fournisseur × P.U. HT (ou Qté × P.U. HT en unité de vente).<br>Entrée en stock : la Qté, en unité de vente.<br>Remises de ligne puis remise globale déduites : Total HT.<br>'
      +'Taxes calculées par code taxe sur la base remisée (RG-05) : code taxe de la catégorie comptable de la pièce, à défaut taux de l\'article.</div>'
    +'<div>'
      +tr('Total brut','ac-tot-brut',FM(d,(d.brut||0)*sens))
      +tr('Remises de ligne','ac-tot-reml',FM(d,-(d.remL||0)*sens||0))
      +'<div class="tr"><span>Remise globale'+(modif?' <input class="num" style="width:62px;margin-left:6px" value="'+remG+'" placeholder="0" oninput="acRemG(\''+d.n+'\',this.value)"> %':(remG?' '+remG+' %':''))+'</span>'
        +'<b id="ac-tot-remg">'+FM(d,-(d.remGm||0)*sens||0)+'</b></div>'
      +tr('Total HT','ac-tot-ht',FM(d,d.htD)+' '+symb(d),'border-top:1px solid var(--line);margin-top:6px;padding-top:8px')
      +'<div id="ac-tot-tx">'+taxesHtml(d)+'</div>'
      +'<div class="tr big"><span>Total TTC</span><b id="ac-tot-ttc">'+FM(d,d.ttcD)+' '+symb(d)+'</b></div>'
      +(d.ty==='FA' ? tr('Réglé','ac-tot-reg',FM(d,(d.ttc-d.rr)/k(d)),'margin-top:8px')
        +'<div class="tr" style="color:var(--danger);font-weight:700"><span>Reste à régler</span><b id="ac-tot-rr">'+FM(d,d.rr/k(d))+' '+symb(d)+'</b></div>' : '')
      +A.contreValeur(d,'ac')
    +'</div></div></div>';
}

/* docGenerique : les pièces d'achat saisies ont leur écran ; les autres gardent le leur */
const genOrig = W.docGenerique;
function preparerBrouillonAchat(d){
  if(!d || !estAchat(d) || d.e!==1) return;
  d.saisie=true;
  if(!Array.isArray(d.lignes) || (!d.lignes.length && (+d.ht||0)>0)){
    d.lignes=(typeof lignesDemo==='function'?lignesDemo(d):[]).filter(l=>l.a).map(l=>({a:l.a,q:l.q,nb:l.q,cond:null,pu:l.pu,rem:+l.rem||0,manuel:true,remManuel:true,srcTxt:'Ligne reprise du brouillon'}));
    calc(d);
  }
}
W.docGenerique = function(d){ preparerBrouillonAchat(d); return estAchat(d) && d.saisie ? saisieHtml(d) : genOrig.apply(this, arguments); };
/* Échéances de paiement (ext-param, conservées sur les achats) : placées après le pied, comme en vente */
const ECH = '<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Échéances de paiement</h3>';
function finDiv(h, i){ const re=/<div\b|<\/div>/g; re.lastIndex=i; let p=0, m;
  while((m=re.exec(h))){ p += m[0]==='</div>' ? -1 : 1; if(p===0) return m.index+6; } return h.length; }
const docR = SCR['/document'].r;
SCR['/document'].r = function(){
  let h = docR.apply(this, arguments); const d = docCourant();
  if(!(estAchat(d) && d.saisie)) return h;
  const a = h.indexOf(ECH); if(a<0) return h;
  const carte = h.slice(a, finDiv(h,a)); h = h.slice(0,a) + h.slice(a+carte.length);
  const p = h.indexOf('<div class="card c12" id="ac-pied">'); if(p<0) return h + carte;
  const e = finDiv(h,p); return h.slice(0,e) + carte + h.slice(e);
};
const actsOrig = W.actsDocument;
W.actsDocument = function(d){
  preparerBrouillonAchat(d);
  if(!(estAchat(d) && d.saisie && d.e===1)) return actsOrig.apply(this, arguments);
  return '<button class="b b-s" onclick="achatSuppr(\''+d.n+'\')">Supprimer le brouillon</button>'
    +'<button class="b b-s" onclick="toast(\'Brouillon enregistré\',\''+d.n+'\',\'ok\')">Enregistrer le brouillon</button>'
    +'<button class="b b-p" onclick="achatValider(\''+d.n+'\')">Valider</button>';
};

/* ── Actions de saisie (sans render pendant la frappe : le focus reste dans le champ) ── */
function majTotaux(d, i){
  calc(d); const sens = d.sens===-1?-1:1;
  const put = (id,v) => { const e=document.getElementById(id); if(e) e.textContent=v; };
  if(i!=null) A.majLigneAff(d, i, {pre:'ac', ttc:(d,l)=>ttcL(d,l)*sens, src:srcLib});   /* montants de la ligne en devise et en Ar */
  const s=' '+symb(d);
  put('ac-tot-ht', FM(d,d.htD)+s); put('ac-tot-ht2', FM(d,(d.brut-d.remL)*sens)+s); put('ac-tot-ttc2', FM(d,d.lignes.reduce((t,l)=>t+ttcL(d,l),0)*sens)+s);
  put('ac-tot-brut', FM(d,d.brut*sens)); put('ac-tot-reml', FM(d,-d.remL*sens||0)); put('ac-tot-remg', FM(d,-d.remGm*sens||0));
  put('ac-tot-rr', FM(d,d.rr/k(d))+s); put('ac-tot-reg', FM(d,(d.ttc-d.rr)/k(d))); const tx=document.getElementById('ac-tot-tx'); if(tx) tx.innerHTML=taxesHtml(d); put('ac-tot-ttc', FM(d,d.ttcD)+s);
  A.majContreValeur(d,'ac');
}
W.acSet = (n,k,v) => { const d=docA(n); if(d && d.e===1) d[k]=v; };
W.achatFrn = (n,c) => { const d=docA(n); if(!d) return; const f=frnDe(c); d.tc=c; d.t=f?f.n:''; render();
  if(f) toast(f.n, 'Fournisseur de la pièce '+n,'ok'); };
/* Devise de saisie et cours de la pièce */
W.achatDevise = (n,code) => { const d=docA(n); if(!d) return; A.changerDevise(d, code, reprix); calc(d); render();
  toast('Devise de saisie', d.dev ? d.dev+' · cours '+FQ(k(d))+' Ar · prix des lignes convertis' : 'Ariary (devise de tenue)','ok'); };
W.achatCours = (n,v) => { const d=docA(n); if(!d || !d.dev) return; const c=xnum(v);
  if(!(c>0)){ toast('Cours invalide','Saisissez un cours supérieur à 0','err'); render(); return; }
  d.coursManuel = c!==A.coursPropose(d.dev, d.d);   /* cours différent de celui de la date : n'est plus recalculé si la date change */
  d.cours=c; reprix(d); calc(d); if(X.echDoc && X.echDoc.n===d.n && !d.ech) X.echDoc.n=''; render();
  toast('Cours de la pièce', '1 '+d.dev+' = '+FQ(c)+' Ar · prix proposés reconvertis, prix saisis conservés en '+d.dev,'ok'); };
W.achatCatCpt = (n,lib) => { const d=docA(n); if(!d) return; d.catCpt=lib; calc(d); render();
  const T=A.taxeClient(d); toast('Catégorie comptable', (lib||'Non renseignée')+' · taxe : '+(T&&T.tx?T.tx.id+' '+A.tauxLib(T.tx):'taux des articles'),'ok'); };
function lireSaisie(){
  const g = id => document.getElementById(id), pu=g('ac-add-pu'), rf=g('ac-add-r');
  return {r:(g('ac-add-a')||{}).value, c:(g('ac-add-c')||{}).value, q:xnum((g('ac-add-q')||{}).value)||0,
          pu: pu && pu.dataset.m ? (xnum(pu.value)||0) : null, rem: rf && rf.dataset.m ? (xnum(rf.value)||0) : null};
}
W.acPrev = () => {
  const d = docCourant(); if(!d || !estAchat(d) || !d.saisie) return; const o = lireSaisie(); if(!o.r) return;
  const v = calcPrev(d, o), g = id => document.getElementById(id), sens = d.sens===-1?-1:1;
  const pu = g('ac-add-pu'); if(pu && !pu.dataset.m) pu.value = FM(d,v.l.pu);
  if(g('ac-add-ht')) g('ac-add-ht').value = FM(d,v.ht*sens);
  if(g('ac-add-ttc')) g('ac-add-ttc').value = FM(d,v.ttc*sens);
  if(g('ac-add-tx')){ g('ac-add-tx').value = A.txLib(v.tx); g('ac-add-tx').title = txTitre(d, v.tx); }
  if(g('ac-add-conv')) g('ac-add-conv').innerHTML = convTxt(d, o.r, v.l.cond, v.l.nb, v.q);
  A.majPrevAr(d, 'ac', v);
};
W.acArt = () => { const s=document.getElementById('ac-add-a'), c=document.getElementById('ac-add-c'); if(!s||!c) return;
  const d=docCourant(); c.innerHTML=optsCond(d, s.value, d?condDefaut(d, s.value):''); const pu=document.getElementById('ac-add-pu'), rf=document.getElementById('ac-add-r'); if(pu) delete pu.dataset.m; if(rf) delete rf.dataset.m; acPrev(); };
W.acAdd = n => {
  const d=docA(n); if(!d || d.e!==1) return;
  if(!d.tc && frnOblig(d)){ toast('Fournisseur requis','Choisissez le fournisseur avant d\'ajouter des lignes','err'); return; }
  const o = lireSaisie(); if(!o.r) return;
  if(!(o.q>0)){ toast('Quantité invalide','Saisissez une quantité supérieure à 0','err'); const e=document.getElementById('ac-add-q'); if(e) e.focus(); return; }
  if(o.rem!=null && (o.rem<0 || o.rem>=100)){ toast('Remise invalide','La remise doit être comprise entre 0 et 100 %','err'); return; }
  if(o.pu!=null && !(o.pu>0) && (puOblig(d) || o.pu<0)){ toast('Prix invalide','Saisissez un prix unitaire HT supérieur à 0','err'); return; }
  const l = A.consoLigne(calcPrev(d, o).l, 'ac'), E = X.acEdit && X.acEdit.n===n ? X.acEdit : null;
  if(E){ d.lignes[E.i] = l; X.acEdit = null; toast('Ligne '+(E.i+1)+' modifiée', artDe(l.a).d,'ok'); }
  else d.lignes.push(l);
  calc(d); render(); const a=document.getElementById('ac-add-a'); if(a) a.focus();
};
W.acEdit = (n,i) => { const d=docA(n); if(!d || d.e!==1) return; X.acEdit={n:n, i:i}; render();
  const e=document.getElementById('ac-add-q'); if(e){ e.scrollIntoView({block:'center'}); e.focus(); e.select(); } };
W.acEditAnnuler = () => { X.acEdit = null; render(); };
W.acDel = (n,i) => { const d=docA(n); if(!d || d.e!==1) return; X.acEdit=null; const l=d.lignes.splice(i,1)[0]; calc(d); render();
  toast('Ligne retirée', artDe(l.a).d, 'ok', ()=>{ d.lignes.splice(i,0,l); calc(d); render(); }); };
/* Qté saisie dans le tableau (unité de vente) : nombre d'unités d'achat déduit (montant au P.U. d'achat) */
W.acQ   = (n,i,v) => { const d=docA(n), l=d.lignes[i]; l.q = xnum(v)||0; l.nb = l.q/(l.cond?l.cond.qte:1); majTotaux(d,i); };
W.acPU  = (n,i,v) => { const d=docA(n), l=d.lignes[i]; l.pu = xnum(v)||0; l.manuel=true; majTotaux(d,i); };
/* P.U. saisi en devise de tenue : P.U. en devise = prix tenue / cours */
W.acPUAr = (n,i,v) => { const d=docA(n), l=d.lignes[i]; l.pu = A.rndD(d, (xnum(v)||0)/k(d)); l.manuel=true; majTotaux(d,i); };
/* Date du document : cours de la devise à la nouvelle date */
W.achatDateDoc = n => { const d=docA(n); if(!d || !A.coursALaDate(d, reprix)) return; calc(d); render();
  toast('Cours à la date du document', '1 '+d.dev+' = '+FQ(d.cours)+' '+A.BASE()+' · '+d.d,'ok'); };
W.acRem = (n,i,v) => { const d=docA(n), l=d.lignes[i]; l.rem = Math.min(99.99, Math.max(0, xnum(v)||0)); l.remManuel=true; majTotaux(d,i); };
W.acRemG = (n,v) => { const d=docA(n); d.remG = Math.min(99.99, Math.max(0, xnum(v)||0)); majTotaux(d); };
function enregistrerHistoriquePrixAchat(d){
  if(d.ty!=="FA" || d.sens===-1 || d.e!==1 || d.prixAchatHistorise) return;
  DB.historiquePrixAchat=DB.historiquePrixAchat||[];
  d.lignes.forEach(l=>{
    const a=artDe(l.a); if(!a) return;
    /* Règle : prix d'achat unitaire de stock TTC = Montant TTC de la ligne ÷ colonne Qté (entrée en stock, unité de vente),
       converti en Ar. Repris pour le dernier prix d'achat de la fiche article et l'historique des prix d'achat. */
    const q = +l.q;
    if(!(q>0)) return;
    const prix = Math.round(ttcL(d,l)/q*k(d));
    if(!(prix>0)) return;
    const h = {article:l.a, designation:a.d, prixTTC:prix, unite:A.uniteArt(l.a), date:d.d, fournisseur:d.t||'', fournisseurId:d.tc||'', facture:d.n, devise:d.dev||'Ar',
      cond: l.cond ? (l.cond.ua||l.cond.lib)+' ('+FQr(l.cond.qa||1)+' '+(l.cond.ua||l.cond.lib)+' = '+FQr(l.cond.qv||l.cond.qte)+' '+A.uniteArt(l.a)+')' : ''};
    DB.historiquePrixAchat.unshift(h);
    majDernierPA(a, h);
  });
  d.prixAchatHistorise=true;
}
W.achatValider = n => {
  const d=docA(n); if(!d) return;
  if(!d.tc && frnOblig(d)) return toast('Fournisseur requis','Choisissez le fournisseur','err');
  if(!A.dateOk(d.d)) return toast('Date du document requise','Saisissez la date ou choisissez-la dans le calendrier','err');
  A.coursALaDate(d, reprix);   /* cours de la devise à la date du document */
  if(!d.lignes.length || d.lignes.some(l=>!(l.q>0))) return toast('Lignes incomplètes','Au moins une ligne, chaque quantité supérieure à 0','err');
  if(puOblig(d) && d.lignes.some(l=>!(l.pu>0))) return toast('Prix manquant','Chaque ligne doit avoir un prix unitaire','err');
  /* Site, dépôt et emplacements (réception) */
  const lx = W.LIEUX ? LIEUX.controle(d) : null; if(lx) return toast('Site, dépôt ou emplacement', lx, 'err');
  if(d.ty==='FA') enregistrerHistoriquePrixAchat(d);
  d.e=2; d.el='Validé'; calc(d); X.acEdit=null; const mv = W.LIEUX ? LIEUX.mouvement(d) : ''; render();
  toast(d.tyl+' validé'+fem(d.ty), d.n+' · '+FM(d,d.ttcD)+' '+symb(d)+' TTC'+(d.dev?' · '+F(d.ttc)+' Ar':'')+' · '+d.dep+mv,'ok');
};
W.achatSuppr = n => { const i=DB.achats.findIndex(x=>x.n===n); if(i<0) return; const d=DB.achats.splice(i,1)[0];
  go(TYPES[d.ty] ? TYPES[d.ty].liste : '/achats/documents'); toast('Brouillon supprimé', d.n, 'ok'); };
W.DA_API = {TYPES:TYPES, calc:calc, prochainNo:prochainNo, FRNS:FRNS, prixLigne:prixLigne, brouillon:brouillon, calcPrev:calcPrev, condsAchat:condsAchat, MOTIFS:MOTIFS};
})();
