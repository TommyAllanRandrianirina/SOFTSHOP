/* ══════════════════════════════════════════════════════════════════
   COMPTABILISATION AUTOMATIQUE DES VENTES, ACHATS ET STOCKS (module Comptabilité)
   Écrans : Tableau de bord · Génération des écritures · Écritures comptables · Variation de stock · Schémas comptables.
   Sources (données existantes, aucune donnée commerciale inventée) :
     ventes  : DB.docs   FV, AV (avoir), FRV (retour) — BLV si l'option « comptabiliser les BL / réceptions » est active ;
     achats  : DB.achats FA, BRF (retour / avoir fournisseur) — BRC avec la même option ; commandes jamais ;
     stock   : X.sd.docs (entrées / sorties validées), X.tr (transferts réceptionnés), X.mvt (autres mouvements, regroupés
               par document : ventes, réceptions, inventaires, stock initial…) — uniquement en inventaire PERMANENT ;
     variation : calculs périodiques enregistrés (X.cpta.var) — comptabilisés uniquement en inventaire PÉRIODIQUE.
   Catégories (modèle existant) : catégorie Vente / Achat portée par la pièce (client / fournisseur), comptes remplaçables
   par l'affectation de l'article ; catégorie Stock portée par le dépôt (DB.depots[].catStock), remplaçable par l'article.
   Moteur unique CPTA.compte() — priorité : règle dépôt + catégorie › affectation article › catégorie › défaut société.
   Contrôles avant génération : comptes trouvés et existants au plan, équilibre, période ouverte, catégorie, montants,
   double comptabilisation (une source = une pièce active), cohérence dépôt / article / catégorie.
   Statuts des pièces : Générée → Validée (comptabilisée, non modifiable) ; Générée → Annulée ; Validée → Contrepassée
   (pièce inverse validée, la source redevient comptabilisable). Rejets et traitements journalisés (X.cpta.h).
   Hypothèses paramétrables (Schémas comptables) : TVA déductible = compte société ; valorisation des mouvements au
   coût de la ligne sinon CMUP de la fiche ; casse / rebut / destruction → compte de pertes ; transfert entre dépôts de
   même compte de stock → sans écriture (valeur globale inchangée).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, AN = aujourdhui.slice(6,10), AUJ_ISO = AN+'-'+aujourdhui.slice(3,5)+'-'+aujourdhui.slice(0,2);
const CP = X.cpta = X.cpta || {
  p:{mode:'permanent', blbr:false, clos:AN+'-06-30', jVte:'VTE', jAch:'ACH', jStk:'OD',
     def:{cli:'411000', frn:'401000', tvaC:'445710', tvaD:'445660', vte:'707000', ach:'607000', stk:'370000', var:'603700', perte:'658100'},
     depCat:[{dep:'DEP-IVATO', cat:'ST-MARCH', stk:'371000', var:'603710'}]},
  ecr:{}, pieces:[], h:[], var:[], seq:{}, sel:{},
  f:{du:AN+'-07-01', au:AUJ_ISO, ty:'', dep:'', cat:'', st:'', q:''}, fe:{du:AN+'-01-01', au:AUJ_ISO, jnl:'', st:'', q:''}, fd:{du:AN+'-01-01', au:AUJ_ISO, ty:''}};
const ko = (t,d) => toast(t, d||'', 'err');
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const hm = () => new Date().toTimeString().slice(0,5);
const rnd = n => Math.round(+n||0);
const fr = iso => iso ? iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4) : '';
const isoFr = s => { const m=/^(\d{2})\/(\d{2})(?:\/(\d{4}))?/.exec(String(s||'')); return m ? (m[3]||AN)+'-'+m[2]+'-'+m[1] : String(s||'').slice(0,10); };
const depO = c => DB.depots.find(d=>d.c===c);
const depNom = c => (depO(c)||{n:c||'—'}).n;
const CATS = () => typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : [];
const TAXES = () => typeof CAT_TAXES!=='undefined' ? CAT_TAXES : [];
const catDe = v => v ? (typeof v==='object' ? v : CATS().find(c=>c.lib===v||c.id===v)||null) : null;
const affArt = (r, cat) => cat && ((typeof ART_EXT!=='undefined' && ART_EXT[r] || {}).categoriesComptables||[]).find(x=>x.type===cat.domaine && x.categorie===cat.lib);
const log = (act, det) => CP.h.unshift({d:fr(AUJ_ISO)+' '+hm(), u:user(), act:act, det:det});

/* ── Plan comptable de démonstration : comptes nécessaires aux schémas, ajoutés s'ils manquent (avec leurs parents) ── */
(function(){ if(!X.pc || !X.pc.rows) return; const R_=X.pc.rows, LEN={1:1,2:2,3:3,6:4};
  [['3','Comptes de stocks'],['37','Stocks de marchandises'],['370','Stocks de marchandises'],['370000','Stock de marchandises'],['371000','Stock de marchandises – dépôt Ivato'],
   ['44','État et collectivités publiques'],['445','État – taxes sur le chiffre d\'affaires'],['445660','TVA déductible sur achats'],['445710','TVA collectée'],
   ['603','Variation des stocks'],['603700','Variation des stocks de marchandises'],['603710','Variation des stocks – dépôt Ivato'],
   ['65','Autres charges'],['658','Charges diverses de gestion courante'],['658100','Pertes sur stocks (casse, rebut, destruction)']].forEach(([c,lib])=>{
    if(R_.some(r=>r.code===c)) return; const niv=LEN[c.length];
    R_.push({code:c, lib:lib, niv:niv, actif:true, sup:niv===1?c:undefined, an:0, mvt:false, tiers:false, imm:false, let_:false, sa:false, ax:[], id:Math.max(0,...R_.map(r=>r.id||0))+1}); });
  R_.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0); })();

/* ── Existence d'un compte : plan comptable (X.pc, comptes détaillés actifs) ou référentiel PLAN_COMPTABLE ;
      un compte à 8 chiffres est rattaché à son compte à 6 chiffres (ex. 70100000 → 701000) ── */
const cptListe = () => { const s=new Set(((X.pc&&X.pc.rows)||[]).filter(r=>r.niv===4&&r.actif!==false).map(r=>r.code));
  (typeof PLAN_COMPTABLE!=='undefined'?PLAN_COMPTABLE:[]).forEach(c=>s.add(c.num)); return s; };
const cptOk = c => { if(!c) return false; const s=cptListe(); return s.has(c) || (c.length>6 && s.has(c.slice(0,6))); };
const cptLib = c => { const r=((X.pc&&X.pc.rows)||[]).find(x=>x.code===c||x.code===String(c).slice(0,6)) || (typeof PLAN_COMPTABLE!=='undefined'?PLAN_COMPTABLE:[]).find(x=>x.num===c||x.num===String(c).slice(0,6)); return r ? (r.lib||'') : ''; };

/* ══ MOTEUR DE DÉTERMINATION DES COMPTES ══
   kind : vente | achat (ctx {cat, art}) · stock | var (ctx {dep, art}) · tvaC (ctx {tx}) · tvaD · cli | frn (ctx {tc}) · perte
   Retour : {c:compte, src:'dépôt + catégorie' | 'article' | 'catégorie' | 'tiers' | 'code taxe' | 'société'} ou {c:'', err} */
function compte(kind, ctx){ ctx=ctx||{}; const P=CP.p, D=P.def, ok=(c,src)=>({c:c, src:src}), manque=m=>({c:'', err:m});
  if(kind==='vente'||kind==='achat'){ const cat=catDe(ctx.cat), aff=affArt(ctx.art, cat);
    if(aff&&aff.cptGen) return ok(aff.cptGen,'article'); if(cat&&cat.cptGen) return ok(cat.cptGen,'catégorie');
    const d=kind==='vente'?D.vte:D.ach; return d ? ok(d,'société') : manque('Aucun compte '+(kind==='vente'?'de vente':'d\'achat')+(cat?' pour la catégorie « '+cat.lib+' »':'')+' ni compte par défaut de la société'); }
  if(kind==='stock'||kind==='var'){ const dp=depO(ctx.dep), cat=dp&&catDe(dp.catStock), k=kind==='stock'?'stk':'var', ka=kind==='stock'?'cptGen':'cptVar';
    if(!dp) return manque('Dépôt inconnu : '+(ctx.dep||'—'));
    const rg=cat && P.depCat.find(x=>x.dep===dp.c && x.cat===cat.id && x[k]); if(rg) return ok(rg[k],'dépôt + catégorie');
    const aff=affArt(ctx.art, cat); if(aff&&aff[ka]) return ok(aff[ka],'article'); if(cat&&cat[ka]) return ok(cat[ka],'catégorie');
    const d=D[k]; return d ? ok(d,'société') : manque('Aucun compte de '+(kind==='stock'?'stock':'variation')+' pour le dépôt '+dp.c+(cat?' (catégorie « '+cat.lib+' »)':'')); }
  if(kind==='tvaC'){ const tx=ctx.tx; if(tx&&tx.cptTaxe) return ok(tx.cptTaxe,'code taxe'); return D.tvaC ? ok(D.tvaC,'société') : manque('Aucun compte de TVA collectée'); }
  if(kind==='tvaD') return D.tvaD ? ok(D.tvaD,'société') : manque('Aucun compte de TVA déductible');
  if(kind==='cli'||kind==='frn'){ const e=(X.tx||{})[ctx.tc]; if(e&&e.coll) return ok(e.coll,'tiers'); const d=D[kind]; return d ? ok(d,'société') : manque('Aucun compte '+(kind==='cli'?'client':'fournisseur')); }
  if(kind==='perte') return D.perte ? ok(D.perte,'société') : manque('Aucun compte de pertes sur stocks');
  return manque('Nature de compte inconnue : '+kind); }

