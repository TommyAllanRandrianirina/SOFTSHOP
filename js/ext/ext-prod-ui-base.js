/* ══════════════════════════════════════════════════════════════════
   PRODUCTION GPAO — COMPOSANTS D'INTERFACE PARTAGÉS
   Styles (Kanban, Gantt, timeline, workflow, traçabilité), graphiques SVG
   légers avec infobulles, badges, barres de progression, fenêtres de motif
   et de confirmation. Utilisés par tous les écrans ext-prod-*.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const PR = X.prod, U = PX.ui = {};

/* ── Styles ────────────────────────────────────────────────────── */
const st = document.createElement('style');
st.textContent = [
 ':root{--pc1:#4560B0;--pc2:#9C8B1E;--pc3:#14948C;--pc4:#C0623A}',
 '[data-theme=dark]{--pc1:#6F86D0;--pc2:#9E8C28;--pc3:#2AA39A;--pc4:#D27A52}',
 '.pk{cursor:pointer;transition:border-color .15s,box-shadow .15s}.pk:hover{border-color:var(--accent);box-shadow:0 2px 10px rgba(46,66,123,.10)}',
 '.pk .v{font-variant-numeric:tabular-nums}.pk .cmp{display:flex;justify-content:space-between;gap:6px}.pk .pgo{color:var(--ink-3);font-size:11px}',
 '.pkd .v{color:var(--danger)}.pkw .v{color:var(--warn)}.pko .v{color:var(--ok)}',
 '.pbar{height:6px;background:var(--surface-3);border-radius:3px;overflow:hidden;min-width:60px}.pbar i{display:block;height:100%;background:var(--accent);border-radius:3px}',
 '.pprog{display:flex;align-items:center;gap:8px;min-width:120px}.pprog .pbar{flex:1}.pprog span{font-size:11.5px;color:var(--ink-2);font-variant-numeric:tabular-nums;min-width:38px;text-align:right}',
 '.pstep{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:2px 0 12px}.pstep .s{padding:5px 11px;border-radius:14px;border:1px solid var(--line);font-size:12px;color:var(--ink-3);background:var(--surface)}',
 '.pstep .s.ok{background:var(--ok-soft);color:var(--ok);border-color:var(--ok-line)}.pstep .s.cur{background:var(--accent);color:#fff;border-color:var(--accent);font-weight:600}',
 '.pstep .s.al{background:var(--warn-soft);color:var(--warn);border-color:var(--warn-line);font-weight:600}.pstep .s.ko{background:var(--danger-soft);color:var(--danger);border-color:var(--danger-line);font-weight:600}.pstep .ar{color:var(--ink-3);font-size:12px}',
 '.pacts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
 '.plg{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--ink-2);margin:6px 2px 0}.plg span{display:inline-flex;align-items:center;gap:6px}.plg i{width:10px;height:10px;border-radius:3px;display:inline-block}',
 '.pch{padding:6px 4px 2px}.pch svg{width:100%;height:auto;display:block;overflow:visible}.pch text{font-family:var(--mono,monospace);font-size:10px;fill:var(--ink-3)}',
 '.pch .hit:hover{opacity:.82}.phb{margin-bottom:9px}.phb .t{display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;gap:8px}.phb .t b{font-variant-numeric:tabular-nums;color:var(--ink);font-weight:600}',
 '.pkb{display:grid;grid-template-columns:repeat(5,minmax(230px,1fr));gap:12px;overflow-x:auto;padding-bottom:6px}',
 '.pkc{background:var(--surface-alt);border:1px solid var(--line);border-radius:10px;padding:8px;min-height:120px}.pkc h4{font-size:12.5px;margin:2px 4px 8px;display:flex;justify-content:space-between;align-items:center}',
 '.pkx{background:var(--surface);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:8px;padding:10px;margin-bottom:8px;font-size:12px}.pkx .h{display:flex;justify-content:space-between;gap:6px;margin-bottom:4px}',
 '.pkx .m{color:var(--ink-2);margin:2px 0}.pkx .b{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}.pkx.w{border-left-color:var(--warn)}.pkx.o{border-left-color:var(--ok)}.pkx.d{border-left-color:var(--danger)}.pkx.n{border-left-color:var(--ink-3)}',
 '.pgw{overflow-x:auto;border:1px solid var(--line);border-radius:10px;background:var(--surface)}',
 '.pgr{display:flex;border-bottom:1px solid var(--line);min-height:44px}.pgr:last-child{border-bottom:0}',
 '.pgl{flex:0 0 210px;padding:6px 10px;border-right:1px solid var(--line);font-size:12px;position:sticky;left:0;background:var(--surface);z-index:3;display:flex;flex-direction:column;justify-content:center}',
 '.pgt{position:relative;flex:0 0 auto}.pgx .pgt div{position:absolute;top:0;bottom:0;border-left:1px solid var(--line);font-size:10.5px;color:var(--ink-3);text-align:center;padding-top:4px}',
 '.pgd{position:absolute;top:0;bottom:0;border-left:1px dashed var(--line)}.pgwe{position:absolute;top:0;bottom:0;background:var(--surface-3);opacity:.55}.pgto{position:absolute;top:0;bottom:0;border-left:2px solid var(--danger);z-index:1}',
 '.pgb{position:absolute;top:6px;height:30px;border-radius:6px;padding:2px 7px;font-size:11px;line-height:13px;color:#fff;overflow:hidden;white-space:nowrap;cursor:grab;z-index:2;box-shadow:0 1px 3px rgba(0,0,0,.18)}',
 '.pgb small{display:block;opacity:.9;font-size:10px}.pgb.cf{outline:2px solid var(--danger);outline-offset:1px}.pgb:active{cursor:grabbing}',
 '.pgc{position:absolute;bottom:2px;height:4px;border-radius:2px}',
 '.ptl{position:relative;padding-left:22px}.ptl:before{content:"";position:absolute;left:7px;top:4px;bottom:4px;width:2px;background:var(--line)}',
 '.ptl .e{position:relative;margin-bottom:12px}.ptl .e:before{content:"";position:absolute;left:-19px;top:4px;width:10px;height:10px;border-radius:50%;background:var(--accent);border:2px solid var(--surface)}',
 '.ptl .e.o:before{background:var(--ok)}.ptl .e.w:before{background:var(--warn)}.ptl .e.d:before{background:var(--danger)}.ptl .e.n:before{background:var(--ink-3)}.ptl .e .h{font-size:11.5px;color:var(--ink-3)}',
 '.pfl{display:flex;align-items:stretch;gap:0;overflow-x:auto;padding:6px 2px}.pfc{display:flex;flex-direction:column;gap:8px;justify-content:center;min-width:180px}',
 '.pfa{display:flex;align-items:center;padding:0 8px;color:var(--ink-3);font-size:18px}.pfn{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--surface);font-size:12px}',
 '.pfn b{display:block;font-size:12.5px}.pfn .mini{display:block}.pfn.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}.pfn.lk{cursor:pointer}.pfn.lk:hover{border-color:var(--accent)}',
 '.pfh{font-size:10.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--ink-3);margin-bottom:2px}',
 '.pwf{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.pwf .n{border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:var(--surface);font-size:12px;min-width:140px}.pwf .n b{display:block}.pwf .n.cq{border-color:var(--warn-line);background:var(--warn-soft)}',
 '.ptr{font-size:12.5px}.ptr .r{display:grid;grid-template-columns:minmax(220px,2.4fr) repeat(4,minmax(80px,1fr));gap:8px;padding:6px 8px;border-bottom:1px solid var(--line);align-items:center}',
 '.ptr .r.hd{font-weight:600;color:var(--ink-2);background:var(--surface-alt)}.ptr .r .n{text-align:right;font-variant-numeric:tabular-nums}.ptr .ind{display:inline-block;border-left:1px solid var(--line-2,var(--line));height:14px;margin-right:6px;vertical-align:middle}',
 '.pchip{display:inline-block;padding:2px 8px;border-radius:10px;background:var(--surface-3);font-size:11px;margin:1px 2px;color:var(--ink-2)}',
 '.ptabs2{display:flex;gap:4px;flex-wrap:wrap}.ptabs2 button{border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:5px 10px;font-size:12px;cursor:pointer;color:var(--ink-2);font-family:inherit}.ptabs2 button.on{background:var(--accent);color:#fff;border-color:var(--accent)}',
 '.palr{display:flex;gap:10px;align-items:flex-start;padding:9px 4px;border-bottom:1px solid var(--line);cursor:pointer;font-size:12.5px}.palr:last-child{border-bottom:0}.palr:hover{background:var(--surface-alt)}',
 '.palr .plv{width:4px;align-self:stretch;border-radius:2px}.palr .t{font-weight:600}.palr .m{color:var(--ink-2)}',
 '.pcal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.pcal .dh{font-size:11px;color:var(--ink-3);text-align:center;padding:4px}.pcal .d{min-height:92px;border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--surface);font-size:11px;min-width:0}',
 '.pcal .d.we{background:var(--surface-alt)}.pcal .d.td{border-color:var(--danger)}.pcal .d .n{font-weight:600;color:var(--ink-2);margin-bottom:3px}.pcal .ev{border-radius:4px;color:#fff;padding:1px 4px;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}',
 '.pfbar{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:12px}.pfbar .f{min-width:150px}.pfbar label{font-size:11.5px}',
 '.psum{display:flex;flex-wrap:wrap;gap:16px;font-size:12.5px;padding:10px 14px;border:1px solid var(--line);border-radius:10px;background:var(--surface-alt);margin-bottom:12px}.psum b{font-variant-numeric:tabular-nums}',
 '@media(max-width:1023px){.pgl{flex-basis:140px}.ptr .r{grid-template-columns:minmax(160px,2fr) repeat(4,minmax(64px,1fr));font-size:11.5px}}',
 '@media(max-width:640px){.pcal .d{min-height:60px}.pcal .ev{font-size:10px}.pfbar .f{min-width:46%}}',
 '@media print{.side,.top,.ctx,.pacts,.acts,.mbar,#overlay{display:none!important}}'
].join('\n');
document.head.appendChild(st);

