/* ══════════════════════════════════════════════════════════════════
   PRODUCTION GPAO — RÉFÉRENTIELS
   Nomenclatures versionnées multi-niveaux (F03), gammes et opérations
   (F04), postes de travail et calendrier, machines et opérateurs,
   paramètres de production et permissions (F12).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const PR=X.prod, U=PX.ui, {dn,fd,fds,T0}=PX, art=PX.art, P='STOCK_GESTION';
const R3=PX.R3, user=PX.user;
const plain = c => ({r:c.r,q:c.q,perte:c.perte||0,dep:c.dep||'DEP-MP',op:c.op||10,sub:c.sub||'',u:c.u||art(c.r).u});
const UNITES = {KG:[['KG',1],['G',1000]],L:[['L',1],['ML',1000]],U:[['U',1]]};
const facteur = (r,u) => ((UNITES[art(r).u]||[[art(r).u,1]]).find(x=>x[0]===u)||[u,1])[1];
const contient = (r,cible,d) => { if(r===cible) return true; if((d||0)>8) return false; const n=PX.nomIdx(r); return n>=0 && X.nom[n].comp.some(c=>contient(c.r,cible,(d||0)+1)); };
const TYPEB = a => xb(a.type==='PF'?'Produit fini':a.type==='SF'?'Semi-fini':'Matière',a.type==='PF'?'o':a.type==='SF'?'i':'w');

/* ══ NOMENCLATURES ════════════════════════════════════════════════ */
PR.fnom = {q:'',st:'*',type:'*'}; PR.nomCur = null;
const N_ = () => X.nom[PR.nomCur];
const edition = N => N.br || null;
PX.nomOuvrir = i => { PR.nomCur=i; X.tab.nomf=0; render(); };
PX.nomRevision = i => { const N=X.nom[i]; if(N.br) return; N.br={v:String(Math.max(...N.versions.map(v=>+v.v||0),+N.v||0)+1),comp:N.comp.map(plain),frais:N.frais.map(f=>Object.assign({},f)),motif:'',eff:PX.isoDe(T0+1),aut:user()};
  PX.jr(N.id,'Révision de nomenclature','Version '+N.br.v+' en brouillon'); render(); toast('Révision créée','Version '+N.br.v+' en brouillon · les OF existants conservent leur version (RG-PR-03)'); };
PX.nomSet = (k,i,v) => { const B=N_().br; if(!B) return; const c=B.comp[i];
  if(k==='q'){ c.q=R3(Math.max(0,xnum(v))/facteur(c.r,c.u)); }
  else if(k==='u'){ c.u=v; }
  else if(k==='perte'){ c.perte=Math.max(0,Math.min(50,xnum(v))); }
  else if(k==='cu'){ const a=PR.art[c.r]; if(a&&a.type==='MP'){ const av=a.cu; a.cu=Math.max(0,xnum(v)); PX.jr(c.r,'Coût standard modifié',a.d,F(av),F(a.cu)); } }
  else c[k]=v; render(); };
PX.nomSupp = i => { const B=N_().br, c=B.comp[i]; B.comp.splice(i,1); render(); toast('Composant retiré',art(c.r).d+' · révision '+B.v); };
PX.nomFraisSet = (i,k,v) => { const B=N_().br; if(!B) return; B.frais[i][k]=k==='pu'?Math.max(0,xnum(v)):v; render(); };
PX.nomFraisAdd = () => { const B=N_().br; B.frais.push({l:'Nouveau frais',pu:0,t:'Par unité'}); render(); };
PX.nomFraisSupp = i => { N_().br.frais.splice(i,1); render(); };
xmodal('pr-nomcomp',()=>{ const N=N_(), D=PR.ncd;
  const opts=Object.values(PR.art).filter(a=>a.r!==N.ref&&!contient(a.r,N.ref)).map(a=>[a.r,a.d+' · '+a.r+' · '+(a.type==='SF'?'semi-fini':a.type==='PF'?'produit fini':'matière')]);
  return {s:'m',t:'Ajouter un composant · révision '+N.br.v,b:xnote('Les articles qui contiennent déjà « '+esc(N.pf)+' » sont exclus pour éviter un cycle de nomenclature.','i')
   +U.f('Article',U.sel([['','Choisir un article…']].concat(opts),D.r,"X.prod.ncd.r=this.value;renderOverlay()",'100%'),1)
   +'<div class="frow fr3">'+U.f('Quantité par '+N.u,U.in(D.q,'X.prod.ncd.q=this.value',{num:1}),1)+U.f('Perte théorique (%)',U.in(D.perte,'X.prod.ncd.perte=this.value',{num:1}))+U.f('Étape de consommation',U.sel((PX.gamDe(PR.nomCur)||{ops:[{n:10,d:''}]}).ops.map(o=>[o.n,o.n+' · '+o.d]),D.op,'X.prod.ncd.op=+this.value'))+'</div>'
   +(D.r?'<div class="psum"><span>Unité <b>'+art(D.r).u+'</b></span><span>Coût unitaire <b>'+U.ar(PX.cuArt(D.r))+'</b></span><span>Stock <b>'+FQ(PX.stock(D.r))+'</b></span>'+(PX.nomIdx(D.r)>=0?'<span>'+xb('Semi-fini : explosion multi-niveaux','i')+'</span>':'')+'</div>':''),
   f:xpied(1,'PX.nomCompOk()','Ajouter')}; });
PX.nomComp = () => { PR.ncd={r:'',q:'',perte:0,op:((PX.gamDe(PR.nomCur)||{ops:[{n:10}]}).ops[0]||{n:10}).n}; modal('pr-nomcomp'); };
PX.nomCompOk = () => { const D=PR.ncd, N=N_(), q=xnum(D.q); if(!D.r) return toast('Article obligatoire','Choisissez le composant','err'); if(!(q>0)) return toast('Quantité invalide','La quantité doit être positive','err');
  if(contient(D.r,N.ref)) return toast('Cycle de nomenclature','« '+art(D.r).d+' » contient déjà « '+N.pf+' »','err');
  if(N.br.comp.some(c=>c.r===D.r)) return toast('Composant déjà présent','Modifiez la ligne existante','warn');
  N.br.comp.push({r:D.r,q:q,perte:xnum(D.perte),dep:PX.nomIdx(D.r)>=0?'DEP-WIP':'DEP-MP',op:D.op,sub:'',u:art(D.r).u}); PX.res('','Composant ajouté',art(D.r).d+' · '+FQ(q)+' '+art(D.r).u+' par '+N.u); };
xmodal('pr-nomact',()=>{ const N=N_(), B=N.br, cur=PX.coutNom(PR.nomCur), nv=PX.coutStruct(B.comp,(PX.gamDe(PR.nomCur)||{}).ops,B.frais,art(N.ref).lot);
  return {s:'m',t:'Valider et activer la version '+B.v,b:'<div class="psum"><span>Coût unitaire actuel <b>'+U.ar(cur.tot)+'</b></span><span>Nouvelle version <b>'+U.ar(nv.tot)+'</b></span><span>Impact <b style="color:'+(nv.tot>cur.tot?'var(--danger)':'var(--ok)')+'">'+U.fp(U.pct(nv.tot-cur.tot,cur.tot))+'</b></span></div>'
   +xnote('La version courante sera <b>archivée</b> la veille de la date d\'effet. Les OF déjà créés conservent l\'instantané de leur version (RG-PR-03).','i')
   +'<div class="frow fr2">'+U.f('Date d\'effet','<input type="date" value="'+B.eff+'" onchange="X.prod.nomCurBr().eff=this.value">',1)+U.f('Validateur',U.in(user(),'',{ro:1}))+'</div>'
   +U.f('Motif du changement','<textarea oninput="X.prod.nomCurBr().motif=this.value" placeholder="Obligatoire · ex. changement de fournisseur, réduction du sucre…">'+esc(B.motif)+'</textarea>',1),
   f:xpied(1,'PX.nomActiver()','Valider et activer')}; });
