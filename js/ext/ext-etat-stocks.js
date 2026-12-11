/* ══════════════════════════════════════════════════════════════════
   ÉTAT DE STOCK (Stocks › Situation du stock › État de stock, sous « Stock disponible »)
   Fenêtre de critères (état au, site, dépôt, plage d'articles, n° de lot, valeur, regroupement) puis état imprimable.
   Données de la maquette, lues à chaque édition (aucune copie) :
   - articles stockés : ARTS() (a.q !== null) ; dépôts et sites : DB.depots ;
   - stock réel actuel : DB.stkDep[article][dépôt].re ;
   - mouvements : journal X.mvt [date « JJ/MM HH:MM », nature, document, dépôt, article, quantité signée, utilisateur],
     alimenté par les documents de stock, transferts, inventaires, livraisons, WMS et lots ;
   - lots : registre X.lots.q['lot|dépôt'] et ses mouvements X.lots.mv (ext-lots.js), fiche lot X.w.lot[lot].art.
   Stock à une date = stock réel actuel − mouvements postérieurs à cette date ; stock initial = stock à date − entrées + sorties.
   Valorisation : CMUP de la fiche article, dernier prix d'achat ou prix de vente.
   ══════════════════════════════════════════════════════════════════ */
const ETS_METH = {ART:'Valorisation de l\'article',CMUP:'CMUP (coût moyen unitaire pondéré)',DPA:'Dernier prix d\'achat',PV:'Prix de vente'};
const ETS_TYPE = {stock:'Stock à date',mvt:'Liste des documents de stock',jnl:'Grand livre de stock',jrn:'Journal des stocks'};
/* Grand livre de stock : calculs fournis par ext-journal-stocks.js (window.JST) ; Journal des stocks : liste chronologique des mouvements (etsJrn) ;
   états sur une période = mouvement, grand livre et journal */
const etsPer = p => p.type==='mvt'||p.type==='jnl'||p.type==='jrn';
const etsJn = p => p.type==='jnl'||p.type==='jrn';
const etsJ = () => window.JST || null;
const etsIso = s => String(s||'').split('/').reverse().join('-');
const etsFr = s => String(s||'').split('-').reverse().join('/');
const etsArts = () => ARTS().filter(a=>a.q!==null).sort((x,y)=>x.r.localeCompare(y.r));
const etsDepO = c => DB.depots.find(d=>d.c===c);
const etsSiteDe = c => (etsDepO(c)||{}).site||'';
const etsSites = () => window.SITES ? SITES.autorises() : [...new Set(DB.depots.map(d=>d.site).filter(Boolean))];
const etsSiteNom = s => s;
const etsDepNom = c => (etsDepO(c)||{n:c}).n;
const etsArtNom = r => artDe(r).d;
/* DPA : dernier prix d'achat de la fiche article (a.paTTC, mis à jour à chaque facture d'achat — même source que la
   réévaluation du stock), à défaut le prix d'achat saisi sur la fiche (a.pa) */
/* ART : mode de valorisation prédéfini sur la fiche de chaque article (a.valo : CMUP, DPA ou PV ; CMUP si la fiche n'en porte pas) ;
   CMUP, DPA ou PV : mode imposé à tous les articles de l'état */
const etsMethArt = a => { const m=String(a.valo||'').toUpperCase(); return m!=='ART'&&ETS_METH[m]?m:'CMUP'; };
const etsPu = (r,meth) => { const a=artDe(r); if(meth==='ART') meth=etsMethArt(a); return meth==='PV'?(a.pv||0):meth==='DPA'?(a.paTTC>0?+a.paTTC:(a.pa||0)):(a.cmup||0); };
window.etsPu = etsPu; window.etsMethArt = etsMethArt;
/* « JJ/MM HH:MM » ou « JJ/MM/AAAA … » → AAAA-MM-JJ (année de la maquette quand elle est absente) */
const etsDateMv = s => { const m=/^(\d{2})\/(\d{2})(?:\/(\d{4}))?/.exec(String(s||'')); return m?(m[3]||etsIso(aujourdhui).slice(0,4))+'-'+m[2]+'-'+m[1]:''; };
/* Journal des mouvements de quantité sur un dépôt connu (les réévaluations, à quantité nulle, sont écartées) */
const etsJournal = () => (X.mvt||[]).filter(m=>+m[5]&&etsDepO(m[3])).map(m=>({h:m[0],d:etsDateMv(m[0]),nat:m[1],doc:m[2],m:m[3],a:m[4],q:+m[5],u:m[6]||''})).filter(m=>m.d);
const etsLotsMv = () => ((X.lots&&X.lots.mv)||[]).filter(l=>+l.q).map(l=>({d:etsDateMv(l.d),lot:l.lot,m:l.dep,q:+l.q,doc:l.doc,a:l.art,h:l.d}));
/* N° de lot d'un mouvement du journal : mouvement de lot de même document, article, dépôt, quantité et heure */
const etsLotDe = (m,LV) => { const x=LV.find(l=>l.doc===m.doc&&l.a===m.a&&l.m===m.m&&l.q===m.q&&l.h===m.h); return x?x.lot:''; };
const etsOpt = (l,v) => l.map(o=>'<option value="'+esc(o[0])+'"'+(o[0]===v?' selected':'')+'>'+esc(o[1])+'</option>').join('');
/* ── Filtre à sélection multiple (liste déroulante à cases à cocher), partagé par les fenêtres d'états ──
   Valeur lue comme un select : champ caché [data-k=k], valeurs jointes par « | » ('' = tous). Une valeur seule garde l'ancienne forme.
   etsMulti(k, [[valeur, libellé]…], valeur, onchange (code), libellé « tous », désactivé) ; etsMultiSet(k, …) la reconstruit. */
const etsIn = (v,sel) => !sel || String(sel).split('|').indexOf(String(v))>=0;
const etsSelLib = (sel,opts) => !sel ? '' : String(sel).split('|').map(v=>{ const o=(opts||[]).find(x=>x[0]===v); return o?o[1].trim():v; }).join(', ');
const etsMsTxt = (L,tous,opts) => !L.length ? tous : L.length===1 ? (opts.find(o=>o[0]===L[0])||[0,L[0]])[1].trim() : L.length+' sélectionnés';
const etsMulti = (k,opts,val,on,tous,dis) => { const S=val?String(val).split('|'):[], T=tous||'Tous';
  return '<span data-msw="'+k+'"><details class="ets-ms'+(dis?' dis':'')+'"'+(dis?' data-dis="1"':'')+'><summary>'+esc(etsMsTxt(S,T,opts))+'</summary><div class="ets-ms-l">'
    +'<label class="perm"><input type="checkbox" data-ms-tous'+(S.length?'':' checked')+' onchange="etsMsCh(this)"> <span><b>'+esc(T)+'</b></span></label>'
    +opts.map(o=>'<label class="perm"><input type="checkbox" value="'+esc(o[0])+'"'+(S.indexOf(o[0])>=0?' checked':'')+' onchange="etsMsCh(this)"> <span>'+esc(o[1].trim())+'</span></label>').join('')
    +'</div></details><input type="hidden" data-k="'+k+'" value="'+esc(S.join('|'))+'" data-tous="'+esc(T)+'" data-on="'+esc(on||'')+'"></span>'; };