/* ── Petits composants ─────────────────────────────────────────── */
U.st = s => xb(s, PX.ST_CL[s]||'n');
U.prog = (p,c) => '<div class="pprog"><div class="pbar"><i style="width:'+Math.max(0,Math.min(100,p)).toFixed(0)+'%;background:'+(c||'var(--accent)')+'"></i></div><span>'+FQ(Math.round(p))+' %</span></div>';
U.kpi = (l,v,u,sub,fn,k) => '<div class="card c3 kpi pk'+(k?' pk'+k:'')+'" '+(fn?'onclick="'+fn+'" role="button" tabindex="0" title="Ouvrir la liste correspondante"':'')+'><div class="l">'+l+'</div><div class="v">'+v+(u?' <span class="u">'+u+'</span>':'')+'</div><div class="cmp"><span>'+(sub||'')+'</span>'+(fn?'<span class="pgo">Voir ›</span>':'')+'</div></div>';
U.ar = v => F(v)+' Ar';
U.pct = (a,b) => b ? a/b*100 : 0;
U.fp = v => (v>0?'+':'')+FQ(Math.round(v*10)/10)+' %';
U.ecart = (v,seuil) => { const bad=Math.abs(v)>(seuil==null?PR.par.seuilConso:seuil); return '<b style="color:'+(bad?(v>0?'var(--danger)':'var(--ok)'):'var(--ink-2)')+'">'+U.fp(v)+'</b>'; };
U.of = n => '<a class="mono" style="cursor:pointer;color:var(--accent);font-weight:600;white-space:nowrap" onclick="PX.ouvrirOF(\''+n+'\')">'+esc(n)+'</a>';
U.lot = c => c?'<a class="mono" style="cursor:pointer;color:var(--accent);white-space:nowrap" onclick="PX.tracer(\''+c+'\')">'+esc(c)+'</a>':'<span class="mini">—</span>';
U.prio = p => xb(p, p==='Haute'?'d':p==='Basse'?'n':'i');
U.sel = (opts,val,fn,w,k) => '<select'+(k?' data-k="'+k+'"':'')+' onchange="'+fn+'" style="'+(w?'width:'+w:'')+'">'+opts.map(o=>{ const v=Array.isArray(o)?o[0]:o, l=Array.isArray(o)?o[1]:o; return '<option value="'+esc(v)+'"'+(String(v)===String(val)?' selected':'')+'>'+esc(l)+'</option>'; }).join('')+'</select>';
U.f = (lab,inner,req) => '<div class="f"><label>'+lab+(req?' <span class="req">*</span>':'')+'</label>'+inner+'</div>';
U.in = (v,fn,o) => { o=o||{}; return '<input'+(o.type?' type="'+o.type+'"':'')+(o.k?' data-k="'+o.k+'"':'')+' class="'+(o.num?'num':'')+'" value="'+esc(v==null?'':v)+'"'+(o.ph?' placeholder="'+esc(o.ph)+'"':'')+(o.ro?' readonly':'')+(o.w?' style="width:'+o.w+'"':'')+' '+(o.ev||'oninput')+'="'+fn+'">'; };
U.tabs = (k,labels) => '<div class="ptabs2">'+labels.map((l,i)=>'<button class="'+(xt(k)===i?'on':'')+'" onclick="X.tab[\''+k+'\']='+i+';render()">'+l+'</button>').join('')+'</div>';
U.empty = t => '<div style="padding:22px;text-align:center;color:var(--ink-3);font-size:12.5px">'+t+'</div>';
U.alertes = (L,max) => L.length ? L.slice(0,max||99).map(a=>'<div class="palr" onclick="'+(a.of?'PX.ouvrirOF(\''+a.of+'\')':"go('"+(a.r||'/production/tableau')+"')")+'"><span class="plv" style="background:'+(a.l===3?'var(--danger)':a.l===2?'var(--warn)':'var(--info)')+'"></span>'
  +'<div style="flex:1"><div class="t">'+esc(a.t)+' '+xb(a.l===3?'Critique':a.l===2?'Attention':'Info',a.l===3?'d':a.l===2?'w':'i')+'</div><div class="m">'+esc(a.m)+'</div></div><span class="mini">›</span></div>').join('') : U.empty('Aucune alerte : la production est sous contrôle.');