PR.nomCurBr = () => N_().br;
PX.nomActiver = () => { const N=N_(), B=N.br, eff=PX.iso2fr(B.eff);
  if(!B.comp.length) return toast('Nomenclature vide','Ajoutez au moins un composant','err'); if(B.comp.some(c=>!(c.q>0))) return toast('Quantité invalide','Toutes les quantités doivent être positives','err');
  if(!(B.motif||'').trim()) return toast('Motif obligatoire','Le motif du changement est historisé','err'); if(!dn(eff)) return toast('Date d\'effet invalide','','err');
  const cur=N.versions.find(v=>v.courante); if(cur){ Object.assign(cur,{courante:false,st:'Archivée',fin:fd(dn(eff)-1),comp:N.comp.map(plain),frais:N.frais.map(f=>Object.assign({},f))}); }
  N.comp=B.comp.map(c=>PX.comp(c.r,c.q,{perte:c.perte,dep:c.dep,op:c.op,sub:c.sub,u:c.u})); N.frais=B.frais.map(f=>Object.assign({},f));
  const av=N.v; Object.assign(N,{v:B.v,eff:eff,motif:B.motif,st:'Validée',val:user(),fin:''}); N.versions.push({v:B.v,st:'Validée',eff:eff,fin:'',motif:B.motif,aut:B.aut,courante:true}); delete N.br;
  PX.jr(N.id,'Nouvelle version de nomenclature','Version '+B.v+' active le '+eff,'v'+av,'v'+B.v,B.motif); PX.res('','Version '+B.v+' activée',N.pf+' · effet le '+eff); };
PX.nomAbandon = () => { const N=N_(); PX.confirmer({t:'Abandonner la révision '+N.br.v,b:xnote('Les modifications de la révision seront perdues. La version '+N.v+' reste applicable.','w'),lib:'Abandonner'},()=>{ PX.jr(N.id,'Révision abandonnée','Version '+N.br.v); delete N.br; if(N.st==='Brouillon'){ X.nom.splice(PR.nomCur,1); PR.nomCur=null; } PX.res('','Révision abandonnée',''); }); };
PX.nomArchiver = i => { const N=X.nom[i], ofs=X.of.filter(o=>o.nom===i&&!PX.FINIS.includes(o.st));
  if(ofs.length) return toast('Archivage impossible',ofs.length+' OF ouvert(s) utilisent cette nomenclature : '+ofs.map(o=>o.n).join(', '),'err');
  PX.motif({t:'Archiver '+N.id,l:'Motif d\'archivage',info:'La nomenclature ne sera plus proposée au calcul des besoins ni à la création d\'OF.'},m=>{ N.st='Archivée'; N.fin=fd(T0); const v=N.versions.find(x=>x.courante); if(v){ v.st='Archivée'; v.fin=fd(T0); }
    PX.jr(N.id,'Archivage de nomenclature',N.pf,'Validée','Archivée',m); PX.res('','Nomenclature archivée',N.id); }); };
PX.nomDupliquer = i => { PR.dup={i:i,d:X.nom[i].pf+' (copie)',type:art(X.nom[i].ref).type,u:X.nom[i].u}; modal('pr-nomdup'); };
xmodal('pr-nomdup',()=>({s:'m',t:'Dupliquer '+X.nom[PR.dup.i].id,b:xnote('Crée un nouvel article fabriqué et une nomenclature en brouillon reprenant les composants, frais et gamme.','i')
  +U.f('Désignation du nouveau produit',U.in(PR.dup.d,'X.prod.dup.d=this.value'),1)
  +'<div class="frow fr2">'+U.f('Type',U.sel([['PF','Produit fini'],['SF','Semi-fini']],PR.dup.type,'X.prod.dup.type=this.value'))+U.f('Unité',U.sel(['U','KG','L'],PR.dup.u,'X.prod.dup.u=this.value'))+'</div>',
  f:xpied(1,'PX.nomDupOk()','Dupliquer')}));