window.etsMultiSet = (k,opts,val,on,tous,dis) => { const w=document.querySelector('#overlay [data-msw="'+k+'"]'); if(w) w.outerHTML=etsMulti(k,opts,val,on,tous,dis); };
window.etsMsCh = el => { const w=el.closest('[data-msw]'), h=w.querySelector('input[type=hidden]'), cs=[...w.querySelectorAll('.ets-ms-l input[value]')];
  if(el.hasAttribute('data-ms-tous')){ cs.forEach(c=>c.checked=false); el.checked=true; } else w.querySelector('[data-ms-tous]').checked=!cs.some(c=>c.checked);
  const L=cs.filter(c=>c.checked).map(c=>c.value); h.value=L.join('|');
  w.querySelector('summary').textContent=etsMsTxt(L,h.dataset.tous,cs.map(c=>[c.value,c.parentNode.textContent]));
  if(h.dataset.on) new Function(h.dataset.on)(); };
/* une seule liste ouverte à la fois ; clic ailleurs = fermeture ; liste désactivée = pas d'ouverture */
document.addEventListener('click',e=>{ document.querySelectorAll('details.ets-ms[open]').forEach(d=>{ if(!d.contains(e.target)) d.open=false; }); });
document.addEventListener('toggle',e=>{ const d=e.target; if(d.classList&&d.classList.contains('ets-ms')&&d.open&&d.dataset.dis) d.open=false; },true);
/* Icônes de l'état : trait 1.8, grille 24, rendues dans une boîte fixe 18 px pour tomber sur la même verticale */
const ETS_ICO = {
  doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  print:'<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7"/>',
  down:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  pdf:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  replay:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>'
};
const etsIco = n => '<span class="ets-ico"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ETS_ICO[n]+'</svg></span>';
const etsTab = (n,t,f) => '<button type="button" class="ets-tab" onclick="'+f+'">'+etsBi(n,t)+'</button>';
const etsBi = (n,t) => '<span class="ets-bi">'+etsIco(n)+'<span>'+t+'</span></span>';
(function(){ if(document.getElementById('ets-css')) return; const s=document.createElement('style'); s.id='ets-css';
  s.textContent='.ets-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 18px}'
   +'.ets-bi{display:inline-flex;align-items:center;gap:6px;line-height:1}'
   +'td.ets-lc,th.ets-lc{width:36px;padding-right:0;text-align:center;vertical-align:middle}'
   +'td.ets-lc .ets-ico{display:flex;margin:0 auto;color:var(--primary,#1e3a8a)}'
   +'#overlay .mod:has(.ets-prev){width:min(1100px,94vw);max-width:94vw}'
   +'.ets-fm{display:grid;grid-template-columns:140px minmax(0,1fr);gap:12px 14px;align-items:center;min-width:0}.ets-fm>div{min-width:0}'
   +'*:has(>.ets-fm){overflow-x:hidden}'
   +'.ets-fm select,.ets-fm input[type=date]{width:100%;max-width:100%;min-width:0;height:34px;box-sizing:border-box;padding:0 10px;text-overflow:ellipsis}'
   +'.ets-fm input[type=checkbox],.ets-fm input[type=radio]{width:16px;height:16px;margin:0;flex:0 0 16px}'
   +'.ets-fm .perm{display:flex;align-items:center;gap:8px;margin:0;padding:0;min-height:0}'
   +'.ets-ms{position:relative;width:100%}.ets-ms>summary{list-style:none;height:34px;box-sizing:border-box;padding:0 30px 0 10px;border:1px solid var(--line,#cfd5dc);border-radius:8px;background:#fff;display:flex;align-items:center;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
   +'.ets-ms>summary::-webkit-details-marker{display:none}.ets-ms>summary::after{content:"";position:absolute;right:12px;top:13px;width:7px;height:7px;border-right:1.6px solid #555;border-bottom:1.6px solid #555;transform:rotate(45deg)}'
   +'.ets-ms.dis>summary{background:var(--neutral-100,#f3f4f6);color:#9ca3af;cursor:default}'
   +'.ets-ms-l{position:absolute;z-index:30;left:0;right:0;top:36px;max-height:240px;overflow:auto;background:#fff;border:1px solid var(--line,#cfd5dc);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.12);padding:8px 10px;display:flex;flex-direction:column;gap:7px}'
   +'.ets-sc{max-height:50vh;overflow:auto}.ets-fo{display:contents}.ets-prev{-webkit-print-color-adjust:exact;print-color-adjust:exact}'
   +'.ets-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line,#dfe3e8);margin:0 0 14px}'
   +'.ets-tab{display:inline-flex;align-items:center;padding:8px 14px;border:0;border-bottom:2px solid transparent;background:none;color:inherit;font:inherit;font-weight:500;cursor:pointer}'
   +'.ets-tab:hover{color:var(--primary,#1e3a8a);border-bottom-color:var(--primary,#1e3a8a)}'
   +'.ets-cds{display:flex;gap:16px;flex-wrap:wrap;padding:14px;margin:0 0 14px;background:#eef1f3}'
   +'.ets-cd{flex:1 1 180px;min-width:180px;min-height:62px;padding:10px 16px;background:#fff;color:#1f2937;border:1px solid #dfe3e8;border-left:5px solid #3b82c4;border-radius:3px;box-shadow:0 1px 3px rgba(0,0,0,.15);font-size:13px;line-height:1.6}'
   +'.ets-cd.b2{border-left-color:#4caf50}.ets-cd.b3{border-left-color:#f0ad4e}'
   +'.ets-tbl{width:100%;border-collapse:collapse;font-size:13px;background:#fff;color:#1f2937}'
   +'.ets-tbl th,.ets-tbl td{padding:5px 10px;border:1px solid #dfe3e8;white-space:nowrap}'
   +'.ets-tbl th{text-align:center;font-weight:700;background:#f5f6f8;position:sticky;top:0;white-space:normal;vertical-align:bottom}'
   +'.ets-tbl td.r{text-align:right}.ets-tbl tbody tr:nth-child(even) td{background:#fafbfc}'
   +'.ets-tbl tr.ets-g1 td{background:#d6e2f0;font-weight:600}.ets-tbl tr.ets-g2 td{background:#eaf0f7;font-weight:600}'
   +'.ets-tbl tr.ets-t td{background:#f1f3f6;font-weight:700}.ets-tbl tr.ets-tg td{background:#d6e2f0}'
   +'@media print{body.ets-imp *{visibility:hidden!important}body.ets-imp #overlay,body.ets-imp #overlay *{visibility:visible!important}'
   +'body.ets-imp #overlay{position:absolute;left:0;top:0;width:100%;background:none}'
   +'body.ets-imp #overlay .mod{position:static;width:100%;max-width:none;max-height:none;overflow:visible;box-shadow:none}'
   +'body.ets-imp .ets-sc{max-height:none;overflow:visible}body.ets-imp .ets-tb,body.ets-imp .ets-fo{display:none!important}'
   +'body.ets-imp table.ets-saut tbody.ets-ga~tbody.ets-ga{break-before:page;page-break-before:always}body.ets-imp tbody.ets-ga tr{break-inside:avoid}}';
  document.head.appendChild(s); })();
