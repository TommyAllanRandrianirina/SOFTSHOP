/* ══════════════════════════════════════════════════════════════════
   JOURNAL DES STOCKS (Stocks › Journal des stocks) — historique détaillé des mouvements.
   Remplace l'écran /stocks/historique d'ext-prod-stock.js (un seul article, N derniers).
   Lit le journal X.mvt [date « JJ/MM HH:MM », nature, document, dépôt, article, quantité signée, utilisateur, détail]
   alimenté par ventes, achats, documents de stock, transferts, inventaires, réévaluations, lots et WMS.
   Réutilise les lectures de l'état de stock (ext-etat-stocks.js) : etsDateMv, etsSiteDe, etsSites, etsArts, etsFr.
   Critères : plage de références (de … à), recherche, site, dépôt, période, famille ; droits par site (SITES.okDep).
   La liste n'apparaît qu'après « Afficher » ; rupture par référence article avec stock initial, solde après
   chaque mouvement et stock final. Même règle que l'état de stock : stock final = stock réel des dépôts retenus
   (DB.stkDep) − mouvements postérieurs à la période ; stock initial = stock final − mouvements de la période.
   Le solde court sur tous les mouvements de la période, même ceux masqués par le filtre de famille ou la recherche.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
if(typeof etsDateMv!=='function' || typeof X==='undefined' || !X.mvt) return;

const VIDE = () => ({de:'', a:'', q:'', site:'', dep:'', du:'', au:'', fam:''});
X.jst = {f:VIDE(), ok:null};
const FAM = ['Entrée','Sortie','Transfert','Inventaire','Régularisation'];
const famille = (nat,q) => /transfert/i.test(nat) ? 'Transfert' : /inventaire/i.test(nat) ? 'Inventaire'
  : /r[ée]gul|r[ée][ée]valuation|ajust|correction|[ée]cart/i.test(nat) ? 'Régularisation' : (q<0 ? 'Sortie' : 'Entrée');
const TON = {'Entrée':'o','Sortie':'w','Transfert':'i','Inventaire':'n','Régularisation':'i'};
const artLib = r => ((typeof artDe==='function' && artDe(r)) || {}).d || '';
const depOk = c => !W.SITES || !SITES.okDep || SITES.okDep(c);
const fq = v => typeof FQ==='function' ? FQ(v) : String(v);
const sg = v => (v>0?'+':v<0?'−':'')+fq(Math.abs(v));

const dansPortee = (dep,P) => depOk(dep) && etsIn(etsSiteDe(dep),P.site) && etsIn(dep,P.dep);
const artDans = (r,P) => (!P.de||r.localeCompare(P.de)>=0) && (!P.a||r.localeCompare(P.a)<=0);
const cle = m => m.d+' '+m.h.slice(6);

/* Groupes par article : {r, lib, ini, fin, lignes:[mouvements affichés avec m.solde]} */
const resultat = P => { const q=P.q.trim().toLowerCase(), G={};
  X.mvt.forEach((m,i)=>{ const qt=+m[5]||0, x={i:i, h:String(m[0]||''), d:etsDateMv(m[0]), nat:m[1]||'', doc:m[2]||'', dep:m[3]||'', site:etsSiteDe(m[3]),
      a:m[4]||'', q:qt, u:m[6]||'', x:m[7]||null, fam:famille(m[1]||'',qt)};
    if(x.a && artDans(x.a,P) && dansPortee(x.dep,P)) (G[x.a]=G[x.a]||[]).push(x); });
  return Object.keys(G).sort((x,y)=>x.localeCompare(y)).map(r=>{
    const M=G[r].sort((x,y)=>cle(x).localeCompare(cle(y)) || y.i-x.i);    // X.mvt : le plus récent en tête à heure égale
    const sd=(DB.stkDep||{})[r]||{}, actuel=Object.keys(sd).filter(c=>dansPortee(c,P)).reduce((s,c)=>s+(+sd[c].re||0),0);
    const apres=M.filter(m=>P.au&&m.d>P.au), per=M.filter(m=>(!P.du&&!P.au)||(m.d&&(!P.du||m.d>=P.du)&&(!P.au||m.d<=P.au)));
    const fin=actuel-apres.reduce((s,m)=>s+m.q,0), ini=fin-per.reduce((s,m)=>s+m.q,0);
    let s=ini; per.forEach(m=>{ s+=m.q; m.solde=s; });
    const lignes=per.filter(m=>(!P.fam||String(P.fam).split('|').indexOf(m.fam)>=0) && (!q || (m.a+' '+artLib(m.a)+' '+m.doc+' '+m.u+' '+m.nat).toLowerCase().indexOf(q)>=0));
    return {r:r, lib:artLib(r), ini:ini, fin:fin, lignes:lignes};
  }).filter(g=>g.lignes.length);
};

