/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — COMPOSANTS D'INTERFACE
   Formats, statuts, icônes, tableaux (recherche, filtres, période, tri, pagination, export CSV),
   fenêtres, notifications éphémères, graphiques SVG interactifs, documents A4 (aperçu, impression PDF).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P;
const JOUR = 864e5;

/* ── Formats ── */
P.esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
P.n = (x, dec) => (x==null||isNaN(x)) ? '—' : Number(x).toLocaleString('fr-FR', {minimumFractionDigits:dec||0, maximumFractionDigits:dec||0}).replace(/ | /g,' ');
P.m = x => (x==null||isNaN(x)) ? '—' : P.n(Math.round(x))+' Ar';
P.mk = x => Math.abs(x)>=1e6 ? P.n(x/1e6,1)+' M' : Math.abs(x)>=1e3 ? P.n(x/1e3,0)+' k' : P.n(x);
P.d = d => { if(!d) return '—'; d = d instanceof Date ? d : new Date(d); return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear(); };
P.dh = d => P.d(d)+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
P.jours = (a, b) => Math.floor(((b||P.REF) - a) / JOUR);
P.MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
P.isoD = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* ── Statuts ── */
const CL = {ok:['Livrée','Livré','Réglée','Accepté','Reçu conforme','Actif','Lu','OK','Confirmée','Connexion'],
  info:['Enregistrée','Validée','En préparation','Préparation terminée','Envoyé','Non échue','À venir','Consultation','Téléchargement','Export'],
  warn:['En attente d\'expédition','En cours de livraison','Partiellement réglée','Livrée partiellement','En attente','Planifié','Non réglée','Cette semaine','Ce mois','Reliquat','Administration'],
  bad:['Échue','Refusé','Annulée','Bloqué','Erreur','Dépassée','Accès refusé','Échec de connexion'],
  neutre:['Expiré','Inactif','Déconnexion']};
P.CL = CL;
P.badge = s => { const k=Object.keys(CL).find(k=>CL[k].includes(s))||'neutre'; return '<span class="bdg bdg-'+k+'">'+P.esc(s)+'</span>'; };

/* ── Icônes (traits 24×24) ── */
const IC = {
  dash:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  info:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  devis:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  cmd:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12h11L21 7H6"/>',
  truck:'<path d="M2 17h13V6H2z"/><path d="M15 9h4l3 3v5h-7"/><circle cx="6" cy="18.5" r="1.8"/><circle cx="18" cy="18.5" r="1.8"/>',
  fac:'<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  pay:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  rel:'<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  doc:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/>',
  out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  sync:'<path d="M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  dl:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  eye:'<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  shield:'<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/>',
  cog:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M17 8.5a3 3 0 1 0 0-5M22 20c0-3-2-5-5-5.5"/>',
  log:'<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h4"/>',
  plug:'<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  brush:'<path d="M18 2 22 6 11 17l-4-4z"/><path d="M7 13c-3 0-4 2-4 4 0 1.5-1 2-1 2s3 1 5-1c1.5-1.5 2-3 0-5"/>',
  archi:'<rect x="2" y="3" width="8" height="6" rx="1"/><rect x="14" y="3" width="8" height="6" rx="1"/><rect x="8" y="15" width="8" height="6" rx="1"/><path d="M6 9v3h12V9M12 12v3"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check:'<path d="M20 6 9 17l-5-5"/>'
};
P.IC = IC;
P.ic = (k, s) => '<svg class="ic" width="'+(s||18)+'" height="'+(s||18)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IC[k]||'')+'</svg>';

/* ── Notifications éphémères ── */
P.toast = (t, m, k) => { const z=document.getElementById('toasts'); if(!z) return; const e=document.createElement('div'); e.className='toast toast-'+(k||'ok'); e.setAttribute('role','status');
  e.innerHTML='<b>'+P.esc(t)+'</b>'+(m?'<div>'+P.esc(m)+'</div>':''); z.appendChild(e); setTimeout(()=>{ e.classList.add('out'); setTimeout(()=>e.remove(), 400); }, 4200); };