/* de / a vides = tous les articles (la liste d'articles peut s'enrichir après le chargement du module) */
X.etStk = {p:{type:'stock',du:etsIso(aujourdhui).slice(0,4)+'-01-01',date:etsIso(aujourdhui),site:'',mag:'',de:'',a:'',lot:false,val:false,grp:'aucun',zero:true,sortie:'ecran',meth:'ART',fam:'',st:'',saut:true},res:null,hist:[]};
const etsArtOk = (r,p) => (!p.de||r>=p.de)&&(!p.a||r<=p.a);
const etsDepOk = (c,p) => etsIn(etsSiteDe(c),p.site)&&etsIn(c,p.mag)&&(!window.SITES||SITES.okDep(c));
const etsSom = l => l.reduce((s,x)=>s+x.q,0);
/* Lignes « stock à date » : une ligne par (dépôt, article), ou par (dépôt, article, lot) avec le n° de lot ;
   la part sans lot (article non géré par lot, écart avec le registre) reste sur une ligne « — » */
const etsItems = p => { const J=etsJournal(), LV=p.lot?etsLotsMv():[], LQ=(X.lots&&X.lots.q)||{}, LM=(X.w&&X.w.lot)||{}, out=[];
  etsArts().forEach(a=>{ if(!etsArtOk(a.r,p)) return; const sd=DB.stkDep[a.r]||{}, pu=etsPu(a.r,p.meth);
    DB.depots.forEach(dp=>{ if(!etsDepOk(dp.c,p)) return;
      const mv=J.filter(m=>m.a===a.r&&m.m===dp.c); if(!sd[dp.c]&&!mv.length) return;
      const av=mv.filter(m=>m.d<=p.date), q=((sd[dp.c]||{}).re||0)-etsSom(mv.filter(m=>m.d>p.date)),
        ent=etsSom(av.filter(m=>m.q>0)), sor=-etsSom(av.filter(m=>m.q<0));
      const ln=(lot,qq,e,s)=>({s:dp.site,m:dp.c,a:a.r,lib:a.d,lot:lot,ini:qq-e+s,ent:e,sor:s,q:qq,v:qq*pu});
      if(!p.lot) return out.push(ln('',q,ent,sor));
      let rq=q, re=ent, rs=sor;
      Object.keys(LQ).filter(k=>{ const i=k.lastIndexOf('|'); return k.slice(i+1)===dp.c&&(LM[k.slice(0,i)]||{}).art===a.r; }).forEach(k=>{ const lot=k.slice(0,k.lastIndexOf('|')),
          lm=LV.filter(l=>l.lot===lot&&l.m===dp.c), lav=lm.filter(l=>l.d<=p.date), lq=(LQ[k]||0)-etsSom(lm.filter(l=>l.d>p.date)),
          le=etsSom(lav.filter(l=>l.q>0)), ls=-etsSom(lav.filter(l=>l.q<0));
        if(!lq&&!le&&!ls) return; out.push(ln(lot,lq,le,ls)); rq-=lq; re-=le; rs-=ls; });
      if(rq||re||rs) out.push(ln('',rq,re,rs)); }); });
  return out.filter(i=>!p.zero||i.q!==0).sort((x,y)=>x.s.localeCompare(y.s)||x.a.localeCompare(y.a)||x.m.localeCompare(y.m)||(x.lot||'~').localeCompare(y.lot||'~')); };
const etsQ2 = n => n?n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
/* Colonnes de valeur, libellées avec la méthode choisie. Stock à date : valeur toujours affichée ; prix unitaire si « Avec valeur ».
   Liste des documents de stock : valeur du document si « Avec valeur ». */
const etsML = p => ({ART:'Valorisation de l\'article',CMUP:'CMUP',DPA:'Dernier prix d\'achat',PV:'Prix de vente'})[p.meth]||p.meth;
/* Liste des documents : valeur du document seulement (pas de prix unitaire), si « Avec valeur » */
const etsVH = p => p.type==='mvt' ? ['>Montant du stock ('+etsML(p)+')'] : (p.val?['>Prix unitaire ('+etsML(p)+')']:[]).concat(p.val||p.type==='stock'?['>Valeur ('+etsML(p)+')']:[]);
const etsVN = p => etsVH(p).length;
const etsCols = p => p.type==='mvt'?['Date','Type de document','Document','Statut','Site','Dépôt','Tiers / collaborateur','Motif'].concat(etsVH(p)):p.type==='jrn'?['Date','N° pièce','Type de mouvement','Article','>Entrée','>Sortie']:['Site','Dépôt','Article','Libellé'].concat(p.lot?['N° de lot']:[],['>Stock initial','>Quantité entrée','>Quantité sortie','>Quantité en stock'],etsVH(p));
const etsNum = p => p.type==='mvt'?[]:p.type==='jrn'?['ent','sor']:['ini','ent','sor','q'];
/* (ancien) État « Mouvement de stock », devenu « Liste des documents de stock » : documents de stock (Stocks › Documents de stock) — entrées et sorties
   (X.sd.docs, ext-stock-docs.js) et transferts (X.tr : sortie du dépôt de départ, entrée au dépôt d'arrivée, quantité reçue
   si connue). Statut ramené à Brouillon / Validé / Annulé pour le filtre ; le libellé détaillé du transfert est affiché. */
