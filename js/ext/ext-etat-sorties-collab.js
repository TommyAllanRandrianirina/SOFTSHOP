/* ══════════════════════════════════════════════════════════════════
   ÉTAT DES SORTIES PAR COLLABORATEUR (Stocks › Situation du stock › État de stock)
   Sorties de stock VALIDÉES (X.sd.docs.sorties, ext-stock-docs.js), une ligne par article sorti,
   regroupées par collaborateur ou par service (option « Regrouper par ») avec sous-totaux. Filtres : période, site, dépôt, service, nature, collaborateur.
   Collaborateur, nature, type et service lus dans Paramétrage › Collaborateur (X.col, X.svc, collabInfo).
   Valeur = quantité × coût unitaire enregistré sur la ligne. Réutilise l'habillage de ext-etat-stocks.js
   (classes ets-*, etsPrint, etsFr, etsIso, etsOpt, etsSites, etsTab, etsQ2).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window; if(typeof etsPrint!=='function') return;
const SANS = '(sans collaborateur)', SANSV = '(sans service)';
const colDe = n => (X.col||[]).find(c=>c.n===n) || null;
const natDe = n => { const c=colDe(n); return c ? (c.nat||'Salarié') : ''; };
const svcDe = n => { const c=colDe(n); return c ? (c.svc||'') : ''; };
const info = n => W.collabInfo ? collabInfo(n) : {code:'', type:'', svc:''};
X.escP = X.escP || {du:etsIso(aujourdhui).slice(0,4)+'-01-01', au:etsIso(aujourdhui), site:'', mag:'', svc:'', nat:'', col:'', grp:'col', sortie:'ecran'};

/* Clé de regroupement : collaborateur (par défaut) ou service */
const cleG = (i,p) => p.grp==='svc' ? (i.svc||SANSV) : i.col;
/* Lignes : une par ligne d'article des sorties validées qui passent les filtres */
const lignes = p => { const out=[];
  ((X.sd&&X.sd.docs&&X.sd.docs.sorties)||[]).forEach(d=>{ if(d.st!=='Validé') return;
    const dt=String(d.date||'').slice(0,10), site=d.site||etsSiteDe(d.dep), n=d.collab||'';
    if(dt<p.du || dt>p.au) return;
    if(!etsIn(site,p.site) || !etsIn(d.dep,p.mag)) return; if(W.SITES && !SITES.okDep(d.dep)) return;
    if(!etsIn(n,p.col) || !etsIn(natDe(n),p.nat) || !etsIn(svcDe(n),p.svc)) return;
    const I=info(n);
    (d.lignes||[]).forEach(l=>{ const q=+l.q||0, cu=+l.cu||0;
      out.push({col:n?(I.code?I.code+' — '+n:n):SANS, nat:natDe(n), type:I.type, svc:I.svc, d:dt, doc:d.n, site:site, dep:d.dep, motif:d.motif||'', a:l.r, lib:etsArtNom(l.r), lot:l.lot||'', q:q, cu:cu, v:q*cu}); }); });
  return out.sort((x,y)=>cleG(x,p).localeCompare(cleG(y,p)) || x.col.localeCompare(y.col) || x.d.localeCompare(y.d) || x.doc.localeCompare(y.doc)); };

const COLS = ['Date','Document','Site','Dépôt','Motif','Article','Libellé','>Quantité','>Coût unitaire','>Valeur'];
/* regroupement par service : colonne « Collaborateur » ajoutée après la date */
const cols_ = p => p.grp==='svc' ? COLS.slice(0,1).concat(['Collaborateur'],COLS.slice(1)) : COLS;
const F0 = v => F(Math.round(v));
const tr = p => i => '<tr>'+(p.grp==='svc'?[etsFr(i.d),i.col,i.doc,i.site,i.dep,i.motif,i.a,i.lib]:[etsFr(i.d),i.doc,i.site,i.dep,i.motif,i.a,i.lib]).map(x=>'<td>'+esc(x)+'</td>').join('')
  +'<td class="r">'+etsQ2(i.q)+'</td><td class="r">'+F0(i.cu)+'</td><td class="r">'+F0(i.v)+'</td></tr>';
