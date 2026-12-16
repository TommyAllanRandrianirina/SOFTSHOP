/* ══════════════════════════════════════════════════════════════════
   VENTES — ACTIONS DES LISTES DE DOCUMENTS (rendues fonctionnelles)
   • ⇄ Transformer (ligne ou sélection) : Devis → Commande / BL / Facture, Commande → BL / Facture,
     BL → Facture. Lignes réelles de la pièce, quantité restante, transformation partielle (DOC-10) :
     la pièce créée est un brouillon lié à l'origine ; l'origine passe en « Partiellement transformé »
     (reliquat, repère ◐ dans les listes) ou « Transformé ».
   • 🖨 Imprimer / duplicata : document imprimable (fenêtre d'impression du navigateur).
   • ⋯ Autres actions : consulter, dupliquer, transformer, pièces liées, pièce jointe, envoyer,
     duplicata, archiver, annuler (refusé si une pièce aval existe, AMB-07).
   • € Régler en masse : règlement limité aux factures sélectionnées.
   • Reliquats retirés : visibles dans les listes par le statut et le repère ◐.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, A = W.DV_API; if(!A) return;

/* ── Reliquats retirés ── */
delete SCR['/ventes/reliquats'];
{ const v = NAV.find(n=>n.id==='ventes'); if(v) v.sub = v.sub.filter(s=>s[1]!=='/ventes/reliquats'); }

const CIBLES = {DV:['BCV','BLV','FV'], BCV:['BLV','FV'], BLV:['FV'], FV:['FRV','AV'], FRV:[], AV:[],
  DA:['BC'], BC:['BRC','FA'], BRC:['FA'], FA:['BRF'], BRF:[]};   /* achats : même cycle que les ventes */
const LIB = {DV:'Devis', BCV:'Commande client', BLV:'Bon de livraison', FV:'Facture', FRV:'Facture de retour', AV:'Facture d\'avoir',
  DA:'Demande d\'achat', BC:'Bon de commande', BRC:'Réception', FA:'Facture d\'achat', BRF:'Bon de retour'},
  FEM = {BCV:1, FV:1, FRV:1, AV:1, DA:1, BRC:1, FA:1};
const docDe = n => DB.docs.concat(DB.achats).find(d=>d.n===n);
const vente = d => d && LIB[d.ty];   /* pièce gérée par ces actions : vente ou achat */
const prochainNo = (ty, achat) => achat && W.DA_API ? W.DA_API.prochainNo(ty) : A.prochainNo(ty);
/* Lignes d'une pièce : saisies (pièces créées dans la maquette), détaillées (FV-2026-000142) ou de démonstration */
function lignesDe(d){
  if(Array.isArray(d.lignes)) return d.lignes.map(   /* certaines commandes de démonstration portent un nombre de lignes : lignes de démonstration */l=>({a:l.a, q:l.q, pu:l.pu, rem:+l.rem||0, cond:l.cond||null, puUA:!!l.puUA}));   /* conditionnement repris : P.U. de l'unité d'achat */
  if(d.n==='FV-2026-000142') return LIGNES.filter(l=>l.a).map(l=>({a:l.a, q:l.q, pu:l.pu, rem:parseFloat(String(l.rem).replace(',','.'))||0}));
  return lignesDemo(d).map(l=>({a:l.a, q:l.q, pu:l.pu, rem:0}));
}
/* Reliquat des demandes, devis et commandes (DV_API.RELIQ : DA, BC, DV, BCV) : à chaque transformation, la « Qté » de la ligne
   devient le reste non transformé et la quantité initiale est gardée en « Quantité origine » (l.qo) ; le restant se calcule sur la quantité origine */
const reliquat = d => (A.RELIQ||[]).includes(d.ty) && Array.isArray(d.lignes);
const lignesOrig = d => { const L=lignesDe(d); if(reliquat(d) && d.trq) L.forEach((l,i)=>{ const x=d.lignes[i]; if(x && x.qo!=null) l.q=x.qo; }); return L; };
function majReste(d){ if(!reliquat(d)) return; const t=d.trq||[];
  d.lignes.forEach((l,i)=>{ if(l.qo==null){ l.qo=l.q; l.kq=l.q ? (l.nb!=null?+l.nb:l.q)/l.q : 1; }   /* kq : Nombre par unité de Qté (conditionnement) */
    l.q=Math.max(0, l.qo-(t[i]||0)); if(l.nb!=null) l.nb=l.q*(l.kq||1); });
  if(estAchat(d)) W.DA_API.calc(d); else A.recalc(d); }