/* Type de document (Liste des documents de stock) : famille (stock, vente, achat) ou, pour le stock, le détail entrée / sortie / transfert */
const ETS_CAT = {S:'Documents de stock', V:'Documents de vente', A:'Documents d\'achat'};
const ETS_DOCT = [[ETS_CAT.S,ETS_CAT.S+' (tous)'],['Entrée','  · Entrée'],['Sortie','  · Sortie'],['Transfert','  · Transfert'],[ETS_CAT.V,ETS_CAT.V],[ETS_CAT.A,ETS_CAT.A]], ETS_DST = ['Brouillon','Validé','Annulé'];
const etsFamOpt = x => Array.isArray(x) ? x : [x,x];
/* options du filtre « type » selon l'état : familles de mouvement (journal) ou types de document (liste des documents) */
const etsFamDe = t => (t==='jnl'||t==='jrn' ? (etsJ()?etsJ().FAM:[]) : t==='mvt' ? ETS_DOCT : []).map(etsFamOpt);
/* Pièce de vente ou d'achat d'un mouvement du journal X.mvt : pièce connue, sinon nature (Vente / Réception) ou préfixe du n° */
const ETS_PRE = {FV:'Facture',BLV:'Bon de livraison',BCV:'Commande client',FR:'Facture de retour',AV:'Avoir',TK:'Ticket',BRC:'Réception',BRF:'Retour fournisseur',FA:'Facture d\'achat'};
const etsCatMv = m => { const v=(DB.docs||[]).find(x=>x.n===m.doc), a=!v&&(DB.achats||[]).find(x=>x.n===m.doc), pre=ETS_PRE[String(m.doc).split('-')[0]];
  if(v || m.nat==='Vente' || /^(FV|BLV|BCV|FR|AV|TK)-/.test(m.doc)) return {cat:ETS_CAT.V, td:pre||(v&&v.tyl)||m.nat};
  if(a || m.nat==='Réception' || /^(BRC|BRF|FA)-/.test(m.doc)) return {cat:ETS_CAT.A, td:pre||(a&&a.tyl)||m.nat};
  return null; };
const etsTrSt = t => t.wf==='annule' ? ['Annulé','Annulé'] : t.st===0 ? ['Brouillon',({attente:'En attente de validation',valide:'Validé · à expédier',rejete:'Rejeté'})[t.wf]||'Préparation']
  : ['Validé',['','Expédié','En cours de transfert','Reçu'][t.st]||'Validé'];
/* État « Liste des documents de stock » : UNE ligne par document et par dépôt (un transfert donne la ligne du dépôt de départ
   et celle du dépôt d'arrivée) : nombre de lignes d'articles, quantités entrées et sorties, valeur selon la méthode choisie. */
const etsTiersPiece = n => { const x=(DB.docs||[]).find(d=>d.n===n)||(DB.achats||[]).find(d=>d.n===n); return x ? (x.t||x.f||'') : ''; };
const etsDocs = p => { const out={}, sd=(X.sd&&X.sd.docs)||{};
  const ok = (td,stG,d,dep,cat) => (!p.fam||etsIn(td,p.fam)||etsIn(cat||ETS_CAT.S,p.fam))&&etsIn(stG,p.st)&&d>=p.du&&d<=p.date&&etsDepOk(dep,p);
  const ln = (td,doc,d,dep,r,q,st,motif,tiers) => { const k=doc+'|'+dep, pu=etsPu(r,p.meth);
    const o=out[k]=out[k]||{s:etsSiteDe(dep),m:dep,a:'',c:doc,d:d,tdoc:td,st:st,dc:motif||'',ti:tiers||'',arts:{},nl:0,ent:0,sor:0,v:0};
    o.arts[r]=1; o.nl=Object.keys(o.arts).length; if(q>0) o.ent+=q; else o.sor-=q; o.v+=Math.abs(q)*pu; };   /* valeur du document : toujours positive */
  [['entrees','Entrée',1],['sorties','Sortie',-1]].forEach(([k,td,sg])=>(sd[k]||[]).forEach(d=>{ const dt=String(d.date||'').slice(0,10);
    if(ok(td,d.st,dt,d.dep)) (d.lignes||[]).forEach(l=>ln(td,d.n,dt,d.dep,l.r,sg*(+l.q||0),d.st,d.motif,d.collab)); }));
  (X.tr||[]).forEach(t=>{ const dt=etsIso(t.date||''), s=etsTrSt(t);
    (t.l||[]).forEach(l=>{ if(ok('Transfert',s[0],dt,t.de)) ln('Transfert',t.n,dt,t.de,l.r,-(+l.q||0),s[1],t.motif,'Vers '+t.vers);
      if(ok('Transfert',s[0],dt,t.vers)) ln('Transfert',t.n,dt,t.vers,l.r,+(l.rc!=null?l.rc:l.q)||0,s[1],t.motif,'De '+t.de); }); });
  /* Pièces de vente et d'achat : leurs mouvements de stock passés (journal X.mvt), donc validés ; motif = nature du mouvement */
  etsJournal().forEach(m=>{ const c=etsCatMv(m); if(c && ok(c.td,'Validé',m.d,m.m,c.cat)) ln(c.td,m.doc,m.d,m.m,m.a,m.q,'Validé',m.nat,etsTiersPiece(m.doc)); });
  return Object.values(out).sort((x,y)=>x.s.localeCompare(y.s)||x.d.localeCompare(y.d)||String(x.c).localeCompare(String(y.c))||String(x.m).localeCompare(String(y.m))); };
/* État « Journal des stocks » : UNE ligne par mouvement de quantité (date, n° de pièce, type de mouvement, article, entrée, sortie),
   mêmes filtres que le grand livre (période, site, dépôt, plage d'articles, type de mouvement) */
const etsJrn = p => etsJournal().filter(m=>m.d>=p.du&&m.d<=p.date&&etsArtOk(m.a,p)&&etsDepOk(m.m,p)&&etsIn(m.nat,p.fam))
  .sort((x,y)=>x.d.localeCompare(y.d)||String(x.h).localeCompare(String(y.h))||String(x.doc).localeCompare(String(y.doc)))
  .map(m=>({s:etsSiteDe(m.m),m:m.m,d:m.d,c:m.doc,nat:m.nat,a:m.a,lib:etsArtNom(m.a),ent:m.q>0?m.q:0,sor:m.q<0?-m.q:0}));
const etsLignes = p => p.type==='jnl'?(etsJ()?etsJ().lignes(p):[]):p.type==='jrn'?etsJrn(p):p.type==='mvt'?etsDocs(p):etsItems(p);
const etsTd = c => c.map(x=>'<td class="r">'+x+'</td>').join('');
const etsHeure = h => (/\d{2}:\d{2}/.exec(h)||[''])[0];
const etsLigneM = (i,p) => '<tr>'+[etsFr(i.d),i.tdoc,i.c,i.st,i.s,i.m+' · '+etsDepNom(i.m),i.ti||'—',i.dc||'—'].map(x=>'<td>'+esc(x)+'</td>').join('')
  +etsTd([F(Math.round(i.v))])+'</tr>';
const etsLigneJ = (i,p) => '<tr>'+[etsFr(i.d),i.c,i.nat,i.a+' - '+i.lib].map(x=>'<td>'+esc(x)+'</td>').join('')+etsTd([etsQ2(i.ent),etsQ2(i.sor)])+'</tr>';
const etsLigne = (i,p) => p.type==='mvt'?etsLigneM(i,p):p.type==='jrn'?etsLigneJ(i,p):'<tr><td>'+esc(i.s)+'</td><td>'+esc(i.m)+'</td><td>'+esc(i.a)+'</td><td>'+esc(i.lib)+'</td>'+(p.lot?'<td>'+(esc(i.lot)||'—')+'</td>':'')
  +etsTd([etsQ2(i.ini),etsQ2(i.ent),etsQ2(i.sor),etsQ2(i.q)].concat(p.val?[i.q?F(Math.round(i.v/i.q)):'—']:[],[F(Math.round(i.v))]))+'</tr>';