const tot = (cl,lb,L,p) => '<tr class="'+cl+'"><td colspan="'+(p.grp==='svc'?8:7)+'">'+lb+'</td><td class="r">'+etsQ2(L.reduce((s,i)=>s+i.q,0))+'</td><td></td><td class="r">'+F0(L.reduce((s,i)=>s+i.v,0))+'</td></tr>';
const corps = (L,p) => { const sv=p.grp==='svc', noms=L.map(i=>cleG(i,p)).filter((v,k,a)=>a.indexOf(v)===k);
  return noms.map(n=>{ const S=L.filter(i=>cleG(i,p)===n), i0=S[0];
    return '<tr class="ets-g1"><td colspan="'+(sv?11:10)+'">'+(sv?(n===SANSV?esc(n):'Service '+esc(n)):esc(n)+(n===SANS?'':' · '+esc(i0.nat)+' · '+esc(i0.type)+(i0.svc?' · Service '+esc(i0.svc):'')))+'</td></tr>'
      +S.map(tr(p)).join('')+tot('ets-t','Sous-total '+esc(n)+' · '+S.length+' ligne(s)',S,p); }).join('')
    +tot('ets-t ets-tg','TOTAL GÉNÉRAL · '+noms.length+(sv?' service(s)':' collaborateur(s)'),L,p); };

const svcLib = c => { const s=(X.svc||[]).find(x=>x.c===c); return s?s.n:c; };
const liste = v => v ? String(v).split('|').join(', ') : '';
const cartes = p => { const cd=(l)=>'<div class="ets-cd b1">'+l.join('<br>')+'</div>';
  return '<div class="ets-cds">'+cd(['Sorties du : '+etsFr(p.du),'au : '+etsFr(p.au)])+cd(['Site : '+esc(liste(p.site)||'Tous'),'Dépôt : '+esc(liste(p.mag)||'TOUS')])
    +cd(['Service : '+(p.svc?esc(String(p.svc).split('|').map(svcLib).join(', ')):'Tous'),'Nature : '+esc(liste(p.nat)||'Toutes')])+cd(['Collaborateur : '+(p.col?esc(liste(p.col)):'Tous'),'Documents : sorties validées','Regroupement : par '+(p.grp==='svc'?'service':'collaborateur')])+'</div>'; };
