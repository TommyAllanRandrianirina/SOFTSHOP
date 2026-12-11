/* ══════════════════════════════════════════════════════════════════
   SECTION STOCKS : VALORISATION AU CMUP ET GESTION DES LOTS (application réelle SoftShop)
   1. Valorisation : par article, répartition par dépôt avec total consolidé, historique mensuel de la valeur
      (courbe), journal des mouvements avec CMUP et valeur après chaque mouvement, filtre de période.
      Règle : une entrée recalcule le CMUP ; une sortie se valorise au CMUP courant.
   2. Lots : chaque lot porte son coût unitaire ; la date limite est facultative ; la réception sur un lot existant
      moyenne le coût sur la quantité disponible ; l'ajustement remplace la quantité (la quantité initiale ne
      monte que vers le haut) ; réception de plusieurs lots en une seule saisie, avec collage de lignes.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W_ = window;
const AUJ = '14/08/2026';
const ko = (t,d) => { toast(t,d||'','err'); };
const jdn = d => { const p=d.split('/').map(Number); return Math.round(Date.UTC(p[2],p[1]-1,p[0])/864e5); };
const user = () => (ROLES[S.role]||{}).u||'Utilisateur';
const DEPN = {'Magasin Analakely':'DEP-VENTE','Dépôt Ivato':'DEP-IVATO','Réserve centrale':'DEP-RESERVE'};
const NOMS = Object.keys(DEPN);
const depCode = n => DEPN[n]||'DEP-VENTE';
const lots = () => ((X.shop&&X.shop.lt)||[]);
const hm = () => new Date().toTimeString().slice(0,5);
const mvtDate = () => AUJ.slice(0,5)+' '+hm();
const stocke = () => ARTS().filter(a=>a.q!==null);
const iso2fr = d => d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
const fr2iso = d => d?d.slice(6,10)+'-'+d.slice(3,5)+'-'+d.slice(0,2):'';
const MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const hash = s => { let h=7; for(const c of s) h=(h*31+c.charCodeAt(0))%100003; return h; };
const bar = items => '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:12px">'+items.join('')+'</div>';
const lab = (l,h) => '<div class="f" style="margin:0"><label>'+l+'</label>'+h+'</div>';
const dd = j => { const d=new Date(j*864e5); return ('0'+d.getUTCDate()).slice(-2)+'/'+('0'+(d.getUTCMonth()+1)).slice(-2)+'/'+d.getUTCFullYear(); };

/* Les lots existants reçoivent un coût (CMUP de l'article) et une quantité initiale. */
lots().forEach(l=>{ const a=artDe(l.ref); if(l.c==null) l.c=a?a.cmup:0; if(l.ini==null) l.ini=Math.max(l.q,Math.round(l.q*1.5)); });

X.va2 = {r:'ART-00412',from:'2026-03-01',to:'2026-08-14',dep:'*'};