/* ── Construction des lignes : cumul par compte (+ dépôt / catégorie pour l'analyse), sens selon le signe ── */
function Ecr(){ const L=[], A=[], W_=[];
  return {L:L, A:A, W:W_,
    add(r, lib, mt, sens, o){ mt=rnd(mt); if(!mt) return; if(mt<0){ mt=-mt; sens=sens==='D'?'C':'D'; }
      if(!r.c){ A.push(r.err||'Compte introuvable : '+lib); return; }
      o=o||{}; const k=r.c+'|'+sens+'|'+(o.dep||'')+'|'+(o.cat||'');
      const x=L.find(l=>l.k===k); if(x) x[sens==='D'?'d':'cr']+=mt;
      else L.push({k:k, c:r.c, lib:lib, src:r.src, d:sens==='D'?mt:0, cr:sens==='C'?mt:0, dep:o.dep||'', cat:o.cat||'', ana:o.ana||''}); },
    fin(parCompte){ /* compense un même compte débité et crédité ; parCompte (transferts) : un compte soldé tous dépôts confondus disparaît */
      const net={}; L.forEach(l=>{ const k=l.c+'|'+l.dep+'|'+l.cat; net[k]=net[k]||Object.assign({},l,{d:0,cr:0}); net[k].d+=l.d; net[k].cr+=l.cr; });
      let R_=Object.values(net).map(l=>{ const n=l.d-l.cr; return Object.assign(l,{d:n>0?n:0, cr:n<0?-n:0}); }).filter(l=>l.d||l.cr);
      if(parCompte){ const s={}; R_.forEach(l=>{ s[l.c]=(s[l.c]||0)+l.d-l.cr; }); R_=R_.filter(l=>s[l.c]!==0); }
      return R_; }};
}

/* Taxe d'une ligne : code taxe de l'affectation article pour la catégorie, sinon de la catégorie, sinon taux de la fiche article */
const taxeDe = (cat, r) => { const aff=affArt(r,cat), t=TAXES(); return (aff&&aff.codeTaxe&&t.find(x=>x.id===aff.codeTaxe)) || (cat&&cat.codeTaxe&&t.find(x=>x.id===cat.codeTaxe)) || {id:'article', taux:(artDe(r).tva!=null?artDe(r).tva:20), cptTaxe:''}; };
const mtTaxe = (tx, ht, q) => tx.typeTaux==='Quantite' ? (+tx.taux||0)*(+q||0) : ht*(+tx.taux||0)/100;

/* Sections analytiques de la pièce (Informations générales › Axe analytique) : reportées sur les lignes de charges et de produits */
const anaDe = d => (d && d.ana || []).join(' · ');
/* ── Pièce commerciale (vente : client D TTC / ventes C HT / TVA C ; achat : achats D HT / TVA D / fournisseur C TTC) ── */
function buildCommercial(d, vente){
  const E=Ecr(), s=(d.sens===-1||['AV','FRV','BRF'].includes(d.ty))?-1:1, remG=1-(+d.remG||0)/100;
  const cat=vente ? (catDe(d.catCpt) || (W.DV_API&&DV_API.taxeClient ? ((DV_API.taxeClient(d)||{}).c||null) : null)) : catDe(d.catCpt);
  if(!cat) E.W.push('Catégorie comptable non renseignée : comptes de la société utilisés');
  else if(cat.domaine!==(vente?'Vente':'Achat')) E.A.push('Catégorie « '+cat.lib+' » du domaine '+cat.domaine+' sur une pièce '+(vente?'de vente':'d\'achat'));
  const catLib=cat?cat.lib:'Sans catégorie', lignes=(d.lignes||[]).filter(l=>l&&l.a);
  let ht=0, tva=0;
  if(lignes.length) lignes.forEach(l=>{ const h=(W.DV_API&&DV_API.htL ? DV_API.htL(l) : (+l.q||0)*(+l.pu||0)*(1-(+l.rem||0)/100))*remG;
      const tx=vente&&W.DV_API&&DV_API.txArt ? DV_API.txArt(d,l.a) : taxeDe(cat,l.a), t=mtTaxe(tx,h,l.q);
      E.add(compte(vente?'vente':'achat',{cat:cat,art:l.a}), (vente?'Ventes':'Achats')+' · '+catLib, h*s, vente?'C':'D', {cat:catLib, dep:d.dep||'', ana:anaDe(d)});
      if(t) E.add(vente?compte('tvaC',{tx:tx}):compte('tvaD'), 'TVA '+(vente?'collectée':'déductible')+' '+(tx.lib||((+tx.taux||0)+' %')), t*s, vente?'C':'D', {cat:catLib});
      ht+=h; tva+=t; });
  else { /* pièce sans lignes détaillées : montants d'en-tête, catégorie de la pièce */
    ht=Math.abs(+d.ht||0); tva=Math.abs(+d.ttc||0)-ht; const tx=cat&&cat.codeTaxe&&TAXES().find(x=>x.id===cat.codeTaxe);
    E.add(compte(vente?'vente':'achat',{cat:cat}), (vente?'Ventes':'Achats')+' · '+catLib, ht*s, vente?'C':'D', {cat:catLib, dep:d.dep||'', ana:anaDe(d)});
    if(tva) E.add(vente?compte('tvaC',{tx:tx}):compte('tvaD'), 'TVA '+(vente?'collectée':'déductible'), tva*s, vente?'C':'D', {cat:catLib}); }
  const ttc=rnd(ht)+rnd(tva);
  E.add(compte(vente?'cli':'frn',{tc:d.tc}), (vente?'Client ':'Fournisseur ')+(d.t||d.tc||''), ttc*s, vente?'D':'C', {cat:catLib});
  if(d.ttc && lignes.length && Math.abs(Math.abs(+d.ttc)-ttc)>1) E.A.push('Montants incohérents : TTC de la pièce '+F(Math.abs(+d.ttc))+' Ar, total des lignes '+F(ttc)+' Ar');
  return {lignes:E.fin(), anom:E.A, warn:E.W, ht:rnd(ht)*s, tva:rnd(tva)*s, ttc:ttc*s}; }

/* ── Mouvement de stock : [{art, dep, q, cu}] ; entrée : stock D / contrepartie C ; sortie : l'inverse.
      Contrepartie : variation du dépôt, ou pertes si casse / rebut / destruction ; transfert : stock contre stock ── */
function buildStock(lignes, o){ o=o||{}; const E=Ecr(); let val=0;
  lignes.forEach(l=>{ const a=artDe(l.art), dp=depO(l.dep), cu=(+l.cu>0?+l.cu:+a.cmup||0), v=(+l.q||0)*cu, catS=dp&&catDe(dp.catStock), catLib=catS?catS.lib:'Sans catégorie';
    if(a.q==null){ E.A.push('Article non stocké : '+l.art); return; }
    if(!dp){ E.A.push('Dépôt inconnu : '+l.dep); return; }
    if(!catS){ E.A.push('Dépôt '+dp.c+' sans catégorie comptable de stock'); return; }
    if(!cu) E.A.push('Article '+l.art+' sans coût de valorisation (CMUP nul)');
    E.add(compte('stock',{dep:l.dep,art:l.art}), 'Stock '+depNom(l.dep), v, 'D', {dep:l.dep, cat:catLib});
    if(!o.transfert) E.add(o.perte&&v<0 ? compte('perte') : compte('var',{dep:l.dep,art:l.art}), o.perte&&v<0?'Pertes sur stocks':'Variation de stock '+depNom(l.dep), v, 'C', {dep:l.dep, cat:catLib, ana:o.ana||''});
    if(!o.transfert || v>0) val+=Math.abs(v); });
  return {lignes:E.fin(!!o.transfert), anom:E.A, warn:E.W, ht:rnd(val), tva:0, ttc:rnd(val)}; }

/* ── Variation périodique : groupes [{dep, cat, si, sf}] ; variation = SI − SF (baisse = charge : variation D / stock C) ── */
function buildVariation(run){ const E=Ecr(); let tot=0;
  run.lignes.forEach(g=>{ const v=g.si-g.sf, ctx={dep:g.dep}; tot+=v;
    E.add(compte('var',ctx), 'Variation de stock '+depNom(g.dep)+' · '+g.catLib, v, 'D', {dep:g.dep, cat:g.catLib});
    E.add(compte('stock',ctx), 'Stock '+depNom(g.dep)+' · '+g.catLib, v, 'C', {dep:g.dep, cat:g.catLib}); });
  if(CP.p.mode==='permanent') E.A.push('Inventaire permanent : la variation est déjà constatée par les mouvements de stock (passer en inventaire périodique dans Schémas comptables pour la comptabiliser)');
  return {lignes:E.fin(), anom:E.A, warn:E.W, ht:rnd(tot), tva:0, ttc:rnd(tot)}; }