const etat = r => { const p=r.p, L=lignes(p);
  return '<div class="ets-prev"><div class="ets-tb ets-tabs">'+etsTab('edit','Modifier les critères',"modal('etat-sorties-collab')")+etsTab('down','Exporter en Excel',"escExport()")+etsTab('pdf','Exporter en PDF',"etsPrint()")+'</div>'
    +cartes(p)+'<div class="ets-sc"><table class="ets-tbl"><thead><tr>'+cols_(p).map(c=>'<th>'+c.replace(/^>/,'')+'</th>').join('')+'</tr></thead><tbody>'+corps(L,p)+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:10px">'+L.length+' ligne(s) · édité le '+esc(r.d)+' par '+esc((ROLES[S.role]||{}).u||'Utilisateur')+'</div></div>'; };

/* ── Fenêtre de critères ── */
const lire = () => { const m=document.querySelector('#overlay .mod'), g=k=>(m.querySelector('[data-k='+k+']')||{}).value||'';
  return {du:g('ecd'), au:g('eca'), site:g('ecs'), mag:g('ecm'), svc:g('ecv'), nat:g('ecn'), col:g('ecc'), grp:g('ecg')||'col', sortie:g('eco')||'ecran'}; };
const depsDe = p => DB.depots.filter(x=>etsIn(x.site,p.site)).map(x=>[x.c,x.c+' · '+x.n]);
/* garde, dans la nouvelle liste, les choix encore proposés */
const garde = (v,opts) => String(v||'').split('|').filter(x=>opts.some(o=>o[0]===x)).join('|');
/* collaborateurs proposés : ceux de la nature et du service choisis */
const cols = p => (X.col||[]).filter(c=>etsIn(c.nat||'Salarié',p.nat) && etsIn(c.svc||'',p.svc)).map(c=>[c.n, (c.code?c.code+' — ':'')+c.n+' · '+info(c.n).type]);
W.escMaj = quoi => { const m=document.querySelector('#overlay .mod'); if(!m||!m.querySelector('#esc-n')) return; const p=lire();
  /* les listes dépendantes sont reconstruites (jamais celle qui vient de changer : elle resterait ouverte) */
  if(quoi==='site'){ const O=depsDe(p); etsMultiSet('ecm',O,garde(p.mag,O),'escMaj()','TOUS'); }
  if(quoi==='col'){ const C=cols(p); etsMultiSet('ecc',C,garde(p.col,C),'escMaj()','Tous'); }
  const n=lignes(lire()).length; m.querySelector('#esc-n').innerHTML=n?'<b>'+n+'</b> ligne(s) de sortie concernée(s)':'<span style="color:var(--warn,#d98200)">Aucune sortie validée ne correspond à ces critères</span>'; };
xmodal('etat-sorties-collab',()=>{ const p=X.escP, today=etsIso(aujourdhui), ln=(lb,c)=>'<label style="font-weight:500">'+lb+'</label><div>'+c+'</div>';
  return {s:'m', t:'État des sorties par collaborateur',
    b:'<div class="ets-fm">'
      +ln('Du','<input type="date" data-k="ecd" value="'+p.du+'" max="'+today+'" onchange="escMaj()">')
      +ln('Au','<input type="date" data-k="eca" value="'+p.au+'" max="'+today+'" onchange="escMaj()">')
      +ln('Site',etsMulti('ecs',etsSites().map(s=>[s,s]),p.site,"escMaj('site')",'Tous'))
      +ln('Dépôt',etsMulti('ecm',depsDe(p),p.mag,'escMaj()','TOUS'))
      +ln('Service',etsMulti('ecv',(X.svc||[]).map(s=>[s.c,s.n+(s.actif===false?' (inactif)':'')]),p.svc,"escMaj('col')",'Tous'))
      +ln('Nature',etsMulti('ecn',[['Salarié','Salarié'],['Consommateur','Consommateur']],p.nat,"escMaj('col')",'Toutes'))
      +ln('Collaborateur',etsMulti('ecc',cols(p),p.col,'escMaj()','Tous'))
      +ln('Regrouper par','<select data-k="ecg" onchange="escMaj()">'+etsOpt([['col','Collaborateur'],['svc','Service']],p.grp)+'</select>')
      +ln('Sortie','<select data-k="eco">'+etsOpt([['ecran','Aperçu à l\'écran'],['pdf','Impression / PDF'],['xls','Excel']],p.sortie)+'</select>')
      +'</div><div id="esc-n" class="mini" style="margin-top:14px"></div>',
    f:xpied(1,'escImprimer()','Imprimer')}; });
/* compteur en direct à l'ouverture */
(function(){ const o=document.getElementById('overlay'); if(!o) return; new MutationObserver(()=>{ const n=o.querySelector('#esc-n'); if(n&&!n.innerHTML) escMaj(); }).observe(o,{childList:true,subtree:true}); })();

W.escImprimer = () => { const p=lire(), today=etsIso(aujourdhui);
  if(!p.du||!p.au||p.au>today) return toast('Date invalide','La date de fin ne peut pas être postérieure à aujourd\'hui.','err');
  if(p.du>p.au) return toast('Période invalide','La date de début doit précéder la date de fin.','err');
  const L=lignes(p); if(!L.length) return toast('Aucun résultat','Aucune sortie validée ne correspond à ces critères.','err');
  const d=aujourdhui+' '+new Date().toTimeString().slice(0,5); X.escP=p; X.escRes={p:p,d:d};
  xfin(['État des sorties par collaborateur généré',L.length+' ligne(s) · '+(p.sortie==='pdf'?'choisissez « Imprimer » ou « Enregistrer en PDF »':p.sortie==='xls'?'export CSV téléchargé':'aperçu à l\'écran')]);
  go('/stocks/etats'); if(p.sortie==='xls') return escExport();
  setTimeout(()=>modal('etat-sorties-collab-apercu'),100); if(p.sortie==='pdf') setTimeout(()=>etsPrint(),600); };
xmodal('etat-sorties-collab-apercu',()=>({s:'l', t:'Sorties par collaborateur · '+esc(X.escRes.d), b:etat(X.escRes), f:'<div class="ets-fo">'+xpied(1,'etsPrint()','Imprimer')+'</div>'}));
W.escExport = () => { const r=X.escRes; if(!r) return; const p=r.p;
  const csv='﻿'+[['Collaborateur','Nature','Type','Service','Date','Document','Site','Dépôt','Motif','Article','Libellé','N° de lot','Quantité','Coût unitaire','Valeur']]
    .concat(lignes(p).map(i=>[i.col,i.nat,i.type,i.svc,etsFr(i.d),i.doc,i.site,i.dep,i.motif,i.a,i.lib,i.lot,i.q,Math.round(i.cu),Math.round(i.v)]))
    .map(l=>l.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); a.download='sorties-par-collaborateur-'+p.du+'_'+p.au+'.csv';
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); };
W.ESC = {lignes:lignes};   /* contrôle depuis la console */
})();