const etsTot = (cl,lb,l,p) => { const s=k=>l.reduce((a,i)=>a+i[k],0);
  /* liste des documents : nombre de documents dans le libellé, total des lignes en entier */
  return '<tr class="'+cl+'"><td colspan="'+(etsCols(p).length-etsNum(p).length-etsVN(p))+'">'+lb+(p.type==='mvt'?' · '+l.length+' document(s)':'')+'</td>'+etsTd(etsNum(p).map(k=>k==='nl'?s(k):etsQ2(s(k))).concat(p.val&&p.type!=='mvt'?['']:[],etsVN(p)?[F(Math.round(s('v')))]:[]))+'</tr>'; };
const etsGrp = (cl,lb,p) => '<tr class="'+cl+'"><td colspan="'+etsCols(p).length+'">'+lb+'</td></tr>';
/* Ruptures multiples, toujours dans l'ordre site › dépôt › article. p.grp = 'aucun' ou niveaux joints par « + »
   (les anciennes valeurs 'site', 'depot', 'article' restent valables). p.saut = niveau du saut de page ('' = aucun ;
   true, ancienne case cochée = premier niveau). */
const ETS_NIVL = {site:'Site',depot:'Dépôt',article:'Article'}, ETS_NK = {site:'s',depot:'m',article:'a'};
const etsNiv = p => (!p.grp||p.grp==='aucun') ? [] : Object.keys(ETS_NIVL).filter(n=>String(p.grp).split('+').indexOf(n)>=0);
const etsSautNiv = p => { const N=etsNiv(p); return p.saut===true ? (N[0]||'') : (N.indexOf(p.saut)>=0 ? p.saut : ''); };
const etsNivLib = (n,k) => n==='site'?'Site : '+esc(etsSiteNom(k)):n==='depot'?'Dépôt : '+esc(k)+' · '+esc(etsDepNom(k)):esc(k)+' - '+esc(etsArtNom(k));
const etsPad = (d,h) => '<span style="padding-left:'+(d*14)+'px">'+h+'</span>';
/* Corps de l'état : ligne « Site » si un site est choisi sans rupture par site, puis les ruptures imbriquées ;
   un tbody.ets-ga à chaque groupe du niveau de saut (l'en-tête des niveaux supérieurs part avec lui) */
const etsRows = (items,p) => { const N=etsNiv(p), sv=N.indexOf(etsSautNiv(p));
  const rec = (L,d,deja) => { if(d>=N.length) return L.map(i=>etsLigne(i,p)).join('');
    const key=ETS_NK[N[d]], ks=L.map(i=>i[key]).filter((v,k,a)=>a.indexOf(v)===k).sort((x,y)=>String(x).localeCompare(String(y)));
    return ks.map((k,j)=>{ const S=L.filter(i=>i[key]===k), brk=d<=sv && !(j===0&&deja);
      return (brk?'</tbody><tbody class="ets-ga">':'')+etsGrp(d?'ets-g2':'ets-g1',etsPad(d,etsNivLib(N[d],k)),p)+rec(S,d+1,d<=sv)+etsTot('ets-t',etsPad(d,'Sous-total '+esc(k)),S,p); }).join(''); };
  return (p.site&&N.indexOf('site')<0?etsGrp('ets-g1','Site : '+esc(String(p.site).split('|').join(', ')),p):'')+rec(items,0,false)+(sv>=0?'</tbody><tbody>':'')+etsTot('ets-t ets-tg','TOTAL GÉNÉRAL',items,p); };
/* Cartes de critères en tête de l'état */
const etsCards = p => { const cd=(cl,l)=>'<div class="ets-cd '+cl+'">'+l.join('<br>')+'</div>';
  return '<div class="ets-cds">'+cd('b1',['Site : '+(p.site?esc(String(p.site).split('|').join(', ')):'Tous'),'Dépôt : '+(p.mag?esc(String(p.mag).split('|').map(etsDepNom).join(', ')):'TOUS')])
   +cd('b2',p.type==='mvt'?['Documents du : '+etsFr(p.du),'au : '+etsFr(p.date)]:etsPer(p)?['Mouvements du : '+etsFr(p.du),'au : '+etsFr(p.date)]:['État au : '+etsFr(p.date)])+(p.type==='mvt'?cd('b3',['Type de document : '+esc(p.fam?String(p.fam).split('|').join(', '):'Tous'),'Statut : '+esc(p.st?String(p.st).split('|').join(', '):'Tous')]):cd('b3',['De l\'article : '+esc(p.de||'premier'),'au : '+esc(p.a||'dernier')]))
   +cd('b1',(p.type==='jrn'?[]:['Rupture : '+(etsNiv(p).length?etsNiv(p).map(n=>ETS_NIVL[n]).join(' › '):'Aucune')+(etsSautNiv(p)?' · saut de page par '+ETS_NIVL[etsSautNiv(p)].toLowerCase():'')]).concat(etsJn(p)?['Mouvements : '+esc(p.fam?String(p.fam).split('|').join(', '):'Tous')]:[],etsVN(p)?['Valorisation : '+esc(ETS_METH[p.meth])]:[]))+'</div>'; };
const etsResume = p => (etsJn(p)?(p.type==='jrn'?'Journal':'Grand livre')+' du '+etsFr(p.du)+' au '+etsFr(p.date)+(p.fam?' · '+String(p.fam).split('|').join(', '):''):p.type==='mvt'?'Documents du '+etsFr(p.du)+' au '+etsFr(p.date)+(p.fam?' · '+String(p.fam).split('|').join(', '):'')+(p.st?' · '+String(p.st).split('|').join(', '):''):'Au '+etsFr(p.date))+' · '+(p.site?String(p.site).split('|').join(', '):'Tous les sites')+' · '+(p.mag?String(p.mag).split('|').map(etsDepNom).join(', '):'Tous les dépôts')+(p.type==='mvt'?'':' · '+(p.de||'…')+' → '+(p.a||'…')+(p.lot?' · par lot':''))+(p.val?' · valorisé ('+p.meth+')':'');
/* Contenu de l'état (affiché dans la fenêtre flottante) : onglets, cartes de critères, tableau */
const etsEtat = r => { const p=r.p, it=etsLignes(p);
  return '<div class="ets-prev"><div class="ets-tb ets-tabs">'+etsTab('edit','Modifier les critères',"modal('etat-stocks')")+etsTab('down','Exporter en Excel',"etsExport()")+etsTab('pdf','Exporter en PDF',"etsPrint()")+'</div>'
   +etsCards(p)
   +'<div class="ets-sc">'+(p.type==='jnl'&&etsJ()?etsJ().table(p):'<table class="ets-tbl'+(etsSautNiv(p)?' ets-saut':'')+'"><thead><tr>'+etsCols(p).map(c=>'<th>'+c.replace(/^>/,'')+'</th>').join('')+'</tr></thead><tbody>'+etsRows(it,p)+'</tbody></table>')+'</div>'
   +'<div class="mini" style="margin-top:10px">'+it.length+(etsJn(p)?' mouvement(s)':p.type==='mvt'?' document(s)':' ligne(s)')+(p.type==='stock'&&p.zero?' · stocks à zéro masqués':'')+' · édité le '+esc(r.d)+' par '+esc((ROLES[S.role]||{}).u||'Utilisateur')+'</div></div>'; };