/* ══ SOURCES ══ */
const PERTE = /casse|rebut|destruct|périm|perim|perte/i;
function sources(){ const out=[], P=CP.p;
  const tyV = ['FV','AV','FRV'].concat(P.blbr?['BLV']:[]), tyA = ['FA','BRF'].concat(P.blbr?['BRC']:[]);
  (DB.docs||[]).filter(d=>tyV.includes(d.ty) && !/brouillon|annul/i.test(d.el||'')).forEach(d=>out.push({k:'VTE|'+d.n, ty:'Vente', jnl:P.jVte, doc:d.n, tyl:d.tyl||d.ty, d:isoFr(d.d), tiers:d.t||d.tc||'',
    dep:d.dep||'', route:'/document/'+d.n, build:()=>buildCommercial(d,true)}));
  (DB.achats||[]).filter(d=>tyA.includes(d.ty) && !/brouillon|annul/i.test(d.el||'')).forEach(d=>out.push({k:'ACH|'+d.n, ty:'Achat', jnl:P.jAch, doc:d.n,
    tyl:d.ty==='BRF'?(d.avoir?'Avoir fournisseur':'Retour fournisseur'):(d.tyl||d.ty), d:isoFr(d.d), tiers:d.t||d.tc||'', dep:d.dep||'', route:'/document/'+d.n, build:()=>buildCommercial(d,false)}));
  if(P.mode==='permanent'){
    const sd=(X.sd&&X.sd.docs)||{}, vus=new Set();
    ['entrees','sorties'].forEach(k=>(sd[k]||[]).filter(d=>d.st==='Validé').forEach(d=>{ vus.add(d.n);
      out.push({k:'STK|'+d.n, ty:'Stock', jnl:P.jStk, doc:d.n, tyl:(k==='entrees'?'Entrée':'Sortie')+' · '+(d.motif||''), d:isoFr(d.date), tiers:d.collab||'', dep:d.dep, route:k==='entrees'?'/stocks/entrees':'/stocks/sorties',
        build:()=>buildStock((d.lignes||[]).map(l=>({art:l.r, dep:d.dep, q:(k==='entrees'?1:-1)*(+l.q||0), cu:l.cu})), {perte:PERTE.test(d.motif||''), ana:anaDe(d)})}); }));
    (X.tr||[]).filter(t=>t.st===3).forEach(t=>{ vus.add(t.n);
      out.push({k:'STK|'+t.n, ty:'Stock', jnl:P.jStk, doc:t.n, tyl:'Transfert '+t.de+' → '+t.vers, d:isoFr(t.date), tiers:'', dep:t.de+' → '+t.vers, deps:[t.de,t.vers], route:'/stocks/transferts',
        build:()=>buildStock((t.l||[]).flatMap(l=>{ const q=l.rc!=null?+l.rc:+l.q||0, cu=+artDe(l.r).cmup||0; return [{art:l.r,dep:t.de,q:-q,cu:cu},{art:l.r,dep:t.vers,q:q,cu:cu}]; }), {transfert:true})}); });
    const G={}; (X.mvt||[]).forEach(m=>{ const n=m[2]; if(!+m[5] || !n || n==='—' || vus.has(n) || /^TR-/.test(n)) return; (G[n]=G[n]||[]).push(m); });
    Object.keys(G).forEach(n=>{ const M=G[n], deps=[...new Set(M.map(m=>m[3]))];
      out.push({k:'STK|'+n, ty:'Stock', jnl:P.jStk, doc:n, tyl:M[0][1], d:isoFr(M[0][0]), tiers:M[0][6]||'', dep:deps.join(', '), deps:deps, route:'/stocks/historique',
        build:()=>buildStock(M.map(m=>({art:m[4], dep:m[3], q:+m[5]})), {perte:PERTE.test(M[0][1])})}); }); }
  CP.var.forEach(v=>out.push({k:'VAR|'+v.id, ty:'Variation', jnl:P.jStk, doc:v.id, tyl:'Variation de stock '+fr(v.du)+' → '+fr(v.au), d:v.au, tiers:'', dep:v.deps.join(', '), deps:v.deps,
    route:'/comptabilite/variation-stock', build:()=>buildVariation(v)}));
  return out; }

/* ══ CONTRÔLES ══ niveau err (bloquant) / warn ; la double comptabilisation est contrôlée sur la pièce active de la source */
function controler(s, b){ const C=[], add=(ok,lib,det,lvl)=>C.push({ok:ok, lib:lib, det:det||'', lvl:lvl||'err'});
  const D=b.lignes.reduce((a,l)=>a+l.d,0), Cr=b.lignes.reduce((a,l)=>a+l.cr,0);
  add(!b.anom.length, 'Comptes, catégories et cohérence dépôt / article', b.anom.join(' · ')||'Tous les comptes ont été déterminés');
  const inc=[...new Set(b.lignes.filter(l=>!cptOk(l.c)).map(l=>l.c))];
  add(!inc.length, 'Existence des comptes au plan comptable', inc.length?'Compte(s) absent(s) du plan : '+inc.join(', '):'');
  add(D===Cr && D>0, 'Équilibre débit / crédit', b.lignes.length?'Débit '+F(D)+' · Crédit '+F(Cr):'Aucune ligne à comptabiliser');
  add(s.d>CP.p.clos, 'Période comptable ouverte', s.d>CP.p.clos?'':'Date '+fr(s.d)+' dans une période clôturée (jusqu\'au '+fr(CP.p.clos)+')');
  add(s.d.slice(0,4)===AN, 'Exercice '+AN, s.d.slice(0,4)===AN?'':'Date hors exercice');
  b.warn.forEach(w=>add(false,'Catégorie comptable',w,'warn'));
  const act=CP.ecr[s.k]; add(!act, 'Absence de double comptabilisation', act?'Source déjà comptabilisée : pièce '+act:'');
  return C; }
const bloquants = C => C.filter(c=>!c.ok && c.lvl==='err');

/* Statut d'une source : pièce active (Générée / Validée), anomalie, sans incidence (transfert neutre) ou à comptabiliser */
const pieceDe = num => CP.pieces.find(p=>p.num===num);
function etat(s){ const p=CP.ecr[s.k]&&pieceDe(CP.ecr[s.k]); if(p) return {st:p.st, p:p};
  const b=s.build(); if(!b.lignes.length && !b.anom.length) return {st:'Sans incidence', b:b};
  const E=bloquants(controler(s,b)); return {st:E.length?'Anomalie':'À comptabiliser', b:b, motif:E.map(c=>c.det||c.lib).join(' · ')}; }

/* ══ TRAITEMENTS ══ */
const numPiece = j => { CP.seq[j]=(CP.seq[j]||0)+1; return j+'-'+AN+'-'+String(CP.seq[j]).padStart(4,'0'); };
function generer(s, valider){ if(CP.ecr[s.k]){ log('Rejetée', s.doc+' · double comptabilisation refusée (pièce '+CP.ecr[s.k]+')'); return {ok:false, motif:'Déjà comptabilisée : pièce '+CP.ecr[s.k]}; }
  const b=s.build(), E=bloquants(controler(s,b));
  if(!b.lignes.length && !b.anom.length) return {ok:false, motif:'Sans incidence comptable'};
  if(E.length){ log('Rejetée', s.doc+' · '+E.map(c=>c.det||c.lib).join(' · ')); return {ok:false, motif:E.map(c=>c.det||c.lib).join(' · ')}; }
  const p={num:numPiece(s.jnl), k:s.k, jnl:s.jnl, ty:s.ty, doc:s.doc, tyl:s.tyl, tiers:s.tiers, dep:s.dep, route:s.route, d:s.d, lignes:b.lignes.map(l=>Object.assign({},l)),
    ht:b.ht, tva:b.tva, ttc:b.ttc, st:valider?'Validée':'Générée', u:user(), h:fr(AUJ_ISO)+' '+hm(), uv:valider?user():'', hv:valider?fr(AUJ_ISO)+' '+hm():''};
  CP.pieces.unshift(p); CP.ecr[s.k]=p.num; return {ok:true, p:p}; }
function valider(p){ if(p.st!=='Générée') return false; p.st='Validée'; p.uv=user(); p.hv=fr(AUJ_ISO)+' '+hm(); return true; }
function annuler(p){ if(p.st!=='Générée') return false; p.st='Annulée'; p.ua=user(); if(CP.ecr[p.k]===p.num) delete CP.ecr[p.k]; return true; }
function contrepasser(p){ if(p.st!=='Validée' || p.inv) return {ok:false, motif:'Seule une pièce validée (hors contrepassation) se contrepasse'};
  if(!(AUJ_ISO>CP.p.clos)) return {ok:false, motif:'Aucune période ouverte pour dater la contrepassation'};
  const r={num:numPiece(p.jnl), k:p.k, jnl:p.jnl, ty:p.ty, doc:p.doc, tyl:'Contrepassation de '+p.num, tiers:p.tiers, dep:p.dep, route:p.route, d:AUJ_ISO,
    lignes:p.lignes.map(l=>Object.assign({},l,{d:l.cr, cr:l.d})), ht:-p.ht, tva:-p.tva, ttc:-p.ttc, st:'Validée', u:user(), h:fr(AUJ_ISO)+' '+hm(), uv:user(), hv:fr(AUJ_ISO)+' '+hm(), inv:p.num};
  p.st='Contrepassée'; p.rev=r.num; CP.pieces.unshift(r); if(CP.ecr[p.k]===p.num) delete CP.ecr[p.k]; return {ok:true, p:r}; }