/* ── Fenêtre ── */
P.modal = (titre, corps, pied, taille) => { const o=document.getElementById('overlay');
  o.innerHTML='<div class="mod-fond" onclick="if(event.target===this)P.fermer()"><div class="mod mod-'+(taille||'m')+'" role="dialog" aria-modal="true" aria-label="'+P.esc(titre.replace(/<[^>]+>/g,''))+'"><div class="mod-h"><h2>'+titre+'</h2><button class="btn-ic" onclick="P.fermer()" aria-label="Fermer">'+P.ic('x')+'</button></div><div class="mod-b">'+corps+'</div>'+(pied?'<div class="mod-f">'+pied+'</div>':'')+'</div></div>';
  o.style.display='block'; };
P.fermer = () => { const o=document.getElementById('overlay'); o.innerHTML=''; o.style.display='none'; };

/* ── Info-bulles des graphiques ── */
document.addEventListener('mouseover', e=>{ const t=e.target.closest && e.target.closest('[data-tip]'), b=document.getElementById('tip'); if(!b) return;
  if(!t){ b.style.display='none'; return; } b.innerHTML=t.getAttribute('data-tip'); b.style.display='block'; });
document.addEventListener('mousemove', e=>{ const b=document.getElementById('tip'); if(b && b.style.display==='block'){ b.style.left=Math.min(e.clientX+14, innerWidth-260)+'px'; b.style.top=(e.clientY+14)+'px'; } });