/* 1re transformation : la quantité origine est la quantité saisie (une copie de la commande ne garde pas celle de l'original) */
const fixerOrigine = d => { if(reliquat(d) && !d.trq) d.lignes.forEach(l=>{ delete l.qo; }); };
const restants = d => { const L=lignesOrig(d), t=d.trq||[]; return L.map((l,i)=>Object.assign({}, l, {deja:t[i]||0, reste:Math.max(0,l.q-(t[i]||0))})); };
const transformable = d => !!vente(d) && (CIBLES[d.ty]||[]).length>0 && (d.e===2 || d.e===3 || ((d.ty==='FV'||d.ty==='FA')&&d.e===6)) && restants(d).some(l=>l.reste>0);

/* Création de la pièce cible (brouillon) à partir de lignes [{a,q,pu,rem}] */
function creer(src, ty, lignes, date){
  const achat=estAchat(src), n=prochainNo(ty, achat);
  const doc={n:n, ty:ty, tyl:LIB[ty], sens:(ty==='FRV'||ty==='AV'||ty==='BRF')?-1:1, d:date||'14/08/2026', ec:'', t:src.t, tc:src.tc, dep:src.dep||(achat?'DEP-ACHAT':'DEP-VENTE'), ref:src.ref||'', site:src.site||'Analakely',
    cr:'R. Andria', e:1, el:'Brouillon', rel:0, rr:0, saisie:true, dev:src.dev||'', cours:1, gr:src.gr,   /* devise reprise de l'origine */ catCpt:src.catCpt, remG:src.remG||0, source:src.n, origine:'Transformé de '+src.n,
    lignes:lignes.map(l=>({a:l.a, q:l.q, nb:l.cond ? l.q/l.cond.qte : l.q, cond:l.cond||null, puUA:!!l.puUA, pu:l.pu, rem:l.rem, manuel:true, remManuel:true, srcTxt:'Repris de '+src.n,
      qref:(A.QREF_K||{})[src.ty] && src.ty!==ty ? l.qref : undefined}))};   /* quantité (origine) de la ligne de la pièce antérieure : commandée, livrée ou facturée */
  A.coursALaDate(doc, ()=>{});   /* cours de la devise à la date de la pièce créée ; prix repris de l'origine, en devise */
  /* Prix unitaire facultatif sur la demande d'achat : ligne sans prix → prix d'achat proposé (prix de la fiche article, modifiable) */
  if(achat && ty!=='DA') doc.lignes.forEach(l=>{ if(!(l.pu>0)){ l.pu=W.DA_API.prixLigne(doc, l.a, null); l.manuel=false; l.srcTxt='Sans prix sur '+src.n+' : prix d\'achat de la fiche article'; } });
  if(achat){ if(doc.catCpt==null) doc.catCpt=''; if(ty==='BRF') doc.motif='Non conforme à la commande'; W.DA_API.calc(doc); DB.achats.unshift(doc); }
  else { A.recalc(doc); DB.docs.unshift(doc); }
  src.liens=(src.liens||[]).concat(n);
  return doc;
}
/* Demande d'achat sans fournisseur (fournisseur facultatif) : choisi à la transformation */
const sansFrn = d => estAchat(d) && !d.tc;
const champFrn = () => '<div class="f"><label>Fournisseur du document créé <span class="req">*</span></label><select data-k="trf"><option value="">— Choisir un fournisseur —</option>'
  +W.DA_API.FRNS().map(f=>'<option value="'+esc(f.c)+'">'+esc(f.c+' · '+f.n)+'</option>').join('')+'</select>'
  +'<span class="hint">La demande d\'achat n\'a pas de fournisseur : il est obligatoire sur le bon de commande</span></div>';
function majOrigine(src){ const reste=restants(src).reduce((s,l)=>s+l.reste,0);
  if(reste<=0){ src.e=4; src.el='Transformé'; src.rel=0; } else { src.e=3; src.el='Partiellement transformé'; src.rel=1; } }