/* ══ VARIATION DE STOCK : stock à une date = stock réel − mouvements postérieurs ; valorisation au CMUP de la fiche ══ */
function calcVariation(du, au, deps){ const veille=new Date(Date.parse(du+'T00:00:00Z')-864e5).toISOString().slice(0,10);
  const J=(X.mvt||[]).map(m=>({d:isoFr(m[0]), dep:m[3], a:m[4], q:+m[5]||0})), G={};
  ARTS().filter(a=>a.q!=null).forEach(a=>{ const sd=DB.stkDep[a.r]||{}; deps.forEach(dep=>{ const dp=depO(dep); if(!dp) return;
    const re=(sd[dep]||{}).re||0, mv=J.filter(m=>m.a===a.r&&m.dep===dep), qd=x=>re-mv.filter(m=>m.d>x).reduce((s,m)=>s+m.q,0), cu=+a.cmup||0;
    const cat=catDe(dp.catStock), k=dep+'|'+(cat?cat.id:''), g=G[k]=G[k]||{dep:dep, cat:cat?cat.id:'', catLib:cat?cat.lib:'Sans catégorie', si:0, sf:0, n:0};
    g.si+=qd(veille)*cu; g.sf+=qd(au)*cu; g.n++; }); });
  return Object.values(G).map(g=>Object.assign(g,{si:rnd(g.si), sf:rnd(g.sf)})).sort((a,b)=>a.dep.localeCompare(b.dep)||a.catLib.localeCompare(b.catLib)); }
W.CPTA = {compte:compte, sources:sources, etat:etat, controler:controler, generer:generer, valider:valider, annuler:annuler, contrepasser:contrepasser,
  buildCommercial:buildCommercial, buildStock:buildStock, buildVariation:buildVariation, calcVariation:calcVariation, cptOk:cptOk};

/* ══ ÉCRANS ══ */
const ST_K = {'À comptabiliser':'w','Anomalie':'d','Générée':'i','Validée':'o','Sans incidence':'n','Annulée':'n','Contrepassée':'n'};
const stB = st => xb(st==='Validée'?'Comptabilisée':st, ST_K[st]||'n');
const sg = n => !n ? '—' : F(n);
const COMPTA_MENU = [['Tableau de bord comptable','/comptabilite/tableau-de-bord'],['Génération des écritures','/comptabilite/generation'],['Écritures comptables','/comptabilite/ecritures'],
  ['Variation de stock','/comptabilite/variation-stock'],['Schémas comptables','/comptabilite/schemas']];
{ const m=NAV.find(n=>n.id==='compta'); if(m) COMPTA_MENU.forEach(e=>{ if(!m.sub.some(s=>s[1]===e[1])) m.sub.push(e); }); }
const lien = s => s.route ? '<a href="#'+esc(s.route)+'" onclick="event.preventDefault();closeModal();go(\''+s.route+'\')">'+esc(s.doc)+'</a>' : esc(s.doc);
const tLignes = L => xtable(['Compte','Libellé','Dépôt','Catégorie','Analytique','Origine du compte','>Débit','>Crédit'],
  L.map(l=>['<b class="mono">'+esc(l.c)+'</b><div class="mini">'+esc(cptLib(l.c))+'</div>',esc(l.lib),esc(l.dep?depNom(l.dep):''),esc(l.cat||''),'<span class="mono">'+esc(l.ana||'')+'</span>','<span class="mini">'+esc(l.src||'')+'</span>',sg(l.d),sg(l.cr)]),
  '<span>Total</span><span style="margin-left:auto"><b>Débit '+F(L.reduce((a,l)=>a+l.d,0))+'</b> · <b>Crédit '+F(L.reduce((a,l)=>a+l.cr,0))+'</b></span>');
const tControles = C => '<div style="display:grid;gap:6px">'+C.map(c=>'<div style="display:flex;gap:8px;align-items:flex-start"><span style="font-weight:700;color:'+(c.ok?'var(--ok)':c.lvl==='warn'?'var(--warn)':'var(--danger)')+'">'
  +(c.ok?'✓':c.lvl==='warn'?'!':'✗')+'</span><span><b>'+esc(c.lib)+'</b>'+(c.det?' <span class="mini">· '+esc(c.det)+'</span>':'')+'</span></div>').join('')+'</div>';