xscr('/stocks/etats','État de stock',['Stocks','Situation du stock','État de stock'],'STOCK_CONSULTATION',()=>{
  const S=X.etStk;
  return xnote('Choisissez les critères puis imprimez : l\'état regroupe les quantités par site, avec un détail par dépôt ou par article.','i')
    +xgrid(xcard('États disponibles',xtable(['','État','Contenu',''],[[etsIco('doc'),'<b>Stock à date</b>','Quantités (et valeur) par site, dépôt et article à une date, à partir du stock réel et du journal des mouvements, avec détail par lot en option',xbtn(etsBi('edit','Éditer'),"etsNouveau('stock')",'p',1)],
      [etsIco('doc'),'<b>Liste des documents de stock</b>','Liste à imprimer ou exporter des documents qui mouvementent le stock sur une période : documents de stock (entrées, sorties, transferts), pièces de vente et d\'achat. Une ligne par document : type, n°, statut, site, dépôt, tiers ou collaborateur, motif, nombre d\'articles, quantités entrées et sorties, valeur en option',xbtn(etsBi('edit','Éditer'),"etsNouveau('mvt')",'p',1)],
      [etsIco('doc'),'<b>Grand livre de stock</b>','Historique détaillé des mouvements par article sur une période : stock initial, solde après chaque mouvement, stock final, rupture (saut de page) à chaque référence ; filtre par type de mouvement ; Excel avec un onglet par article',xbtn(etsBi('edit','Éditer'),"etsNouveau('jnl')",'p',1)],
      [etsIco('doc'),'<b>Journal des stocks</b>','Liste chronologique des mouvements de stock sur une période : date, n° de pièce, type de mouvement, article, entrée et sortie ; filtres période, site, dépôt, plage d\'articles et type de mouvement',xbtn(etsBi('edit','Éditer'),"etsNouveau('jrn')",'p',1)]]
      /* état des sorties par collaborateur : ext-etat-sorties-collab.js */
      .concat(window.escImprimer?[[etsIco('doc'),'<b>Sorties par collaborateur</b>','Sorties de stock validées sur une période, regroupées par collaborateur (nature, type, service) avec sous-totaux en quantité et valeur ; filtres site, dépôt, service, nature et collaborateur',xbtn(etsBi('edit','Éditer'),"modal('etat-sorties-collab')",'p',1)]]:[])),'c12'))
    +'<div style="height:16px"></div>'
    +xgrid(xcard('Dernières éditions ('+S.hist.length+')',S.hist.length?xtable(['','Date','Critères','Lignes',''],S.hist.map((h,i)=>[etsIco('clock'),h.d,'<span class="mini">'+esc(etsResume(h.p))+'</span>',h.n,xbtn(etsBi('replay','Relancer'),"etsRelancer("+i+")",'s',1)])):'<span class="mini">Aucune édition pour le moment.</span>','c12'));
},{sub:'Quantités et valeur du stock par site, dépôt et article',acts:()=>xbtn(etsBi('edit','Éditer un état'),"modal('etat-stocks')",'p')});
const etsLire = () => { const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']'), rd=m.querySelector('[name=etsg]:checked');
  const mv=g('ett').value!=='stock';
  const p={type:g('ett').value,du:mv?g('etd').value:X.etStk.p.du,date:mv?g('etdu').value:g('etd').value,site:g('ets').value,mag:g('etm').value,de:g('etde').value,a:g('eta').value,lot:g('ett').value!=='mvt'&&g('etl').checked,val:g('etv').checked,grp:(Object.keys(ETS_NIVL).filter(n=>!(n==='article'&&g('ett').value==='mvt')&&(m.querySelector('[data-k=etr-'+n+']')||{}).checked).join('+')||'aucun'),zero:g('etz').checked,sortie:g('eto').value,meth:g('etme').value,fam:(g('etf')||{}).value||'',saut:(g('etsp')||{}).value||'',st:(g('etst')||{}).value||''};
  /* journal des stocks : liste à plat, sans lot, valeur ni rupture */
  if(p.type==='jrn'){ p.lot=false; p.val=false; p.zero=false; p.grp='aucun'; p.saut=''; }
  return p; };
window.etsMaj = () => { const m=document.querySelector('#overlay .mod'); if(!m) return; const p=etsLire();
  const J=p.type==='jnl'; m.querySelector('[data-k=etdu]').disabled=!etsPer(p); m.querySelector('[data-k=etz]').disabled=p.type==='mvt'; m.querySelector('[data-k=etdl]').textContent=etsPer(p)?'De':'État au';
  /* liste des documents : sans plage d'articles, n° de lot, stocks à zéro ni rupture par article ; journal des stocks : sans lot, valeur, valorisation, stocks à zéro, rupture ni saut de page */
  m.querySelectorAll('[data-ln]').forEach(e=>{ const k=e.dataset.ln.split(' '); e.style.display=(k.indexOf('nodoc')>=0&&p.type==='mvt')||(k.indexOf('nojrn')>=0&&p.type==='jrn')?'none':''; });
  /* type de mouvement réservé au journal ; saut de page sans objet sans rupture */
  const sp=m.querySelector('[data-k=etsp]'); if(sp){ const N=etsNiv(p), cur=sp.value, avant=sp.disabled;
    sp.innerHTML='<option value="">Aucun</option>'+N.map(n=>'<option value="'+n+'">'+ETS_NIVL[n]+'</option>').join('');
    sp.value = N.indexOf(cur)>=0 ? cur : (avant||cur ? (N[0]||'') : ''); sp.disabled=!N.length; }
  /* « type » : familles de mouvement (journal) ou types de document (mouvement de stock) ; statut : documents seulement */
  /* listes à sélection multiple : reconstruites seulement au changement de type d'état (sinon la liste ouverte se fermerait) */
  const fw=m.querySelector('[data-msw=etf]'), FO=etsFamDe(p.type);
  if(fw && fw.dataset.t!==p.type){ etsMultiSet('etf',FO,'','etsMaj()','Tous',!FO.length); m.querySelector('[data-msw=etf]').dataset.t=p.type; }
  const fl=m.querySelector('[data-k=etfl]'); if(fl) fl.textContent=p.type==='mvt'?'Type de document':'Type de mouvement';
  const sw=m.querySelector('[data-msw=etst]'); if(sw && !!sw.querySelector('details').dataset.dis!==(p.type!=='mvt')) etsMultiSet('etst',ETS_DST.map(x=>[x,x]),p.type==='mvt'?p.st:'','etsMaj()','Tous',p.type!=='mvt');
  const n=etsLignes(p).length, u=p.type==='mvt'?'document(s)':etsPer(p)?'mouvement(s)':'ligne(s) de stock'; m.querySelector('#ets-n').innerHTML=n?'<b>'+n+'</b> '+u+' concerné(s)':'<span style="color:var(--warn,#d98200)">Aucun '+(p.type==='mvt'?'document':etsPer(p)?'mouvement':'stock')+' ne correspond à ces critères</span>'; };