/* Ouverture d'un OF, d'une traçabilité */
PX.ouvrirOF = n => { PR.cur=n; if(MODAL) closeModal(); go('/production/ordre'); };
PX.tracer = c => { const l=PX.lotDe(c); PR.tr={lot:c,sens:l&&PX.art(l.r).type==='MP'?'desc':'asc'}; if(MODAL) closeModal(); go('/production/tracabilite'); };
/* Résultat d'une action : erreur ou succès */
PX.res = (err,t,m,k) => { if(err){ toast('Action refusée',err,'err'); render(); return false; } if(MODAL) closeModal(); render(); if(t) toast(t,m||'',k||'ok'); return true; };

/* Fenêtres génériques : motif obligatoire, confirmation */
xmodal('pr-motif',a=>({s:'s',t:a.t,b:(a.info?xnote(a.info,'i'):'')+U.f(a.l||'Motif',a.opts?U.sel([''].concat(a.opts),PR._mv||'','PR._mv=this.value','100%'):'<textarea data-k="prm" oninput="PR._mv=this.value" placeholder="'+esc(a.ph||'Saisissez le motif')+'">'+esc(PR._mv||'')+'</textarea>',1)
  +(a.opts?'<div class="f" style="margin-top:8px"><label>Précision</label><input data-k="prm2" oninput="PR._mv2=this.value" placeholder="Facultatif" value="'+esc(PR._mv2||'')+'"></div>':'')+(a.extra||''),
  f:xpied(1,'PX.motifOk()',a.lib||'Confirmer')}));