/* ── Journal de valorisation d'un article : mouvements de démonstration avant les mouvements réels, rejoués au CMUP ── */
function journal(ref){ const a=artDe(ref), c0=a.cmup||0, q0=a.q||0, h=hash(ref);
  const reels=X.mvt.filter(m=>m[4]===ref&&m[1]!=='Transfert').map(m=>({j:jdn(m[0].slice(0,5)+'/2026'),t:m[0],nat:m[1],doc:m[2],dep:m[3],q:m[5],reel:true})).reverse();
  const j0=reels.length?reels[0].j:jdn(AUJ), demo=[]; let k=0;
  for(let mth=0; mth<6; mth++){ const j=jdn('15/'+('0'+(3+mth)).slice(-2)+'/2026');
    if(j+3>=j0) break; const e=Math.max(5,Math.round((20+(h+mth*13)%60)*Math.max(1,q0/40)));
    demo.push({j:j-9,t:dd(j-9).slice(0,5),nat:'Réception',doc:'BRC-2026-'+('000'+(60+k++)).slice(-6),dep:'DEP-RESERVE',q:e,reel:false});
    demo.push({j:j+3,t:dd(j+3).slice(0,5),nat:'Vente',doc:'FV-2026-'+('000'+(90+k++)).slice(-6),dep:'DEP-VENTE',q:-Math.max(2,Math.round(e*(.35+((h+mth)%5)/10))),reel:false}); }
  const L=demo.concat(reels), net=()=>L.reduce((s,m)=>s+m.q,0); let ouv=q0-net();
  if(ouv<0){ /* sorties de démonstration réduites pour que le stock d'ouverture reste positif */
    for(let t=0;t<60&&ouv<0;t++){ L.forEach(m=>{ if(m.reel) return; m.q=m.q<0?Math.min(0,Math.round(m.q*.8)):Math.max(1,Math.round(m.q*.7)); }); ouv=q0-net(); }
    if(ouv<0) ouv=0; }
  /* Écart entre le stock reconstitué et le stock réel (mouvements non rejoués, comme les transferts) : régularisation en fin de période. */
  const ecart=q0-(ouv+net()); if(ecart!==0) L.push({j:jdn(AUJ),t:AUJ.slice(0,5),nat:'Régularisation d\'écart',doc:'—',dep:'—',q:ecart,reel:false});
  const cout={}; let n=0; L.forEach((m,i)=>{ if(m.q>0) cout[i]=Math.round(c0*(.93+((h+(n++)*7)%15)/100)); });
  const rejoue=cts=>{ let q=ouv, c=Math.round(c0*.95); const pts=[]; L.forEach((m,i)=>{
      if(m.q>0){ const ce=cts[i]; c=(q+m.q)>0?(q*c+m.q*ce)/(q+m.q):ce; q+=m.q; pts.push({m:m,qin:m.q,qout:0,pu:ce,cmup:c,q:q,v:q*c}); }
      else { const out=-m.q; q-=out; pts.push({m:m,qin:0,qout:out,pu:c,cmup:c,q:q,v:q*c}); } }); return {pts:pts,c:c,q:q}; };
  let r=rejoue(cout); const ents=Object.keys(cout).map(Number);
  if(ents.length){ const li=ents[ents.length-1], m=L[li], qAv=r.pts[li].q-m.q, cAv=li>0?r.pts[li-1].cmup:Math.round(c0*.95), ce=(c0*(qAv+m.q)-qAv*cAv)/m.q;
    if(ce>0&&isFinite(ce)){ cout[li]=Math.round(ce*100)/100; r=rejoue(cout); } }
  return {pts:r.pts,ouv:ouv}; }