PX.nomNouvelle = () => { PR.dup={i:-1,d:'',type:'PF',u:'U',fam:'Charcuterie cuite',at:'AT-CHARC'}; modal('pr-nomnew'); };
xmodal('pr-nomnew',()=>({s:'m',t:'Nouvelle nomenclature',b:U.f('Désignation du produit fabriqué',U.in(PR.dup.d,'X.prod.dup.d=this.value',{ph:'ex. Rillettes de porc 200 g'}),1)
  +U.f('Type de produit',xchoix('nom-ty',[{v:'PF',c:'PF',l:'Produit fini',d:'Vendu au client',ic:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'},
      {v:'SF',c:'SF',l:'Semi-fini',d:'Composant d\'une autre nomenclature',ic:'<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 13l9 5 9-5"/>'}],PR.dup.type,'X.prod.dup.type=this.value'),1)
  +'<div class="frow fr2" style="margin-top:12px">'+U.f('Unité',U.sel(['U','KG','L'],PR.dup.u,'X.prod.dup.u=this.value'))+U.f('Atelier',U.sel(PR.ateliers.map(a=>[a.c,a.n]),PR.dup.at,'X.prod.dup.at=this.value'))+'</div>'
  +U.f('Famille',U.in(PR.dup.fam,'X.prod.dup.fam=this.value')),f:xpied(1,'PX.nomDupOk()','Créer en brouillon')}));
PX.nomDupOk = () => { const D=PR.dup; if(!(D.d||'').trim()) return toast('Désignation obligatoire','','err'); const src=D.i>=0?X.nom[D.i]:null;
  const k=Object.keys(PR.art).length+1, r=(D.type==='SF'?'SF-':'PF-')+String(k).padStart(4,'0');
  PR.art[r]=Object.assign({r:r,d:D.d.trim(),u:D.u,type:D.type,cu:0,min:0,secu:0,lot:src?art(src.ref).lot:10,cond:1,delai:src?art(src.ref).delai:2,four:'',dlc:30,fam:D.fam||(src?src.fam:''),pre:D.d.trim().slice(0,4).toUpperCase().replace(/[^A-Z]/g,'X')});
  const id='NOM-'+String(X.nom.length+1).padStart(3,'0'), N={id:id,ref:r,pf:D.d.trim(),u:D.u,v:'1',eff:'',rdt:src?src.rdt:98,gam:'',at:D.at||(src?src.at:'AT-CHARC'),fam:PR.art[r].fam,motif:'Création',st:'Brouillon',fin:'',aut:user(),val:'',docs:[],copro:[],frais:[],comp:[],versions:[]};
  N.br={v:'1',comp:src?src.comp.map(plain):[],frais:src?src.frais.map(f=>Object.assign({},f)):[],motif:src?'Duplication de '+src.id:'Création',eff:PX.isoDe(T0+1),aut:user()};
  X.nom.push(N); const i=X.nom.length-1;
  if(src){ const g=PX.gamDe(D.i); if(g){ PR.gam.push({id:'GAM-'+String(PR.gam.length+1).padStart(3,'0'),nom:i,v:'1',st:'Brouillon',ops:g.ops.map(o=>Object.assign({},o))}); N.gam=PR.gam[PR.gam.length-1].id; } }
  PX.jr(id,src?'Duplication de nomenclature':'Création de nomenclature',D.d.trim()+(src?' depuis '+src.id:'')); PR.nomCur=i; X.tab.nomf=1; PX.res('','Nomenclature créée en brouillon',id+' · '+D.d.trim()); };
/* Arborescence multi-niveaux (quantités et coûts cumulés) */
function arbre(r,qp,lv,out,chem){ const n=PX.nomIdx(r); if(n<0||lv>6) return out; X.nom[n].comp.forEach(c=>{ const qq=qp*PX.qb(c), a=art(c.r), cu=PX.cuArt(c.r);
  out.push({lv:lv,c:c,a:a,qu:c.q,qc:qq,cu:cu,ct:qq*cu,cyc:chem.indexOf(c.r)>=0}); if(chem.indexOf(c.r)<0) arbre(c.r,qq,lv+1,out,chem.concat(c.r)); }); return out; }
PX.arbre = arbre;
function vueArbre(n,Q){ const N=X.nom[n], L=arbre(N.ref,Q||1,1,[],[N.ref]), cu=PX.coutNom(n,Math.max(Q||1,art(N.ref).lot));
  return '<div class="ptr"><div class="r hd"><span>Article</span><span class="n">Qté par parent</span><span class="n">Qté cumulée</span><span class="n">Coût unitaire</span><span class="n">Coût étendu</span></div>'
   +'<div class="r" style="font-weight:600;background:var(--accent-soft)"><span>'+esc(N.pf)+' '+TYPEB(art(N.ref))+'</span><span class="n">—</span><span class="n">'+FQ(Q||1)+' '+N.u+'</span><span class="n">'+F(cu.tot)+'</span><span class="n">'+F(cu.tot*(Q||1))+'</span></div>'
   +L.map(x=>'<div class="r"><span style="padding-left:'+(x.lv*18)+'px">'+'<span class="ind"></span>'.repeat(1)+(x.a.type!=='MP'?'<b>':'')+esc(x.a.d)+(x.a.type!=='MP'?'</b>':'')+' '+(x.a.type!=='MP'?TYPEB(x.a):'')+(x.c.perte?' <span class="mini">perte '+x.c.perte+' %</span>':'')+'</span>'
     +'<span class="n">'+FQ(x.qu)+' '+x.a.u+'</span><span class="n">'+FQ(R3(x.qc))+' '+x.a.u+'</span><span class="n">'+F(x.cu)+'</span><span class="n">'+(x.a.type==='MP'?F(x.ct):'<span class="mini">'+F(x.ct)+'</span>')+'</span></div>').join('')
   +'</div><div class="mini" style="margin-top:6px">Les coûts des semi-finis sont la somme de leurs composants et de leur gamme ; seuls les coûts des matières (feuilles) s\'additionnent pour le coût matière.</div>'; }
/* Simulation : explosion nette (le stock libre des semi-finis évite de refabriquer) */
function simuler(n,Q){ const out=[]; const rec=(r,q,lv)=>{ const k=PX.nomIdx(r); if(k<0) return; X.nom[k].comp.forEach(c=>{ const a=art(c.r), brut=R3(q*PX.qb(c)), libre=Math.max(0,R3(PX.stock(c.r)-PX.rsvTot(c.r))), net=R3(Math.max(0,brut-libre));
  out.push({lv:lv,a:a,c:c,brut:brut,libre:libre,net:net,fab:PX.nomIdx(c.r)>=0,cu:PX.cuArt(c.r)}); if(net>0&&PX.nomIdx(c.r)>=0) rec(c.r,net,lv+1); }); };
  rec(X.nom[n].ref,Q,1); return out; }
function ficheNom(){ const n=PR.nomCur, N=N_(), B=edition(N), t=xt('nomf'), G=PX.gamDe(n), a=art(N.ref), cu=PX.coutNom(n), nv=B?PX.coutStruct(B.comp,G?G.ops:[],B.frais,a.lot):null;
  const tete='<div class="pfbar"><button class="b b-s b-sm" onclick="X.prod.nomCur=null;render()">‹ Retour à la liste</button><b style="font-size:15px">'+N.id+' · '+esc(N.pf)+'</b>'+xb(N.st,N.st==='Validée'?'o':N.st==='Archivée'?'n':'w')+' <span class="mini">version '+N.v+(N.eff?' · effet '+N.eff:'')+'</span>'
    +(B?xb('Révision '+B.v+' en cours','w'):'')+'<span style="margin-left:auto" class="pacts">'
    +(N.st!=='Archivée'&&!B?'<button class="b b-s b-sm" onclick="PX.nomRevision('+n+')">Créer une révision</button>':'')
    +(B?'<button class="b b-p b-sm" onclick="modal(\'pr-nomact\')">Valider et activer la version '+B.v+'</button><button class="b b-g b-sm" onclick="PX.nomAbandon()">Abandonner</button>':'')
    +'<button class="b b-s b-sm" onclick="PX.nomDupliquer('+n+')">Dupliquer</button>'+(N.st==='Validée'?'<button class="b b-s b-sm" onclick="PX.nouvelOF('+n+')">Nouvel OF</button><button class="b b-g b-sm" onclick="PX.nomArchiver('+n+')">Archiver</button>':'')+'</span></div>';
  const tabs=xtabs('nomf',['Informations générales','Composants ('+(B||N).comp.length+')','Frais','Structure multi-niveaux','Versions ('+N.versions.length+(B?' + 1':'')+')','Simulation','Documents ('+N.docs.length+')']);
  let b='';
  if(t===0){ b=xgrid(xcard('Identification',xtable(['Propriété','Valeur'],[['Code',N.id],['Produit fabriqué','<b>'+esc(N.pf)+'</b> · '+N.ref+' '+TYPEB(a)],['Famille',esc(N.fam||'—')],['Unité de fabrication',N.u],['Version applicable',N.v+' · '+xb(N.st,N.st==='Validée'?'o':'w')],
      ['Date d\'effet / de fin',(N.eff||'—')+' → '+(N.fin||'en vigueur')],['Auteur / validateur',esc(N.aut)+' / '+esc(N.val||'—')],['Motif du dernier changement',esc(N.motif||'—')],
      ['Rendement standard (%)',U.in(N.rdt,"PX.nomMeta('rdt',this.value)",{num:1,w:'80px',ev:'onchange'})],['Atelier',U.sel(PR.ateliers.map(x=>[x.c,x.n]),N.at,"PX.nomMeta('at',this.value)",'240px')],
      ['Gamme',G?'<a style="cursor:pointer;color:var(--accent)" onclick="X.prod.gamCur=\''+G.id+'\';go(\'/production/gammes\')">'+G.id+' · version '+G.v+' · '+G.ops.length+' opérations</a>':'<span class="mini">Aucune gamme</span>'],
      ['Dépôt de consommation / réception','DEP-MP (matières) · DEP-WIP (semi-finis) → '+(a.type==='PF'?'DEP-RESERVE':'DEP-WIP')],['Lot de fabrication / délai',FQ(a.lot)+' '+N.u+' · '+a.delai+' j ouvré(s)'],['Gestion par lot / DLC','Oui · DLC '+a.dlc+' jours']]),'c6')
     +xcard('Coût de revient standard (pour un lot de '+FQ(a.lot)+' '+N.u+')',U.donut([{l:'Matières',v:cu.mat,c:'var(--pc1)'},{l:'Main-d\'œuvre',v:cu.mo,c:'var(--pc2)'},{l:'Machine',v:cu.mach,c:'var(--pc3)'},{l:'Frais directs et indirects',v:cu.fd+cu.fi,c:'var(--pc4)'}],{u:'Ar / '+N.u,centre:cu.tot,titre:'Coût unitaire standard'})
       +'<div class="psum" style="margin-top:12px"><span>Matières <b>'+F(cu.mat)+'</b></span><span>Main-d\'œuvre <b>'+F(cu.mo)+'</b></span><span>Machine <b>'+F(cu.mach)+'</b></span><span>Frais directs <b>'+F(cu.fd)+'</b></span><span>Frais indirects ('+PR.par.fiTaux+' %) <b>'+F(cu.fi)+'</b></span><span>Total <b>'+U.ar(cu.tot)+'</b></span></div>'
       +(N.copro.length?'<div class="ch"><h3>Co-produits / sous-produits</h3></div>'+xtable(['Article','>Quantité','Répartition du coût'],N.copro.map(c=>[esc(c.r),FQ(c.q),esc(c.m)])):''),'c6')); }
  else if(t===1){ const L=B?B.comp:N.comp, ro=!B, tot=L.reduce((s,c)=>s+c.q*(1+(c.perte||0)/100)*PX.cuArt(c.r),0);
    b=(ro?xnote('Version '+N.v+' validée : elle est <b>immuable</b>. Créez une révision pour modifier les composants (RG-PR-01, RG-PR-03). '+(N.st!=='Archivée'?'<button class="b b-s b-sm" onclick="PX.nomRevision('+n+')">Créer une révision</button>':''),'i'):xnote('Révision <b>'+B.v+'</b> en brouillon : les modifications ne s\'appliqueront qu\'après validation et activation.','w'))
     +xcard('Composants pour 1 '+N.u+(B?' · révision '+B.v:' · version '+N.v),xtable(['Article','Type','>Quantité','Unité','>Perte %','>Qté brute','Dépôt de sortie','Étape','>Coût unitaire','>Coût total','Substitut',''],L.map((c,i)=>{ const a=art(c.r), u=c.u||a.u, f=facteur(c.r,u), opts=UNITES[a.u]||[[a.u,1]];
      return ['<b>'+esc(a.d)+'</b><br><span class="mini">'+c.r+'</span>',TYPEB(a),
        ro?FQ(c.q):'<input class="num" style="width:80px" value="'+FQ(R3(c.q*f))+'" onchange="PX.nomSet(\'q\','+i+',this.value)">',
        ro?a.u:U.sel(opts.map(x=>x[0]),u,"PX.nomSet('u',"+i+",this.value)",'70px'),
        ro?FQ(c.perte||0):'<input class="num" style="width:60px" value="'+FQ(c.perte||0)+'" onchange="PX.nomSet(\'perte\','+i+',this.value)">',FQ(R3(PX.qb(c)))+' '+a.u,
        ro?esc(c.dep):U.sel(PR.depots.map(d=>d[0]),c.dep,"PX.nomSet('dep',"+i+",this.value)",'130px'),c.op,
        ro||a.type!=='MP'?F(PX.cuArt(c.r)):'<input class="num" style="width:80px" value="'+F(a.cu)+'" onchange="PX.nomSet(\'cu\','+i+',this.value)">',F(PX.qb(c)*PX.cuArt(c.r)),
        ro?(c.sub?esc(art(c.sub).d):'—'):U.sel([['','Aucun']].concat(Object.values(PR.art).filter(x=>x.type==='MP'&&x.r!==c.r).map(x=>[x.r,x.d])),c.sub||'',"PX.nomSet('sub',"+i+",this.value)",'150px'),
        ro?'':'<button class="b b-g b-sm" onclick="PX.nomSupp('+i+')" aria-label="Supprimer">Supprimer</button>']; }),
      '<span>'+L.length+' composant(s)</span><span>Coût matière <b>'+U.ar(tot)+'</b> par '+N.u+'</span>'+(B?'<span>Coût unitaire révision <b>'+U.ar(nv.tot)+'</b> ('+U.fp(U.pct(nv.tot-cu.tot,cu.tot))+' vs v'+N.v+')</span>':'')),'c12',B?'<button class="b b-p b-sm" onclick="PX.nomComp()">+ Ajouter un composant</button>':'')
     +'<div class="mini" style="margin-top:6px">Unités converties selon les conversions validées (kg ↔ g, L ↔ mL) · aucune conversion implicite (RG-PR-12). Les quantités sont stockées en unité de référence.</div>'; }
  else if(t===2){ const L=B?B.frais:N.frais, ro=!B;
    b=xcard('Frais de fabrication'+(B?' · révision '+B.v:''),xtable(['Frais','Méthode','>Montant (Ar)','Compte analytique',''],L.map((f,i)=>[ro?esc(f.l):U.in(f.l,'',{ev:'onchange'}).replace('onchange=""','onchange="PX.nomFraisSet('+i+',\'l\',this.value)"'),
      ro?esc(f.t||'Par unité'):U.sel(['Par unité','Fixe par OF'],f.t||'Par unité',"PX.nomFraisSet("+i+",'t',this.value)",'140px'),
      ro?F(f.pu):'<input class="num" style="width:90px" value="'+F(f.pu)+'" onchange="PX.nomFraisSet('+i+',\'pu\',this.value)">','<span class="mini">6052 · Production</span>',ro?'':'<button class="b b-g b-sm" onclick="PX.nomFraisSupp('+i+')">Supprimer</button>']),
      '<span>Main-d\'œuvre et machine calculées depuis la gamme (temps × taux) · frais indirects '+PR.par.fiTaux+' % des coûts de '+(PR.par.fiCle==='direct'?'revient directs':'conversion')+'</span>'),'c12',B?'<button class="b b-p b-sm" onclick="PX.nomFraisAdd()">+ Ajouter un frais</button>':'')
      +(ro?'<div style="margin-top:8px">'+xnote('Créez une révision pour modifier les frais.','i')+'</div>':''); }
  else if(t===3){ b=xcard('Structure : produit fini → semi-finis → composants → matières premières','<div class="pfbar">'+U.f('Quantité de référence',U.in(PR.arQ||1,'X.prod.arQ=Math.max(0.001,xnum(this.value)||1);render()',{num:1,w:'110px',ev:'onchange'}))+'</div>'+vueArbre(n,PR.arQ||1),'c12'); }
  else if(t===4){ const vs=N.versions.map(v=>({v:v.v,lib:'v'+v.v+' · '+v.st,comp:v.courante?N.comp.map(plain):v.comp||[],frais:v.courante?N.frais:v.frais||[]})).concat(B?[{v:B.v,lib:'v'+B.v+' · révision',comp:B.comp,frais:B.frais}]:[]);
    PR.cmp=PR.cmp&&PR.cmp.n===n?PR.cmp:{n:n,a:(vs[Math.max(0,vs.length-2)]||vs[0]).v,b:vs[vs.length-1].v};
    const A=vs.find(v=>v.v===PR.cmp.a)||vs[0], Bv=vs.find(v=>v.v===PR.cmp.b)||vs[vs.length-1], refs=[...new Set(A.comp.map(c=>c.r).concat(Bv.comp.map(c=>c.r)))];
    const cA=PX.coutStruct(A.comp,G?G.ops:[],A.frais,a.lot), cB=PX.coutStruct(Bv.comp,G?G.ops:[],Bv.frais,a.lot);
    b=xcard('Historique des versions',xtable(['Version','Statut','Date d\'effet','Date de fin','Motif','Auteur'],N.versions.map(v=>['<b>v'+v.v+'</b>'+(v.courante?' '+xb('Applicable','o'):''),xb(v.st,v.st==='Validée'?'o':'n'),v.eff,v.fin||'—',esc(v.motif||''),esc(v.aut||'')])
      .concat(B?[['<b>v'+B.v+'</b>',xb('Brouillon','w'),PX.iso2fr(B.eff),'—',esc(B.motif||'—'),esc(B.aut)]]:[])),'c12')
     +'<div style="height:14px"></div>'
     +xcard('Comparer deux versions','<div class="pfbar">'+U.f('Version A',U.sel(vs.map(v=>[v.v,v.lib]),A.v,'X.prod.cmp.a=this.value;render()'))+U.f('Version B',U.sel(vs.map(v=>[v.v,v.lib]),Bv.v,'X.prod.cmp.b=this.value;render()'))+'</div>'
      +xtable(['Composant','>Qté v'+A.v,'>Qté v'+Bv.v,'>Écart','Impact'],refs.map(r=>{ const x=A.comp.find(c=>c.r===r), y=Bv.comp.find(c=>c.r===r), qa=x?x.q:0, qy=y?y.q:0;
        return [esc(art(r).d),x?FQ(qa):'—',y?FQ(qy):'—','<b>'+(qy-qa>0?'+':'')+FQ(R3(qy-qa))+'</b>',!x?xb('Ajouté','o'):!y?xb('Retiré','d'):qa!==qy?xb('Modifié','w'):xb('Identique','n')]; }),
       '<span>Coût unitaire v'+A.v+' <b>'+U.ar(cA.tot)+'</b></span><span>v'+Bv.v+' <b>'+U.ar(cB.tot)+'</b></span><span>Impact <b style="color:'+(cB.tot>cA.tot?'var(--danger)':'var(--ok)')+'">'+(cB.tot-cA.tot>0?'+':'')+F(cB.tot-cA.tot)+' Ar ('+U.fp(U.pct(cB.tot-cA.tot,cA.tot))+')</b></span><span>Impact mensuel (prévisions) <b>'+F((cB.tot-cA.tot)*Object.values(PR.prev[N.ref]||{}).reduce((s,x)=>s+x,0))+' Ar</b></span>'),'c12'); }
  else if(t===5){ const Q=PR.simQ&&PR.simQ.n===n?PR.simQ.q:a.lot, L=simuler(n,Q), c=PX.coutNom(n,Q), man=L.filter(x=>!x.fab&&x.net>0), G2=G?G.ops.reduce((s,o)=>s+(o.tp+Math.max(o.tu,o.tm)*Q)/60,0):0;
    const vb=N.comp.reduce((s,k)=>s+PX.qb(k)*PX.cuArt(k.r),0), vn=N.comp.reduce((s,k)=>s+k.q*PX.cuArt(k.r),0);
    b='<div class="pfbar">'+U.f('Quantité à fabriquer ('+N.u+')',U.in(Q,'X.prod.simQ={n:'+n+',q:Math.max(1,xnum(this.value))};render()',{num:1,w:'130px',ev:'onchange'}))+'<button class="b b-p" onclick="PX.nouvelOF('+n+','+Q+')">Créer l\'OF pour cette quantité</button></div>'
     +xgrid(U.kpi('Coût estimé',U.fmtK(c.tot*Q),'Ar',F(c.tot)+' Ar / '+N.u)+U.kpi('Disponibilité',man.length?man.length+' manque(s)':'Complète','',man.length?man.map(x=>x.a.d).join(', '):'toutes les matières sont disponibles','',man.length?'d':'o')
       +U.kpi('Rendement théorique matière',FQ(Math.round(U.pct(vn,vb)*10)/10),'%','pertes théoriques incluses · rendement production '+N.rdt+' %')+U.kpi('Charge estimée',FQ(Math.round(G2*10)/10),'h',(G?G.ops.length:0)+' opération(s) de gamme'))
     +'<div style="height:12px"></div>'
     +xcard('Explosion nette pour '+FQ(Q)+' '+N.u,xtable(['Article','Type','>Besoin brut','>Stock libre','>Besoin net','Action','>Coût'],L.map(x=>['<span style="padding-left:'+((x.lv-1)*18)+'px">'+(x.lv>1?'↳ ':'')+esc(x.a.d)+'</span>',TYPEB(x.a),FQ(x.brut)+' '+x.a.u,FQ(x.libre),
       '<b style="color:'+(x.net>0?(x.fab?'var(--warn)':'var(--danger)'):'var(--ok)')+'">'+FQ(x.net)+'</b>',x.net<=0?xb('Disponible','o'):x.fab?xb('À fabriquer','w'):xb('Manque · à acheter','d'),F(x.brut*x.cu)])),'c12'); }
  else { b=xcard('Documents attachés',xtable(['Document','Type','Date',''],N.docs.map((d,i)=>['<b>'+esc(d.n)+'</b>',xb(d.t,'i'),d.d,'<button class="b b-g b-sm" onclick="toast(\'Aperçu\',\''+esc(d.n).replace(/'/g,'')+' (simulation)\')">Ouvrir</button> <button class="b b-g b-sm" onclick="X.nom['+n+'].docs.splice('+i+',1);render()">Retirer</button>'])),'c12','<button class="b b-p b-sm" onclick="PX.nomDoc('+n+')">+ Joindre un document</button>'); }
  return tete+tabs+'<div style="margin-top:12px">'+b+'</div>'; }
PX.nomMeta = (k,v) => { const N=N_(), av=N[k]; N[k]=k==='rdt'?Math.max(1,Math.min(100,xnum(v))):v; PX.jr(N.id,'Paramètre de nomenclature modifié',k,String(av),String(N[k])); render(); };
PX.nomDoc = n => PX.motif({t:'Joindre un document',l:'Nom du document',ph:'ex. Fiche technique fournisseur.pdf'},m=>{ X.nom[n].docs.push({n:m,t:'Pièce jointe',d:fd(T0)}); PX.res('','Document joint',m); });
xscr('/production/nomenclatures','Nomenclatures',['Production','Référentiels','Nomenclatures'],P,()=>{
  if(PR.nomCur!=null&&X.nom[PR.nomCur]) return ficheNom();
  const f=PR.fnom, q=sansAccent(f.q), L=X.nom.map((N,i)=>({N:N,i:i,a:art(N.ref)})).filter(x=>(f.st==='*'||x.N.st===f.st)&&(f.type==='*'||x.a.type===f.type)&&(!q||sansAccent(x.N.id+' '+x.N.pf+' '+x.N.ref).includes(q)));
  return '<div class="pfbar"><input class="fsearch" placeholder="Code, produit, référence…" value="'+esc(f.q)+'" oninput="X.prod.fnom.q=this.value;renderGardeFocus(this)" style="min-width:240px">'
    +U.sel([['*','Tous les statuts'],'Validée','Brouillon','Archivée'],f.st,"X.prod.fnom.st=this.value;render()",'170px')
    +U.sel([['*','Produits finis et semi-finis'],['PF','Produits finis'],['SF','Semi-finis']],f.type,"X.prod.fnom.type=this.value;render()",'220px')+'</div>'
   +xtable(['Code','Produit fabriqué','Désignation','Version','>Composants','>Coût matière estimé','>Coût total estimé','Validité','Statut','Actions'],L.map(x=>{ const c=PX.coutNom(x.i);
     return ['<a class="mono" style="cursor:pointer;color:var(--accent);font-weight:600" onclick="PX.nomOuvrir('+x.i+')">'+x.N.id+'</a>','<b>'+esc(x.N.pf)+'</b><br><span class="mini">'+x.N.ref+'</span>',TYPEB(x.a)+' <span class="mini">'+esc(x.N.fam||'')+'</span>',
       'v'+x.N.v+(x.N.br?' '+xb('rév. '+x.N.br.v,'w'):''),x.N.comp.length||(x.N.br?x.N.br.comp.length:0),F(c.mat),'<b>'+F(c.tot)+'</b>',(x.N.eff||'—')+(x.N.fin?' → '+x.N.fin:''),xb(x.N.st,x.N.st==='Validée'?'o':x.N.st==='Archivée'?'n':'w'),
       '<button class="b b-s b-sm" onclick="PX.nomOuvrir('+x.i+')">Ouvrir</button> <button class="b b-g b-sm" onclick="PX.nomDupliquer('+x.i+')">Dupliquer</button>'+(x.N.st==='Validée'?' <button class="b b-g b-sm" onclick="PX.nouvelOF('+x.i+')">Nouvel OF</button>':'')]; }),
     '<span>'+L.length+' nomenclature(s)</span><span>Coûts standard par unité de fabrication · lot de lancement de référence</span>');
},{sub:'Composants, pertes, substitutions, frais, versions et dates d\'effet · structure multi-niveaux et simulation',
   acts:()=>xbtn('Nouvelle nomenclature',"PX.nomNouvelle()",'p')});

/* ══ GAMMES DE FABRICATION ════════════════════════════════════════ */
PR.gamCur = null;
const G_ = () => PR.gam.find(g=>g.id===PR.gamCur);
const tempsLot = (g,Q) => g.ops.reduce((s,o)=>s+(o.tp+Math.max(o.tu,o.tm)*Q),0);
const renum = g => { g.ops.forEach((o,i)=>{ o.n=(i+1)*10; }); };
PX.gamMove = (i,d) => { const g=G_(), j=i+d; if(j<0||j>=g.ops.length) return; const x=g.ops[i]; g.ops[i]=g.ops[j]; g.ops[j]=x; renum(g); PX.jr(g.id,'Réordonnancement des opérations',g.ops.map(o=>o.d).join(' → ')); render(); };
PX.gamSupp = i => { const g=G_(), o=g.ops[i]; if(g.ops.length<=1) return toast('Suppression impossible','Une gamme doit comporter au moins une opération','err');
  PX.confirmer({t:'Supprimer l\'opération '+o.n,b:xnote('« '+esc(o.d)+' » sera retirée de la gamme '+g.id+'. Les OF existants conservent leur instantané de gamme.','w'),lib:'Supprimer'},()=>{ g.ops.splice(i,1); renum(g); PX.jr(g.id,'Suppression d\'opération',o.d); PX.res('','Opération supprimée',o.d); }); };
PX.gamOp = i => { const g=G_(), o=i==null?{n:(g.ops.length+1)*10,d:'',poste:'PT-PREP',mach:'',tp:10,tu:0.1,tm:0,resp:'',instr:'',cq:null,st:'Active'}:g.ops[i];
  PR.opd=Object.assign({i:i},JSON.parse(JSON.stringify(o)),{cqOn:!!o.cq,crit:o.cq?o.cq.crit:'',min:o.cq?o.cq.min:'',max:o.cq?o.cq.max:'',u:o.cq?o.cq.u:''}); modal('pr-op'); };
xmodal('pr-op',()=>{ const D=PR.opd, s=(k,num)=>"X.prod.opd."+k+"="+(num?'xnum(this.value)':'this.value');
  return {s:'l',t:(D.i==null?'Nouvelle opération':'Opération '+D.n)+' · '+G_().id,b:'<div class="frow fr2">'+U.f('Désignation',U.in(D.d,s('d')),1)+U.f('Statut',U.sel(['Active','Inactive'],D.st,s('st')))+'</div>'
   +'<div class="frow fr3">'+U.f('Poste de travail',U.sel(PR.postes.map(p=>[p.c,p.n]),D.poste,s('poste')),1)+U.f('Machine',U.sel([['','Aucune']].concat(PR.mach.map(m=>[m.c,m.n])),D.mach,s('mach')))+U.f('Responsable',U.sel([''].concat(PR.opr.map(o=>o.n)),D.resp,s('resp')))+'</div>'
   +'<div class="frow fr3">'+U.f('Temps de préparation (min)',U.in(D.tp,s('tp',1),{num:1}))+U.f('Temps unitaire main-d\'œuvre (min)',U.in(D.tu,s('tu',1),{num:1}))+U.f('Temps machine unitaire (min)',U.in(D.tm,s('tm',1),{num:1}))+'</div>'
   +U.f('Instructions',(' <textarea oninput="X.prod.opd.instr=this.value">'+esc(D.instr)+'</textarea>'))
   +'<div style="margin-top:10px">'+xchk(D.cqOn,'X.prod.opd.cqOn=this.checked;renderOverlay()','Contrôle qualité attaché à l\'opération')+'</div>'
   +(D.cqOn?'<div class="frow fr3" style="grid-template-columns:2fr 1fr 1fr 1fr">'+U.f('Critère',U.in(D.crit,s('crit')),1)+U.f('Minimum',U.in(D.min,s('min')))+U.f('Maximum',U.in(D.max,s('max')))+U.f('Unité',U.in(D.u,s('u')))+'</div>':''),
   f:xpied(1,'PX.gamOpOk()',D.i==null?'Ajouter':'Enregistrer')}; });
PX.gamOpOk = () => { const D=PR.opd, g=G_(); if(!(D.d||'').trim()) return toast('Désignation obligatoire','','err'); if(D.tp<0||D.tu<0||D.tm<0) return toast('Temps invalides','Les temps doivent être positifs','err');
  if(D.cqOn&&!(D.crit||'').trim()) return toast('Critère obligatoire','Précisez le critère du contrôle','err');
  const o={n:D.n,d:D.d.trim(),poste:D.poste,mach:D.mach,tp:+D.tp||0,tu:+D.tu||0,tm:+D.tm||0,resp:D.resp,instr:D.instr,st:D.st,cq:D.cqOn?{crit:D.crit,min:D.min===''?null:+D.min,max:D.max===''?null:+D.max,u:D.u}:null};
  if(D.i==null) g.ops.push(o); else g.ops[D.i]=o; renum(g); PX.jr(g.id,D.i==null?'Ajout d\'opération':'Modification d\'opération',o.d); PX.res('',D.i==null?'Opération ajoutée':'Opération modifiée',o.d+' · '+PX.posteDe(o.poste).n); };
PX.gamValider = () => { const g=G_(); g.st='Validée'; const N=X.nom[g.nom]; if(N) N.gam=g.id; PX.jr(g.id,'Validation de gamme','Version '+g.v); render(); toast('Gamme validée',g.id+' · applicable aux nouveaux OF'); };
xscr('/production/gammes','Gammes de fabrication',['Production','Référentiels','Gammes de fabrication'],P,()=>{
  const g=G_();
  if(!g) return xtable(['Code','Désignation','Produit','Version','>Opérations','>Temps estimé (lot)','Postes','Statut',''],PR.gam.map(x=>{ const N=X.nom[x.nom]||{pf:'—',ref:''}, a=art(N.ref), Q=a.lot||1;
    return ['<a class="mono" style="cursor:pointer;color:var(--accent);font-weight:600" onclick="X.prod.gamCur=\''+x.id+'\';render()">'+x.id+'</a>','Gamme '+esc(N.pf),'<b>'+esc(N.pf)+'</b><br><span class="mini">'+N.ref+'</span>','v'+x.v,x.ops.length,
      FQ(Math.round(tempsLot(x,Q)/6)/10)+' h <span class="mini">pour '+FQ(Q)+' '+(N.u||'')+'</span>','<span class="mini">'+[...new Set(x.ops.map(o=>PX.posteDe(o.poste).n))].join(', ')+'</span>',xb(x.st,x.st==='Validée'?'o':'w'),
      '<button class="b b-s b-sm" onclick="X.prod.gamCur=\''+x.id+'\';render()">Ouvrir</button>']; }),'<span>'+PR.gam.length+' gamme(s)</span>');
  const N=X.nom[g.nom], a=art(N.ref), Q=PR.gamQ||a.lot||1, t=tempsLot(g,Q);
  const wf='<div class="pwf">'+g.ops.map((o,i)=>(i?'<span class="pfa">→</span>':'')+'<div class="n'+(o.cq?' cq':'')+'" title="'+esc(o.instr||'')+'"><span class="mini">Op. '+o.n+'</span><b>'+esc(o.d)+'</b><span class="mini">'+esc(PX.posteDe(o.poste).n)+(o.mach?' · '+esc(PX.machDe(o.mach).n):'')+'</span><span class="mini">'+FQ(Math.round((o.tp+Math.max(o.tu,o.tm)*Q)/6)/10)+' h · '+esc(o.resp||'—')+'</span>'+(o.cq?'<span class="mini" style="color:var(--warn)">✓ Contrôle : '+esc(o.cq.crit)+'</span>':'')+'</div>').join('')+'</div>';
  return '<div class="pfbar"><button class="b b-s b-sm" onclick="X.prod.gamCur=null;render()">‹ Retour à la liste</button><b style="font-size:15px">'+g.id+' · '+esc(N.pf)+'</b>'+xb(g.st,g.st==='Validée'?'o':'w')+' <span class="mini">version '+g.v+'</span>'
    +'<span style="margin-left:auto" class="pacts">'+U.f('Quantité de référence',U.in(Q,'X.prod.gamQ=Math.max(1,xnum(this.value));render()',{num:1,w:'100px',ev:'onchange'}))+(g.st!=='Validée'?'<button class="b b-p b-sm" onclick="PX.gamValider()">Valider la gamme</button>':'')+'<button class="b b-s b-sm" onclick="X.prod.nomCur='+g.nom+';go(\'/production/nomenclatures\')">Nomenclature</button></span></div>'
   +xgrid(U.kpi('Opérations',g.ops.length,'',g.ops.filter(o=>o.cq).length+' avec contrôle qualité')+U.kpi('Temps total',FQ(Math.round(t/6)/10),'h','pour '+FQ(Q)+' '+N.u+' (préparation incluse)')
     +U.kpi('Main-d\'œuvre',U.fmtK(g.ops.reduce((s,o)=>s+(o.tp/Q+o.tu)/60*PX.posteDe(o.poste).taux,0)*Q),'Ar','temps × taux du poste')+U.kpi('Machine',U.fmtK(g.ops.reduce((s,o)=>s+o.tm/60*((PX.machDe(o.mach)||{}).taux||0),0)*Q),'Ar','temps machine × taux'))
   +'<div style="height:12px"></div>'+xcard('Flux de fabrication',wf,'c12')+'<div style="height:12px"></div>'
   +xcard('Opérations',xtable(['N°','Désignation','Poste','Machine','>Prépa. (min)','>Unitaire (min)','>Machine (min)','Responsable','Instructions','Contrôle qualité','Statut','Actions'],g.ops.map((o,i)=>[o.n,'<b>'+esc(o.d)+'</b>',esc(PX.posteDe(o.poste).n),esc((PX.machDe(o.mach)||{}).n||'—'),FQ(o.tp),FQ(o.tu),FQ(o.tm),esc(o.resp||'—'),'<span class="mini">'+esc(o.instr||'')+'</span>',
     o.cq?xb(o.cq.crit,'w')+'<div class="mini">'+(o.cq.min!=null?o.cq.min:'')+' – '+(o.cq.max!=null?o.cq.max:'')+' '+esc(o.cq.u||'')+'</div>':'—',xb(o.st||'Active',(o.st||'Active')==='Active'?'o':'n'),
     '<span class="pacts"><button class="b b-g b-sm" onclick="PX.gamMove('+i+',-1)"'+(i?'':' disabled')+' aria-label="Monter">▲</button><button class="b b-g b-sm" onclick="PX.gamMove('+i+',1)"'+(i<g.ops.length-1?'':' disabled')+' aria-label="Descendre">▼</button><button class="b b-s b-sm" onclick="PX.gamOp('+i+')">Modifier</button><button class="b b-g b-sm" onclick="PX.gamSupp('+i+')">Supprimer</button></span>']),
     '<span>Les modifications s\'appliquent aux nouveaux OF ; les OF existants conservent leur gamme figée (RG-PR-03)</span>'),'c12','<button class="b b-p b-sm" onclick="PX.gamOp(null)">+ Ajouter une opération</button>');
},{sub:'Séquence d\'opérations, postes, machines, temps, responsables, instructions et contrôles · flux visuel et réordonnancement'});

/* ══ POSTES DE TRAVAIL ET CALENDRIER ══════════════════════════════ */
PX.posteEdit = c => { const p=c?PX.posteDe(c):{c:'PT-'+String(PR.postes.length+1).padStart(3,'0'),n:'',at:'AT-CHARC',cap:8,eq:1,taux:5000,eff:1,st:'Actif'}; PR.pd=Object.assign({neuf:!c},p); modal('pr-poste'); };
xmodal('pr-poste',()=>{ const D=PR.pd, s=(k,n)=>'X.prod.pd.'+k+'='+(n?'xnum(this.value)':'this.value');
  return {s:'m',t:D.neuf?'Nouveau poste de travail':'Poste '+D.c,b:'<div class="frow fr2">'+U.f('Code',U.in(D.c,s('c'),{ro:!D.neuf}),1)+U.f('Désignation',U.in(D.n,s('n')),1)+'</div>'
   +'<div class="frow fr3">'+U.f('Atelier',U.sel(PR.ateliers.map(a=>[a.c,a.n]),D.at,s('at')))+U.f('Heures par équipe',U.in(D.cap,s('cap',1),{num:1}))+U.f('Nombre d\'équipes',U.in(D.eq,s('eq',1),{num:1}))+'</div>'
   +'<div class="frow fr3">'+U.f('Effectif',U.in(D.eff,s('eff',1),{num:1}))+U.f('Taux horaire main-d\'œuvre (Ar)',U.in(D.taux,s('taux',1),{num:1}))+U.f('Statut',U.sel(['Actif','Inactif'],D.st,s('st')))+'</div>',f:xpied(1,'PX.posteOk()','Enregistrer')}; });
PX.posteOk = () => { const D=PR.pd; if(!(D.n||'').trim()) return toast('Désignation obligatoire','','err'); if(!(D.cap>0&&D.eq>0)) return toast('Capacité invalide','Heures et équipes doivent être positives','err');
  const o={c:D.c,n:D.n.trim(),at:D.at,cap:+D.cap,eq:+D.eq,taux:+D.taux,eff:+D.eff,st:D.st}; const i=PR.postes.findIndex(p=>p.c===D.c);
  if(i>=0) PR.postes[i]=o; else PR.postes.push(o); PX.jr(o.c,D.neuf?'Création de poste':'Modification de poste',o.n+' · '+PX.capJour(o.c)+' h/j'); PX.res('','Poste enregistré',o.n+' · capacité '+PX.capJour(o.c)+' h/jour'); };
PX.ferie = v => { const d=dn(PX.iso2fr(v)); if(!d) return; if(PR.feries.indexOf(d)<0){ PR.feries.push(d); PR.feries.sort((a,b)=>a-b); PX.jr('CAL','Jour férié ajouté',fd(d)); } render(); };
xscr('/production/postes','Postes de travail',['Production','Référentiels','Postes de travail'],P,()=>{
  const d0=PX.lundi(PX.semaine(T0)), ch=PX.charge(d0,d0+6);
  return xtable(['Code','Désignation','Atelier','>Heures / équipe','>Équipes','>Capacité / jour','>Effectif','>Taux horaire','Machines','Charge semaine','Statut',''],PR.postes.map(p=>{ let h=0,c=0; for(let d=d0;d<d0+7;d++) if(PX.ouvre(d)){ h+=ch[p.c][d]; c+=PX.capJour(p.c); }
    return ['<span class="mono">'+p.c+'</span>','<b>'+esc(p.n)+'</b>',esc(PX.atDe(p.at).n),FQ(p.cap),FQ(p.eq),'<b>'+FQ(PX.capJour(p.c))+' h</b>',FQ(p.eff),F(p.taux)+' Ar/h','<span class="mini">'+PR.mach.filter(m=>m.poste===p.c).map(m=>esc(m.n)).join(', ')+'</span>',
      U.prog(c?h/c*100:0,h>c?'var(--danger)':'var(--accent)'),xb(p.st,p.st==='Actif'?'o':'n'),'<button class="b b-s b-sm" onclick="PX.posteEdit(\''+p.c+'\')">Modifier</button>']; }),'<span>'+PR.postes.length+' postes · capacité totale '+FQ(PR.postes.reduce((s,p)=>s+PX.capJour(p.c),0))+' h/jour</span>')
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Calendrier de production',xtable(['Élément','Paramétrage'],[['Jours travaillés','Lundi à vendredi'],['Équipe du matin','06:00 – 14:00 · pause 30 min'],['Équipe d\'après-midi','14:00 – 22:00 · pause 30 min'],['Étuvage – séchage','Fonctionnement continu (2 × 8 h)'],
      ['Jours fériés',PR.feries.map(d=>'<span class="pchip">'+fd(d)+'</span>').join('')+'<div style="margin-top:6px"><input type="date" onchange="PX.ferie(this.value)" aria-label="Ajouter un jour férié"> <span class="mini">ajouter un jour férié (recalcule capacités et délais)</span></div>']]),'c6')
     +xcard('Ateliers',xtable(['Code','Atelier','>Postes','>Capacité / jour'],PR.ateliers.map(a=>['<span class="mono">'+a.c+'</span>','<b>'+esc(a.n)+'</b>',PR.postes.filter(p=>p.at===a.c).length,FQ(PR.postes.filter(p=>p.at===a.c).reduce((s,p)=>s+PX.capJour(p.c),0))+' h'])),'c6'));
},{sub:'Capacité par poste (heures × équipes), effectif, taux horaire, calendrier et jours fériés',acts:()=>xbtn('Nouveau poste',"PX.posteEdit()",'p')});