/* Changement de type : « État au » devient « De » (et inversement), le champ « À » est repris ou vidé */
window.etsType = () => { const m=document.querySelector('#overlay .mod'), a=m.querySelector('[data-k=etd]'), b=m.querySelector('[data-k=etdu]');
  const per=m.querySelector('[data-k=ett]').value!=='stock';
  if(per && b.disabled){ b.value=a.value; a.value=X.etStk.p.du; } else if(!per && !b.disabled){ a.value=b.value||a.value; b.value=''; }
  /* journal des stocks : rupture par article cochée par défaut (décochable) */
  if(m.querySelector('[data-k=ett]').value==='jnl'){ const r=m.querySelector('[data-k=etr-article]'); if(r) r.checked=true; }
  etsMaj(); };
/* dépôts des sites choisis (tous si aucun) ; au changement de site, les dépôts encore proposés restent cochés */
const etsDepsDe = sites => DB.depots.filter(x=>etsIn(x.site,sites)).map(x=>[x.c,x.c+' · '+x.n]);
window.etsSite = () => { const m=document.querySelector('#overlay .mod'), sites=m.querySelector('[data-k=ets]').value, O=etsDepsDe(sites);
  etsMultiSet('etm',O,String(m.querySelector('[data-k=etm]').value||'').split('|').filter(c=>O.some(o=>o[0]===c)).join('|'),'etsMaj()','TOUS'); etsMaj(); };
xmodal('etat-stocks',()=>{ const p=X.etStk.p, today=etsIso(aujourdhui), ln=(lb,c,k)=>'<label style="font-weight:500"'+(k?' data-ln="'+k+'"':'')+'>'+lb+'</label><div'+(k?' data-ln="'+k+'"':'')+'>'+c+'</div>', ck=(k,v)=>'<input type="checkbox" data-k="'+k+'"'+(v?' checked':'')+' onchange="etsMaj()">',
    A=etsArts(), art=(k,v)=>'<select data-k="'+k+'" onchange="etsMaj()">'+etsOpt(A.map(a=>[a.r,a.r+' - '+a.d]),v||(A.length?A[k==='etde'?0:A.length-1].r:''))+'</select>';
  return {s:'m',t:'États des stocks',
   b:'<div class="ets-fm">'
    +ln('Type d\'état','<select data-k="ett" onchange="etsType()">'+etsOpt(Object.keys(ETS_TYPE).map(k=>[k,ETS_TYPE[k]]),p.type)+'</select>')
    +ln('<span data-k="etdl">'+(etsPer(p)?'De':'État au')+'</span>','<input type="date" data-k="etd" value="'+(etsPer(p)?p.du:p.date)+'" max="'+today+'" onchange="etsMaj()">')
    +ln('À','<input type="date" data-k="etdu" value="'+(etsPer(p)?p.date:'')+'" max="'+today+'"'+(etsPer(p)?'':' disabled')+' onchange="etsMaj()">')
    +ln('Site',etsMulti('ets',etsSites().map(s=>[s,s]),p.site||'','etsSite()','Tous'))
    +ln('Dépôt',etsMulti('etm',etsDepsDe(p.site),p.mag||'','etsMaj()','TOUS'))
    +ln('De l\'article',art('etde',p.de),'nodoc')+ln('À l\'article',art('eta',p.a),'nodoc')
    +ln('<span data-k="etfl">'+(p.type==='mvt'?'Type de document':'Type de mouvement')+'</span>',etsMulti('etf',etsFamDe(p.type),p.fam||'','etsMaj()','Tous',!etsFamDe(p.type).length).replace('<span data-msw="etf"','<span data-msw="etf" data-t="'+p.type+'"'))
    +ln('Statut du document',etsMulti('etst',ETS_DST.map(x=>[x,x]),p.type==='mvt'?p.st||'':'','etsMaj()','Tous',p.type!=='mvt'))
    +ln('Numéro de lot',ck('etl',p.lot),'nodoc nojrn')+ln('Avec valeur',ck('etv',p.val),'nodoc nojrn')
    +ln('Valorisation','<select data-k="etme">'+etsOpt(Object.keys(ETS_METH).map(k=>[k,ETS_METH[k]]),p.meth)+'</select>','nojrn')
    +ln('Stocks à zéro','<label class="perm"><input type="checkbox" data-k="etz"'+(p.zero?' checked':'')+' onchange="etsMaj()"> <span>Masquer les articles dont le stock est à zéro</span></label>','nodoc nojrn')
    +'<label style="font-weight:500;align-self:start;padding-top:2px" data-ln="nojrn">Rupture par</label><div style="display:flex;flex-direction:column;gap:8px" data-ln="nojrn">'
    +Object.keys(ETS_NIVL).map(n=>'<label class="perm"'+(n==='article'?' data-ln="nodoc"':'')+'><input type="checkbox" data-k="etr-'+n+'"'+(etsNiv(p).indexOf(n)>=0?' checked':'')+' onchange="etsMaj()"> <span>'+ETS_NIVL[n]+'</span></label>').join('')
    +'<span class="mini">Plusieurs choix possibles · ordre : site › dépôt › article</span></div>'
    +ln('Saut de page à chaque','<select data-k="etsp"'+(etsNiv(p).length?'':' disabled')+'><option value="">Aucun</option>'+etsNiv(p).map(n=>'<option value="'+n+'"'+(etsSautNiv(p)===n?' selected':'')+'>'+ETS_NIVL[n]+'</option>').join('')+'</select>','nojrn')
    +ln('Sortie','<select data-k="eto"><option value="ecran"'+(p.sortie==='ecran'?' selected':'')+'>Aperçu à l\'écran</option><option value="pdf"'+(p.sortie==='pdf'?' selected':'')+'>Impression / PDF</option><option value="xls"'+(p.sortie==='xls'?' selected':'')+'>Excel</option></select>')
    +'</div><div id="ets-n" class="mini" style="margin-top:14px"></div>',
   f:xpied(1,'etsImprimer()','Imprimer')}; });