/* Lien vers la pièce d'origine : pièces de vente/achat, transferts, entrées/sorties de stock ; sinon numéro seul */
const lien = n => { if(!n || n==='—') return '—'; const e=esc(n), a=js=>'<a href="javascript:void(0)" class="mono" style="color:var(--accent)" title="Ouvrir la pièce d\'origine" onclick="'+js+'">'+e+'</a>';
  if((DB.docs||[]).some(x=>x.n===n) || (DB.achats||[]).some(x=>x.n===n)) return a("go('/document/"+e+"')");
  if(W.trOuvrir && (X.tr||[]).some(t=>t.n===n)) return a("go('/stocks/transferts');trOuvrir('"+e+"')");
  for(const k of ['entrees','sorties']) if(W.sdOuvrir && X.sd && (X.sd.docs[k]||[]).some(d=>d.n===n)) return a("go('/stocks/"+k+"');sdOuvrir('"+k+"','"+e+"')");
  return '<span class="mono">'+e+'</span>';
};

/* Les critères se règlent sans recalcul ; seul le site redessine (liste des dépôts) */
W.jstF = (k,v) => { const f=X.jst.f; f[k]=v; if(k==='site'){ if(v && f.dep && etsSiteDe(f.dep)!==v) f.dep=''; render(); } };
W.jstAfficher = () => { const f=X.jst.f;
  if(f.du && f.au && f.du>f.au) return toast('Période invalide','La date de début doit précéder la date de fin.','err');
  if(f.de && f.a && f.de.localeCompare(f.a)>0) return toast('Plage d\'articles invalide','La référence de début doit précéder la référence de fin.','err');
  X.jst.ok = Object.assign({}, f); X.jst.page = 1; render(); };
W.jstRaz = () => { X.jst = {f:VIDE(), ok:null, page:1, pp:X.jst.pp||25}; render(); };
W.jstPage = p => { X.jst.page = p; render(); };
W.jstPp = n => { X.jst.pp = n; X.jst.page = 1; render(); };

const tot = g => ({e:g.lignes.reduce((s,m)=>s+(m.q>0?m.q:0),0), s:g.lignes.reduce((s,m)=>s+(m.q<0?-m.q:0),0)});
const crit = P => 'Période : '+(P.du?etsFr(P.du):'début')+' → '+(P.au?etsFr(P.au):'ce jour')+' · Site : '+(P.site?String(P.site).split('|').join(', '):'tous')+' · Dépôt : '+(P.dep?String(P.dep).split('|').join(', '):'tous')
  +' · Articles : '+(P.de||'premier')+' → '+(P.a||'dernier')+' · Type : '+(P.fam?String(P.fam).split('|').join(', '):'tous')+(P.q?' · Recherche : '+P.q:'');
const nomFic = ext => 'journal-stocks-'+new Date().toISOString().slice(0,10)+'.'+ext;
const prets = () => { const P=X.jst.ok; if(!P){ toast('Aucune liste affichée','Choisissez les critères puis cliquez sur « Afficher ».','warn'); return null; }
  const R=resultat(P); if(!R.length){ toast('Aucune ligne à exporter','Aucun mouvement ne correspond aux critères.','warn'); return null; } return {P:P, R:R}; };
const dl = (blob,nom) => { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); };