/* ══ MACHINES ET RESSOURCES ═══════════════════════════════════════ */
PX.machSt = c => { const m=PX.machDe(c); PR.md={c:c,st:m.st,motif:m.motif||'',fin:m.fin?PX.isoDe(dn(m.fin)):''}; modal('pr-machst'); };
xmodal('pr-machst',()=>{ const D=PR.md, m=PX.machDe(D.c);
  return {s:'s',t:'Disponibilité · '+m.n,b:U.f('Statut',U.sel(['Disponible','En maintenance','En panne','Arrêt programmé'],D.st,'X.prod.md.st=this.value;renderOverlay()'),1)
   +(D.st!=='Disponible'?U.f('Motif',U.in(D.motif,'X.prod.md.motif=this.value'),1)+U.f('Retour prévu le','<input type="date" value="'+D.fin+'" onchange="X.prod.md.fin=this.value">'):''),f:xpied(1,'PX.machStOk()','Enregistrer')}; });
PX.machStOk = () => { const D=PR.md, m=PX.machDe(D.c); if(D.st!=='Disponible'&&!(D.motif||'').trim()) return toast('Motif obligatoire','','err');
  const av=m.st; m.st=D.st; m.motif=D.st==='Disponible'?'':D.motif; m.fin=D.st==='Disponible'?'':PX.iso2fr(D.fin); if(D.st==='Disponible') m.maint=fd(T0);
  const touches=X.of.filter(o=>!PX.FINIS.includes(o.st)&&o.snap.ops.some(p=>p.mach===m.c)).map(o=>o.n);
  PX.jr(m.c,'Changement de disponibilité',m.n,av,m.st,m.motif); PX.res('','Machine '+m.st.toLowerCase(),m.n+(m.st!=='Disponible'&&touches.length?' · OF impactés : '+touches.join(', '):''),m.st!=='Disponible'&&touches.length?'warn':'ok'); };