/* — Prévisualisation d'une source / détail d'une pièce — */
xmodal('cpta-prev', k=>{ const s=sources().find(x=>x.k===k); if(!s) return {s:'s', t:'Source introuvable', b:'', f:xpied(0,'closeModal()','Fermer')};
  const e=etat(s), b=e.p?{lignes:e.p.lignes}:s.build(), C=e.p?[]:controler(s,b);
  return {s:'l', t:'Prévisualisation · '+s.doc, b:'<div class="mini" style="margin-bottom:8px">'+esc(s.tyl)+' · '+fr(s.d)+(s.tiers?' · '+esc(s.tiers):'')+(s.dep?' · '+esc(s.dep):'')+' · journal '+esc(s.jnl)+' · '+stB(e.st)
      +(e.p?' · pièce <b>'+e.p.num+'</b>':'')+' · origine '+lien(s)+'</div>'
    +(b.lignes.length?tLignes(b.lignes):xnote('Aucune ligne : '+(e.st==='Sans incidence'?'transfert entre dépôts de même compte de stock, valeur globale inchangée.':'voir les contrôles.'),'i'))
    +(C.length?'<h4 style="margin:14px 0 8px">Contrôles avant validation</h4>'+tControles(C):''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp">'
      +(!e.p&&e.st==='À comptabiliser'&&can('COMPTA_SAISIE')?xbtn('Générer','cptaAgir(\'gen\',[\''+k+'\'])','s')+' '+xbtn('Générer et valider','cptaAgir(\'lot\',[\''+k+'\'])','p'):'')
      +(e.p?xbtn('Voir la pièce '+e.p.num,"modal('cpta-piece','"+e.p.num+"')",'s'):'')+'</div>'}; });
xmodal('cpta-piece', num=>{ const p=pieceDe(num); if(!p) return {s:'s', t:'Pièce introuvable', b:'', f:xpied(0,'closeModal()','Fermer')};
  const g=can('COMPTA_SAISIE'), c=can('COMPTA_CLOTURE');
  return {s:'l', t:'Pièce '+p.num, b:'<div class="mini" style="margin-bottom:8px">'+stB(p.st)+' · journal '+esc(p.jnl)+' · date '+fr(p.d)+' · origine '+lien(p)+' ('+esc(p.tyl)+')'
      +(p.tiers?' · '+esc(p.tiers):'')+'<br>Générée par '+esc(p.u)+' le '+esc(p.h)+(p.uv?' · validée par '+esc(p.uv)+' le '+esc(p.hv):'')
      +(p.rev?' · contrepassée par <a href="#" onclick="event.preventDefault();modal(\'cpta-piece\',\''+p.rev+'\')">'+p.rev+'</a>':'')
      +(p.inv?' · contrepasse <a href="#" onclick="event.preventDefault();modal(\'cpta-piece\',\''+p.inv+'\')">'+p.inv+'</a>':'')+'</div>'
    +tLignes(p.lignes)+(p.st==='Validée'?'<div style="margin-top:10px">'+xnote('Pièce validée : non modifiable. Toute correction passe par une contrepassation.','i')+'</div>':''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp">'
      +(p.st==='Générée'&&g?xbtn('Annuler','cptaPiece(\'annuler\',\''+p.num+'\')','s')+' '+xbtn('Valider','cptaPiece(\'valider\',\''+p.num+'\')','p'):'')
      +(p.st==='Validée'&&!p.inv?(c?xbtn('Contrepasser','cptaPiece(\'contrepasser\',\''+p.num+'\')','s'):'<span class="mini">Contrepassation : droit de clôture comptable requis</span>'):'')+'</div>'}; });

/* — Actions — */
W.cptaAgir = (act, ks) => { if(!can('COMPTA_SAISIE')) return ko('Droit insuffisant','La génération des écritures demande le droit de saisie comptable');
  ks = ks || Object.keys(CP.sel).filter(k=>CP.sel[k]); if(!ks.length) return ko('Aucune sélection','Cochez un ou plusieurs documents');
  const S_=sources(); let ok=0; const rej=[];
  ks.forEach(k=>{ const s=S_.find(x=>x.k===k); if(!s) return; const p=CP.ecr[k]&&pieceDe(CP.ecr[k]);
    if(act==='val'){ if(p&&valider(p)) ok++; else rej.push(s.doc+' : aucune pièce générée à valider'); return; }
    if(act==='lot' && p && p.st==='Générée'){ valider(p); ok++; return; }
    const r=generer(s, act==='lot'); if(r.ok) ok++; else rej.push(s.doc+' : '+r.motif); });
  const lib={gen:'Génération',val:'Validation',lot:'Comptabilisation en lot'}[act];
  log(lib, ok+' pièce(s) traitée(s)'+(rej.length?' · '+rej.length+' rejet(s)':''));
  CP.sel={}; closeModal(); render();
  toast(lib, ok+' pièce(s) '+(act==='gen'?'générée(s)':'comptabilisée(s)')+(rej.length?' · '+rej.length+' rejet(s) : '+rej.slice(0,3).join(' · '):''), rej.length?(ok?'warn':'err'):'ok'); };
W.cptaPiece = (act, num) => { const p=pieceDe(num); if(!p) return;
  if(act==='contrepasser'){ if(!can('COMPTA_CLOTURE')) return ko('Droit insuffisant','La contrepassation demande le droit de clôture comptable');
    const r=contrepasser(p); if(!r.ok) return ko('Contrepassation impossible', r.motif); log('Contrepassation', p.num+' → '+r.p.num+' · '+p.doc); closeModal(); render();
    return toast('Pièce contrepassée', p.num+' → '+r.p.num+' · la source '+p.doc+' peut être comptabilisée à nouveau','ok'); }
  if(!can('COMPTA_SAISIE')) return ko('Droit insuffisant','Droit de saisie comptable requis');
  const ok=act==='valider'?valider(p):annuler(p); if(!ok) return ko('Action impossible','Statut actuel : '+p.st);
  log(act==='valider'?'Validation':'Annulation', p.num+' · '+p.doc); closeModal(); render(); toast(act==='valider'?'Pièce validée':'Pièce annulée', p.num+' · '+p.doc,'ok'); };
W.cptaF = (o,k,v) => { CP[o][k]=v; if(o==='f') CP.sel={}; render(); };
W.cptaSel = (k,on) => { CP.sel[k]=on; render(); };
W.cptaSelTout = on => { CP.sel={}; if(on) lignesGen().filter(x=>['À comptabiliser','Générée'].includes(x.e.st)).forEach(x=>{ CP.sel[x.s.k]=true; }); render(); };

/* — Filtres communs — */
const fld = (l,h) => '<div class="f"><label>'+l+'</label>'+h+'</div>';
const dIn = (o,k) => '<input type="date" value="'+esc(CP[o][k])+'" onchange="cptaF(\''+o+'\',\''+k+'\',this.value)">';
const catsTous = () => CATS().map(c=>[c.lib, c.lib+' ('+c.domaine+')']);
function lignesGen(){ const f=CP.f, q=sansAccent(f.q||'');
  return sources().map(s=>({s:s, e:etat(s)})).filter(({s,e})=>s.d>=f.du && s.d<=f.au && (!f.ty||s.ty===f.ty) && (!f.dep||(s.deps||[s.dep]).includes(f.dep))
    && (!f.cat || (e.p?e.p.lignes:e.b.lignes).some(l=>l.cat===f.cat)) && (!f.st || e.st===f.st) && (!q || sansAccent(s.doc+' '+s.tiers+' '+s.tyl).includes(q)))
    .sort((a,b)=>b.s.d.localeCompare(a.s.d)||a.s.doc.localeCompare(b.s.doc)); }
const montants = x => { const m=x.e.p||x.e.b||{}; return [m.ht,m.tva,m.ttc]; };

xscr('/comptabilite/generation','Génération des écritures comptables',['Comptabilité','Génération des écritures'],'COMPTA_CONSULTATION',()=>{
  const f=CP.f, L=lignesGen(), nSel=Object.keys(CP.sel).filter(k=>CP.sel[k]).length, g=can('COMPTA_SAISIE'), cnt=st=>L.filter(x=>x.e.st===st).length;
  const filtres='<div class="filters" style="flex-wrap:wrap;gap:10px;align-items:flex-end">'
    +fld('Société','<select disabled><option>'+esc(DB.societe||'Société')+'</option></select>')+fld('Exercice','<select disabled><option>'+AN+'</option></select>')
    +fld('Du',dIn('f','du'))+fld('Au',dIn('f','au'))
    +fld('Type d\'opération',xsel([['','Tous'],['Vente','Vente'],['Achat','Achat'],['Stock','Stock'],['Variation','Variation de stock']],f.ty,'cptaF(\'f\',\'ty\',this.value)','160px'))
    +fld('Dépôt',xsel([['','Tous']].concat(DB.depots.map(d=>[d.c,d.n])),f.dep,'cptaF(\'f\',\'dep\',this.value)','170px'))
    +fld('Catégorie comptable',xsel([['','Toutes']].concat(catsTous()),f.cat,'cptaF(\'f\',\'cat\',this.value)','200px'))
    +fld('Statut',xsel([['','Tous'],['À comptabiliser','À comptabiliser'],['Anomalie','Anomalie'],['Générée','Générée'],['Validée','Comptabilisée'],['Sans incidence','Sans incidence']],f.st,'cptaF(\'f\',\'st\',this.value)','170px'))
    +fld('Recherche','<input value="'+esc(f.q)+'" placeholder="N°, tiers…" onchange="cptaF(\'f\',\'q\',this.value)">')+'</div>';
  const rows=L.slice(0,400).map(x=>{ const [ht,tva,ttc]=montants(x), s=x.s, sel=['À comptabiliser','Générée'].includes(x.e.st);
    return [sel&&g?'<input type="checkbox"'+(CP.sel[s.k]?' checked':'')+' onchange="cptaSel(\''+s.k+'\',this.checked)">':'',
      lien(s)+'<div class="mini">'+fr(s.d)+'</div>', esc(s.ty)+'<div class="mini">'+esc(s.tyl)+'</div>', esc(s.tiers||'—'), esc(s.dep||'—'),
      ht!=null?F(ht):'—', tva!=null?F(tva):'—', ttc!=null?F(ttc):'—', stB(x.e.st)+(x.e.p?'<div class="mini"><a href="#" onclick="event.preventDefault();modal(\'cpta-piece\',\''+x.e.p.num+'\')">'+x.e.p.num+'</a></div>':''),
      '<span class="mini" style="color:var(--danger)">'+esc(x.e.motif||'')+'</span>', xbtn('Prévisualiser',"modal('cpta-prev','"+s.k+"')",'s',1)]; });
  return xnote('Ventes, achats et mouvements de stock sont comptabilisés selon les <b>Schémas comptables</b> ('+(CP.p.mode==='permanent'?'inventaire permanent : mouvements de stock comptabilisés, variation périodique non comptabilisée':'inventaire périodique : variation périodique comptabilisée, mouvements de stock non comptabilisés')+'). '
      +'Une source ne peut avoir qu\'une pièce active ; une pièce validée se corrige par contrepassation.','i')
    +'<div style="height:10px"></div>'+filtres
    +'<div class="grid">'+xkpi('À comptabiliser',cnt('À comptabiliser'),'','sur la sélection')+xkpi('Anomalies',cnt('Anomalie'),'','génération bloquée')+xkpi('Générées',cnt('Générée'),'','à valider')+xkpi('Comptabilisées',cnt('Validée'),'','pièces validées')
    +xcard('Documents et mouvements ('+L.length+')',
      (g?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center">'+xbtn('Tout sélectionner','cptaSelTout(true)','s',1)+xbtn('Désélectionner','cptaSelTout(false)','s',1)
        +'<span class="mini">'+nSel+' sélectionné(s)</span><span style="flex:1"></span>'+xbtn('Générer les écritures','cptaAgir(\'gen\')','s')+xbtn('Valider','cptaAgir(\'val\')','s')+xbtn('Comptabiliser en lot','cptaAgir(\'lot\')','p')+'</div>':'')
      +(L.length?xtable(['','N° / date','Type','Client / fournisseur','Dépôt','>HT','>TVA','>TTC','Statut','Motif / anomalie',''],rows):'<div class="mini">Aucun document sur ces critères.</div>'),'c12')
    +xcard('Historique des traitements',CP.h.length?xtable(['Date','Utilisateur','Traitement','Détail'],CP.h.slice(0,30).map(h=>[esc(h.d),esc(h.u),esc(h.act),'<span class="mini">'+esc(h.det)+'</span>'])):'<div class="mini">Aucun traitement.</div>','c12')+'</div>';
},{sub:'Prévisualisation, contrôles, génération, validation et comptabilisation en lot des écritures'});

xscr('/comptabilite/ecritures','Écritures comptables',['Comptabilité','Écritures comptables'],'COMPTA_CONSULTATION',()=>{
  const f=CP.fe, q=sansAccent(f.q||''), L=CP.pieces.filter(p=>p.d>=f.du&&p.d<=f.au&&(!f.jnl||p.jnl===f.jnl)&&(!f.st||p.st===f.st)&&(!q||sansAccent(p.num+' '+p.doc+' '+p.tiers).includes(q)));
  const jn=[...new Set([CP.p.jVte,CP.p.jAch,CP.p.jStk])];
  return '<div class="filters" style="flex-wrap:wrap;gap:10px;align-items:flex-end">'+fld('Du',dIn('fe','du'))+fld('Au',dIn('fe','au'))
      +fld('Journal',xsel([['','Tous']].concat(jn.map(j=>[j,j])),f.jnl,'cptaF(\'fe\',\'jnl\',this.value)','120px'))
      +fld('Statut',xsel([['','Tous'],['Générée','Générée'],['Validée','Comptabilisée'],['Annulée','Annulée'],['Contrepassée','Contrepassée']],f.st,'cptaF(\'fe\',\'st\',this.value)','160px'))
      +fld('Recherche','<input value="'+esc(f.q)+'" placeholder="Pièce, document, tiers…" onchange="cptaF(\'fe\',\'q\',this.value)">')+'</div>'
    +xgrid(xcard('Pièces comptables ('+L.length+')', L.length?xtable(['Pièce','Journal','Date','Document d\'origine','Tiers / dépôt','>Débit','>Crédit','Statut','Traçabilité',''],
      L.slice(0,400).map(p=>{ const D=p.lignes.reduce((a,l)=>a+l.d,0), C=p.lignes.reduce((a,l)=>a+l.cr,0);
        return ['<b class="mono">'+p.num+'</b>',esc(p.jnl),fr(p.d),lien(p)+'<div class="mini">'+esc(p.tyl)+'</div>',esc(p.tiers||p.dep||'—'),F(D),F(C),stB(p.st),
          '<span class="mini">'+esc(p.u)+' · '+esc(p.h)+(p.rev?' · contrepassée par '+p.rev:'')+(p.inv?' · contrepasse '+p.inv:'')+'</span>',xbtn('Détail',"modal('cpta-piece','"+p.num+"')",'s',1)]; }))
      :'<div class="mini">Aucune pièce sur ces critères. Générez des écritures depuis « Génération des écritures ».</div>','c12'));
},{sub:'Journal des pièces générées : consultation, validation, contrepassation et accès au document d\'origine'});

/* — Variation de stock — */
X.cptaVar = X.cptaVar || {du:AN+'-07-01', au:AUJ_ISO, deps:DB.depots.map(d=>d.c), res:null};
W.cvF = (k,v) => { X.cptaVar[k]=v; X.cptaVar.res=null; render(); };
W.cvDep = (c,on) => { const V=X.cptaVar; V.deps=V.deps.filter(x=>x!==c); if(on) V.deps.push(c); V.res=null; render(); };
W.cvCalculer = () => { const V=X.cptaVar; if(!V.deps.length) return ko('Dépôt obligatoire','Sélectionnez au moins un dépôt'); if(V.du>V.au) return ko('Période invalide','La date de début est postérieure à la date de fin');
  V.res=calcVariation(V.du,V.au,V.deps.slice().sort()); render(); };
W.cvEnregistrer = () => { const V=X.cptaVar; if(!V.res) return; const deps=V.deps.slice().sort(), id='VAR-'+V.du+'-'+V.au+'-'+deps.join('+');
  const ex=CP.var.find(v=>v.id===id); if(ex && CP.ecr['VAR|'+id]) return ko('Calcul déjà comptabilisé','Pièce '+CP.ecr['VAR|'+id]+' : contrepassez-la avant de recalculer cette période');
  const run={id:id, du:V.du, au:V.au, deps:deps, lignes:V.res, u:user(), h:fr(AUJ_ISO)+' '+hm(), meth:'CMUP de la fiche article', soc:DB.societe||''};
  if(ex) Object.assign(ex,run); else CP.var.unshift(run); log('Calcul de variation', id+' · '+V.res.length+' groupe(s)'); render();
  toast('Calcul enregistré', id+' · disponible dans « Génération des écritures » (type Variation de stock)','ok'); };
xscr('/comptabilite/variation-stock','Variation de stock',['Comptabilité','Variation de stock'],'COMPTA_CONSULTATION',()=>{
  const V=X.cptaVar, R_=V.res, tot=k=>R_?R_.reduce((a,g)=>a+g[k],0):0;
  return xnote('Stock initial (veille du début) et stock final (fin de période) recalculés depuis le journal des mouvements, valorisés au <b>CMUP de la fiche article</b>, puis regroupés par dépôt et catégorie comptable de stock. '
      +'Variation = stock initial − stock final (baisse du stock = charge). '+(CP.p.mode==='permanent'?'<b>Inventaire permanent</b> : la variation se calcule mais ne se comptabilise pas (déjà constatée par les mouvements).':'<b>Inventaire périodique</b> : le calcul enregistré se comptabilise depuis « Génération des écritures ».'),'i')
    +'<div class="filters" style="flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:10px">'+fld('Société','<select disabled><option>'+esc(DB.societe||'')+'</option></select>')
      +fld('Du','<input type="date" value="'+V.du+'" onchange="cvF(\'du\',this.value)">')+fld('Au','<input type="date" value="'+V.au+'" onchange="cvF(\'au\',this.value)">')
      +fld('Dépôts','<div style="display:flex;gap:12px;flex-wrap:wrap">'+DB.depots.map(d=>xchk(V.deps.includes(d.c),'cvDep(\''+d.c+'\',this.checked)',esc(d.n))).join('')+'</div>')
      +'<div class="f"><label>&nbsp;</label>'+xbtn('Calculer','cvCalculer()','p')+'</div></div>'
    +xgrid((R_?xkpi('Stock initial',F(tot('si')),'Ar',fr(V.du))+xkpi('Stock final',F(tot('sf')),'Ar',fr(V.au))+xkpi('Variation',F(tot('si')-tot('sf')),'Ar','SI − SF')+xkpi('Groupes',R_.length,'','dépôt × catégorie')
      +xcard('Variation par dépôt et catégorie comptable',xtable(['Dépôt','Catégorie','Compte de stock','Compte de variation','>Stock initial','>Stock final','>Variation'],
        R_.map(g=>{ const cs=compte('stock',{dep:g.dep}), cv=compte('var',{dep:g.dep}); return [esc(depNom(g.dep)),esc(g.catLib),(cs.c||'<span style="color:var(--danger)">manquant</span>')+' <span class="mini">'+esc(cs.src||'')+'</span>',(cv.c||'<span style="color:var(--danger)">manquant</span>')+' <span class="mini">'+esc(cv.src||'')+'</span>',F(g.si),F(g.sf),'<b>'+F(g.si-g.sf)+'</b>']; }),
        '<span>Total</span><span style="margin-left:auto"><b>'+F(tot('si')-tot('sf'))+' Ar</b></span>')+'<div style="margin-top:10px">'+xbtn('Enregistrer le calcul','cvEnregistrer()','p')+' <span class="mini">conserve la période, les dépôts, la méthode et les montants</span></div>','c12')
      :xcard('Résultat','<div class="mini">Choisissez la période et les dépôts puis « Calculer ».</div>','c12'))
      +xcard('Calculs enregistrés',CP.var.length?xtable(['Calcul','Période','Dépôts','>Variation','Calculé par','Pièce'],CP.var.map(v=>[esc(v.id),fr(v.du)+' → '+fr(v.au),esc(v.deps.join(', ')),F(v.lignes.reduce((a,g)=>a+g.si-g.sf,0)),esc(v.u)+' · '+esc(v.h),
        CP.ecr['VAR|'+v.id]?'<a href="#" onclick="event.preventDefault();modal(\'cpta-piece\',\''+CP.ecr['VAR|'+v.id]+'\')">'+CP.ecr['VAR|'+v.id]+'</a>':'<span class="mini">non comptabilisé</span>'])):'<div class="mini">Aucun calcul enregistré.</div>','c12'));
},{sub:'Calcul périodique des stocks initial et final et de la variation par dépôt et catégorie comptable'});

/* — Schémas comptables (paramétrage) — */
const droitP = () => can('COMPTA_SAISIE') || (ko('Droit insuffisant','Droit de saisie comptable requis'), false);
W.csP = (k,v) => { if(!droitP()) return render(); CP.p[k]=v; log('Paramétrage', k+' = '+v); render(); };
W.csD = (k,v) => { if(!droitP()) return render(); v=String(v).trim(); if(v && !cptOk(v)) toast('Compte absent du plan', v+' : la génération sera bloquée tant qu\'il n\'existe pas au plan comptable','warn'); CP.p.def[k]=v; log('Paramétrage', 'compte '+k+' = '+(v||'vide')); render(); };
W.csR = (i,k,v) => { if(!droitP()) return render(); const r=CP.p.depCat[i]; if(!r) return; r[k]=String(v).trim(); log('Paramétrage','règle dépôt + catégorie '+r.dep+' · '+k+' = '+r[k]); render(); };
W.csRAjout = () => { if(!droitP()) return; CP.p.depCat.push({dep:DB.depots[0].c, cat:(DB.depots[0].catStock||''), stk:'', var:''}); render(); };
W.csRSuppr = i => { if(!droitP()) return; CP.p.depCat.splice(i,1); render(); };
const DEF_LIB = [['cli','Clients (si le tiers n\'a pas de compte collectif)'],['frn','Fournisseurs (si le tiers n\'a pas de compte collectif)'],['vte','Ventes'],['ach','Achats'],['tvaC','TVA collectée (si le code taxe n\'a pas de compte)'],
  ['tvaD','TVA déductible'],['stk','Stock'],['var','Variation de stock'],['perte','Pertes sur stocks (casse, rebut, destruction)']];
xscr('/comptabilite/schemas','Schémas comptables',['Comptabilité','Schémas comptables'],'COMPTA_CONSULTATION',()=>{
  const P=CP.p, inp=(v,on)=>'<input class="mono" style="width:120px" value="'+esc(v||'')+'" onchange="'+on+'">', ok=c=>c?(cptOk(c)?'<span style="color:var(--ok)">✓ '+esc(cptLib(c))+'</span>':'<span style="color:var(--danger)">absent du plan</span>'):'<span class="mini">—</span>';
  const catsV=CATS().filter(c=>c.domaine!=='Stock'), catsS=CATS().filter(c=>c.domaine==='Stock'), J=((X.cj&&X.cj.rows)||[]).map(j=>[j.code,j.code+' · '+j.nom]);
  return xgrid(xcard('Options de comptabilisation',
      fld('Suivi des stocks',xsel([['permanent','Inventaire permanent (mouvements comptabilisés)'],['periodique','Inventaire périodique (variation en fin de période)']],P.mode,'csP(\'mode\',this.value)','100%'))
      +'<div style="margin-top:10px">'+xchk(P.blbr,'csP(\'blbr\',this.checked)','Comptabiliser les bons de livraison et les réceptions (sinon : factures et avoirs uniquement)')+'</div>'
      +'<div class="mini" style="margin-top:4px">Commandes clients et fournisseurs : jamais comptabilisées.</div>'
      +'<div class="frow fr3" style="margin-top:12px">'+fld('Journal des ventes',xsel(J,P.jVte,'csP(\'jVte\',this.value)','100%'))+fld('Journal des achats',xsel(J,P.jAch,'csP(\'jAch\',this.value)','100%'))
        +fld('Journal des stocks',xsel(J,P.jStk,'csP(\'jStk\',this.value)','100%'))+'</div>'
      +'<div style="margin-top:12px">'+fld('Périodes clôturées jusqu\'au (inclus)','<input type="date" value="'+P.clos+'" onchange="csP(\'clos\',this.value)">')+'</div>','c6')
    +xcard('Comptes par défaut de la société (priorité 3)',xtable(['Usage','Compte','Plan comptable'],DEF_LIB.map(([k,l])=>[esc(l),inp(P.def[k],'csD(\''+k+'\',this.value)'),ok(P.def[k])])),'c6')
    +xcard('Catégories comptables Vente / Achat (priorité 2)',xtable(['Catégorie','Domaine','Compte de vente / d\'achat','Code taxe','Compte de TVA','Plan'],catsV.map(c=>{ const t=TAXES().find(x=>x.id===c.codeTaxe)||{};
        return [esc(c.lib),esc(c.domaine),'<span class="mono">'+esc(c.cptGen||'—')+'</span>',esc(c.codeTaxe||'—'),'<span class="mono">'+esc(c.domaine==='Vente'?(t.cptTaxe||P.def.tvaC+' (défaut)'):P.def.tvaD+' (déductible)')+'</span>',ok(c.cptGen)]; }))
      +'<div style="margin-top:8px">'+xbtn('Modifier les catégories comptables',"go('/comptabilite/categories-comptables')",'s',1)+' <span class="mini">L\'affectation d\'un article (fiche article › Taxe et comptabilité) remplace les comptes de sa catégorie.</span></div>','c12')
    +xcard('Catégories de stock et comptes par dépôt (priorité 1 : dépôt + catégorie)',
      xtable(['Dépôt','Catégorie de stock','Compte de stock','Compte de variation','Plan',''],P.depCat.map((r,i)=>[
        xsel(DB.depots.map(d=>[d.c,d.n]),r.dep,'csR('+i+',\'dep\',this.value)','170px'),xsel(catsS.map(c=>[c.id,c.lib]),r.cat,'csR('+i+',\'cat\',this.value)','190px'),
        inp(r.stk,'csR('+i+',\'stk\',this.value)'),inp(r.var,'csR('+i+',\'var\',this.value)'),ok(r.stk)+' · '+ok(r.var),xbtn('Retirer','csRSuppr('+i+')','s',1)]))
      +'<div style="margin-top:8px">'+xbtn('+ Règle dépôt + catégorie','csRAjout()','s',1)+'</div>'
      +'<h4 style="margin:14px 0 6px">Comptes de stock retenus par dépôt</h4>'+xtable(['Dépôt','Catégorie de stock du dépôt','Compte de stock','Compte de variation'],DB.depots.map(d=>{ const s=compte('stock',{dep:d.c}), v=compte('var',{dep:d.c}), c=catDe(d.catStock);
        return [esc(d.n),esc(c?c.lib:'—'),'<b class="mono">'+esc(s.c||'—')+'</b> <span class="mini">'+esc(s.src||s.err||'')+'</span>','<b class="mono">'+esc(v.c||'—')+'</b> <span class="mini">'+esc(v.src||v.err||'')+'</span>']; })),'c12')
    +xcard('Scénarios de test','<div class="mini" style="margin-bottom:8px">Exécutés sur une copie isolée de la comptabilisation : les pièces réelles ne sont pas modifiées.</div>'+xbtn('Lancer les 10 scénarios','cptaTests()','p')
      +((X.cptaT||[]).length?'<div style="margin-top:10px">'+xtable(['#','Scénario','Résultat','Constat'],X.cptaT.map((t,i)=>[i+1,esc(t.n),xb(t.ok?'Conforme':'Non conforme',t.ok?'o':'d'),'<span class="mini">'+esc(t.d)+'</span>']))+'</div>':''),'c12'));
},{sub:'Comptes par défaut, catégories, règles par dépôt, journaux, options de suivi des stocks et clôture'});

/* — Tableau de bord — */
const barres = (T, fmt) => { const max=Math.max(1,...T.map(t=>Math.abs(t[1]))); return T.length?T.map(t=>'<div style="display:grid;grid-template-columns:170px 1fr 120px;gap:10px;align-items:center;margin:6px 0"><span class="mini">'+esc(t[0])+'</span>'
  +'<div class="bar"><i style="width:'+(Math.abs(t[1])/max*100).toFixed(1)+'%;background:var(--accent)"></i></div><b style="text-align:right">'+(fmt||F)(t[1])+'</b></div>').join(''):'<div class="mini">Aucune donnée.</div>'; };
xscr('/comptabilite/tableau-de-bord','Tableau de bord comptable',['Comptabilité','Tableau de bord comptable'],'COMPTA_CONSULTATION',()=>{
  const f=CP.fd, S_=sources().filter(s=>s.d>=f.du&&s.d<=f.au&&(!f.ty||s.ty===f.ty)).map(s=>({s:s, e:etat(s)}));
  const P_=CP.pieces.filter(p=>p.st==='Validée'&&!p.inv&&p.d>=f.du&&p.d<=f.au&&(!f.ty||p.ty===f.ty)), mt=p=>p.lignes.reduce((a,l)=>a+l.d,0), som=ty=>P_.filter(p=>p.ty===ty).reduce((a,p)=>a+Math.abs(p.ttc||mt(p)),0);
  const grp=fk=>{ const m={}; P_.forEach(p=>p.lignes.forEach(l=>{ const k=fk(p,l); if(k) m[k]=(m[k]||0)+l.d; })); return Object.entries(m).sort((a,b)=>b[1]-a[1]); };
  const MO=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
  return '<div class="filters" style="flex-wrap:wrap;gap:10px;align-items:flex-end">'+fld('Du',dIn('fd','du'))+fld('Au',dIn('fd','au'))
      +fld('Type d\'opération',xsel([['','Tous'],['Vente','Vente'],['Achat','Achat'],['Stock','Stock'],['Variation','Variation de stock']],f.ty,'cptaF(\'fd\',\'ty\',this.value)','170px'))+'</div>'
    +xgrid(xkpi('En attente',S_.filter(x=>['À comptabiliser','Générée'].includes(x.e.st)).length,'','documents à comptabiliser')+xkpi('Comptabilisés',S_.filter(x=>x.e.st==='Validée').length,'','documents')
      +xkpi('Anomalies',S_.filter(x=>x.e.st==='Anomalie').length,'','génération bloquée')+xkpi('Pièces validées',P_.length,'','sur la période')
      +xkpi('Ventes comptabilisées',F(som('Vente')),'Ar','TTC')+xkpi('Achats comptabilisés',F(som('Achat')),'Ar','TTC')+xkpi('Mouvements de stock',F(som('Stock')),'Ar','valeur comptabilisée')
      +xkpi('Variation de stock',F(P_.filter(p=>p.ty==='Variation').reduce((a,p)=>a+(p.ht||0),0)),'Ar','comptabilisée')
      +xcard('Montants comptabilisés par période (débits)',barres(grp(p=>MO[+p.d.slice(5,7)-1]+' '+p.d.slice(0,4))),'c6')
      +xcard('Par type d\'opération',barres(grp(p=>p.ty)),'c6')
      +xcard('Par dépôt',barres(grp((p,l)=>l.dep?depNom(l.dep):'')),'c6')
      +xcard('Par catégorie comptable',barres(grp((p,l)=>l.cat||'')),'c6')
      +xcard('Statut des documents de la période',barres(['À comptabiliser','Anomalie','Générée','Validée','Sans incidence'].map(st=>[st==='Validée'?'Comptabilisée':st,S_.filter(x=>x.e.st===st).length]),String),'c12'));
},{sub:'Suivi de la comptabilisation des ventes, achats, mouvements et variation de stock', acts:()=>xbtn('Génération des écritures',"go('/comptabilite/generation')",'p')});

/* — Lien inverse : document commercial → pièce comptable — */
{ const r0=W.render; W.render = function(){ const r=r0.apply(this, arguments);
    try{ const n=S.route.startsWith('/document/')?decodeURIComponent(S.route.slice(10)):null, pg=document.getElementById('pg');
      if(n && pg){ const hist=CP.pieces.filter(p=>p.doc===n);
        if(hist.length) pg.insertAdjacentHTML('afterbegin','<div class="note note-i" style="margin-bottom:10px"><div>Comptabilisation : '
          +hist.map(p=>'<a href="#" onclick="event.preventDefault();modal(\'cpta-piece\',\''+p.num+'\')">'+p.num+'</a> ('+(p.st==='Validée'?'comptabilisée':p.st.toLowerCase())+')').join(' · ')+'</div></div>'); } }catch(e){ console.error(e); }
    return r; }; }

/* ══ SCÉNARIOS DE TEST (copie isolée de X.cpta et des affectations articles, restaurées ensuite) ══ */
W.cptaTests = () => { const sauve=JSON.stringify(CP), art2='ART-01230', EX=typeof ART_EXT!=='undefined'?ART_EXT:null, exAvant=EX&&EX[art2], ccAvant=exAvant&&exAvant.categoriesComptables, T=[];
  const t=(n,f)=>{ try{ const r=f(); T.push({n:n, ok:!!r[0], d:r[1]}); }catch(e){ T.push({n:n, ok:false, d:'Erreur : '+e.message}); } };
  const bal=L=>L.reduce((a,l)=>a+l.d,0)===L.reduce((a,l)=>a+l.cr,0), cp=(L,c)=>L.filter(l=>l.c===c), src=(k,ty,b)=>({k:k, ty:ty, jnl:'OD', doc:k, tyl:ty, d:AUJ_ISO, tiers:'', dep:'', build:b});
  try{
    CP.ecr={}; CP.pieces=[]; CP.seq={}; const P=CP.p;
    if(EX){ EX[art2]=exAvant||{}; EX[art2].categoriesComptables=(ccAvant||[]).concat([{type:'Vente',categorie:'Vente grossiste',cptGen:'70800000'},{type:'Achat',categorie:'Achat local',cptGen:'60400000'}]); }
    const fv={n:'FV-TEST-1', ty:'FV', d:'14/08/'+AN, tc:'CLI-000142', t:'BOUTIQUE TANA CENTRE', dep:'DEP-VENTE', catCpt:'Vente grossiste', lignes:[{a:'ART-00412',q:2,pu:100000},{a:art2,q:10,pu:2000}]};
    const fa={n:'FA-TEST-1', ty:'FA', d:'14/08/'+AN, tc:'FRN-000021', t:'GRANDS MOULINS DAKAR', dep:'DEP-RESERVE', catCpt:'Achat local', lignes:[{a:'ART-00412',q:5,pu:90000},{a:art2,q:100,pu:1500}]};
    t('Facture de vente ventilée sur plusieurs comptes (catégorie et affectation article)', ()=>{ const b=buildCommercial(fv,true), V=b.lignes.filter(l=>l.cr&&/^7/.test(l.c)), c=cp(b.lignes,'411000')[0]||{};
      return [V.length>=2 && bal(b.lignes) && c.d>0, V.map(l=>l.c+' '+F(l.cr)).join(' · ')+' · client 411000 D '+F(c.d||0)+' · équilibrée']; });
    t('Facture d\'achat ventilée sur plusieurs comptes', ()=>{ const b=buildCommercial(fa,false), A=b.lignes.filter(l=>l.d&&/^6/.test(l.c)), tv=cp(b.lignes,P.def.tvaD)[0]||{};
      return [A.length>=2 && bal(b.lignes) && (cp(b.lignes,'401000')[0]||{}).cr>0 && tv.d>0, A.map(l=>l.c+' '+F(l.d)).join(' · ')+' · TVA déductible '+F(tv.d||0)]; });
    t('Avoir client et avoir fournisseur : écritures inverses', ()=>{ const a=buildCommercial(Object.assign({},fv,{n:'AV-T',ty:'AV',sens:-1}),true), r=buildCommercial(Object.assign({},fa,{n:'BRF-T',ty:'BRF',sens:-1,avoir:true}),false);
      const c1=cp(a.lignes,'411000')[0]||{}, f1=cp(r.lignes,'401000')[0]||{};
      return [c1.cr>0 && !c1.d && f1.d>0 && !f1.cr && bal(a.lignes) && bal(r.lignes), 'Avoir client : 411000 au crédit '+F(c1.cr||0)+' · avoir fournisseur : 401000 au débit '+F(f1.d||0)]; });
    t('Entrée et sortie de stock', ()=>{ const e=buildStock([{art:'ART-00412',dep:'DEP-VENTE',q:10,cu:96500}]), s=buildStock([{art:'ART-00412',dep:'DEP-VENTE',q:-4}]);
      const se=cp(e.lignes,'370000')[0]||{}, ss=cp(s.lignes,'370000')[0]||{}; return [se.d===965000 && ss.cr===4*(+artDe('ART-00412').cmup) && bal(e.lignes) && bal(s.lignes), 'Entrée : 370000 D '+F(se.d||0)+' / 603700 C · sortie au CMUP : 370000 C '+F(ss.cr||0)+' / 603700 D']; });
    t('Transfert entre deux dépôts (valeur globale conservée)', ()=>{ const a=buildStock([{art:'ART-00412',dep:'DEP-RESERVE',q:-3,cu:96500},{art:'ART-00412',dep:'DEP-IVATO',q:3,cu:96500}],{transfert:true}),
      b=buildStock([{art:'ART-00412',dep:'DEP-RESERVE',q:-3,cu:96500},{art:'ART-00412',dep:'DEP-VENTE',q:3,cu:96500}],{transfert:true});
      return [bal(a.lignes) && (cp(a.lignes,'371000')[0]||{}).d===289500 && (cp(a.lignes,'370000')[0]||{}).cr===289500 && !b.lignes.length,
        'Réserve → Ivato (comptes distincts) : 371000 D / 370000 C '+F(289500)+' · Réserve → Magasin (même compte) : aucune écriture']; });
    t('Ajustement positif, négatif et casse', ()=>{ const p=buildStock([{art:'ART-00920',dep:'DEP-VENTE',q:2}]), n=buildStock([{art:'ART-00920',dep:'DEP-VENTE',q:-3}]), c=buildStock([{art:'ART-00920',dep:'DEP-VENTE',q:-1}],{perte:true});
      return [(cp(p.lignes,'603700')[0]||{}).cr>0 && (cp(n.lignes,'603700')[0]||{}).d>0 && (cp(c.lignes,P.def.perte)[0]||{}).d>0, 'Boni : 603700 au crédit · mali : 603700 au débit · casse : '+P.def.perte+' au débit']; });
    t('Variation de stock par dépôt et catégorie', ()=>{ const R_=calcVariation(AN+'-08-01',AUJ_ISO,['DEP-RESERVE','DEP-VENTE']), mode=P.mode; P.mode='periodique';
      const b=buildVariation({id:'T', du:AN+'-08-01', au:AUJ_ISO, deps:['DEP-RESERVE','DEP-VENTE'], lignes:R_}); P.mode=mode; const bp=buildVariation({lignes:R_});
      return [R_.length===2 && bal(b.lignes) && !b.anom.length && bp.anom.length, R_.map(x=>depNom(x.dep)+' · '+x.catLib+' : SI '+F(x.si)+' / SF '+F(x.sf)+' / variation '+F(x.si-x.sf)).join(' · ')+' · bloquée en inventaire permanent']; });
    t('Absence de compte comptable paramétré → génération bloquée', ()=>{ const v=P.def.perte; P.def.perte=''; const r=generer(src('T8','Stock',()=>buildStock([{art:'ART-00412',dep:'DEP-VENTE',q:-1}],{perte:true})),false); P.def.perte=v;
      return [!r.ok && /pertes/i.test(r.motif), r.motif]; });
    t('Tentative de double comptabilisation', ()=>{ const s=src('T9','Vente',()=>buildCommercial(fv,true)), a=generer(s,true), b=generer(s,true);
      return [a.ok && !b.ok && /déjà/i.test(b.motif), 'Première : '+(a.ok?a.p.num:a.motif)+' · seconde : '+b.motif]; });
    t('Annulation et contrepassation', ()=>{ const s=src('T10','Vente',()=>buildCommercial(fv,true)), g=generer(s,false), an=annuler(g.p), g2=generer(s,true), c=contrepasser(g2.p), g3=generer(s,true);
      const inv=c.ok && c.p.lignes.every((l,i)=>l.d===g2.p.lignes[i].cr && l.cr===g2.p.lignes[i].d);
      return [an && g.p.st==='Annulée' && inv && g2.p.st==='Contrepassée' && g3.ok, 'Générée puis annulée ('+g.p.num+') · validée '+g2.p.num+' contrepassée par '+(c.ok?c.p.num:'—')+' (lignes inversées) · source recomptabilisée '+(g3.ok?g3.p.num:'non')]; });
  } finally {
    const o=JSON.parse(sauve); Object.keys(CP).forEach(k=>delete CP[k]); Object.assign(CP,o);
    if(EX){ if(!exAvant) delete EX[art2]; else if(ccAvant) exAvant.categoriesComptables=ccAvant; else delete exAvant.categoriesComptables; }
  }
  X.cptaT=T; render(); const n=T.filter(x=>x.ok).length; toast('Scénarios de test', n+' / '+T.length+' conformes', n===T.length?'ok':'warn'); };

/* ── Données de démonstration : pièces jusqu'au 05/08 comptabilisées (sans anomalie), pour un historique réaliste ── */
if(!CP.pieces.length){ const n0=CP.h.length; sources().filter(s=>s.d<=AN+'-08-05' && s.ty!=='Variation').forEach(s=>generer(s,true)); CP.h.splice(0, CP.h.length-n0);
  if(CP.pieces.length) CP.h.unshift({d:'05/08/'+AN+' 18:00', u:'Mamy Rasolo', act:'Comptabilisation en lot', det:CP.pieces.length+' pièce(s) de démonstration'}); }
})();