/* ── ⇄ Transformer ── */
MODALS['transformer'] = n => {
  const d=n?docDe(n):null;
  if(!d){ /* transformation de la sélection */
    const sel=[...S.sel].map(docDe).filter(Boolean), ok=sel.filter(transformable);
    const cibles=[...new Set(ok.flatMap(x=>CIBLES[x.ty]))];
    return {s:'m', t:'Transformer la sélection ('+sel.length+')', b:
      (ok.length ? fld('Type de document cible','',{sel:cibles.map(c=>LIB[c]+' ('+c+')'),req:1,k:'trc'})
        +'<div class="tw" style="margin-top:12px"><table><thead><tr><th>Pièce</th><th>Client</th><th>État</th><th>Transformable</th></tr></thead><tbody>'
        +sel.map(x=>'<tr><td class="mono">'+esc(x.n)+'</td><td>'+esc(x.t||'—')+'</td><td>'+badge(x.e,x.el)+'</td><td>'+(transformable(x)?'Oui : '+CIBLES[x.ty].join(', '):'<span class="mini">Non (état ou type)</span>')+'</td></tr>').join('')
        +'</tbody></table></div><div class="mini" style="margin-top:8px">Les lignes restantes de chaque pièce sont transformées en totalité.</div>'
       : '<div class="note note-w"><div>Aucune pièce sélectionnée n\'est transformable : seules les pièces validées ou partiellement transformées (devis, commandes, BL) le sont.</div></div>'),
      f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'+(ok.length?'<button class="b b-p" onclick="docTransformerSel()">Transformer</button>':'')+'</div>'};
  }
  const cibles=CIBLES[d.ty]||[], R=restants(d);
  if(!transformable(d)) return {s:'s', t:'Transformer '+d.n, b:'<div class="note note-w"><div>'
      +(d.ty==='FV'?'Une facture ne se transforme pas : la correction passe par une facture de retour.'
        :d.e===1?'Validez d\'abord la pièce (brouillon).':'Plus aucune quantité restante à transformer.')+'</div></div>',
    f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'};
  return {s:'l', t:'Transformer '+d.n+(d.t?' · '+esc(d.t):''), b:
    '<div class="frow fr2">'+fld('Type de document cible','',{sel:cibles.map(c=>LIB[c]+' ('+c+')'),req:1,k:'trc'})
    +fld('Date du document cible','14/08/2026',{req:1,k:'trd'})+'</div>'
    +(sansFrn(d) ? champFrn() : '')
    +(W.LIEUX ? LIEUX.champsModal(d) : '')   /* site, dépôt (uniques) et emplacements de la pièce créée */
    +'<div class="ch" style="margin-top:6px"><h3>Lignes à transformer</h3><span class="mini">décochez ou réduisez une quantité pour une transformation partielle (DOC-10) : le reste devient le reliquat</span></div>'
    +'<div class="tw"><table><thead><tr><th style="width:34px"><input type="checkbox" checked aria-label="Toutes les lignes" onchange="toutCocher(this)"></th><th>Article</th>'
    +'<th class="r">Qté du document</th><th class="r">Déjà transformée</th><th class="r">Restante</th><th class="r">À transformer</th>'+'</tr></thead><tbody>'
    +R.map((l,i)=>'<tr data-i="'+i+'"><td><input type="checkbox"'+(l.reste>0?' checked':' disabled')+' aria-label="'+esc(l.a)+'"></td><td class="mono">'+esc(l.a)+'<br><span style="font-family:var(--sans)">'+esc(artDe(l.a).d)+'</span></td>'
      +'<td class="n">'+FQ(l.q)+'</td><td class="n" style="color:var(--ink-3)">'+FQ(l.deja)+'</td><td class="n"><b>'+FQ(l.reste)+'</b></td>'
      +'<td class="n"><input class="num" value="'+FQ(l.reste)+'" data-max="'+l.reste+'" aria-label="Quantité à transformer" style="width:80px;height:28px;text-align:right"'+(l.reste>0?'':' disabled')+'></td>'+(W.LIEUX?LIEUX.celluleModal(d,l.a,i):'')+'</tr>').join('')
    +'</tbody></table></div>'
    +'<label class="perm" style="margin-top:12px"><input type="checkbox" id="tr-ouvrir" checked> <span>Ouvrir le document créé</span></label>',
    f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp"><button class="b b-p" onclick="docTransformer(\''+d.n+'\')">Transformer</button></div>'};
};
const cibleChoisie = () => { const s=document.querySelector('#overlay [data-k="trc"]'); const m=/\((\w+)\)\s*$/.exec(s?s.value:''); return m?m[1]:''; };
W.docTransformer = n => {
  if(!valider('transformer')) return;
  const d=docDe(n), ty=cibleChoisie(), R=restants(d), r=mb(), date=(r.querySelector('[data-k="trd"]')||{}).value;
  if(VALIDITE.refus(date)) return;   /* antidatage : Paramétrage › Validité */
  if(d.etatAvantTransformation==null){ d.etatAvantTransformation=d.e; d.elAvantTransformation=d.el; }
  const LX = W.LIEUX ? LIEUX.lireModal() : null;   /* site, dépôt et emplacements choisis */
  if(LX && !LX.dep) return toast('Dépôt requis','Choisissez le dépôt de la pièce créée','err');
  const fc = sansFrn(d) ? (r.querySelector('[data-k="trf"]')||{}).value : '', frn = fc ? W.DA_API.FRNS().find(f=>f.c===fc) : null;
  if(sansFrn(d) && !frn) return toast('Fournisseur requis','Choisissez le fournisseur du '+LIB[ty].toLowerCase(),'err');
  /* Répartition par emplacements : pièce qui mouvemente le stock (BL, facture, réception) et dépôt structuré */
  const rep = LX && LX.structure && W.LIEUX.gere({ty:ty});
  const pris=[], idx=[];
  for(const tr of r.querySelectorAll('tbody tr[data-i]')){ const i=+tr.dataset.i, c=tr.querySelector('input[type=checkbox]'), q=NUM(tr.querySelector('input.num').value);
    if(!(c && c.checked && q>0)) continue;
    const emps = rep ? LX.emps(i, q) : null;
    if(typeof emps==='string') return toast('Répartition des emplacements', emps, 'err');
    pris.push({a:R[i].a, q:q, pu:R[i].pu, rem:R[i].rem, cond:R[i].cond, puUA:R[i].puUA, qref:R[i].q, emps:emps}); idx.push(i); }
  fixerOrigine(d); d.trq=d.trq||R.map(()=>0); pris.forEach((p,j)=>{ d.trq[idx[j]]=(d.trq[idx[j]]||0)+p.q; });
  const cree=creer(d, ty, pris, date); majOrigine(d); majReste(d);
  if(frn){ cree.tc=frn.c; cree.t=frn.n; }
  if(LX){ cree.site=LX.site; cree.dep=LX.dep; cree.lignes.forEach((l,j)=>{ if(pris[j].emps) W.LIEUX.fixer(l, pris[j].emps); }); }
  const ouvrir=(document.getElementById('tr-ouvrir')||{}).checked;
  closeModal(); if(ouvrir) go('/document/'+cree.n); else render();
  toast(LIB[ty]+(FEM[ty]?' créée':' créé')+' en brouillon', cree.n+' · '+d.n+' : '+d.el.toLowerCase()+(d.e===3?' (reliquat conservé)':''),'ok');
};
W.docTransformerSel = () => {
  const ty=cibleChoisie(), sel=[...S.sel].map(docDe).filter(x=>transformable(x) && CIBLES[x.ty].includes(ty));
  if(!sel.length) return toast('Aucune pièce','Aucune pièce sélectionnée ne se transforme en '+LIB[ty],'err');
  const sf=sel.filter(sansFrn); if(sf.length) return toast('Fournisseur requis', sf.map(x=>x.n).join(', ')+' : sans fournisseur. Transformez-la depuis sa ligne pour choisir le fournisseur','err');
  const crees=sel.map(d=>{ if(d.etatAvantTransformation==null){d.etatAvantTransformation=d.e;d.elAvantTransformation=d.el;} const R=restants(d); fixerOrigine(d); d.trq=R.map(l=>l.deja+l.reste); const c=creer(d, ty, R.filter(l=>l.reste>0).map(l=>({a:l.a,q:l.reste,pu:l.pu,rem:l.rem,cond:l.cond,puUA:l.puUA,qref:l.q}))); majOrigine(d); majReste(d); return c.n; });
  S.sel=new Set(); closeModal(); render();
  toast(crees.length+' '+LIB[ty].toLowerCase()+(FEM[ty]?'(s) créée(s)':'(s) créé(s)')+' en brouillon', crees.join(', '),'ok');
};

/* ── 🖨 Impression (et duplicata) ── */
W.imprimerDoc = (n, dup) => {
  const d=docDe(n)||DB.achats.find(x=>x.n===n); if(!d) return;
  /* pièce en devise : lignes et totaux dans la devise de la pièce, contre-valeur en Ar */
  const dv = !!(d.dev && d.lignes), L=lignesDe(d), sy = dv ? d.dev : 'Ar';
  /* colonnes de quantités comme à l'écran (DV_API) : « Quantité origine » et quantité reprise de la pièce antérieure ;
     pièce de démonstration partiellement transformée : Qté = reste, quantité origine = quantité de la ligne */
  const X_ = Array.isArray(d.lignes) ? d.lignes : null, t = d.trq || [], QO = A.QORIG.includes(d.ty), rk = A.qRefK(d);
  if(A.RELIQ.includes(d.ty) && !X_ && d.trq) L.forEach((l,i)=>{ l.qo=l.q; l.q=Math.max(0, l.q-(t[i]||0)); });
  const qoImp = (l,i) => X_ ? A.qOrig(d, X_[i]) : (l.qo!=null ? l.qo : l.q), refImp = i => X_ && X_[i].qref!=null ? X_[i].qref : null;
  const fm = v => dv ? (v||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}) : Math.round(v||0).toLocaleString('fr-FR');
  const ht = dv ? d.htD : d.ht, ttc = dv ? d.ttcD : d.ttc, tva = dv ? d.tvaD : (d.lignes ? d.tva : d.ttc-d.ht);
  const h='<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>'+esc(d.n)+'</title><style>'
    +'body{font-family:Arial,sans-serif;margin:32px;color:#1f2937}h1{margin:0;font-size:22px}table{width:100%;border-collapse:collapse;margin-top:18px}'
    +'th,td{border-bottom:1px solid #d1d5db;padding:6px 8px;text-align:left;font-size:13px}th{background:#f3f4f6}.r{text-align:right}'
    +'.tete{display:flex;justify-content:space-between;align-items:flex-start}.tot{margin-left:auto;width:300px;margin-top:14px}.tot div{display:flex;justify-content:space-between;padding:3px 0}'
    +'.dup{position:fixed;top:40%;left:15%;font-size:90px;color:rgba(220,38,38,.15);transform:rotate(-25deg)}</style></head><body>'
    +(dup?'<div class="dup">DUPLICATA</div>':'')
    +'<div class="tete"><div><b>SOFTMARKET SARL</b><br>Analakely, Antananarivo</div>'
    +'<div style="text-align:right"><h1>'+esc(d.tyl||'')+'</h1><b>'+esc(d.n)+'</b><br>Date : '+esc(d.d)+(d.liv?'<br>Livraison : '+esc(d.liv):'')+'</div></div>'
    +'<p><b>'+(estAchat(d)?'Fournisseur':'Client')+' :</b> '+esc(d.t||'—')+(d.tc?' ('+esc(d.tc)+')':'')+'</p>'
    +'<table><thead><tr><th>Article</th><th>Désignation</th><th class="r">Qté</th>'+(QO?'<th class="r">Quantité origine</th>':'')+(rk?'<th class="r">'+A.QREF_LIB[rk]+'</th>':'')+'<th class="r">P.U. HT</th><th class="r">Remise</th><th class="r">Total HT</th></tr></thead><tbody>'
    +L.map((l,i)=>'<tr><td>'+esc(l.a)+'</td><td>'+esc(artDe(l.a).d)+'</td><td class="r">'+FQ(l.q)+'</td>'+(QO?'<td class="r">'+FQ(qoImp(l,i))+'</td>':'')+(rk?'<td class="r">'+(refImp(i)==null?'—':FQ(refImp(i)))+'</td>':'')+'<td class="r">'+fm(l.pu)+'</td><td class="r">'+(l.rem?String(l.rem).replace('.',',')+' %':'—')+'</td><td class="r">'+fm((l.puUA&&l.cond ? l.q/l.cond.qte : l.q)*l.pu*(1-l.rem/100))+'</td></tr>').join('')
    +'</tbody></table><div class="tot"><div><span>Total HT</span><b>'+fm(ht)+' '+sy+'</b></div><div><span>Taxes</span><b>'+fm(tva)+' '+sy+'</b></div>'
    +'<div style="border-top:1px solid #1f2937;font-size:16px"><span>Total TTC</span><b>'+fm(ttc)+' '+sy+'</b></div>'
    +(dv?'<div style="font-size:12px;color:#6b7280"><span>Contre-valeur (cours '+FQ(d.cours)+')</span><b>'+Math.round(d.ttc).toLocaleString('fr-FR')+' Ar</b></div>':'')+'</div>'
    +'<p style="margin-top:30px;font-size:11px;color:#6b7280">Document généré par SoftShop · '+(dup?'réimpression (DOC-13)':'original')+'</p>'
    +'<script>window.onload=function(){window.print();}<\/script></body></html>';
  const w=window.open('', '_blank'); if(!w){ toast('Impression bloquée','Autorisez les fenêtres surgissantes pour imprimer','err'); return; }
  w.document.write(h); w.document.close();
  toast(dup?'Duplicata':'Impression', d.n+' · aperçu ouvert dans un nouvel onglet','ok');
};

/* ── ⋯ Autres actions ── */
MODALS['actions-doc'] = n => { const d=docDe(n); if(!d) return {s:'s',t:'Actions',b:'',f:''};
  const it=(lib,fn,dis)=>'<button class="lsti" '+(dis?'disabled style="opacity:.45;border:0;border-bottom:1px solid var(--line)" title="'+esc(dis)+'"':'style="border:0;border-bottom:1px solid var(--line)" onclick="'+fn+'"')+'>'+lib+'</button>';
  const a="docAct('"+d.n+"','";
  return {s:'s', t:'Actions — '+d.n, b:
    it('Consulter le document', a+"ouvrir')")+it('Dupliquer', a+"dupliquer')")
    +it('Transformer', a+"transformer')", transformable(d)?'':'Pièce non transformable dans cet état')
    +it('Voir les pièces liées', a+"liees')")+it('Ajouter une pièce jointe', a+"pj')")
    +it('Envoyer par courriel', a+"envoyer')")+it('Imprimer un duplicata', a+"duplicata')")
    +it(d.e===8?'Désarchiver':'Archiver', a+"archiver')")
    +it(d.saisie&&d.e===1?'Supprimer le brouillon':'Annuler le document', a+"annuler')", d.e===7?'Déjà annulé':''),
    f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; };
W.docAct = (n, act) => {
  const d=docDe(n); if(!d) return; closeModal();
  if(act==='ouvrir') return go('/document/'+n);
  if(act==='transformer') return modal('transformer', n);
  if(act==='envoyer') return modal('envoyer', n);
  if(act==='duplicata') return imprimerDoc(n, true);
  if(act==='liees') return modal('docs-liees', n);
  if(act==='pj') return modal('doc-pj', n);
  if(act==='dupliquer'){ const c=creer(d, d.ty, lignesDe(d)); c.origine='Copie de '+d.n; c.source=''; d.liens=(d.liens||[]).filter(x=>x!==c.n);
    go('/document/'+c.n); return toast('Pièce dupliquée', c.n+' · brouillon, copie de '+d.n,'ok'); }
  if(act==='archiver'){ if(d.e===8){ d.e=d.eAv||2; d.el=d.elAv||'Validé'; } else { d.eAv=d.e; d.elAv=d.el; d.e=8; d.el='Archivé'; } render();
    return toast(d.e===8?'Pièce archivée':'Pièce désarchivée', n,'ok'); }
  if(act==='annuler') return modal('annuler-doc', n);
};
MODALS['docs-liees'] = n => { const d=docDe(n), amont=d.source?[docDe(d.source)].filter(Boolean):[], aval=(d.liens||[]).map(docDe).filter(Boolean);
  const ligne=x=>'<tr><td class="mono"><a style="cursor:pointer;color:var(--accent)" onclick="closeModal();go(\'/document/'+x.n+'\')">'+esc(x.n)+'</a></td><td>'+esc(x.tyl)+'</td><td>'+badge(x.e,x.el)+'</td><td class="n">'+F(x.ttc)+'</td></tr>';
  return {s:'m', t:'Pièces liées — '+n, b:
    '<div class="ch"><h3>En amont</h3></div>'+(amont.length?'<div class="tw"><table><tbody>'+amont.map(ligne).join('')+'</tbody></table></div>':'<div class="mini">Aucune pièce d\'origine</div>')
    +'<div class="ch" style="margin-top:12px"><h3>En aval</h3></div>'+(aval.length?'<div class="tw"><table><tbody>'+aval.map(ligne).join('')+'</tbody></table></div>':'<div class="mini">Aucune pièce créée à partir de celle-ci</div>'),
    f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; };
MODALS['doc-pj'] = n => { const d=docDe(n);
  return {s:'s', t:'Pièces jointes — '+n, b:(d.pj&&d.pj.length?'<ul>'+d.pj.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<div class="mini">Aucune pièce jointe</div>')
    +'<div style="margin-top:10px"><input type="file" multiple onchange="docPj(\''+n+'\',this)"></div>',
    f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; };
W.docPj = (n, el) => { const d=docDe(n), noms=[...el.files].map(f=>f.name); d.pj=(d.pj||[]).concat(noms); renderOverlay(); toast('Pièce jointe ajoutée', noms.join(', '),'ok'); };
MODALS['annuler-doc'] = n => { const d=n?docDe(n):null;
  if(d && d.saisie && d.e===1) return {s:'s', t:'Supprimer le brouillon '+n, b:'<div class="note note-w"><div>Le brouillon est supprimé définitivement.</div></div>',
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-d" onclick="closeModal();'+(estAchat(d)?'achatSuppr':'docvSuppr')+'(\''+n+'\')">Supprimer</button></div>'};
  const aval=d?(d.liens||[]).map(docDe).filter(x=>x && x.e!==7):[];
  return {s:'s', t:'Annuler le document '+(n||''), b:
    '<div class="note note-w"><div>L\'annulation contre-passe les mouvements de stock et les règlements. Elle est inscrite au journal d\'audit.</div></div>'
    +fld('Motif','',{sel:['Erreur de saisie','Annulation par le client','Erreur de prix'],req:1})
    +(aval.length?'<div class="note note-d" style="margin-top:12px"><div><b>AMB-07</b> — annulation refusée : pièce aval '+aval.map(x=>x.n).join(', ')+'. La correction doit passer par une facture de retour.</div></div>':''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-d"'+(aval.length||!d?' disabled':' onclick="docAnnuler(\''+n+'\')"')+'>Annuler le document</button></div>'}; };
W.docAnnuler = n => { const d=docDe(n); d.e=7; d.el='Annulé'; d.rr=0; d.rel=0;
  if(d.source){ const s=docDe(d.source); if(s && s.trq){ const R=lignesDe(d); lignesDe(s).forEach((l,i)=>{ const r=R.find(x=>x.a===l.a); if(r) s.trq[i]=Math.max(0,(s.trq[i]||0)-r.q); });
    s.liens=(s.liens||[]).filter(x=>x!==n); majOrigine(s); majReste(s); if(s.trq.every(x=>!x)){ s.e=s.etatAvantTransformation==null?2:s.etatAvantTransformation; s.el=s.elAvantTransformation||'Validé'; s.rel=0; delete s.etatAvantTransformation; delete s.elAvantTransformation; } } }
  closeModal(); render(); toast('Document annulé', n+(d.source?' · quantités rendues à '+d.source:''),'ok'); };

/* ── € Régler en masse : uniquement les factures sélectionnées ── */
{ const o=MODAL_INIT['reglement']; MODAL_INIT['reglement'] = arg => {
    const sel=!arg && S.sel && S.sel.size ? [...S.sel].map(docDe).filter(d=>d && d.rr>0) : [];
    o(sel.length ? sel[0].n : arg);
    if(sel.length){ const ns=new Set(sel.filter(d=>d.tc===sel[0].tc).map(d=>d.n)); S.rg.docs.forEach(x=>x.on=ns.has(x.n)); imputerReglement(); }
  }; }
})();