/* ══ Tableau : recherche, filtres, période, tri, pagination, export ══ */
P.TS = {};
P.table = (id, rows, cols, o) => {
  o=o||{}; const st = P.TS[id] = P.TS[id] || {q:'', f:Object.assign({}, o.filtresInit||{}), du:'', au:'', tri:o.tri||null, page:1};
  let L = rows.slice();
  if(st.q){ const q=st.q.toLowerCase(); L=L.filter(r=>(o.cherche?o.cherche(r):cols.map(c=>c.v?c.v(r):r[c.k]).join(' ')).toString().toLowerCase().indexOf(q)>=0); }
  (o.filtres||[]).forEach(f=>{ const v=st.f[f.k]; if(v) L=L.filter(r=>String(f.v(r))===v); });
  if(o.periode){ if(st.du) L=L.filter(r=>o.periode(r)>=new Date(st.du+'T00:00')); if(st.au) L=L.filter(r=>o.periode(r)<=new Date(st.au+'T23:59')); }
  if(st.tri){ const c=cols.find(x=>x.k===st.tri.k); if(c){ const val=r=>c.s?c.s(r):c.v?c.v(r):r[c.k]; L.sort((a,b)=>{ const x=val(a), y=val(b); return (x>y?1:x<y?-1:0)*(st.tri.dir); }); } }
  const pp=o.parPage||12, nbP=Math.max(1,Math.ceil(L.length/pp)); if(st.page>nbP) st.page=nbP; const V=L.slice((st.page-1)*pp, st.page*pp);
  P.TL = P.TL||{}; P.TL[id]={L:L, cols:cols, o:o};
  const fil=(o.filtres||[]).map(f=>{ const opts=f.opts||[...new Set(rows.map(f.v))].filter(x=>x!=='' && x!=null).sort();
    return '<select aria-label="'+P.esc(f.l)+'" onchange="P.tf(\''+id+'\',\''+f.k+'\',this.value)"><option value="">'+P.esc(f.l)+' : tous</option>'+opts.map(v=>'<option'+(st.f[f.k]===String(v)?' selected':'')+'>'+P.esc(v)+'</option>').join('')+'</select>'; }).join('');
  const per=o.periode?'<span class="per"><input type="date" aria-label="Du" value="'+st.du+'" onchange="P.tp(\''+id+'\',\'du\',this.value)"><span>au</span><input type="date" aria-label="Au" value="'+st.au+'" onchange="P.tp(\''+id+'\',\'au\',this.value)"></span>':'';
  const actifs = st.q||st.du||st.au||Object.values(st.f).some(Boolean);
  const clic = r => o.clic ? o.clic(r).replace(/"/g,'&quot;') : '';
  return '<div class="tbl-w">'
    +(o.barre===false?'':'<div class="tbl-bar"><div class="srch">'+P.ic('search',16)+'<input id="tq-'+id+'" aria-label="Rechercher" placeholder="'+P.esc(o.ph||'Rechercher…')+'" value="'+P.esc(st.q)+'" oninput="P.tq(\''+id+'\',this)"></div>'+fil+per
      +(actifs?'<button class="btn btn-l" onclick="P.treset(\''+id+'\')">Effacer les filtres</button>':'')
      +'<span class="sp"></span><span class="mini">'+L.length+' résultat(s)</span>'+(o.export?'<button class="btn btn-s" onclick="P.texport(\''+id+'\')">'+P.ic('dl',15)+' Excel (CSV)</button>':'')+'</div>')
    +'<div class="tbl-sc"><table class="tbl"><thead><tr>'+cols.map(c=>'<th class="'+(c.a||'')+(c.k&&c.tri!==false?' tri':'')+'"'+(c.k&&c.tri!==false?' onclick="P.ttri(\''+id+'\',\''+c.k+'\')" title="Trier"':'')+'>'+c.l+(st.tri&&st.tri.k===c.k?(st.tri.dir>0?' ▲':' ▼'):'')+'</th>').join('')+'</tr></thead><tbody>'
    +(V.length ? V.map(r=>'<tr'+(o.clic?' class="clic" tabindex="0" onclick="'+clic(r)+'" onkeydown="if(event.key===\'Enter\'){'+clic(r)+'}"':'')+(o.ligneCl?' data-cl="'+o.ligneCl(r)+'"':'')+'>'+cols.map(c=>'<td class="'+(c.a||'')+'" data-l="'+P.esc(String(c.l).replace(/<[^>]+>/g,''))+'">'+(c.f?c.f(r):P.esc(c.v?c.v(r):r[c.k]))+'</td>').join('')+'</tr>').join('')
       : '<tr><td colspan="'+cols.length+'" class="vide">'+(o.vide||'Aucun élément')+'</td></tr>')
    +'</tbody>'+(o.pied&&L.length?'<tfoot>'+o.pied(L)+'</tfoot>':'')+'</table></div>'
    +(nbP>1?'<div class="pag"><button class="btn btn-l" '+(st.page<=1?'disabled':'')+' onclick="P.tpage(\''+id+'\',-1)">‹ Précédent</button><span>Page '+st.page+' / '+nbP+'</span><button class="btn btn-l" '+(st.page>=nbP?'disabled':'')+' onclick="P.tpage(\''+id+'\',1)">Suivant ›</button></div>':'')
    +'</div>';
};
P.tq = (id, el) => { P.TS[id].q=el.value; P.TS[id].page=1; P._focus={id:el.id, pos:el.selectionStart}; P.render(); };
P.tf = (id, k, v) => { P.TS[id].f[k]=v; P.TS[id].page=1; P.render(); };
P.tp = (id, k, v) => { P.TS[id][k]=v; P.TS[id].page=1; P.render(); };
P.ttri = (id, k) => { const s=P.TS[id]; s.tri = s.tri&&s.tri.k===k ? {k:k, dir:-s.tri.dir} : {k:k, dir:1}; P.render(); };
P.tpage = (id, d) => { P.TS[id].page+=d; P.render(); };
P.treset = id => { P.TS[id]={q:'', f:{}, du:'', au:'', tri:P.TS[id].tri, page:1}; P.render(); };
P.texport = id => { const T=P.TL[id]; const cols=T.cols.filter(c=>c.l && c.x!==false);
  P.csv((T.o.export||id)+'.csv', cols.map(c=>String(c.l).replace(/<[^>]+>/g,'')), T.L.map(r=>cols.map(c=>c.x?c.x(r):c.v?c.v(r):(r[c.k]!=null?r[c.k]:''))));
  P.journaliser('Export', 'Export Excel (CSV) : '+(T.o.export||id)+' · '+T.L.length+' ligne(s)'); };

/* ── Export CSV (ouvrable dans Excel : séparateur « ; », BOM UTF-8) ── */
P.csv = (nom, entetes, lignes) => {
  const cel = v => { v = v instanceof Date ? P.d(v) : typeof v==='number' ? String(v).replace('.',',') : String(v==null?'':v); return /[;"\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v; };
  const txt='﻿'+[entetes].concat(lignes).map(l=>l.map(cel).join(';')).join('\r\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'})); a.download=nom; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  P.toast('Fichier téléchargé', nom);
};

/* ══ Graphiques SVG ══ */
const axeY = (max, h, top, w, left, fmt) => { const n=4; let g=''; for(let i=0;i<=n;i++){ const v=max*i/n, y=top+h-h*i/n; g+='<line x1="'+left+'" x2="'+w+'" y1="'+y+'" y2="'+y+'" class="grid"/><text x="'+(left-6)+'" y="'+(y+4)+'" text-anchor="end" class="ax">'+(fmt||P.mk)(v)+'</text>'; } return g; };
const legende = S => '<div class="leg">'+S.map(s=>'<span><i style="background:'+s.c+'"></i>'+P.esc(s.n)+'</span>').join('')+'</div>';
P.barres = (o) => { /* o: {labels, series:[{n,v,c}], h, empile, fmt, fmtTip, clic(i)} */
  const W=640, H=o.h||220, L=54, T=12, B=26, hh=H-T-B, n=o.labels.length, S=o.series;
  const tot = i => o.empile ? S.reduce((s,x)=>s+(x.v[i]||0),0) : Math.max(...S.map(x=>x.v[i]||0));
  const max = Math.max(1, ...o.labels.map((_,i)=>tot(i)))*1.1, bw=(W-L-10)/n, inner=o.empile?bw*0.6:bw*0.75/S.length;
  let g=axeY(max, hh, T, W, L, o.fmt);
  o.labels.forEach((lab,i)=>{ let y0=T+hh;
    S.forEach((s,j)=>{ const v=s.v[i]||0, h=hh*v/max, x = o.empile ? L+i*bw+bw*0.2 : L+i*bw+bw*0.125+j*inner, y = o.empile ? y0-h : T+hh-h;
      g+='<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+Math.max(1,inner-1).toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+'" rx="2" fill="'+s.c+'" class="bar'+(o.clic?' clic':'')+'" data-tip="<b>'+P.esc(lab)+'</b><br>'+P.esc(s.n)+' : '+P.esc((o.fmtTip||P.m)(v))+'"'+(o.clic?' onclick="'+o.clic(i)+'"':'')+'/>';
      if(o.empile) y0-=h; });
    g+='<text x="'+(L+i*bw+bw/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" class="ax">'+P.esc(lab)+'</text>'; });
  return '<svg viewBox="0 0 '+W+' '+H+'" class="chart" role="img" aria-label="'+P.esc(o.titre||'Graphique')+'">'+g+'</svg>'+legende(S);
};
P.courbe = (o) => { /* o: {labels, series:[{n,v,c}], h, fmt, fmtTip} */
  const W=640, H=o.h||220, L=54, T=12, B=26, hh=H-T-B, n=o.labels.length, S=o.series;
  const max=Math.max(1,...S.flatMap(s=>s.v))*1.1, dx=(W-L-20)/Math.max(1,n-1);
  let g=axeY(max, hh, T, W, L, o.fmt);
  o.labels.forEach((lab,i)=>{ g+='<text x="'+(L+i*dx).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" class="ax">'+P.esc(lab)+'</text>'; });
  S.forEach(s=>{ const pts=s.v.map((v,i)=>[L+i*dx, T+hh-hh*v/max]);
    g+='<path d="M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L')+' L'+(L+(n-1)*dx).toFixed(1)+' '+(T+hh)+' L'+L+' '+(T+hh)+'Z" fill="'+s.c+'" opacity=".08"/>';
    g+='<path d="M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L')+'" fill="none" stroke="'+s.c+'" stroke-width="2.4" stroke-linejoin="round"/>';
    pts.forEach((p,i)=>{ g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="4.5" fill="#fff" stroke="'+s.c+'" stroke-width="2" class="pt" data-tip="<b>'+P.esc(o.labels[i])+'</b><br>'+P.esc(s.n)+' : '+P.esc((o.fmtTip||P.m)(s.v[i]))+'"/>'; }); });
  return '<svg viewBox="0 0 '+W+' '+H+'" class="chart" role="img" aria-label="'+P.esc(o.titre||'Graphique')+'">'+g+'</svg>'+legende(S);
};
P.anneau = (o) => { /* o: {items:[{l,v,c,clic}], centre} */
  const tot=o.items.reduce((s,x)=>s+x.v,0)||1, R=70, r=46, cx=90, cy=90; let a=-Math.PI/2, g='';
  const actifs=o.items.filter(x=>x.v>0);
  if(actifs.length===1){ const it=actifs[0]; g='<circle cx="90" cy="90" r="58" fill="none" stroke="'+it.c+'" stroke-width="24" class="seg'+(it.clic?' clic':'')+'" data-tip="<b>'+P.esc(it.l)+'</b><br>'+P.m(it.v)+' · 100 %"'+(it.clic?' onclick="'+it.clic+'"':'')+'/>'; }
  else o.items.forEach(it=>{ if(!it.v) return; const a2=a+2*Math.PI*it.v/tot, big=a2-a>Math.PI?1:0;
    const p=(ang,rad)=>[cx+rad*Math.cos(ang), cy+rad*Math.sin(ang)];
    const [x1,y1]=p(a,R),[x2,y2]=p(a2,R),[x3,y3]=p(a2,r),[x4,y4]=p(a,r);
    g+='<path d="M'+x1+' '+y1+' A'+R+' '+R+' 0 '+big+' 1 '+x2+' '+y2+' L'+x3+' '+y3+' A'+r+' '+r+' 0 '+big+' 0 '+x4+' '+y4+'Z" fill="'+it.c+'" class="seg'+(it.clic?' clic':'')+'" data-tip="<b>'+P.esc(it.l)+'</b><br>'+P.m(it.v)+' · '+Math.round(it.v/tot*100)+' %"'+(it.clic?' onclick="'+it.clic+'"':'')+'/>'; a=a2; });
  return '<div class="donut"><svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="'+P.esc(o.titre||'Répartition')+'">'+g+'<text x="90" y="88" text-anchor="middle" class="dc1">'+P.mk(o.items.reduce((s,x)=>s+x.v,0))+'</text><text x="90" y="106" text-anchor="middle" class="dc2">'+P.esc(o.centre||'Ar')+'</text></svg>'
    +'<div class="leg leg-v">'+o.items.map(it=>'<span'+(it.clic?' class="clic" onclick="'+it.clic+'"':'')+'><i style="background:'+it.c+'"></i>'+P.esc(it.l)+' <b>'+P.m(it.v)+'</b></span>').join('')+'</div></div>';
};

/* ══ Documents A4 (aperçu et impression PDF) ══ */
const CSS_DOC = 'body{font-family:Inter,"Segoe UI",Arial,sans-serif;color:#1d2433;margin:0}.a4{width:780px;max-width:100%;box-sizing:border-box;margin:0 auto;padding:36px 40px;background:#fff;font-size:12.5px;line-height:1.45}'
 +'.dh{display:flex;justify-content:space-between;gap:20px;border-bottom:3px solid BRAND;padding-bottom:14px}.logo{width:52px;height:52px;border-radius:10px;background:BRAND;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex:none}'
 +'.soc{display:flex;gap:12px}.soc b{font-size:15px}.tit{text-align:right}.tit h1{margin:0;font-size:22px;color:BRAND;letter-spacing:.04em}.tit .no{font-weight:700;font-size:14px}'
 +'.blocs{display:flex;gap:16px;margin:18px 0;flex-wrap:wrap}.bl{flex:1;min-width:180px;border:1px solid #d8dde8;border-radius:8px;padding:10px 12px}.bl h4{margin:0 0 4px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#6b7385}'
 +'.a4 table{width:100%;border-collapse:collapse;margin-top:6px}.a4 th{background:#f1f4f9;text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:#556;padding:7px 8px;border-bottom:1px solid #d8dde8}.a4 td{padding:7px 8px;border-bottom:1px solid #edf0f5}.a4 .r{text-align:right}'
 +'.tot{margin-left:auto;width:300px;max-width:100%;margin-top:12px}.tot div{display:flex;justify-content:space-between;padding:4px 0}.tot .g{font-size:15px;font-weight:800;border-top:2px solid #1d2433;margin-top:4px;padding-top:6px}'
 +'.pied{margin-top:26px;padding-top:10px;border-top:1px solid #d8dde8;font-size:10.5px;color:#6b7385}@media print{.a4{width:auto;padding:0}}';
P.docCss = () => CSS_DOC.replace(/BRAND/g, (P.B&&P.B.marque.couleur)||'#2E427B');
P.docHtml = (n) => {
  const R=P.docParNum(n, true), d=R.doc; if(!d) return '<div class="a4"><p>Document indisponible.</p></div>';
  const soc=P.societe(d.soc), c=P.compte(d.compte), e=d.etab?P.etab(d.etab):null, ty=R.lib.toUpperCase();
  const tete = '<div class="dh"><div class="soc"><div class="logo">'+P.esc(P.B.marque.logo)+'</div><div><b>'+P.esc(soc.nom)+'</b><br>'+P.esc(soc.adr)+'<br>Tél. '+P.esc(soc.tel)+' · '+P.esc(soc.mail)+'<br>NIF '+P.esc(soc.nif)+' · STAT '+P.esc(soc.stat)+'</div></div>'
    +'<div class="tit"><h1>'+ty+'</h1><div class="no">'+P.esc(d.n)+'</div><div>Date : '+P.d(d.date)+'</div>'+(d.echeance?'<div>Échéance : <b>'+P.d(d.echeance)+'</b></div>':'')+(d.validite?'<div>Valable jusqu\'au '+P.d(d.validite)+'</div>':'')+'</div></div>';
  const blocs = '<div class="blocs"><div class="bl"><h4>Client</h4><b>'+P.esc(c.nom)+'</b><br>Compte '+P.esc(c.id)+'<br>NIF '+P.esc(c.nif)+' · STAT '+P.esc(c.stat)+'</div>'
    +(e?'<div class="bl"><h4>'+(R.ent==='livraisons'?'Adresse de livraison':'Établissement')+'</h4><b>'+P.esc(e.nom)+'</b><br>'+P.esc(e.adr)+'</div>':'')
    +'<div class="bl"><h4>Références</h4>'+(d.refCli?'Votre réf. : '+P.esc(d.refCli)+'<br>':'')+(d.cmd?'Commande : '+P.esc(d.cmd)+'<br>':'')+(d.bl?'Livraison : '+P.esc(d.bl)+'<br>':'')+(d.facture?'Facture : '+P.esc(d.facture)+'<br>':'')+(d.devis?'Devis : '+P.esc(d.devis)+'<br>':'')+'Commercial : '+P.esc(c.commercial)+'</div></div>';
  let corps='';
  if(R.ent==='livraisons') corps='<table><thead><tr><th>Réf.</th><th>Désignation</th><th>Unité</th><th class="r">Commandé</th><th class="r">Livré</th></tr></thead><tbody>'
    +d.lignes.map(l=>'<tr><td>'+l.ref+'</td><td>'+P.esc(l.lib)+'</td><td>'+l.u+'</td><td class="r">'+P.n(l.qCmd)+'</td><td class="r"><b>'+P.n(l.qLiv)+'</b></td></tr>').join('')+'</tbody></table>'
    +'<div class="blocs"><div class="bl"><h4>Transport</h4>'+P.esc(d.transport.t)+' · véhicule '+P.esc(d.transport.v)+' · chauffeur '+P.esc(d.transport.c)+(d.lv?'<br>Lettre de voiture '+d.lv:'')+'</div><div class="bl"><h4>Statut</h4>'+P.esc(d.statut)+(d.dateLivraison?' le '+P.d(d.dateLivraison):' · prévue le '+P.d(d.datePrevue))+(d.recep?'<br>Réception : '+P.esc(d.recep):'')+'</div></div>';
  else if(R.ent==='reglements') corps='<p>Nous accusons réception de votre règlement de <b>'+P.m(d.montant)+'</b> par <b>'+P.esc(d.mode)+'</b> ('+P.esc(d.ref)+') en date du '+P.d(d.date)+', affecté comme suit :</p>'
    +'<table><thead><tr><th>Facture</th><th>Date</th><th>Échéance</th><th class="r">Montant TTC</th><th class="r">Affecté</th></tr></thead><tbody>'
    +d.aff.map(a=>{ const f=P.ERP.factures.find(x=>x.n===a.fac); return '<tr><td>'+a.fac+'</td><td>'+P.d(f.date)+'</td><td>'+P.d(f.echeance)+'</td><td class="r">'+P.m(f.ttc)+'</td><td class="r"><b>'+P.m(a.montant)+'</b></td></tr>'; }).join('')+'</tbody></table>'
    +'<div class="tot"><div class="g"><span>Total réglé</span><span>'+P.m(d.montant)+'</span></div></div>';
  else if(R.ent==='releves'){ const ops=P.operations([d.compte], d.du, d.au); corps='<p>Relevé du '+P.d(d.du)+' au '+P.d(d.au)+'</p>'+P.releveTable(ops, true); }
  else corps='<table><thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Qté</th><th>Unité</th><th class="r">P.U. HT</th><th class="r">Montant HT</th></tr></thead><tbody>'
    +d.lignes.map(l=>'<tr><td>'+l.ref+'</td><td>'+P.esc(l.lib)+'</td><td class="r">'+P.n(l.q)+'</td><td>'+l.u+'</td><td class="r">'+P.n(l.pu)+'</td><td class="r">'+P.n(l.ht)+'</td></tr>').join('')+'</tbody></table>'
    +'<div class="tot"><div><span>Total HT</span><span>'+P.m(d.ht)+'</span></div><div><span>TVA 20 %</span><span>'+P.m(d.tva)+'</span></div><div class="g"><span>Total TTC</span><span>'+P.m(d.ttc)+'</span></div>'
    +(R.ent==='factures'&&d.avoirTtc?'<div><span>Avoirs imputés</span><span>− '+P.m(d.avoirTtc)+'</span></div>':'')+(R.ent==='factures'?'<div><span>Déjà réglé</span><span>− '+P.m(d.regle)+'</span></div><div class="g"><span>Reste à payer</span><span>'+P.m(d.reste)+'</span></div>':'')+'</div>'
    +(d.motif?'<p><b>Motif :</b> '+P.esc(d.motif)+'</p>':'');
  const pied='<div class="pied">'+(R.ent==='factures'?'Conditions de paiement : '+c.delai+' jours · mode habituel : '+P.esc(c.mode)+'<br>':'')+'Règlement par virement : '+P.esc(soc.rib)+'<br>Document généré par l\'ERP '+P.esc(soc.nom)+' et mis à disposition sur l\'espace client '+P.esc(P.B.marque.nom)+'</div>';
  return '<div class="a4">'+tete+blocs+corps+pied+'</div>';
};
/* Aperçu dans une fenêtre */
P.apercu = n => { const R=P.docParNum(n);
  if(R.err==='refus') return P.go('/refus/'+encodeURIComponent(n));
  if(R.err) return P.toast('Document indisponible', n, 'err');
  P.journaliser('Consultation', R.lib+' '+n, R.doc.compte);
  P.modal(P.esc(R.lib)+' '+P.esc(n), '<style>'+P.docCss()+'</style><div class="doc-prev">'+P.docHtml(n)+'</div>',
    '<span class="mini">Aperçu du PDF généré par l\'ERP</span><span class="sp"></span><button class="btn btn-s" onclick="P.fermer()">Fermer</button><button class="btn btn-p" onclick="P.telecharger(\''+n+'\')">'+P.ic('dl',16)+' Télécharger le PDF</button>', 'l'); };
/* Téléchargement : impression du document (enregistrer au format PDF) */
P.telecharger = n => { const R=P.docParNum(n);
  if(R.err==='refus') return P.go('/refus/'+encodeURIComponent(n));
  if(R.err) return P.toast('Document indisponible', n, 'err');
  P.journaliser('Téléchargement', R.lib+' '+n, R.doc.compte);
  P.imprimer(P.docHtml(n), R.lib+' '+n); };
P.imprimer = (html, titre) => { let f=document.getElementById('printFrame'); if(f) f.remove(); f=document.createElement('iframe'); f.id='printFrame'; f.setAttribute('aria-hidden','true'); f.setAttribute('tabindex','-1');
  f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  const w=f.contentWindow; w.document.open(); w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>'+P.esc(titre)+'</title><style>'+P.docCss()+'</style></head><body>'+html+'</body></html>'); w.document.close();
  setTimeout(()=>{ try{ w.focus(); w.print(); }catch(e){} }, 250);
  P.toast('Téléchargement du PDF', titre+' · choisissez « Enregistrer au format PDF » dans la fenêtre d\'impression'); };
P.btnDoc = n => '<span class="acts"><button class="btn-ic" title="Aperçu" aria-label="Aperçu '+n+'" onclick="event.stopPropagation();P.apercu(\''+n+'\')">'+P.ic('eye',17)+'</button><button class="btn-ic" title="Télécharger le PDF" aria-label="Télécharger '+n+'" onclick="event.stopPropagation();P.telecharger(\''+n+'\')">'+P.ic('dl',17)+'</button></span>';

/* ── Relevé de compte : opérations d'une période (débit, crédit, solde progressif) ── */
P.operations = (comptes, du, au) => {
  const ops=[];
  P.ERP.factures.filter(f=>comptes.includes(f.compte)).forEach(f=>ops.push({d:f.date, ref:f.n, lib:'Facture · commande '+(f.cmd||''), deb:f.ttc, cre:0, compte:f.compte}));
  P.ERP.avoirs.filter(a=>comptes.includes(a.compte)).forEach(a=>ops.push({d:a.date, ref:a.n, lib:'Avoir · '+a.motif, deb:0, cre:a.ttc, compte:a.compte}));
  P.ERP.reglements.filter(r=>comptes.includes(r.compte)).forEach(r=>ops.push({d:r.date, ref:r.n, lib:'Règlement '+r.mode+' · '+r.ref, deb:0, cre:r.montant, compte:r.compte}));
  ops.sort((a,b)=>a.d-b.d);
  let solde=0; ops.filter(o=>du&&o.d<du).forEach(o=>solde+=o.deb-o.cre);
  const res=[{d:du||(ops[0]||{}).d||P.REF, ref:'', lib:'Solde à nouveau', deb:0, cre:0, solde:solde, report:true}];
  ops.filter(o=>(!du||o.d>=du)&&(!au||o.d<=au)).forEach(o=>{ solde+=o.deb-o.cre; res.push(Object.assign({}, o, {solde:solde})); });
  return res;
};
P.releveTable = (ops, doc) => '<table'+(doc?'':' class="tbl"')+'><thead><tr><th>Date</th><th>Référence</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th><th class="r">Solde</th></tr></thead><tbody>'
  +ops.map(o=>'<tr'+(o.report?' style="font-weight:700;background:#f7f8fb"':'')+'><td>'+P.d(o.d)+'</td><td>'+(o.ref&&!doc?'<a href="javascript:void(0)" onclick="P.apercu(\''+o.ref+'\')">'+o.ref+'</a>':P.esc(o.ref))+'</td><td>'+P.esc(o.lib)+'</td><td class="r">'+(o.deb?P.n(o.deb):'')+'</td><td class="r">'+(o.cre?P.n(o.cre):'')+'</td><td class="r"><b>'+P.n(o.solde)+'</b></td></tr>').join('')
  +'</tbody><tfoot><tr><td colspan="3"><b>Totaux de la période</b></td><td class="r"><b>'+P.n(ops.reduce((s,o)=>s+o.deb,0))+'</b></td><td class="r"><b>'+P.n(ops.reduce((s,o)=>s+o.cre,0))+'</b></td><td class="r"><b>'+P.n(ops.length?ops[ops.length-1].solde:0)+'</b></td></tr></tfoot></table>';
})();