PX.machNew = () => { PR.mn={n:'',poste:'PT-PREP',taux:2000}; modal('pr-machnew'); };
xmodal('pr-machnew',()=>({s:'s',t:'Nouvelle machine',b:U.f('Désignation',U.in(PR.mn.n,'X.prod.mn.n=this.value'),1)+U.f('Poste de travail',U.sel(PR.postes.map(p=>[p.c,p.n]),PR.mn.poste,'X.prod.mn.poste=this.value'))+U.f('Taux horaire machine (Ar)',U.in(PR.mn.taux,'X.prod.mn.taux=xnum(this.value)',{num:1})),
  f:xpied(1,'PX.machNewOk()','Créer')}));
PX.machNewOk = () => { const D=PR.mn; if(!(D.n||'').trim()) return toast('Désignation obligatoire','','err'); const c='MC-'+String(PR.mach.length+1).padStart(4,'0');
  PR.mach.push({c:c,n:D.n.trim(),poste:D.poste,taux:+D.taux||0,st:'Disponible',maint:fd(T0)}); PX.jr(c,'Création de machine',D.n); PX.res('','Machine créée',c+' · '+D.n); };
PX.oprCompet = (n,c,on) => { const o=PR.opr.find(x=>x.n===n); o.c=on?[...new Set(o.c.concat(c))]:o.c.filter(x=>x!==c); render(); };
xscr('/production/machines','Machines et ressources',['Production','Référentiels','Machines et ressources'],P,()=>
  xtable(['Code','Machine','Poste','>Taux horaire','Statut','Motif','Retour prévu','Dernière maintenance','OF concernés',''],PR.mach.map(m=>{ const ofs=X.of.filter(o=>!PX.FINIS.includes(o.st)&&o.snap.ops.some(p=>p.mach===m.c));
    return ['<span class="mono">'+m.c+'</span>','<b>'+esc(m.n)+'</b>',esc(PX.posteDe(m.poste).n),F(m.taux)+' Ar/h',xb(m.st,m.st==='Disponible'?'o':m.st==='En panne'?'d':'w'),'<span class="mini">'+esc(m.motif||'—')+'</span>',m.fin||'—',m.maint||'—',
      ofs.length?'<span class="mini">'+ofs.map(o=>U.of(o.n)).join(' ')+'</span>':'—','<button class="b b-s b-sm" onclick="PX.machSt(\''+m.c+'\')">Changer la disponibilité</button>']; }),
    '<span>Une machine indisponible génère une alerte et un conflit de planning sur les OF qui l\'utilisent</span>')
  +'<div style="height:16px"></div>'
  +xcard('Opérateurs et compétences',xtable(['Opérateur'].concat(PR.postes.map(p=>p.n)),PR.opr.map(o=>['<b>'+esc(o.n)+'</b>'+(o.resp?' '+xb('Responsable','i'):'')].concat(PR.postes.map(p=>'<input type="checkbox" aria-label="'+esc(o.n+' · '+p.n)+'"'+(o.c.includes(p.c)?' checked':'')+' onchange="PX.oprCompet(\''+o.n+'\',\''+p.c+'\',this.checked)">')))),'c12'),
  {sub:'Machines, disponibilité, maintenance et arrêts · opérateurs et compétences par poste',acts:()=>xbtn('Nouvelle machine',"PX.machNew()",'p')});