window.etsImprimer = () => { const p=etsLire(), today=etsIso(aujourdhui);
  if(!p.date||p.date>today) return toast('Date invalide','La date de l\'état ne peut pas être postérieure à aujourd\'hui.','err');
  if(etsPer(p)&&(!p.du||p.du>p.date)) return toast('Période invalide','La date de début doit précéder la date de fin.','err');
  if(p.type!=='mvt'&&p.de>p.a) return toast('Plage d\'articles invalide','L\'article de départ doit précéder l\'article de fin.','err');
  const it=etsLignes(p); if(!it.length) return toast('Aucun résultat','Aucune ligne ne correspond à ces critères.','err');
  const d=aujourdhui+' '+new Date().toTimeString().slice(0,5);
  X.etStk.p=p; X.etStk.res={p:p,d:d}; X.etStk.hist.unshift({d:d,p:Object.assign({},p),n:it.length}); if(X.etStk.hist.length>10) X.etStk.hist.pop();
  xfin(['État des stocks généré',it.length+' ligne(s) · '+(p.sortie==='pdf'?'choisissez « Imprimer » ou « Enregistrer en PDF »':p.sortie==='xls'?(p.type==='jnl'?'classeur Excel téléchargé (un onglet par article)':'export CSV téléchargé'):'aperçu à l\'écran')]);
  go('/stocks/etats'); if(p.sortie==='xls') return etsExport();
  setTimeout(()=>modal('etat-stocks-apercu'),100); if(p.sortie==='pdf') setTimeout(()=>etsPrint(),600); };
xmodal('etat-stocks-apercu',()=>{ const r=X.etStk.res;
  return {s:'l',t:(r.p.type==='jnl'?'Grand livre de stock · ':r.p.type==='jrn'?'Journal des stocks · ':r.p.type==='mvt'?'Liste des documents de stock · ':'État des stocks · ')+esc(r.d),b:etsEtat(r),f:'<div class="ets-fo">'+xpied(1,'etsPrint()','Imprimer')+'</div>'}; });
window.etsPrint = () => { document.body.classList.add('ets-imp'); window.print(); document.body.classList.remove('ets-imp'); };
window.etsNouveau = t => { const p=X.etStk.p; p.type=t;
  /* journal des stocks : rupture par article par défaut, ajoutée aux autres niveaux déjà choisis */
  if(t==='jnl' && etsNiv(p).indexOf('article')<0) p.grp=etsNiv(p).concat('article').join('+');
  modal('etat-stocks'); };
window.etsRelancer = i => { X.etStk.p=Object.assign({},X.etStk.hist[i].p); modal('etat-stocks'); };
window.etsExport = () => { const r=X.etStk.res; if(!r) return; if(r.p.type==='jnl') return etsJ()&&etsJ().excel(r.p); const p=r.p, it=etsLignes(p), mv=p.type==='mvt', jr=p.type==='jrn';
  /* liste des documents : une ligne par document (mêmes colonnes que l'impression, dépôt en code et libellé) */
  const csv='﻿'+(jr
    ? [['Date','N° pièce','Type de mouvement','Article','Entrée','Sortie']].concat(it.map(i=>[etsFr(i.d),i.c,i.nat,i.a+' - '+i.lib,i.ent||'',i.sor||'']))
    : mv
    ? [['Date','Type de document','Document','Statut','Site','Dépôt','Libellé dépôt','Tiers / collaborateur','Motif'].concat(etsVH(p).map(h=>h.slice(1)))]
        .concat(it.map(i=>[etsFr(i.d),i.tdoc,i.c,i.st,i.s,i.m,etsDepNom(i.m),i.ti,i.dc,Math.round(i.v)]))
    : [['Site','Dépôt','Article','Libellé'].concat(p.lot?['N° de lot']:[],['Stock initial','Quantité entrée','Quantité sortie','Quantité en stock'],etsVH(p).map(h=>h.slice(1)))]
        .concat(it.map(i=>[i.s,i.m,i.a,i.lib].concat(p.lot?[i.lot]:[],etsNum(p).map(k=>i[k]),p.val?[i.q?Math.round(i.v/i.q):0]:[],etsVN(p)?[Math.round(i.v)]:[]))))
    .map(l=>l.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); a.download=(jr?'journal-stocks-':mv?'liste-documents-stock-':'etat-stocks-')+p.date+'.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); };
/* Compteur en direct à l'ouverture de la fenêtre */
(function(){ const o=document.getElementById('overlay'); if(!o) return; new MutationObserver(()=>{ if(o.querySelector('#ets-n')&&!o.querySelector('#ets-n').innerHTML) etsMaj(); }).observe(o,{childList:true,subtree:true}); })();
/* Colonne d'icônes : même verticale sur « États disponibles » et « Dernières éditions » */
(function(){ const c=document.getElementById('content')||document.body;
  new MutationObserver(()=>{ document.querySelectorAll('table').forEach(t=>{ const h=t.querySelector('thead th:first-child');
    if(h&&!h.textContent.trim()&&t.querySelector('tbody td:first-child .ets-ico')) t.querySelectorAll('th:first-child,td:first-child').forEach(e=>e.classList.add('ets-lc')); }); })
    .observe(c,{childList:true,subtree:true}); })();

/* ═══ Entrée de menu « État de stock », insérée juste après « Stock disponible » ═══
   Le menu Stocks est restructuré par ext-menus.js : on cherche l'entrée « Stock disponible » dans NAV
   (quelle que soit sa profondeur) et on en clone la forme (tableau ou objet) pour le nouvel élément. */
const etsMenu = () => { if(typeof NAV==='undefined'||JSON.stringify(NAV).indexOf('/stocks/etats')>=0) return false;
  const lab = e => Array.isArray(e)?e[0]:(e&&typeof e==='object'?(e.lb||e.label||e.t||e.n||e.nom):null);
  const route = e => { let r=null; (function f(n){ if(r||n==null) return; if(typeof n==='string'){ if(n.charAt(0)==='/') r=n; return; } if(typeof n==='object') Object.keys(n).forEach(k=>f(n[k])); })(e); return r; };
  let fait=false;
  (function parcourir(n){ if(fait||!n||typeof n!=='object') return;
    if(Array.isArray(n)){ const i=n.findIndex(e=>lab(e)==='Stock disponible');
      if(i>=0){ const src=n[i], rt=route(src), cp=(function m(x,k){ if(typeof x==='string') return x==='Stock disponible'?'État de stock':x===rt?'/stocks/etats':k==='id'?'etat-stock':x;
          if(Array.isArray(x)) return x.map(v=>m(v,null)); if(x&&typeof x==='object'){ const o={}; Object.keys(x).forEach(q=>o[q]=m(x[q],q)); return o; } return x; })(src,null);
        n.splice(i+1,0,cp); fait=true; return; } }
    Object.keys(n).forEach(k=>parcourir(n[k])); })(NAV);
  return fait; };
if(!etsMenu()) window.addEventListener('load',()=>{ if(etsMenu()&&typeof render==='function') render(); });