PX.motif = (o,cb) => { PR._mv=''; PR._mv2=''; PR._cb=cb; modal('pr-motif',o); };
PX.motifOk = () => { const v=(PR._mv||'').trim()+(PR._mv2?' · '+PR._mv2.trim():''); if(!(PR._mv||'').trim()){ toast('Motif obligatoire','Le motif est journalisé avec l\'action (RG-PR-09)','err'); return; } PR._cb(v); };
xmodal('pr-conf',a=>({s:a.s||'m',t:a.t,b:a.b,f:xpied(1,'PR._cb()',a.lib||'Confirmer')}));
PX.confirmer = (o,cb) => { PR._cb=cb; modal('pr-conf',o); };

/* ── Graphiques SVG (une seule échelle, marques fines, infobulles natives) ── */
const nice = v => { if(v<=0) return 1; const p=Math.pow(10,Math.floor(Math.log10(v))), n=v/p; return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p; };
const fmtK = v => Math.abs(v)>=1e6?FQ(Math.round(v/1e5)/10)+' M':Math.abs(v)>=1e4?FQ(Math.round(v/100)/10)+' k':FQ(Math.round(v*10)/10);
U.fmtK = fmtK;
U.legend = S => '<div class="plg">'+S.map(s=>'<span><i style="background:'+s.c+(s.dash?';opacity:.5':'')+'"></i>'+esc(s.n)+'</span>').join('')+'</div>';
function axes(W,H,pl,pt,pb,max){ let g=''; for(let i=0;i<=4;i++){ const y=pt+(H-pt-pb)*(1-i/4); g+='<line x1="'+pl+'" x2="'+W+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" stroke="var(--line)" stroke-width="1"/>'
  +'<text x="'+(pl-6)+'" y="'+(y+3).toFixed(1)+'" text-anchor="end">'+fmtK(max*i/4)+'</text>'; } return g; }