/* ══ PARAMÈTRES DE PRODUCTION ═════════════════════════════════════ */
PX.parSet = (k,v) => { const av=PR.par[k]; PR.par[k]=v; PX.jr('PARAM','Paramètre de production',k,String(av),String(v)); render(); toast('Paramètre enregistré',k+' = '+v); };
PX.permSet = (i,r,on) => { const p=PR.perms[i]; p[2]=on?[...new Set(p[2].concat(r))]:p[2].filter(x=>x!==r); PX.jr('DROITS','Permission '+p[0],r,on?'non':'oui',on?'oui':'non'); render(); };
xscr('/production/parametres','Paramètres de production',['Production','Référentiels','Paramètres de production'],P,()=>{
  const p=PR.par, ck=(k,l,h)=>'<tr><td>'+l+(h?'<div class="mini">'+h+'</div>':'')+'</td><td>'+xchk(p[k],"PX.parSet('"+k+"',this.checked)",p[k]?'Activé':'Désactivé')+'</td></tr>';
  const nb=(k,l,u,h)=>'<tr><td>'+l+(h?'<div class="mini">'+h+'</div>':'')+'</td><td><input class="num" style="width:80px" value="'+p[k]+'" onchange="PX.parSet(\''+k+'\',xnum(this.value))"> '+u+'</td></tr>';
  const tb=rows=>'<div class="tw"><table><tbody>'+rows+'</tbody></table></div>';
  const roles=Object.keys(ROLES);
  return xgrid(xcard('Exécution et stocks',tb(ck('recPart','Réception partielle des produits finis','D01 · RG-PR-06')+'<tr><td>Mode de consommation<div class="mini">D05 · réelle prioritaire, théorique avec ajustement</div></td><td>'+U.sel([['reelle','Consommation réelle saisie'],['theorique','Consommation théorique automatique']],p.consoMode,"PX.parSet('consoMode',this.value)")+'</td></tr>'
      +ck('valObl','Validation des déclarations par un responsable','Sinon validation directe à la saisie')+ck('fefo','Proposition des lots en FEFO','D06 · sinon FIFO')+ck('lotAuto','Numérotation automatique des lots produits','Préfixe article + MMJJ')+nb('surprod','Tolérance de surproduction','%')),'c6')
   +xcard('Qualité et seuils d\'alerte (RG-PR-10)',tb(ck('libObl','Libération qualité obligatoire des produits finis','D07 · lot en quarantaine jusqu\'à libération')+ck('cqAuto','Création automatique des contrôles','Plan de contrôle de la gamme')
      +nb('seuilConso','Écart de consommation','%','Justification obligatoire au-delà')+nb('seuilRdt','Taux de rebut','%')+nb('seuilCout','Écart de coût','%')+nb('seuilDelai','Retard','jour(s)')),'c6'))
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Coûts et valorisation (F10)',tb('<tr><td>Traitement des rebuts<div class="mini">D08</div></td><td>'+U.sel([['absorbes','Absorbés par les quantités conformes'],['separes','Isolés en coût de non-qualité']],p.rebuts,"PX.parSet('rebuts',this.value)")+'</td></tr>'
      +nb('fiTaux','Taux de frais indirects','%','D10 · clé de répartition')+'<tr><td>Base des frais indirects</td><td>'+U.sel([['conv','Coûts de conversion (MO + machine + frais)'],['direct','Coût direct total']],p.fiCle,"PX.parSet('fiCle',this.value)")+'</td></tr>'
      +'<tr><td>Valorisation des entrées de produits finis</td><td>CMUP · méthode de stock SoftShop</td></tr><tr><td>Devise</td><td>Ariary (Ar)</td></tr>'),'c6')
   +xcard('Unités et conversions validées (RG-PR-12)',xtable(['Unité de référence','Unité de saisie','>Facteur'],[['KG','G','1 000'],['L','ML','1 000'],['U','U','1'],['KG (Jambon cuit)','U (pièce ≈ 6 kg)','à définir · non autorisé']]),'c6'))
   +'<div style="height:16px"></div>'
   +xcard('Permissions Production (F12)',xtable(['Permission','Accès'].concat(roles.map(r=>ROLES[r].n)),PR.perms.map((x,i)=>['<span class="mono">'+x[0]+'</span>','<span class="mini">'+esc(x[1])+'</span>'].concat(roles.map(r=>'<input type="checkbox" aria-label="'+esc(x[0]+' · '+ROLES[r].n)+'"'+(x[2].includes(r)?' checked':'')+' onchange="PX.permSet('+i+',\''+r+'\',this.checked)">')))),'c12')
   +'<div style="height:16px"></div>'
   +xcard('Workflow des ordres de fabrication (RG-PR-08)',xtable(['Statut','Actions autorisées','Description'],PX.ST_OF.map(s=>[U.st(s),PX.actions({st:s}).map(a=>'<span class="pchip">'+PX.LIB_ACT[a]+'</span>').join('')||'<span class="mini">Statut final</span>',
     '<span class="mini">'+({'Brouillon':'Création ou import ; modification libre','Planifié':'Ordre approuvé et daté','Validé':'Matières disponibles, prêt à lancer','Attente matières':'Composants manquants ; suivi des approvisionnements','Lancé':'Matières réservées, fiche OF éditée','En cours':'Déclarations possibles','Partiellement produit':'Production déclarée, solde restant','Suspendu':'Motif obligatoire ; reprise','Terminé':'Quantité finale déclarée','Clôturé':'Statut final ; corrections par procédure contrôlée','Annulé':'Réservations libérées, justification'})[s]+'</span>'])),'c12');
},{sub:'Règles d\'exécution, qualité, coûts, unités, permissions par rôle et workflow des OF · chaque modification est journalisée'});
})();