W_.vaSet = (k,v) => { X.va2[k]=v; render(); };
function courbe(M){ if(!M.length) return xnote('Période vide.','i'); const W=520,H=210,pl=64,pr=14,pt=14,pb=34, mx=Math.max.apply(null,M.map(m=>m.v))||1, mn=Math.min.apply(null,M.map(m=>m.v)), lo=Math.max(0,mn-(mx-mn)*.2), sp=(mx-lo)||1;
  const x=i=>pl+(M.length>1?i*(W-pl-pr)/(M.length-1):(W-pl-pr)/2), y=v=>pt+(H-pt-pb)*(1-(v-lo)/sp), d=M.map((m,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(m.v).toFixed(1)).join(' ');
  let g=''; for(let k=0;k<=3;k++){ const v=lo+sp*k/3, yy=y(v); g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'" stroke="var(--line)"/><text x="'+(pl-6)+'" y="'+(yy+4).toFixed(1)+'" text-anchor="end" font-size="10" fill="var(--ink-3)">'+F(v)+'</text>'; }
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto" role="img" aria-label="Valeur du stock par mois">'+g
   +'<path d="'+d+'" fill="none" stroke="var(--accent)" stroke-width="2.2"/>'
   +M.map((m,i)=>'<circle cx="'+x(i).toFixed(1)+'" cy="'+y(m.v).toFixed(1)+'" r="3.6" fill="var(--accent)"><title>'+m.l+' · '+F(m.v)+' Ar · CMUP '+F(m.c)+'</title></circle><text x="'+x(i).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="10" fill="var(--ink-3)">'+m.l+'</text>').join('')+'</svg>'
   +'<div class="mini" style="margin-top:4px">Valeur du stock en fin de mois (Ar). Survolez un point pour le détail.</div>'; }

function valo(){ const V=X.va2, a=artDe(V.r), J=journal(V.r), lo=jdn(iso2fr(V.from)), hi=jdn(iso2fr(V.to));
  const pts=J.pts.filter(p=>p.m.j>=lo&&p.m.j<=hi), mois=[];
  for(let y=2026,m=0; y<2027&&m<12; m++){ const fin=Math.round(Date.UTC(y,m+1,0)/864e5), deb=Math.round(Date.UTC(y,m,1)/864e5); if(fin<lo||deb>hi) continue;
    const fm=Math.min(fin,hi); let last=null; J.pts.forEach(p=>{ if(p.m.j<=fm) last=p; }); const q=last?last.q:J.ouv, c=last?last.cmup:Math.round(a.cmup*.95); mois.push({l:MOIS[m]+' '+String(y).slice(2),q:q,c:c,v:q*c}); }
  const DD=DB.depots.filter(d=>d.c!=='DEP-QUAR'), bruts=DD.map(d=>Math.max(0,stkLigne(V.r,d.c).re)), sb=bruts.reduce((x,y)=>x+y,0);
    /* La quantité totale de l'article fait foi ; sa répartition suit les proportions par dépôt. */
    let rest=a.q||0; const parts=DD.map((d,i)=>{ const q=sb>0?Math.round((a.q||0)*bruts[i]/sb):(i===0?(a.q||0):0); return q; }); const dif=(a.q||0)-parts.reduce((x,y)=>x+y,0); parts[0]+=dif;
    const depRows=DD.map((d,i)=>({d:d,q:parts[i]})).filter(x=>V.dep==='*'||x.d.c===V.dep), tq=depRows.reduce((s,x)=>s+x.q,0);
  return xnote('<b>Règle du CMUP.</b> Chaque entrée recalcule le coût moyen unitaire pondéré ; chaque sortie est valorisée au CMUP du moment. L\'historique est rejoué mouvement par mouvement (les mouvements antérieurs au 06/08 sont des données de démonstration).','i')
   +bar([lab('Article',xsel(stocke().map(x=>[x.r,x.r+' · '+x.d]),V.r,"vaSet('r',this.value)",'320px')),lab('Du','<input type="date" value="'+V.from+'" onchange="vaSet(\'from\',this.value)">'),lab('Au','<input type="date" value="'+V.to+'" onchange="vaSet(\'to\',this.value)">'),
     lab('Dépôt',xsel([['*','Tous les dépôts']].concat(DB.depots.filter(d=>d.c!=='DEP-QUAR').map(d=>[d.c,d.c+' · '+d.n])),V.dep,"vaSet('dep',this.value)",'230px'))])
   +xgrid(xkpi('Quantité',FQ(tq),a.u)+xkpi('CMUP',F(a.cmup),'Ar')+xkpi('Valeur du stock',F(tq*a.cmup),'Ar')+xkpi('Mouvements de la période',pts.length,'')
    +xcard('Répartition par dépôt',xtable(['Dépôt','>Quantité','>CMUP','>Valeur du stock'],depRows.map(x=>[x.d.c+' · '+esc(x.d.n),FQ(x.q),F(a.cmup),F(x.q*a.cmup)]).concat([['<b>Total consolidé</b>','<b>'+FQ(tq)+'</b>','<b>'+F(a.cmup)+'</b>','<b>'+F(tq*a.cmup)+'</b>']]),
       '<span>Dans la maquette, le CMUP est identique pour chaque dépôt.</span>'),'c6')
    +xcard('Évolution mensuelle de la valeur',courbe(mois),'c6')
    +xcard('Journal de valorisation',pts.length?xtable(['Date','Mouvement','Pièce','Dépôt','>Entrée','>Sortie','>Coût unitaire','>CMUP après','>Valeur après'],pts.slice().reverse().slice(0,40).map(p=>[p.m.t,esc(p.m.nat)+(p.m.reel?'':' <span class="mini">démo</span>'),'<span class="mono">'+esc(p.m.doc)+'</span>',p.m.dep,p.qin?'+'+FQ(p.qin):'—',p.qout?'−'+FQ(p.qout):'—',F(p.pu),'<b>'+F(p.cmup)+'</b>',F(p.v)]),
      '<span>'+pts.length+' mouvement(s) sur la période · 40 derniers affichés</span>'):xnote('Aucun mouvement sur cette période.','i'),'c12')); }

(function(){ const o=SCR['/stocks/valorisation']; if(!o||!o.r) return; const r0=o.r;
  o.r=function(){ const base=r0.apply(this,arguments);
    return base+'<div style="height:18px"></div><h3 style="margin:0 0 10px;font-size:15px">Historique de valorisation d\'un article</h3>'+valo(); }; })();

/* ══════════ Lots : coût, date facultative, réception, ajustement, réception en masse ══════════ */
function mvtLot(type,l,q){ const a=artDe(l.ref); a.q+=q; const s=DB.stkDep[l.ref]&&DB.stkDep[l.ref][depCode(l.dep)]; if(s) s.re+=q; X.mvt.unshift([mvtDate(),type,l.lot,depCode(l.dep),l.ref,q,user()]); }
/* Réception sur un lot : crée le lot ou le réalimente (coût moyenné sur la quantité disponible). */
function recevoir(r,dep,num,q,cout,dlc){ const ex=lots().find(l=>l.lot===num&&l.ref===r&&l.dep===dep);
  if(ex){ const nq=ex.q+q; ex.c=nq>0?Math.round((ex.q*ex.c+q*cout)/nq*100)/100:cout; ex.q=nq; ex.ini+=q; if(dlc&&!ex.dlc) ex.dlc=dlc; mvtLot('Réception de lot',ex,q); return {l:ex,neuf:false}; }
  const l={lot:num,ref:r,dep:dep,q:q,ini:q,c:cout,dlc:dlc||''}; X.shop.lt.push(l); mvtLot('Création de lot',l,q); return {l:l,neuf:true}; }
const val = l => l.q*l.c;
const verifLigne = (num,q,cout) => !num?'Numéro de lot obligatoire':!(q>0)?'La quantité doit être supérieure à 0':(cout<0||isNaN(cout))?'Le coût unitaire est invalide':null;

W_.lotNouveauOk = () => { const m=mb(), g=k=>m.querySelector('[data-k='+k+']'), r=g('lr').value, dep=g('ld').value, num=g('ln').value.trim().toUpperCase(), q=xnum(g('lq').value), cout=g('lcu').value.trim()===''?artDe(r).cmup:xnum(g('lcu').value), dlc=iso2fr(g('ldl').value);
  const e=verifLigne(num,q,cout); if(e) return ko('Saisie incomplète',e);
  const R=recevoir(r,dep,num,q,cout,dlc); closeModal(); render(); toast(R.neuf?'Lot créé':'Lot réalimenté',num+' · '+FQ(q)+' · coût '+F(R.l.c)+' Ar'+(R.l.dlc?' · DLC '+R.l.dlc:' · sans date limite')); };
W_.lotRecevoirOk = i => { const l=X.shop.lt[i], m=mb(), q=xnum(m.querySelector('[data-k=rq]').value), cv=m.querySelector('[data-k=rc]').value.trim(), c=cv===''?l.c:xnum(cv);
  const e=verifLigne(l.lot,q,c); if(e) return ko('Saisie incomplète',e); const av=l.c; recevoir(l.ref,l.dep,l.lot,q,c,''); closeModal(); render(); toast('Lot réalimenté',l.lot+' · +'+FQ(q)+' · coût moyen '+F(av)+' → '+F(l.c)+' Ar'); };
W_.lotAjusterOk = i => { const l=X.shop.lt[i], m=mb(), v=m.querySelector('[data-k=lc]').value, cv=m.querySelector('[data-k=lcc]').value.trim(); if(String(v).trim()==='') return ko('Quantité comptée obligatoire'); const q=xnum(v); if(q<0) return ko('Quantité invalide','La quantité comptée ne peut pas être négative.');
  const d=q-l.q, nc=cv===''?null:xnum(cv); if(d===0&&(nc==null||nc===l.c)){ closeModal(); return toast('Aucun écart','Le lot est déjà à '+FQ(q)); }
  if(nc!=null) l.c=nc; l.q=q; if(q>l.ini) l.ini=q; if(d!==0) mvtLot('Ajustement de lot',l,d); closeModal(); render(); toast('Lot ajusté',l.lot+' · '+(d>0?'+':'')+FQ(d)+(nc!=null?' · coût '+F(nc)+' Ar':'')+' · mouvement créé'); };
W_.lotSupprimer = i => { const l=X.shop.lt[i]; if(l.q>0) return ko('Lot non vide','Ajustez le lot à 0 avant de le supprimer.'); X.shop.lt.splice(i,1); render(); toast('Lot supprimé',l.lot+' · l\'historique des mouvements est conservé'); };

xmodal('lot-new',()=>({s:'m',t:'Nouveau lot',b:'<div class="frow fr2"><div class="f"><label>Article <span class="req">*</span></label><select data-k="lr">'+stocke().map(a=>'<option value="'+a.r+'">'+a.r+' · '+esc(a.d)+'</option>').join('')+'</select></div>'
  +'<div class="f"><label>Dépôt <span class="req">*</span></label><select data-k="ld">'+NOMS.map(n=>'<option>'+n+'</option>').join('')+'</select></div></div>'
  +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>N° de lot <span class="req">*</span></label><input data-k="ln" placeholder="ex. L2609-A"><span class="hint">Unique par article et dépôt. Un numéro existant réalimente le lot.</span></div><div class="f"><label>Quantité reçue <span class="req">*</span></label><input class="num" data-k="lq"></div></div>'
  +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Coût unitaire (Ar)</label><input class="num" data-k="lcu" placeholder="CMUP de l\'article"></div><div class="f"><label>Date limite</label><input type="date" data-k="ldl"><span class="hint">Facultative : un numéro de série ou de fabrication ne périme pas.</span></div></div>',
  f:xpied(0,'lotNouveauOk()','Enregistrer le lot')}));
xmodal('lot-rec',i=>{ const l=X.shop.lt[i]; return {s:'m',t:'Réceptionner sur le lot '+l.lot,b:'<p><b>'+esc(artDe(l.ref).d)+'</b> · '+l.dep+'<br><span class="mini">Disponible '+FQ(l.q)+' · coût actuel '+F(l.c)+' Ar</span></p><div class="frow fr2"><div class="f"><label>Quantité reçue <span class="req">*</span></label><input class="num" data-k="rq"></div><div class="f"><label>Coût unitaire reçu (Ar)</label><input class="num" data-k="rc" placeholder="'+F(l.c)+'"></div></div><div class="mini" style="margin-top:8px">Le coût du lot est moyenné sur la quantité disponible ; ce qui est déjà sorti garde son coût d\'alors.</div>',f:xpied(0,'lotRecevoirOk('+i+')','Réceptionner')}; });
xmodal('lot-aj',i=>{ const l=X.shop.lt[i]; return {s:'m',t:'Ajuster le lot '+l.lot,b:'<p><b>'+esc(artDe(l.ref).d)+'</b> · '+l.dep+' · '+(l.dlc?'DLC '+l.dlc:'sans date limite')+'<br><span class="mini">Disponible '+FQ(l.q)+' / initial '+FQ(l.ini)+' · coût '+F(l.c)+' Ar</span></p><div class="frow fr2"><div class="f"><label>Quantité comptée <span class="req">*</span></label><input class="num" data-k="lc" value="'+l.q+'"></div><div class="f"><label>Coût unitaire (Ar)</label><input class="num" data-k="lcc" placeholder="'+F(l.c)+'"></div></div><div class="mini" style="margin-top:8px">L\'écart est enregistré en mouvement « Ajustement de lot ». La quantité initiale ne monte que si le comptage dépasse le cumul reçu.</div>',f:xpied(0,'lotAjusterOk('+i+')','Ajuster')}; });

/* ── Réception de plusieurs lots en une saisie ── */
const ligneMasse = v => { v=v||{}; return '<tr data-lm="1"><td><select data-c="r" style="min-width:190px">'+stocke().map(a=>'<option value="'+a.r+'"'+(v.r===a.r?' selected':'')+'>'+a.r+' · '+esc(a.d)+'</option>').join('')+'</select></td>'
  +'<td><input data-c="n" style="width:110px" value="'+esc(v.n||'')+'" placeholder="N° de lot"></td><td><input data-c="q" class="num" style="width:80px" value="'+(v.q!=null?v.q:'')+'"></td>'
  +'<td><input data-c="c" class="num" style="width:90px" value="'+(v.c!=null?v.c:'')+'" placeholder="CMUP"></td><td><input data-c="d" type="date" style="width:135px" value="'+esc(v.d||'')+'"></td>'
  +'<td><button class="b b-s b-sm" onclick="this.closest(\'tr\').remove()" title="Retirer la ligne">✕</button></td></tr>'; };
W_.lmAdd = () => { document.getElementById('lmrows').insertAdjacentHTML('beforeend',ligneMasse()); };
W_.lmColler = () => { const t=document.getElementById('lmpaste'), B=document.getElementById('lmrows'), ls=t.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean); let n=0; const bad=[];
  ls.forEach((x,k)=>{ const c=x.split(/[;\t]/).map(y=>y.trim()), a=stocke().find(z=>z.r.toUpperCase()===(c[1]||'').toUpperCase()), q=xnum(c[2]||'');
    if(!c[0]||!a||!(q>0)){ bad.push(k+1); return; } let d=c[4]||''; if(/^\d\d\/\d\d\/\d{4}$/.test(d)) d=fr2iso(d); B.insertAdjacentHTML('beforeend',ligneMasse({r:a.r,n:c[0].toUpperCase(),q:q,c:c[3]||'',d:d})); n++; });
  t.value=''; toast(n+' ligne(s) ajoutée(s)',bad.length?'Lignes ignorées (lot, référence ou quantité invalide) : '+bad.join(', '):'Vérifiez puis enregistrez'); };
W_.lmOk = () => { const m=mb(), dep=m.querySelector('[data-k=lmd]').value, rows=[...m.querySelectorAll('tr[data-lm]')].map(tr=>{ const g=c=>tr.querySelector('[data-c='+c+']').value, r=g('r'); return {r:r,n:g('n').trim().toUpperCase(),q:xnum(g('q')),c:g('c').trim()===''?artDe(r).cmup:xnum(g('c')),d:iso2fr(g('d'))}; });
  if(!rows.length) return ko('Aucune ligne','Ajoutez au moins un lot.');
  for(let i=0;i<rows.length;i++){ const e=verifLigne(rows[i].n,rows[i].q,rows[i].c); if(e) return ko('Ligne '+(i+1)+' : '+e); }
  const vu={}; for(let i=0;i<rows.length;i++){ const k=rows[i].r+'|'+rows[i].n; if(vu[k]) return ko('Doublon','Ligne '+(i+1)+' : le lot '+rows[i].n+' est saisi deux fois pour cet article.'); vu[k]=1; }
  let nv=0, re=0, qt=0; rows.forEach(x=>{ const R=recevoir(x.r,dep,x.n,x.q,x.c,x.d); if(R.neuf) nv++; else re++; qt+=x.q; });
  closeModal(); render(); toast('Réception enregistrée',nv+' lot(s) créé(s), '+re+' réalimenté(s) · '+FQ(qt)+' unités · '+dep); };
xmodal('lot-mass',()=>({s:'l',t:'Réception de lots en masse',b:'<div class="f" style="max-width:260px"><label>Dépôt de réception <span class="req">*</span></label><select data-k="lmd">'+NOMS.map(n=>'<option>'+n+'</option>').join('')+'</select></div>'
  +'<div class="mini" style="margin:8px 0">Toutes les lignes sont enregistrées ensemble ; si l\'une est invalide, rien n\'est enregistré. Un numéro de lot existant est réalimenté (coût moyenné). Coût vide = CMUP de l\'article ; date vide = lot sans date limite.</div>'
  +'<div style="max-height:300px;overflow:auto"><table><thead><tr><th>Article</th><th>N° de lot</th><th>Quantité</th><th>Coût unitaire</th><th>Date limite</th><th></th></tr></thead><tbody id="lmrows">'+ligneMasse({r:'ART-00412'})+ligneMasse({r:'ART-00412'})+'</tbody></table></div>'
  +'<div style="margin-top:8px"><button class="b b-s b-sm" onclick="lmAdd()">+ Ajouter une ligne</button></div>'
  +'<div class="f" style="margin-top:12px"><label>Coller des lignes</label><textarea id="lmpaste" rows="3" placeholder="N° lot;Référence;Quantité;Coût;JJ/MM/AAAA   (une ligne par lot)"></textarea></div><div style="margin-top:6px"><button class="b b-s b-sm" onclick="lmColler()">Ajouter les lignes collées</button></div>',
  f:xpied(0,'lmOk()','Enregistrer la réception')}));

(function(){ const K='/stocks/lots-peremption', o=SCR[K]; if(!o||!o.r) return; const r0=o.r, a0=o.acts;
  o.acts=function(){ return (typeof a0==='function'?a0.apply(this,arguments):(a0||''))+(can('STOCK_GESTION')?xbtn('Réception en masse',"modal('lot-mass')",'s')+xbtn('Nouveau lot',"modal('lot-new')",'p'):''); };
  o.r=function(){ const base=r0.apply(this,arguments); if(!can('STOCK_GESTION')) return base; const tot=lots().reduce((s,l)=>s+val(l),0);
    return base+'<div style="height:14px"></div>'+xgrid(xcard('Gestion des lots',xtable(['Lot','Article','Dépôt','>Disponible / initial','>Coût unitaire','>Valeur du lot','Date limite',''],lots().map((l,i)=>['<span class="mono">'+l.lot+'</span>','<b>'+esc((ARTS().find(a=>a.r===l.ref)||{d:l.ref}).d)+'</b>',l.dep,FQ(l.q)+' <span class="mini">/ '+FQ(l.ini)+'</span>',F(l.c),F(val(l)),l.dlc||'<span class="mini">sans date</span>',
      '<div style="display:flex;gap:6px;white-space:nowrap"><button class="b b-s b-sm" onclick="modal(\'lot-rec\','+i+')">Réceptionner</button><button class="b b-s b-sm" onclick="modal(\'lot-aj\','+i+')">Ajuster</button><button class="b b-s b-sm" onclick="lotSupprimer('+i+')">Supprimer</button></div>']),
      '<span>'+lots().length+' lot(s)</span><span>Valeur des lots <b>'+F(tot)+' Ar</b> · chaque lot garde son coût ; la sortie se valorise au coût du lot servi</span>'),'c12')); }; })();
})();