/* Barres verticales groupées */
U.barsV = (labels,S,o) => { o=o||{}; const W=o.w||600, H=o.h||190, pl=46, pt=8, pb=24, n=labels.length, max=nice(Math.max(1,...S.flatMap(s=>s.v)));
  const slot=(W-pl-6)/Math.max(1,n), bw=Math.max(3,Math.min(22,(slot-6)/S.length-2)), step=Math.ceil(n/(o.maxLab||12));
  let g=axes(W,H,pl,pt,pb,max);
  labels.forEach((lab,i)=>{ const x0=pl+3+i*slot+(slot-(bw+2)*S.length)/2;
    S.forEach((s,k)=>{ const v=s.v[i]||0, h=(H-pt-pb)*v/max, x=x0+k*(bw+2), y=H-pb-h;
      g+='<rect class="hit" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+'" rx="'+Math.min(3,bw/2)+'" fill="'+s.c+'"'+(s.dash?' opacity=".5"':'')+'><title>'+esc(lab)+' · '+esc(s.n)+' : '+FQ(Math.round(v*100)/100)+(o.u?' '+o.u:'')+'</title></rect>'; });
    if(i%step===0) g+='<text x="'+(pl+3+i*slot+slot/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+esc(lab)+'</text>'; });
  return '<div class="pch"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.titre||'Graphique')+'">'+g+'</svg></div>'+(S.length>1?U.legend(S):''); };
/* Courbes */
U.lines = (labels,S,o) => { o=o||{}; const W=o.w||600, H=o.h||190, pl=46, pt=10, pb=24, n=labels.length, vals=S.flatMap(s=>s.v.filter(v=>v!=null)).concat(o.seuil!=null?[o.seuil]:[]);
  const mn=o.zero===false?Math.min(...vals)*0.95:0, max=nice(Math.max(1,...vals)-mn)+mn, sx=i=>pl+6+(W-pl-14)*(n<2?0.5:i/(n-1)), sy=v=>H-pb-(H-pt-pb)*(v-mn)/(max-mn||1);
  let g=''; for(let i=0;i<=4;i++){ const y=pt+(H-pt-pb)*(1-i/4); g+='<line x1="'+pl+'" x2="'+W+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" stroke="var(--line)"/><text x="'+(pl-6)+'" y="'+(y+3).toFixed(1)+'" text-anchor="end">'+fmtK(mn+(max-mn)*i/4)+'</text>'; }
  const step=Math.ceil(n/(o.maxLab||12)); labels.forEach((l,i)=>{ if(i%step===0) g+='<text x="'+sx(i).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+esc(l)+'</text>'; });
  if(o.seuil!=null) g+='<line x1="'+pl+'" x2="'+W+'" y1="'+sy(o.seuil).toFixed(1)+'" y2="'+sy(o.seuil).toFixed(1)+'" stroke="var(--danger)" stroke-dasharray="4 3"/><text x="'+(W-2)+'" y="'+(sy(o.seuil)-4).toFixed(1)+'" text-anchor="end">seuil '+FQ(o.seuil)+(o.u?' '+o.u:'')+'</text>';
  S.forEach(s=>{ const pts=s.v.map((v,i)=>v==null?null:[sx(i),sy(v)]); let d='', on=false; pts.forEach(p=>{ if(!p){ on=false; return; } d+=(on?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)+' '; on=true; });
    g+='<path d="'+d+'" fill="none" stroke="'+s.c+'" stroke-width="2" stroke-linejoin="round"'+(s.dash?' stroke-dasharray="5 4"':'')+'/>';
    pts.forEach((p,i)=>{ if(p) g+='<circle class="hit" cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="4" fill="'+s.c+'" stroke="var(--surface)" stroke-width="2"><title>'+esc(labels[i])+' · '+esc(s.n)+' : '+FQ(Math.round(s.v[i]*100)/100)+(o.u?' '+o.u:'')+'</title></circle>'; }); });
  return '<div class="pch"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.titre||'Graphique')+'">'+g+'</svg></div>'+(S.length>1?U.legend(S):''); };
/* Barres horizontales (classement) */
U.hbars = (items,o) => { o=o||{}; const max=Math.max(1,...items.map(i=>Math.abs(i.v)));
  return items.length ? items.map(i=>'<div class="phb" title="'+esc(i.l)+' : '+esc(o.fmt?o.fmt(i.v):FQ(i.v))+'"><div class="t"><span>'+esc(i.l)+(i.s?' <span class="mini">'+esc(i.s)+'</span>':'')+'</span><b>'+(o.fmt?o.fmt(i.v):FQ(Math.round(i.v*100)/100)+(o.u?' '+o.u:''))+'</b></div>'
    +'<div class="pbar" style="height:8px"><i style="width:'+(Math.abs(i.v)/max*100).toFixed(1)+'%;background:'+(i.c||'var(--pc1)')+'"></i></div></div>').join('') : U.empty('Aucune donnée sur la période'); };
/* Anneau (part de chaque catégorie) */
U.donut = (items,o) => { o=o||{}; items=items.filter(i=>i.v>0); const tot=items.reduce((s,i)=>s+i.v,0)||1, R=52, r=34, cx=60, cy=60; let a0=-Math.PI/2, g='';
  if(!items.length) return U.empty('Aucune donnée sur la période');
  items.forEach(i=>{ const a1=a0+2*Math.PI*i.v/tot, gap=items.length>1?0.03:0, s=a0+gap/2, e=Math.max(s+0.001,a1-gap/2), Lg=e-s>Math.PI?1:0;
    const p=(ang,rad)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)];
    if(items.length===1){ g+='<circle cx="60" cy="60" r="43" fill="none" stroke="'+i.c+'" stroke-width="18"><title>'+esc(i.l)+' : 100 %</title></circle>'; }
    else { const [x1,y1]=p(s,R),[x2,y2]=p(e,R),[x3,y3]=p(e,r),[x4,y4]=p(s,r);
      g+='<path class="hit" d="M'+x1.toFixed(2)+' '+y1.toFixed(2)+' A'+R+' '+R+' 0 '+Lg+' 1 '+x2.toFixed(2)+' '+y2.toFixed(2)+' L'+x3.toFixed(2)+' '+y3.toFixed(2)+' A'+r+' '+r+' 0 '+Lg+' 0 '+x4.toFixed(2)+' '+y4.toFixed(2)+'Z" fill="'+i.c+'"><title>'+esc(i.l)+' : '+FQ(Math.round(i.v*100)/100)+(o.u?' '+o.u:'')+' ('+FQ(Math.round(i.v/tot*1000)/10)+' %)</title></path>'; }
    a0=a1; });
  return '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 120 120" style="width:130px;height:130px;flex:0 0 auto" role="img" aria-label="'+esc(o.titre||'Répartition')+'">'+g
    +'<text x="60" y="60" text-anchor="middle" style="font-size:15px;font-weight:600;fill:var(--ink)">'+fmtK(o.centre!=null?o.centre:tot)+'</text><text x="60" y="74" text-anchor="middle" style="font-size:8.5px;fill:var(--ink-3)">'+esc(o.u||'')+'</text></svg>'
    +'<div style="flex:1;min-width:150px">'+items.map(i=>'<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;margin:4px 0"><span style="display:inline-flex;align-items:center;gap:6px"><i style="width:10px;height:10px;border-radius:3px;background:'+i.c+';display:inline-block"></i>'+esc(i.l)+'</span><b style="font-variant-numeric:tabular-nums">'+FQ(Math.round(i.v*100)/100)+(o.u?' '+esc(o.u):'')+' · '+FQ(Math.round(i.v/tot*1000)/10)+' %</b></div>').join('')+'</div></div>'; };
U.PAL = ['var(--pc1)','var(--pc2)','var(--pc3)','var(--pc4)'];
/* Couleur fixe par entité (ne dépend jamais du rang) */
U.cProd = r => ({'ART-03001':'var(--pc1)','ART-03003':'var(--pc2)','ART-03002':'var(--pc3)','ART-03004':'var(--pc4)'})[r]||'#8A94A6';
U.cAt = c => ({'AT-CHARC':'var(--pc1)','AT-CONS':'var(--pc2)','AT-COND':'var(--pc3)'})[c]||'var(--pc4)';
U.cSt = s => ({'Brouillon':'#8A94A6','Planifié':'var(--pc1)','Validé':'var(--pc1)','Attente matières':'var(--warn)','Lancé':'var(--pc3)','En cours':'var(--pc3)','Partiellement produit':'var(--pc3)','Suspendu':'var(--warn)','Terminé':'var(--ok)','Clôturé':'#8A94A6','Annulé':'var(--danger)'})[s]||'var(--pc1)';

/* Export / impression simulés */
PX.exporter = (fmt,titre) => toast('Export '+fmt+' généré',titre+' · fichier '+(fmt==='Excel'?'.xlsx':'.pdf')+' prêt au téléchargement (simulation)');
})();