/* ── Excel (.xlsx) sans bibliothèque : archive ZIP non compressée (STORE) + SpreadsheetML minimal ── */
const CRC = (()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
const crc32 = b => { let c=~0; for(let i=0;i<b.length;i++) c=CRC[(c^b[i])&255]^(c>>>8); return (~c)>>>0; };
const zip = files => { const enc=new TextEncoder(), parts=[], cen=[]; let off=0;
  files.forEach(f=>{ const n=enc.encode(f.name), d=enc.encode(f.data), c=crc32(d), h=new DataView(new ArrayBuffer(30)), z=new DataView(new ArrayBuffer(46));
    [[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[12,0x21,2],[14,c,4],[18,d.length,4],[22,d.length,4],[26,n.length,2]].forEach(([o,v,s])=>s===4?h.setUint32(o,v,true):h.setUint16(o,v,true));
    [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[14,0x21,2],[16,c,4],[20,d.length,4],[24,d.length,4],[28,n.length,2],[42,off,4]].forEach(([o,v,s])=>s===4?z.setUint32(o,v,true):z.setUint16(o,v,true));
    parts.push(h.buffer,n,d); cen.push(z.buffer,n); off+=30+n.length+d.length; });
  const taille=cen.reduce((s,b)=>s+b.byteLength,0), e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,taille,true); e.setUint32(16,off,true);
  return new Blob(parts.concat(cen,[e.buffer]),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); };
const xe = v => String(v==null?'':v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', COLX = 'ABCDEFGHIJKLMNOP';
/* rows : [{c:[valeurs], b:gras}] ; nombre → cellule numérique, texte → chaîne en ligne */
const feuille = (rows,larg) => XML+'<worksheet xmlns="'+NS+'spreadsheetml/2006/main"><cols>'+larg.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'
  +rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.c.map((v,ci)=>{ if(v===''||v==null) return ''; const ref=COLX[ci]+(ri+1), s=r.b?' s="1"':'';
      return typeof v==='number' ? '<c r="'+ref+'"'+s+'><v>'+v+'</v></c>' : '<c r="'+ref+'"'+s+' t="inlineStr"><is><t xml:space="preserve">'+xe(v)+'</t></is></c>'; }).join('')+'</row>').join('')
  +'</sheetData></worksheet>';
const classeur = sheets => { const R_='relationships', T=NS+'officeDocument/2006/'+R_+'/';
  return zip([
    {name:'[Content_Types].xml', data:XML+'<Types xmlns="'+NS+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      +'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      +sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'},
    {name:'_rels/.rels', data:XML+'<Relationships xmlns="'+NS+'package/2006/'+R_+'"><Relationship Id="rId1" Type="'+T+'officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:'xl/workbook.xml', data:XML+'<workbook xmlns="'+NS+'spreadsheetml/2006/main" xmlns:r="'+NS+'officeDocument/2006/'+R_+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xe(s.nom)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'},
    {name:'xl/_rels/workbook.xml.rels', data:XML+'<Relationships xmlns="'+NS+'package/2006/'+R_+'">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+T+'worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')
      +'<Relationship Id="rIdS" Type="'+T+'styles" Target="styles.xml"/></Relationships>'},
    {name:'xl/styles.xml', data:XML+'<styleSheet xmlns="'+NS+'spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      +'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
      +'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'}
  ].concat(sheets.map((s,i)=>({name:'xl/worksheets/sheet'+(i+1)+'.xml', data:s.xml})))); };

/* Un onglet « Synthèse » puis un onglet par article (nom = référence, 31 caractères au plus) */
W.jstExcel = () => { const o=prets(); if(o) excelDe(o.P,o.R); };
/* o (facultatif, depuis l'état de stock) : lot → colonne N° de lot ; val → prix unitaire et valeur */
const excelDe = (P,R,o) => { o=o||{}; const vus=new Set(), V=v=>Math.round(v);
  const nomOk = s => { let n=String(s).replace(/[\[\]:*?\/\\]/g,'-').slice(0,31)||'Article', b=n, k=2; while(vus.has(n.toLowerCase())) n=b.slice(0,28)+' ('+(k++)+')'; vus.add(n.toLowerCase()); return n; };
  const synth = [{c:['Journal des stocks — synthèse'],b:1},{c:[crit(P)]},{c:[]},{c:['Référence','Désignation','Stock initial','Entrées','Sorties','Stock final','Mouvements'].concat(o.val?['Valeur finale']:[]),b:1}]
    .concat(R.map(g=>{ const t=tot(g); return {c:[g.r,g.lib,g.ini,t.e,t.s,g.fin,g.lignes.length].concat(o.val?[V(g.fin*g.pu)]:[])}; }));
  const tete = ['Date','Famille','Type','Site','Dépôt','Pièce'].concat(o.lot?['N° de lot']:[],['Utilisateur','Entrée','Sortie','Solde'],o.val?['Prix unitaire','Valeur mouvement','Valeur du stock']:[]);
  const iU = tete.indexOf('Utilisateur'), vide = n => Array(n).fill('');
  const sheets = [{nom:nomOk('Synthèse'), xml:feuille(synth,[14,34,13,11,11,13,12,14])}].concat(R.map(g=>{ const t=tot(g), pv=(mv,x)=>o.val?[V(g.pu),mv===null?'':V(mv),V(x*g.pu)]:[];
    const rows = [{c:['Journal des stocks — '+g.r+' · '+g.lib],b:1},{c:[crit(P)]},{c:[]},{c:tete,b:1},
      {c:['Stock initial'+(P.du?' au '+etsFr(P.du):'')].concat(vide(iU+2),[g.ini],pv(null,g.ini)),b:1}]
      .concat(g.lignes.map(m=>({c:[m.h,m.fam,m.nat,m.site,m.dep,m.doc].concat(o.lot?[m.lot||'']:[],[m.u,m.q>0?m.q:'',m.q<0?-m.q:'',m.solde],o.val?[V(g.pu),V(m.q*g.pu),V(m.solde*g.pu)]:[])})))
      .concat([{c:['Stock final'+(P.au?' au '+etsFr(P.au):'')].concat(vide(iU-1),[g.lignes.length+' mouvement(s)',t.e,t.s,g.fin],pv((t.e-t.s)*g.pu,g.fin)),b:1}]);
    return {nom:nomOk(g.r), xml:feuille(rows,[16,14,18,12,14,18].concat(o.lot?[14]:[],[14,10,10,11],o.val?[12,15,15]:[]))}; }));
  dl(classeur(sheets), nomFic('xlsx'));
  toast('Export Excel', R.length+' onglet'+(R.length>1?'s':'')+' article + synthèse · fichier téléchargé','ok');
};

/* ── Intégration dans Stocks › État de stock (type d'état « Journal des stocks ») : mêmes calculs que l'écran.
   Critères de l'état : du, date (= au), site, mag (= dépôt), de, a, fam, lot, val, meth, zero, grp, saut.
   Rupture (grp) : aucun = liste chronologique ; article ; dépôt ou site = solde recalculé par dépôt / site, détail par article.
   Chaque rupture = un tbody.ets-ga ; table.ets-saut → saut de page à chaque rupture (règle CSS de l'état de stock). ── */
const deEtat = p => ({de:p.de||'', a:p.a||'', q:'', site:p.site||'', dep:p.mag||'', du:p.du||'', au:p.date||'', fam:p.fam||''});
const optsDe = p => ({lot:!!p.lot, val:!!p.val, meth:p.meth||'CMUP', zero:!!p.zero, grp:p.grp||'aucun', saut:p.saut!==false});
const q2 = v => typeof etsQ2==='function' ? (etsQ2(v)||'0,00') : fq(v);
/* N° de lot, prix unitaire ; articles à stock final nul masqués si demandé */
const enrichir = (R,o) => { const LV = o.lot && typeof etsLotsMv==='function' ? etsLotsMv() : [];
  R.forEach(g=>{ g.pu = o.val && typeof etsPu==='function' ? etsPu(g.r,o.meth) : 0;
    g.lignes.forEach(m=>{ m.lot = o.lot && typeof etsLotDe==='function' ? etsLotDe({doc:m.doc,a:m.a,m:m.dep,q:m.q,h:m.h},LV) : ''; }); });
  return o.zero ? R.filter(g=>g.fin!==0) : R; };
/* Ruptures multiples (site › dépôt › article, niveaux lus par etsNiv de l'état de stock) ; sous un site ou un dépôt,
   le solde est celui de ce site / dépôt. Saut de page : un tbody.ets-ga à chaque groupe du niveau etsSautNiv. */
const niveaux = p => typeof etsNiv==='function' ? etsNiv(p) : [];
const sautNiv = p => typeof etsSautNiv==='function' ? etsSautNiv(p) : '';
W.JST = { FAM:FAM,
  lignes: p => enrichir(resultat(deEtat(p)),optsDe(p)).reduce((a,g)=>a.concat(g.lignes),[]),
  excel: p => { const P=deEtat(p), o=optsDe(p), R=enrichir(resultat(P),o); if(!R.length) return toast('Aucune ligne à exporter','Aucun mouvement ne correspond aux critères.','warn'); excelDe(P,R,o); },
  table: p => { const P=deEtat(p), o=optsDe(p), N=niveaux(p), sv=N.indexOf(sautNiv(p)), aucun=N.indexOf('article')<0, td=(v,r)=>'<td'+(r?' class="r"':'')+'>'+v+'</td>', V=v=>F(Math.round(v));
    const pad=(d,h)=>'<span style="padding-left:'+(d*14)+'px">'+h+'</span>', TB='</tbody><tbody class="ets-ga">';
    const H=['Date','Type de mouvement'].concat(aucun?['Article']:[],['Site','Dépôt','Document'],o.lot?['N° de lot']:[],['Utilisateur','Entrée','Sortie','Solde'],o.val?['Prix unitaire','Valeur mouvement','Valeur du stock']:[]);
    const nc=H.length, iE=H.indexOf('Entrée'), pv=(g,mv,x)=>o.val?td(V(g.pu),1)+td(mv===null?'':V(mv),1)+td(V(x*g.pu),1):'';
    const ligne = (m,g) => '<tr>'+td(esc((m.d?etsFr(m.d):'')+' '+(typeof etsHeure==='function'?etsHeure(m.h):'')))+td(esc(m.fam)+(m.nat!==m.fam?' · '+esc(m.nat):''))
      +(aucun?td(esc(g.r)+' - '+esc(g.lib)):'')+td(esc(m.site))+td(esc(m.dep))+td(esc(m.doc))+(o.lot?td(esc(m.lot||'—')):'')+td(esc(m.u))
      +td(m.q>0?q2(m.q):'',1)+td(m.q<0?q2(-m.q):'',1)+td(q2(m.solde),1)+(o.val?td(V(g.pu),1)+td(V(m.q*g.pu),1)+td(V(m.solde*g.pu),1):'')+'</tr>';
    const article = (g,d) => { const t=tot(g);
      return '<tr class="'+(d?'ets-g2':'ets-g1')+'"><td colspan="'+nc+'">'+pad(d,esc(g.r)+' - '+esc(g.lib))+'</td></tr>'
        +'<tr class="ets-t"><td colspan="'+(iE+2)+'">Stock initial'+(P.du?' au '+etsFr(P.du):'')+'</td>'+td(q2(g.ini),1)+pv(g,null,g.ini)+'</tr>'
        +g.lignes.map(m=>ligne(m,g)).join('')
        +'<tr class="ets-t"><td colspan="'+iE+'">Sous-total '+esc(g.r)+' · stock final'+(P.au?' au '+etsFr(P.au):'')+'</td>'+td(q2(t.e),1)+td(q2(t.s),1)+td(q2(g.fin),1)+pv(g,(t.e-t.s)*g.pu,g.fin)+'</tr>'; };
    const totaux = (cl,lb,R) => { const e=R.reduce((s,g)=>s+tot(g).e,0), s_=R.reduce((s,g)=>s+tot(g).s,0);
      return '<tr class="'+cl+'"><td colspan="'+iE+'">'+lb+'</td>'+td(q2(e),1)+td(q2(s_),1)+'<td></td>'+(o.val?'<td></td>'+td(V(R.reduce((s,g)=>s+(tot(g).e-tot(g).s)*g.pu,0)),1)+td(V(R.reduce((s,g)=>s+g.fin*g.pu,0)),1):'')+'</tr>'; };
    /* rec(portée, niveau, déjà coupé) → {h, R} ; brk = tbody de saut avant l'en-tête du groupe */
    const rec = (Ps,d,deja) => { const n=N[d];
      if(n==='site' || n==='depot'){ const S=n==='site', deps=[...new Set(X.mvt.map(m=>m[3]).filter(v=>v && dansPortee(v,Ps)))];
        const vals=[...new Set(S?deps.map(etsSiteDe).filter(Boolean):deps)].sort((x,y)=>x.localeCompare(y)); let h='', R=[], j=0;
        vals.forEach(v=>{ const r=rec(Object.assign({},Ps,S?{site:v}:{dep:v}),d+1,d<=sv); if(!r.R.length) return;
          const lb=S?'Site : '+esc(v):'Dépôt : '+esc(v)+' · '+esc(typeof etsDepNom==='function'?etsDepNom(v):v), brk=d<=sv && !(j===0&&deja); j++;
          h+=(brk?TB:'')+'<tr class="'+(d?'ets-g2':'ets-g1')+'"><td colspan="'+nc+'">'+pad(d,lb)+'</td></tr>'+r.h+totaux('ets-t',pad(d,'Total '+lb),r.R); R=R.concat(r.R); });
        return {h:h, R:R}; }
      const R=enrichir(resultat(Ps),o);
      if(n==='article') return {h:R.map((g,j)=>(d<=sv && !(j===0&&deja)?TB:'')+article(g,d)).join(''), R:R};
      /* sans rupture par article : liste chronologique, colonne Article, solde par article dans la portée */
      const L=[]; R.forEach(g=>g.lignes.forEach(m=>L.push({m:m,g:g}))); L.sort((x,y)=>cle(x.m).localeCompare(cle(y.m)) || y.m.i-x.m.i);
      /* 1res lignes : stock initial de départ de CHAQUE article de la portée (site / dépôt de la rupture), avant les mouvements.
         Colonnes : libellé sur Date + Type, l'article dans sa colonne, stock initial dans Solde (valeur dans Valeur du stock) */
      const ini = R.map(g=>'<tr class="ets-t"><td colspan="2">Stock initial'+(P.du?' au '+etsFr(P.du):'')+'</td>'+td(esc(g.r)+' - '+esc(g.lib))
        +'<td colspan="'+(iE-1)+'"></td>'+td(q2(g.ini),1)+pv(g,null,g.ini)+'</tr>').join('');
      return {h:ini+L.map(x=>ligne(x.m,x.g)).join(''), R:R}; };
    const r=rec(P,0,false);
    return '<table class="ets-tbl'+(sv>=0?' ets-saut':'')+'"><thead><tr>'+H.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'
      +r.h+'</tbody><tbody>'+totaux('ets-t ets-tg','TOTAL GÉNÉRAL',r.R)+'</tbody></table>'; }
};

/* ── PDF : impression du navigateur (« Enregistrer au format PDF »), saut de page à chaque article,
   en-tête de l'article répété sur chaque page (thead). ── */
W.jstPdf = () => { const o=prets(); if(!o) return; const {P,R}=o, n=v=>fq(v);
  const old=document.getElementById('jst-imp'); if(old) old.remove();
  const css = '<style>#jst-imp{display:none}@media print{body.jst-imp>*:not(#jst-imp){display:none!important}body.jst-imp #jst-imp{display:block}'
    +'#jst-imp{font:9pt Arial,sans-serif;color:#000}#jst-imp .sec{break-before:page;page-break-before:always}#jst-imp .sec:first-of-type{break-before:auto;page-break-before:auto}'
    +'#jst-imp table{width:100%;border-collapse:collapse}#jst-imp td,#jst-imp th{border:1px solid #999;padding:3px 5px}#jst-imp thead th{background:#eee}'
    +'#jst-imp th.tt{background:#fff;border:none;text-align:left;padding:0 0 6px}#jst-imp .n{text-align:right}#jst-imp tr{break-inside:avoid}#jst-imp tr.t td{font-weight:bold;background:#f3f3f3}'
    +'@page{size:A4 landscape;margin:12mm}}</style>';
  const H = ['Date','Famille','Type','Site','Dépôt','Pièce','Utilisateur','Entrée','Sortie','Solde'];
  const sec = g => { const t=tot(g);
    return '<div class="sec"><table><thead><tr><th class="tt" colspan="10"><div style="font-size:13pt">Journal des stocks</div><div>'+esc(DB.societe||'')+' · '+esc(crit(P))+'</div>'
      +'<div style="font-size:11pt;margin-top:4px">'+esc(g.r)+' · '+esc(g.lib)+'</div></th></tr><tr>'+H.map((h,i)=>'<th'+(i>6?' class="n"':'')+'>'+h+'</th>').join('')+'</tr></thead><tbody>'
      +'<tr class="t"><td colspan="9">Stock initial'+(P.du?' au '+etsFr(P.du):'')+'</td><td class="n">'+n(g.ini)+'</td></tr>'
      +g.lignes.map(m=>'<tr><td>'+esc(m.h)+'</td><td>'+m.fam+'</td><td>'+esc(m.nat)+'</td><td>'+esc(m.site)+'</td><td>'+esc(m.dep)+'</td><td>'+esc(m.doc)+'</td><td>'+esc(m.u)+'</td>'
        +'<td class="n">'+(m.q>0?n(m.q):'')+'</td><td class="n">'+(m.q<0?n(-m.q):'')+'</td><td class="n">'+n(m.solde)+'</td></tr>').join('')
      +'<tr class="t"><td colspan="7">Stock final'+(P.au?' au '+etsFr(P.au):'')+' · '+g.lignes.length+' mouvement(s)</td><td class="n">'+n(t.e)+'</td><td class="n">'+n(t.s)+'</td><td class="n">'+n(g.fin)+'</td></tr>'
      +'</tbody></table></div>'; };
  const d=document.createElement('div'); d.id='jst-imp'; d.innerHTML=css+R.map(sec).join(''); document.body.appendChild(d);
  const fin = () => { document.body.classList.remove('jst-imp'); d.remove(); window.removeEventListener('afterprint',fin); };
  window.addEventListener('afterprint',fin); document.body.classList.add('jst-imp'); window.print();
};

/* ── Écran : pagination des mouvements avec report de solde d'une page à l'autre ── */
const COLS = ['Date','Mouvement','Site','Dépôt','>Entrée','>Sortie','>Solde','Pièce','Utilisateur'];
const tableau = (R,P) => { const nc=COLS.length, td=(v,r)=>'<td'+(r?' class="n"':'')+'>'+v+'</td>';
  const L=[]; R.forEach(g=>g.lignes.forEach((m,k)=>L.push({g:g,m:m,k:k})));
  const pp=X.jst.pp||25, nbP=Math.max(1,Math.ceil(L.length/pp)), page=Math.min(Math.max(1,X.jst.page||1),nbP); X.jst.page=page;
  const sl=L.slice((page-1)*pp, page*pp);
  const solde = (lb,v,bord) => '<td class="n"'+(bord?'':'')+'><span class="mini">'+lb+'</span><br><b>'+fq(v)+'</b></td>';
  let corps='';
  for(let i=0;i<sl.length;){ const g=sl[i].g; let j=i; while(j<sl.length && sl[j].g===g) j++;
    const run=sl.slice(i,j), deb=run[0].k===0, finG=run[run.length-1].k===g.lignes.length-1;
    corps += '<tr style="background:var(--neutral-100,#f3f4f6)"><td colspan="6" style="padding-top:12px"><b>'+esc(g.r)+'</b> · '+esc(g.lib)+(deb?'':' <span class="mini">(suite)</span>')+'</td>'
      +(deb ? solde('Stock initial'+(P.du?' au '+etsFr(P.du):''),g.ini) : solde('Report page précédente',g.lignes[run[0].k-1].solde))+'<td colspan="2"></td></tr>'
      +run.map(({m})=>{ const R_=m.nat==='Réévaluation', v=m.x||{};
        return '<tr>'+td(esc(m.h))+td(xb(m.fam,TON[m.fam])+'<div class="mini">'+esc(m.nat)+(R_?' · CMUP '+F(v.cmup0||0)+' → '+F(v.cmup1||0):'')+'</div>')
          +td(esc(m.site||'—'))+td(esc(m.dep||'—'))
          +td(m.q>0?'<b style="color:var(--ok)">+'+fq(m.q)+'</b>':(R_?'<span class="mini">valeur '+(v.ecV>0?'+':'')+F(v.ecV||0)+' Ar</span>':''),1)
          +td(m.q<0?'<b style="color:var(--danger)">−'+fq(-m.q)+'</b>':'',1)
          +td('<b>'+fq(m.solde)+'</b>',1)+td(lien(m.doc))+td(esc(m.u||'—'))+'</tr>'; }).join('');
    if(finG){ const t=tot(g);
      corps += '<tr style="border-bottom:2px solid var(--line,#d0d5dd)"><td colspan="4" style="text-align:right"><span class="mini">Total '+esc(g.r)+' · '+g.lignes.length+' mouvement'+(g.lignes.length>1?'s':'')+'</span></td>'
        +td('<b>+'+fq(t.e)+'</b>',1)+td('<b>−'+fq(t.s)+'</b>',1)+solde('Stock final'+(P.au?' au '+etsFr(P.au):''),g.fin)+'<td colspan="2"></td></tr>'; }
    else corps += '<tr style="border-bottom:2px dashed var(--line,#d0d5dd)"><td colspan="6" style="text-align:right"><span class="mini">'+esc(g.r)+' continue page suivante</span></td>'
        +solde('À reporter',run[run.length-1].m.solde)+'<td colspan="2"></td></tr>';
    i=j; }
  const nb=L.length, E=R.reduce((s,g)=>s+tot(g).e,0), S_=R.reduce((s,g)=>s+tot(g).s,0);
  const bt = (t,p,ti) => '<button class="b b-s b-sm" title="'+ti+'"'+(p<1||p>nbP||p===page?' disabled':'')+' onclick="jstPage('+p+')">'+t+'</button>';
  const nav = '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'
    +(nbP>1 ? bt('«',1,'Première page')+bt('‹',page-1,'Page précédente')+'<span class="mini">Page <b>'+page+'</b> / '+nbP+'</span>'+bt('›',page+1,'Page suivante')+bt('»',nbP,'Dernière page') : '')
    +'<span class="mini" style="margin-left:6px">Lignes par page</span>'+xsel([25,50,100],pp,'jstPp(+this.value)','72px')
    +'<span class="mini">'+(nb?((page-1)*pp+1)+'–'+Math.min(page*pp,nb)+' sur '+nb:'0')+'</span></div>';
  return '<div style="display:flex;justify-content:flex-end;margin-bottom:8px">'+nav+'</div>'
    +'<div class="tw"><table><thead><tr>'+COLS.map(h=>'<th'+(h[0]==='>'?' class="r"':'')+'>'+esc(h.replace(/^>/,''))+'</th>').join('')+'</tr></thead><tbody>'
    +(corps||'<tr><td colspan="'+nc+'" style="text-align:center;color:var(--ink-3);padding:26px">Aucun mouvement ne correspond aux critères</td></tr>')
    +'</tbody></table><div class="tfoot"><span><b>'+nb+'</b> mouvement'+(nb>1?'s':'')+' · <b>'+R.length+'</b> article'+(R.length>1?'s':'')+' · entrées <b>+'+fq(E)+'</b> · sorties <b>−'+fq(S_)+'</b></span>'
    +nav+'</div></div>';
};

xscr('/stocks/historique','Journal des stocks',['Stocks','Journal des stocks'],'STOCK_CONSULTATION',()=>{
  const f=X.jst.f, P=X.jst.ok, arts=etsArts().map(a=>[a.r,a.r+' · '+a.d]), deps=DB.depots.filter(d=>depOk(d.c) && (!f.site||d.site===f.site));
  const lb = t => '<span class="mini" style="white-space:nowrap">'+t+'</span>', bloc = h => '<div class="f" style="flex-direction:row;align-items:center;gap:4px;flex:none">'+h+'</div>';
  const dt = (k,t) => bloc(lb(t)+'<input type="date" value="'+esc(f[k])+'" onchange="jstF(\''+k+'\',this.value)" style="width:128px">');
  /* une seule ligne : pas de retour, défilement horizontal sur petit écran */
  return '<div class="filters" style="flex-wrap:nowrap;overflow-x:auto;gap:6px;padding-bottom:2px">'
      +bloc(lb('Réf. de')+xsel([['','Première']].concat(arts),f.de,"jstF('de',this.value)",'125px'))
      +bloc(lb('à')+xsel([['','Dernière']].concat(arts),f.a,"jstF('a',this.value)",'125px'))
      +'<input placeholder="Pièce, utilisateur…" value="'+esc(f.q)+'" onchange="jstF(\'q\',this.value)" style="width:135px;flex:none">'
      +xsel([['','Tous sites']].concat(etsSites().map(s=>[s,s])),f.site,"jstF('site',this.value)",'120px')
      +xsel([['','Tous dépôts']].concat(deps.map(d=>[d.c,d.c+' · '+d.n])),f.dep,"jstF('dep',this.value)",'145px')
      +xsel([['','Tous types']].concat(FAM.map(x=>[x,x])),f.fam,"jstF('fam',this.value)",'130px')
      +dt('du','Du')+dt('au','Au')
      +'<button class="b b-p b-sm" onclick="jstAfficher()">Afficher</button>'
      +'<button class="b b-s b-sm" onclick="jstRaz()">Réinitialiser</button></div>'
    +(P ? tableau(resultat(P),P)
        : xnote('Choisissez les critères (plage d\'articles, site, dépôt, période, type de mouvement) puis cliquez sur « Afficher ». '
          +'La liste est regroupée par référence article, avec le stock initial, le solde après chaque mouvement et le stock final.','i'));
},{sub:'Historique détaillé des entrées, sorties, transferts, inventaires et régularisations · regroupé par article avec solde',
   acts:()=>xbtn('Excel (un onglet par article)','jstExcel()')+' '+xbtn('PDF','jstPdf()')});

/* Menu « Journal des stocks » retiré (2026-11-23) : le journal s'édite dans Stocks › État de stock (type « Journal des stocks »).
   L'écran /stocks/historique reste accessible par lien. Retrait des entrées simples et des sous-menus (ext-menus.js). */
const RT_J='/stocks/historique';
(typeof NAV!=='undefined'?NAV:[]).forEach(n=>{ if(!n.sub) return;
  n.sub = n.sub.filter(s=>s[1]!==RT_J || Array.isArray(s[3]));
  n.sub.forEach(g=>{ if(!Array.isArray(g[3])) return; g[3]=g[3].filter(s=>s[1]!==RT_J); g[2]=(g[2]||[]).filter(r=>r!==RT_J); if(g[1]===RT_J && g[3][0]) g[1]=g[3][0][1]; }); });
})();
