/* ══════════════════════════════════════════════════════════════════
   COMPTABILITÉ — « CODES JOURNAUX » ET « PLAN COMPTABLE » (saisie du plan)
   Reprise de l'affichage et du formulaire de création de SoftCompta
   (codes-journaux.component et saisie-plan.component du code source).
   Données fictives.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, PERM='COMPTA_CONSULTATION';
const ok = (t,d) => toast(t,d||'','ok'), ko = (t,d) => toast(t,d||'','err');
const bar = items => '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:12px">'+items.join('')+'</div>';
const lab = (l,h) => '<div class="f" style="margin:0"><label>'+l+'</label>'+h+'</div>';
const inp = (id,v,o) => { o=o||{}; return '<input id="'+id+'" value="'+esc(v==null?'':v)+'"'+(o.ph?' placeholder="'+o.ph+'"':'')+' style="'+(o.w?'width:'+o.w+';':'')+'"'+(o.on?' onchange="'+o.on+'"':'')+'>'; };
const err = t => '<span class="err" style="color:var(--danger);font-size:12px">'+t+'</span>';
const head = (t,sub,acts) => '<div class="card c12" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><div style="width:44px;height:44px;border-radius:10px;background:var(--surface-3);color:var(--accent);display:flex;align-items:center;justify-content:center;font-size:20px">▤</div>'
  +'<div style="flex:1;min-width:220px"><h3 style="margin:0">'+t+'</h3><div class="mini" style="margin-top:2px">'+sub+'</div></div><div style="display:flex;gap:8px;flex-wrap:wrap">'+acts+'</div></div>';
const optSel = (opts,v) => opts.map(o=>{const a=Array.isArray(o);return '<option value="'+esc(a?o[0]:o)+'"'+(String(a?o[0]:o)===String(v)?' selected':'')+'>'+esc(a?o[1]:o)+'</option>';}).join('');

/* ══════════ Plan comptable : structure à niveaux ══════════ */
const NIV = [{n:1,lib:'Classe',len:1},{n:2,lib:'Compte principal',len:1},{n:3,lib:'Compte divisionnaire',len:1},{n:4,lib:'Compte détaillé',len:3}];
const SUP = [['1','1 — Capitaux'],['2','2 — Immobilisations'],['4','4 — Tiers'],['5','5 — Trésorerie'],['6','6 — Charges'],['7','7 — Produits']];
const AXES = ['Axe 1 — Activité','Axe 2 — Site','Axe 3 — Projet'];
const LEN = {1:1,2:2,3:3,6:4};
const R = (c,lib,e) => Object.assign({code:c,lib:lib,niv:LEN[c.length]||4,actif:true,an:0,mvt:false,tiers:false,imm:false,let_:false,sa:false,ax:[]},e||{});
const PC = X.pc = {plan:'Plan comptable général', q:'', qm:'contains', sel:null, mode:'create', f:null, rows:[
  R('1','Comptes de capitaux',{sup:'1'}),R('10','Capital et réserves'),R('101','Capital'),R('101000','Capital social',{an:25000000,mvt:true}),
  R('2','Comptes d\'immobilisations',{sup:'2'}),R('21','Immobilisations corporelles'),R('218','Autres immobilisations corporelles'),R('218100','Matériel informatique',{imm:true,an:3200000}),
  R('4','Comptes de tiers',{sup:'4'}),R('40','Fournisseurs'),R('401','Fournisseurs de biens et services'),R('401000','Fournisseurs – achats',{tiers:true,let_:true,sa:true,mvt:true}),
  R('41','Clients'),R('411','Clients ordinaires'),R('411000','Clients – ventes',{tiers:true,let_:true,sa:true,mvt:true,an:4820000}),
  R('5','Comptes de trésorerie',{sup:'5'}),R('51','Banques'),R('512','Banques locales'),R('512100','BNI Madagascar',{mvt:true,an:12500000}),R('512200','BOA Madagascar',{an:3100000}),
  R('53','Caisse'),R('531','Caisses'),R('531000','Caisse principale',{mvt:true,an:850000}),R('531100','Caisse Analakely'),
  R('6','Comptes de charges',{sup:'6'}),R('60','Achats'),R('607','Achats de marchandises'),R('607000','Achats de marchandises',{mvt:true,ax:[0,1]}),
  R('7','Comptes de produits',{sup:'7'}),R('70','Ventes'),R('707','Ventes de marchandises'),R('707000','Ventes de marchandises',{mvt:true,ax:[0,1]})]};
PC.rows.forEach((r,i)=>{ r.id=i+1; });
const parOf = r => r.niv===1?null:PC.rows.find(p=>p.code===r.code.slice(0,r.code.length-NIV[r.niv-1].len));
const hasChild = r => PC.rows.some(c=>c.niv===r.niv+1&&c.code.startsWith(r.code));
const locked = r => !!r&&(r.mvt||PC.rows.some(c=>c.code!==r.code&&c.code.startsWith(r.code)&&c.mvt)||(X.cj.rows||[]).some(j=>j.cpt===r.code));
const blank = () => ({niv:'',par:'',seg:'',lib:'',actif:true,sup:'',anOpen:false,an:'',sa:false,tiers:false,imm:false,let_:false,ax:[]});
PC.f = blank();
const dernier = () => PC.f.niv==='4';
const nivObj = () => NIV.find(n=>String(n.n)===String(PC.f.niv));
const prefixe = () => { const p=PC.rows.find(r=>String(r.id)===String(PC.f.par)); return p?p.code:''; };
W.pcF=(k,v,rr)=>{ PC.f[k]=v; if(k==='niv'){ PC.f.par=''; PC.f.seg=''; PC.f.anOpen=false; } if(rr) render(); };
W.pcCk=(k,v)=>{ PC.f[k]=v; if(k==='sa'&&v) PC.f.ax=[]; render(); };
W.pcAx=(i,v)=>{ const a=PC.f.ax; if(v&&!a.includes(i)) a.push(i); if(!v) PC.f.ax=a.filter(x=>x!==i); };
W.pcSel=id=>{ PC.sel=id; render(); };
W.pcNew=()=>{ if(ro()) return ko('Lecture seule','Plan repris de SoftCompta : modifiez-le dans SoftCompta.'); PC.mode='create'; PC.sel=null; PC.f=blank(); render(); };
W.pcEdit=()=>{ const r=PC.rows.find(x=>x.id===PC.sel); if(!r) return;
  const p=parOf(r); PC.mode='edit'; PC.f={niv:String(r.niv),par:p?String(p.id):'',seg:r.code.slice(p?p.code.length:0),lib:r.lib,actif:r.actif,sup:r.sup||'',anOpen:r.an>0,an:r.an?String(r.an):'',sa:r.sa,tiers:r.tiers,imm:r.imm,let_:r.let_,ax:r.ax.slice()}; render(); };
W.pcDel=()=>{ if(ro()) return ko('Lecture seule','Plan repris de SoftCompta : modifiez-le dans SoftCompta.'); const r=PC.rows.find(x=>x.id===PC.sel); if(!r||locked(r)) return; if(hasChild(r)) return ko('Suppression impossible','Supprimez d\'abord les éléments de niveau inférieur.');
  PC.rows=PC.rows.filter(x=>x.id!==r.id); PC.sel=null; PC.f=blank(); PC.mode='create'; render(); ok('Élément supprimé',r.code); };
W.pcCancel=()=>{ PC.f=blank(); PC.mode='create'; render(); };
W.pcSave=()=>{ if(ro()) return ko('Lecture seule','Plan repris de SoftCompta : modifiez-le dans SoftCompta.'); const f=PC.f, n=nivObj(); if(!n) return ko('Niveau obligatoire');
  if(n.n>1&&!f.par) return ko('Niveau supérieur obligatoire'); if(n.n===1&&!f.sup) return ko('Racine de compte obligatoire','Au premier niveau du plan.');
  if(f.seg.length!==n.len||!/^\d+$/.test(f.seg)) return ko('Code invalide','Le code de ce niveau doit contenir exactement '+n.len+' chiffre(s) après le préfixe.');
  if(!f.lib.trim()) return ko('Libellé obligatoire'); if(f.lib.length>150) return ko('Libellé trop long','150 caractères maximum.');
  const code=prefixe()+f.seg, an=f.anOpen?xnum(f.an):0;
  const ex=PC.rows.find(r=>r.code===code&&!(PC.mode==='edit'&&r.id===PC.sel)); if(ex) return ko('Code déjà utilisé',code);
  const d=dernier(), o={code:code,lib:f.lib.trim(),niv:n.n,actif:f.actif,sup:n.n===1?f.sup:undefined,an:d?an:0,tiers:d&&f.tiers,imm:d&&f.imm,let_:d&&f.let_,sa:d&&f.sa,ax:d&&!f.sa?f.ax.slice():[]};
  if(PC.mode==='edit'){ Object.assign(PC.rows.find(x=>x.id===PC.sel),o); }
  else { o.id=Math.max(0,...PC.rows.map(r=>r.id))+1; o.mvt=false; PC.rows.push(o); PC.rows.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0); PC.sel=o.id; }
  const m=PC.mode; PC.mode='edit'; render(); ok(m==='edit'?'Modification enregistrée':'Élément créé',code); };
W.pcQ=(k,v)=>{PC[k]=v;render();};

xscr('/comptabilite/plan-comptable','Plan comptable',['Comptabilité','Plan comptable'],PERM,()=>{
  const f=PC.f, n=nivObj(), sel=PC.rows.find(r=>r.id===PC.sel), edit=PC.mode==='edit', lock=edit&&locked(sel);
  const q=PC.q.trim().toLowerCase(), m=PC.qm;
  const L=PC.rows.filter(r=>{ if(!q) return true; const s=(r.code+' '+r.lib).toLowerCase(); return m==='startsWith'?(r.code.startsWith(q)||r.lib.toLowerCase().startsWith(q)):m==='endsWith'?(r.code.endsWith(q)||r.lib.toLowerCase().endsWith(q)):s.includes(q); });
  const parents=n&&n.n>1?PC.rows.filter(r=>r.niv===n.n-1):[];
  const pre=prefixe(), mask=n?'9'.repeat(n.len):'', sans=f.sa;
  const sl=(id,opts,v,fn,dis)=>'<select id="'+id+'"'+(dis?' disabled':'')+' onchange="'+fn+'">'+optSel(opts,v)+'</select>';
  const ckb=(k,l)=>'<label class="perm"><input type="checkbox"'+(f[k]?' checked':'')+' onchange="pcCk(\''+k+'\',this.checked)"> <span>'+l+'</span></label>';
  const form='<div class="frow fr2">'
    +'<div class="f"><label>Niveau <span class="req">*</span></label>'+sl('pc_niv',[['','Sélectionner un niveau']].concat(NIV.map(x=>[x.n,'Niveau '+x.n+' — '+x.lib])),f.niv,"pcF('niv',this.value,1)",lock)+'</div>'
    +'<div class="f"><label>Niveau supérieur'+(n&&n.n>1?' <span class="req">*</span>':'')+'</label>'+sl('pc_par',[['',n&&n.n===1?'—':'Sélectionner le niveau supérieur']].concat(parents.map(p=>[p.id,p.code+' — '+p.lib])),f.par,"pcF('par',this.value,1)",lock||!n||n.n===1)
      +(n&&n.n===1?'<span class="hint">Aucun parent pour le premier niveau.</span>':n&&!parents.length?err('Créez d\'abord un élément au niveau supérieur.'):'')+'</div>'
    +'<div class="f"><label>Code <span class="req">*</span></label><div style="display:flex;align-items:center">'+(pre?'<span class="mono" style="padding:8px;background:var(--surface-3);border:1px solid var(--line);border-right:0;border-radius:6px 0 0 6px">'+pre+'</span>':'')
      +'<input id="pc_seg" class="mono" value="'+esc(f.seg)+'" placeholder="Segment du code"'+(lock?' disabled':'')+' maxlength="'+(n?n.len:9)+'" onchange="pcF(\'seg\',this.value)"></div>'
      +(lock?'<span class="hint">Code verrouillé : cet élément est mouvementé.</span>':pre?'<span class="hint">Préfixe <b>'+pre+'</b> hérité du niveau supérieur ; seuls les caractères suivants se saisissent.</span>':'')+'</div>'
    +'<div class="f"><label>Format attendu</label><div class="mono" style="padding:8px 0">'+(n?mask+' — Chiffres ('+n.len+' caractère(s))':'—')+'</div></div>'
    +(n&&n.n===1?'<div class="f" style="grid-column:1/-1"><label>Racine de compte rattachée <span class="req">*</span></label>'+sl('pc_sup',[['','Sélectionner la racine de compte']].concat(SUP),f.sup,"pcF('sup',this.value)")+'<span class="hint">Elle détermine les axes analytiques ouverts au dernier niveau.</span></div>':'')
    +'<div class="f" style="grid-column:1/-1"><label>Libellé <span class="req">*</span></label><input id="pc_lib" value="'+esc(f.lib)+'" maxlength="150" placeholder="Ex. Capital social" onchange="pcF(\'lib\',this.value)"></div>'
    +'<div class="f"><label>Statut</label>'+ckb('actif','Élément actif')+'</div>'
    +(dernier()?'<div class="f"><label>Solde à nouveau</label><div><button class="b b-'+(f.anOpen?'p':'s')+' b-sm" onclick="pcCk(\'anOpen\','+(!f.anOpen)+')" title="'+(f.anOpen?'Masquer le solde à nouveau (le montant est vidé)':'Saisir un solde à nouveau')+'">AN</button></div></div>':'')
    +(dernier()&&f.anOpen?'<div class="f" style="grid-column:1/-1"><label>Solde AN (à nouveau)</label><input id="pc_an" value="'+esc(f.an)+'" placeholder="Ex. 2 500 000" onchange="pcF(\'an\',this.value)"><span class="hint">Facultatif — si aucun montant n\'est saisi, la valeur enregistrée est 0.</span></div>':'')
    +(n&&!dernier()?'<div class="f" style="grid-column:1/-1"><span class="hint">Le solde AN et les comportements ne sont saisissables que sur le dernier niveau du plan (niveau 4).</span></div>':'')
    +'</div>'
    +(dernier()?'<fieldset style="margin-top:12px;border:1px solid var(--line);border-radius:8px;padding:10px 12px"><legend class="mini" style="padding:0 6px"><b>Comportements du dernier niveau</b></legend>'
      +'<div style="display:flex;gap:16px;flex-wrap:wrap">'+ckb('sa','Sans analytique')+ckb('tiers','Tiers')+ckb('imm','Immobilisations')+ckb('let_','Lettrage')+'</div>'
      +'<div class="mini" style="margin-top:10px"><b>Comportements analytiques</b></div>'
      +(sans?'<p class="mini">« Sans analytique » est coché : aucune ventilation n\'est possible sur cet élément.</p>':'')
      +'<div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:4px">'+AXES.map((a,i)=>'<label class="perm"><input type="checkbox"'+(f.ax.includes(i)?' checked':'')+(lock||sans?' disabled':'')+' onchange="pcAx('+i+',this.checked)"> <span>'+a+'</span></label>').join('')+'</div></fieldset>':'');
  const tbl=xtable(['Code','Libellé','Niveau','>Solde AN','Statut'],L.map(r=>['<div onclick="pcSel('+r.id+')" style="cursor:pointer;padding-left:'+((r.niv-1)*18)+'px"><b class="mono" style="'+(PC.sel===r.id?'color:var(--accent)':'')+'">'+r.code+'</b>'+(r.mvt?' <span title="Mouvementé">🔒</span>':'')+(X.cj.rows.some(j=>j.cpt===r.code)?' '+xb('Journal '+X.cj.rows.find(j=>j.cpt===r.code).code,'i'):'')+'</div>',
    '<span onclick="pcSel('+r.id+')" style="cursor:pointer">'+esc(r.lib)+'</span>',xb('Niveau '+r.niv,'n'),r.niv===4?F(r.an||0):'',r.actif?xb('Actif','o'):xb('Inactif','n')]),
    '<span>'+L.length+' élément(s)</span>');
  return head('Saisie du plan comptable','Un niveau inférieur nécessite un élément du niveau supérieur existant.',
      xbtn('Exporter',"modal('export')",'s')+'<button class="b b-s"'+(ro()?' disabled':'')+' onclick="pcImport()">Importer Excel</button>'+xbtn('Historique des imports',"impHist()",'s'))
   +lienBar()+'<div class="card c12">'+bar([lab('Plan à alimenter','<select onchange="X.pc.plan=this.value;toast(\'Plan sélectionné\',this.value,\'ok\')">'+optSel(['Plan comptable général','Plan analytique'],PC.plan)+'</select>'),
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-left:auto">'+'<button class="b b-s"'+(ro()?' disabled':'')+' onclick="pcNew()">Nouveau</button><button class="b b-s"'+(sel?'':' disabled')+' onclick="pcEdit()">'+(ro()?'Consulter':'Modifier')+'</button>'
      +'<span title="'+(sel&&locked(sel)?'Suppression impossible : cet élément ou l\'un de ses descendants est mouvementé.':'')+'"><button class="b b-s"'+(sel&&!locked(sel)&&!ro()?'':' disabled')+' onclick="pcDel()">Supprimer</button></span>'
      +'<button class="b b-p"'+(ro()?' disabled':'')+' onclick="pcSave()">Enregistrer</button>'+xbtn('Annuler','pcCancel()','s')+'</div>'])+'</div>'
   +xgrid(xcard('Saisie d\'un élément','<fieldset'+(ro()?' disabled':'')+' style="border:0;padding:0;margin:0;min-width:0">'+form+'</fieldset>','c6',ro()?xb('Lecture seule','n'):xb(edit?'Modification':'Création',edit?'w':'i'))
    +xcard('Liste',bar([lab('Recherche',inp('pc_q',PC.q,{ph:'Code ou libellé…',w:'200px',on:"pcQ('q',this.value)"})),lab('Mode','<select onchange="pcQ(\'qm\',this.value)">'+optSel([['contains','Contient'],['startsWith','Commence par'],['endsWith','Termine par']],PC.qm)+'</select>')])+tbl,'c6'));
});

/* ══════════ Codes journaux ══════════ */
const TYPES=['Opérations Diverses','Trésorerie','Hybride'], NATURES=['Achat','Vente','Opérations Diverses','Banque','Caisse','Avance'];
const SIGN=['Rakoto Jean (Directeur financier)','Randria Marie (Gérante)'], BANQ=['BNI — BNI Madagascar','BOA — Bank of Africa','BFV — BFV Société Générale'];
const J = X.cj = {q:'', del:null, edit:null, lock:false, f:null, rows:[
  {code:'ACH',nom:'Journal des achats',type:'Opérations Diverses',nature:'Achat',cpt:'',auto:true,pre:'ACH',sep:'-',lg:4,suf:'',dn:142,drf:false,st:'Actif',ent:true},
  {code:'VTE',nom:'Journal des ventes',type:'Opérations Diverses',nature:'Vente',cpt:'',auto:true,pre:'VTE',sep:'-',lg:4,suf:'',dn:318,drf:false,st:'Actif',ent:true},
  {code:'BNI',nom:'Banque BNI Madagascar',type:'Trésorerie',nature:'Banque',cpt:'512100',auto:true,pre:'BNI',sep:'-',lg:4,suf:'',dn:57,drf:false,st:'Actif',ent:true,s1:0,bq:0},
  {code:'BOA',nom:'Bank of Africa',type:'Trésorerie',nature:'Banque',cpt:'512200',auto:false,pre:'',sep:'',lg:4,suf:'',dn:0,drf:false,st:'Actif',ent:false,s1:0,s2:1,bq:1},
  {code:'CAI',nom:'Caisse principale',type:'Trésorerie',nature:'Caisse',cpt:'531000',auto:true,pre:'CAI',sep:'-',lg:4,suf:'',dn:204,drf:false,st:'Actif',ent:true},
  {code:'OD',nom:'Opérations diverses',type:'Opérations Diverses',nature:'Opérations Diverses',cpt:'',auto:false,pre:'',sep:'',lg:4,suf:'',dn:12,drf:true,st:'Actif',ent:true},
  {code:'AVA',nom:'Avances au personnel',type:'Hybride',nature:'Avance',cpt:'411000',auto:false,pre:'',sep:'',lg:4,suf:'',dn:0,drf:false,st:'Inactif',ent:false}]};
/* ══════════ Liaison avec SoftCompta ══════════ */
const clone = o => JSON.parse(JSON.stringify(o));
const CM = X.cmp = {lien:false, sync:'14/08/2026 08:00', store:{}};
(function(){
  const sc={pc:clone(PC.rows),j:clone(J.rows)}, mx=Math.max(...sc.pc.map(r=>r.id));
  [['6','64','Charges de personnel'],['64','641','Rémunérations du personnel'],['641','641000','Salaires bruts']].forEach((x,i)=>{});
  [{code:'64',lib:'Charges de personnel',niv:2},{code:'641',lib:'Rémunérations du personnel',niv:3},{code:'641000',lib:'Salaires bruts',niv:4,mvt:true,an:0}].forEach((e,i)=>sc.pc.push(Object.assign({id:mx+1+i,actif:true,an:0,mvt:false,tiers:false,imm:false,let_:false,sa:false,ax:[]},e)));
  sc.pc.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0);
  sc.j.push({code:'SAL',nom:'Journal de paie',type:'Opérations Diverses',nature:'Opérations Diverses',cpt:'',auto:true,pre:'SAL',sep:'-',lg:4,suf:'',dn:8,drf:false,st:'Actif',ent:true});
  CM.store={loc:{pc:PC.rows,j:J.rows},sc:sc};
})();
const ro = () => CM.lien;
W.cmpLien=v=>{ CM.store[CM.lien?'sc':'loc']={pc:PC.rows,j:J.rows}; CM.lien=v; const t=CM.store[v?'sc':'loc']; PC.rows=t.pc; J.rows=t.j; PC.sel=null; PC.f=blank(); PC.mode='create'; render();
  ok(v?'Shop lié à SoftCompta':'Mode autonome',v?PC.rows.length+' comptes et '+J.rows.length+' journaux repris de SoftCompta.':'Journaux et plan comptable gérés dans le Shop.'); };
W.cmpSync=()=>{ CM.sync='14/08/2026 '+new Date().toTimeString().slice(0,5); render(); ok('Synchronisation terminée',PC.rows.length+' comptes · '+J.rows.length+' journaux · SoftCompta'); };
const lienBar = () => '<div class="card c12" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;border-left:4px solid '+(CM.lien?'var(--accent)':'var(--warn,#BC9C22)')+'">'
  +'<div style="flex:1;min-width:260px"><b>Liaison avec SoftCompta</b><div class="mini" style="margin-top:2px">'+(CM.lien
    ?'Le plan comptable et les codes journaux sont <b>repris automatiquement de SoftCompta</b> (lecture seule). Dernière synchronisation : '+CM.sync+'.'
    :'Mode autonome : le Shop gère ses propres journaux et son propre plan comptable. Ils restent liés entre eux : le compte associé d\'un journal vient du plan.')+'</div></div>'
  +'<select onchange="cmpLien(this.value===\'1\')"><option value="0"'+(CM.lien?'':' selected')+'>Shop autonome</option><option value="1"'+(CM.lien?' selected':'')+'>Lié à SoftCompta</option></select>'
  +(CM.lien?xbtn('Synchroniser','cmpSync()','p'):'')+'</div>';
const LOCK_B='Ce journal contient des écritures : le type, la nature et le compte associé ne peuvent plus être modifiés.';
const cptReq = f => f.type==='Trésorerie'||f.type==='Hybride';
const comptes = f => PC.rows.filter(r=>r.niv===4&&r.actif&&(f.nature==='Banque'?r.code.startsWith('512'):f.nature==='Caisse'?r.code.startsWith('53'):f.nature==='Avance'?r.code.startsWith('4'):(r.code.startsWith('5')||f.type==='Hybride')));
const numTxt = j => j.auto?(j.pre||'')+(j.sep||'')+String((+j.dn||0)+1).padStart(+j.lg||4,'0')+(j.suf||''):'–';
const blankJ = () => ({code:'',nom:'',type:'Opérations Diverses',nature:'Opérations Diverses',s1:'',s2:'',bq:'',cpt:'',st:'Actif',drf:false,auto:false,pre:'',lg:4,sep:'',suf:'',dn:0,err:''});
const nz = v => v==null?'':v;
W.cjSet=(k,v,rr)=>{ J.f[k]=v; J.f.err=''; if(rr) renderOverlay(); };
W.cjOpen=i=>{ if(ro()&&i==null) return ko('Lecture seule','Journaux repris de SoftCompta.'); J.edit=i==null?null:i; const j=i==null?null:J.rows[i]; J.f=j?Object.assign(blankJ(),j,{s1:nz(j.s1),s2:nz(j.s2),bq:nz(j.bq)}):blankJ(); J.lock=!!(j&&j.ent); modal('cj-form'); };
W.cjQ=v=>{J.q=v;render();};
W.cjDelAsk=i=>{ if(ro()) return ko('Lecture seule','Journaux repris de SoftCompta.'); if(J.rows[i].ent) return ko('Suppression impossible','Ce journal contient des écritures.'); J.del=i; modal('cj-del'); };
W.cjDel=()=>{ const j=J.rows.splice(J.del,1)[0]; J.del=null; xfin(['Journal supprimé',j.code]); };
W.cjSave=()=>{ const f=J.f; f.err=''; if(ro()) return;
  if(!f.code.trim()||!f.nom.trim()) return ko('Champs obligatoires','Code et libellé sont requis.');
  if(J.edit==null&&J.rows.some(j=>j.code.toLowerCase()===f.code.trim().toLowerCase())) return ko('Code déjà utilisé',f.code);
  if(cptReq(f)&&!f.cpt){ f.err='Le compte associé est obligatoire pour les journaux de type Trésorerie et Hybride (TYPEJL = 1).'; return renderOverlay(); }
  if(f.auto&&(!String(f.pre).trim()||!(+f.lg>0))){ f.err='Préfixe et longueur du numéro obligatoires.'; return renderOverlay(); }
  const o={code:f.code.trim().toUpperCase(),nom:f.nom.trim(),type:f.type,nature:f.nature,cpt:f.cpt,auto:f.auto,pre:f.auto?String(f.pre).trim():'',sep:f.auto?String(f.sep).trim():'',lg:+f.lg||4,suf:f.auto?String(f.suf).trim():'',dn:f.auto?(+f.dn||0):0,drf:f.drf,st:f.st,
    s1:f.s1===''?null:+f.s1,s2:f.s2===''?null:+f.s2,bq:f.bq===''?null:+f.bq,ent:J.edit!=null&&J.rows[J.edit].ent};
  const ed=J.edit!=null; if(!ed) J.rows.push(o); else Object.assign(J.rows[J.edit],o);
  xfin([ed?'Modification enregistrée':'Journal créé',o.code]); };
xmodal('cj-form',()=>{ const f=J.f, L=J.lock, ed=J.edit!=null;
  const sel=(k,opts,v,dis,rr)=>'<select'+(dis?' disabled':'')+' onchange="cjSet(\''+k+'\',this.value,'+(rr?1:0)+')">'+optSel(opts,v)+'</select>';
  const tx=(k,l,v,o)=>'<div class="f"><label>'+l+'</label><input'+(o&&o.mono?' class="mono"':'')+' value="'+esc(v)+'" onchange="cjSet(\''+k+'\',this.value,'+(o&&o.rr?1:0)+')"></div>';
  const cs=comptes(f), eC=f.err&&f.err.startsWith('Le compte');
  const cpt='<div class="f"'+(cptReq(f)?'':' style="grid-column:1/-1"')+'><label>Compte associé'+(cptReq(f)?' <span class="req">*</span>':'')+(L?' 🔒':'')+'</label><select'+(L?' disabled':'')+' onchange="cjSet(\'cpt\',this.value)"><option value="">— Sélectionner un compte —</option>'
    +(L&&f.cpt&&!cs.some(c=>c.code===f.cpt)?'<option selected>'+f.cpt+'</option>':'')+cs.map(c=>'<option value="'+c.code+'"'+(c.code===f.cpt?' selected':'')+'>'+c.code+' — '+esc(c.lib)+'</option>').join('')+'</select>'+(eC?err(f.err):!cs.length?err('Aucun compte disponible pour ce projet'):'')+'</div>';
  return {s:'m',t:'Formulaire · '+(ro()?'Consulter':ed?'Modifier':'Nouveau')+' — Codes journaux',b:
    (L?'<div class="note note-w" style="margin-bottom:12px"><div>🔒 '+LOCK_B+'</div></div>':'')
    +(ro()?'<div class="note note-i" style="margin-bottom:12px"><div>Journal repris de SoftCompta : consultation uniquement.</div></div>':'')+'<fieldset'+(ro()?' disabled':'')+' style="border:0;padding:0;margin:0;min-width:0"><div class="frow fr2">'
    +'<div class="f"><label>Code journal <span class="req">*</span></label><input class="mono"'+(ed?' disabled':'')+' value="'+esc(f.code)+'" maxlength="10" onchange="cjSet(\'code\',this.value.toUpperCase())"></div>'
    +'<div class="f"><label>Libellé <span class="req">*</span></label><input value="'+esc(f.nom)+'" onchange="cjSet(\'nom\',this.value)"></div>'
    +'<div class="f"><label>Type <span class="req">*</span>'+(L?' 🔒':'')+'</label>'+sel('type',TYPES,f.type,L,1)+'</div>'
    +'<div class="f"><label>Nature <span class="req">*</span>'+(L?' 🔒':'')+'</label>'+sel('nature',NATURES,f.nature,L,1)+'</div>'
    +'<div class="f"><label>Signataire 1</label>'+sel('s1',[['','— Sélectionner un signataire —']].concat(SIGN.map((s,i)=>[i,s])),f.s1)+'</div>'
    +'<div class="f"><label>Signataire 2</label>'+sel('s2',[['','— Sélectionner un signataire —']].concat(SIGN.map((s,i)=>[i,s])),f.s2)+'</div>'
    +'<div class="f"'+(cptReq(f)?'':' style="grid-column:1/-1"')+'><label>Banque</label>'+sel('bq',[['','— Sélectionner une banque —']].concat(BANQ.map((s,i)=>[i,s])),f.bq)+'</div>'
    +cpt
    +'<div class="f"><label>Statut</label>'+sel('st',['Actif','Inactif'],f.st)+'</div><div class="f"></div>'
    +'<label class="perm" style="grid-column:1/-1"><input type="checkbox"'+(f.drf?' checked':'')+' onchange="cjSet(\'drf\',this.checked)"> <span>Exclure de la DRF</span></label>'
    +'<label class="perm" style="grid-column:1/-1"><input type="checkbox"'+(f.auto?' checked':'')+' onchange="cjSet(\'auto\',this.checked,1)"> <span>Numérotation automatique</span></label>'
    +(f.auto?tx('pre','Préfixe *',f.pre,{mono:1,rr:1})+tx('lg','Longueur du numéro *',f.lg,{rr:1})+tx('sep','Séparateur de numéro',f.sep,{rr:1})+tx('suf','Suffixe',f.suf,{rr:1})+tx('dn','Dernier numéro',f.dn,{mono:1,rr:1})
      +'<div class="f" style="grid-column:1/-1"><span class="mini">Prochain numéro : <b class="mono" style="color:var(--accent)">'+esc(numTxt({auto:1,pre:f.pre,sep:f.sep,dn:f.dn,lg:f.lg,suf:f.suf}))+'</b></span></div>':'')
    +'</div></fieldset>'+(f.err&&!eC?'<div style="margin-top:8px">'+err(f.err)+'</div>':'')
    +(ed?'<div class="mini" style="margin-top:12px;display:flex;gap:18px;flex-wrap:wrap"><span>Créé par : <b>T. Randria</b></span><span>Créé le : <b>12/08/2026 09:14</b></span><span>Modifié par : <b>R. Andria</b></span><span>Modifié le : <b>14/08/2026 08:40</b></span></div>':''),
    f:ro()?'<button class="b b-s" onclick="closeModal()">Fermer</button>':xpied(0,'cjSave()',ed?'Enregistrer':'Créer')}; });
xmodal('cj-del',()=>({s:'s',t:'Confirmer la suppression',b:'<p>Le journal <b>'+esc((J.rows[J.del]||{}).code||'')+'</b> sera définitivement supprimé.</p>',f:xpied(0,'cjDel()','Supprimer')}));

xscr('/comptabilite/journaux','Codes journaux',['Comptabilité','Journaux'],PERM,()=>{
  const q=J.q.trim().toLowerCase(), L=J.rows.map((j,i)=>({j:j,i:i})).filter(x=>!q||[x.j.code,x.j.nom,x.j.type,x.j.nature,x.j.cpt].join(' ').toLowerCase().includes(q));
  const tb={'Opérations Diverses':'n',Trésorerie:'i',Hybride:'w'};
  return head('Codes journaux','Journaux trésorerie, achat, vente et générale avec compte rattaché pour banque ou caisse.',
      xbtn('Imprimer',"ok('Impression des journaux')",'s')+xbtn('Matrice',"cjMatrice()",'s')+'<button class="b b-s"'+(ro()?' disabled':'')+' onclick="cjImport()">Importer Excel</button>'+xbtn('Historique des imports',"impHist()",'s')+'<button class="b b-p"'+(ro()?' disabled':'')+' onclick="cjOpen()">+ Ajouter</button>')
   +lienBar()+xcard('Liste <span class="mini" style="font-weight:400">'+L.length+' ligne(s)</span>',bar([lab('Recherche',inp('cj_q',J.q,{ph:'Rechercher...',w:'220px',on:'cjQ(this.value)'}))])
    +xtable(['Code','Libellé','Type','Nature','Compte associé','Numérotation','>Dernier numéro','Exclu DRF','Statut',''],L.map(x=>{ const j=x.j; return [
      '<b class="mono">'+j.code+'</b>'+(j.ent?' <span title="'+LOCK_B+'">🔒</span>':''),esc(j.nom),xb(j.type,tb[j.type]),j.nature,'<span class="mono">'+(j.cpt||'–')+'</span>'+(j.cpt&&PC.rows.find(r=>r.code===j.cpt)?'<br><span class="mini">'+esc(PC.rows.find(r=>r.code===j.cpt).lib)+'</span>':''),
      j.auto?'<span class="bg bg-o mono">'+esc(numTxt(j))+'</span>':'<span class="mini">–</span>',F(j.dn),j.drf?xb('Exclu','d'):xb('Inclus','n'),j.st==='Actif'?xb('Actif','o'):xb('Inactif','n'),
      '<button class="b b-s b-sm" onclick="cjOpen('+x.i+')">'+(ro()?'Consulter':'Modifier')+'</button> '+(ro()?'':'<button class="b b-s b-sm" title="'+(j.ent?'Suppression impossible : le journal contient des écritures':'Supprimer')+'"'+(j.ent?' style="opacity:.45"':'')+' onclick="cjDelAsk('+x.i+')">Supprimer</button>')]; }),
      L.length?'':'<span>Aucun journal</span>'),'c12');
});

/* ══════════ Matrice & Import Excel (plan comptable / codes journaux) ══════════ */
const norm = s => String(s==null?'':s).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
const gv = v => String(v==null?'':v).trim();
const yn = (v,d) => { const s=norm(v); return s===''?d:['oui','o','1','true','vrai','x','yes','y','actif'].includes(s); };
const num = v => { const n=typeof v==='number'?v:+xnum(gv(v)); return isFinite(n)?n:0; };
const stamp = () => new Date().toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const KIND_LIB = {pc:'Plan comptable',cj:'Codes journaux'};

/* Bibliothèque SheetJS : utilisée si déjà présente, sinon chargée à la demande */
let sxP = null;
const loadSX = () => W.XLSX ? Promise.resolve(W.XLSX) : (sxP = sxP || new Promise((res,rej)=>{
  const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  s.onload=()=>W.XLSX?res(W.XLSX):rej(new Error('Bibliothèque Excel indisponible'));
  s.onerror=()=>{ sxP=null; rej(new Error('Bibliothèque Excel non chargée (connexion ?)')); };
  document.head.appendChild(s); }));
const dl = (name,blob) => { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); };
const csvOut = aoa => '\ufeff'+aoa.map(r=>r.map(c=>{ const s=String(c==null?'':c); return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }).join(';')).join('\r\n');
const csvIn = txt => { txt=txt.replace(/^\ufeff/,''); const first=txt.split(/\r?\n/)[0]||'';
  const d=[';','\t',','].map(c=>[c,first.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const out=[]; let row=[], cur='', q=false;
  for(let i=0;i<txt.length;i++){ const c=txt[i];
    if(q){ if(c==='"'){ if(txt[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; }
    else if(c==='"') q=true;
    else if(c===d){ row.push(cur); cur=''; }
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&txt[i+1]==='\n') i++; row.push(cur); out.push(row); row=[]; cur=''; }
    else cur+=c; }
  if(cur!==''||row.length){ row.push(cur); out.push(row); }
  return out; };

/* ── Matrices (modèles à télécharger) ── */
const MAT = {
  pc:{file:'matrice-plan-comptable', sheet:'Plan comptable',
    ex:[['6','Comptes de charges','6','Oui'],['62','Services extérieurs','','Oui'],['625','Déplacements, missions et réceptions','','Oui'],
        ['625100','Frais de déplacement','','Oui',0,'Non','Non','Non','Non','Oui','Non','Non'],
        ['411900','Clients – divers','','Oui',0,'Oui','Oui','Non','Oui','Non','Non','Non']],
    notes:['MATRICE D\'IMPORT — PLAN COMPTABLE',
      '• Une ligne par compte. Les lignes d\'exemple peuvent être remplacées ou supprimées ; ne modifiez pas la ligne d\'en-tête.',
      '• Code : chiffres uniquement. Longueurs admises : 1 (classe), 2 (compte principal), 3 (divisionnaire) ou 6 chiffres (compte détaillé).',
      '• Le niveau est déduit de la longueur du code. Le niveau supérieur doit exister (dans le plan ou dans le fichier), ex. 625100 exige 625.',
      '• Racine : obligatoire pour les classes (niveau 1) uniquement : 1, 2, 4, 5, 6 ou 7 (par défaut = le code de la classe).',
      '• Actif : Oui / Non (par défaut Oui).',
      '• Solde AN, Sans analytique, Tiers, Immobilisations, Lettrage, Axe 1/2/3 : uniquement pour les comptes à 6 chiffres. Valeurs Oui / Non.',
      '• « Sans analytique » = Oui ignore les axes.',
      '• Un code déjà existant est mis à jour (libellé, statut et, s\'il n\'est pas mouvementé, ses comportements).']},
  cj:{file:'matrice-codes-journaux', sheet:'Codes journaux',
    ex:[['ACH2','Journal des achats – exemple','Opérations Diverses','Achat','','Oui','ACH','-',4,'',0,'Non','Actif'],
        ['BQ2','Banque – exemple','Trésorerie','Banque','512100','Oui','BQ','-',4,'',0,'Non','Actif'],
        ['OD2','Opérations diverses – exemple','Opérations Diverses','Opérations Diverses','','Non','','',4,'',0,'Oui','Actif']],
    notes:['MATRICE D\'IMPORT — CODES JOURNAUX',
      '• Une ligne par journal. Ne modifiez pas la ligne d\'en-tête.',
      '• Code : 10 caractères maximum (converti en majuscules). Libellé obligatoire.',
      '• Type : '+TYPES.join(' / ')+'.',
      '• Nature : '+NATURES.join(' / ')+'.',
      '• Compte associé : obligatoire pour les types Trésorerie et Hybride ; doit exister dans le plan comptable (compte à 6 chiffres).',
      '• Numérotation auto : Oui / Non. Si Oui, Préfixe et Longueur sont obligatoires.',
      '• Exclure DRF : Oui / Non. Statut : Actif / Inactif.',
      '• Un code déjà existant est mis à jour ; si le journal contient des écritures, type, nature et compte associé restent inchangés.']}
};
W.pcMatrice = () => cmpMatrice('pc');
W.cjMatrice = () => cmpMatrice('cj');
/* Colonnes du modèle dans l'ordre et avec les en-têtes de Paramétrage › Matrice (même clé : pc, cj) ; i = rang dans COLS et dans les exemples */
const cmpCols = kind => { const L=COLS[kind].map((c,i)=>({k:c[0], h:c[1], i:i}));
  return W.matAppliquer ? matAppliquer(kind, L, c=>c.k).map(x=>({k:x.c.k, h:x.h, i:x.c.i})) : L; };
const cmpMatrice = kind => { const m=MAT[kind], C=cmpCols(kind), aoa=[C.map(c=>c.h)].concat(m.ex.map(r=>C.map(c=>r[c.i]==null?'':r[c.i])));
  loadSX().then(S=>{
    const wb=S.utils.book_new(), ws=S.utils.aoa_to_sheet(aoa);
    ws['!cols']=C.map(c=>({wch:Math.max(c.h.length+3,c.k==='lib'?38:14)}));
    S.utils.book_append_sheet(wb,ws,m.sheet);
    const wi=S.utils.aoa_to_sheet(m.notes.map(x=>[x])); wi['!cols']=[{wch:120}];
    S.utils.book_append_sheet(wb,wi,'Instructions');
    S.writeFile(wb,m.file+'.xlsx'); ok('Matrice téléchargée',m.file+'.xlsx · modèle d\'import avec exemples');
  }).catch(()=>{ /* hors ligne : repli CSV (importable aussi) */
    dl(m.file+'.csv',new Blob([csvOut(aoa)],{type:'text/csv;charset=utf-8'}));
    ok('Matrice téléchargée (CSV)',m.file+'.csv · la bibliothèque Excel est indisponible'); }); };

/* ── Lecture du fichier ── */
const COLS = {
  pc:[['code','Code',['n compte','compte','numero']],['lib','Libellé',['intitule','designation','nom']],['sup','Racine',['racine de compte','classe']],['actif','Actif',['statut']],
      ['an','Solde AN',['solde a nouveau','solde','an']],['sa','Sans analytique',[]],['tiers','Tiers',[]],['imm','Immobilisations',['immobilisation']],['let_','Lettrage',[]],
      ['a0','Axe 1',[]],['a1','Axe 2',[]],['a2','Axe 3',[]]],
  cj:[['code','Code',['code journal']],['lib','Libellé',['nom','intitule','designation']],['type','Type',[]],['nature','Nature',[]],['cpt','Compte associé',['compte']],
      ['auto','Numérotation auto',['numerotation automatique','auto']],['pre','Préfixe',[]],['sep','Séparateur',[]],['lg','Longueur',['longueur du numero']],['suf','Suffixe',[]],
      ['dn','Dernier numéro',[]],['drf','Exclure DRF',['exclu drf','drf']],['st','Statut',['actif']]]
};
const readFile = f => new Promise((res,rej)=>{ const r=new FileReader(); r.onerror=()=>rej(new Error('Lecture du fichier impossible.'));
  if(/\.csv$/i.test(f.name)){ r.onload=()=>res(csvIn(String(r.result))); r.readAsText(f,'utf-8'); }
  else { r.onload=()=>loadSX().then(S=>{ const wb=S.read(r.result,{type:'array'});
      const nm=wb.SheetNames.find(n=>!/instruction/i.test(n)); if(!nm) throw new Error('Aucune feuille de données dans le classeur.');
      res(S.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:true,defval:''})); }).catch(rej);
    r.readAsArrayBuffer(f); } });
const parseTable = (aoa,kind) => { const cols=COLS[kind], H=cmpCols(kind); let hi=-1, map={};   /* en-têtes de la matrice reconnus en premier */
  for(let i=0;i<Math.min(aoa.length,6)&&hi<0;i++){ const m={};
    (aoa[i]||[]).forEach((h,j)=>{ const n=norm(h); if(!n) return; const x=H.find(x=>norm(x.h)===n);
      const c=x ? cols[x.i] : cols.find(c=>n===norm(c[1])||c[2].includes(n)||(/^a\d$/.test(c[0])&&n.startsWith(norm(c[1])))); if(c&&m[c[0]]==null) m[c[0]]=j; });
    if(m.code!=null&&m.lib!=null){ hi=i; map=m; } }
  if(hi<0) throw new Error('En-tête introuvable : les colonnes « Code » et « Libellé » sont obligatoires. Utilisez la matrice.');
  return aoa.slice(hi+1).map((a,i)=>{ const o={_l:hi+i+2}; Object.keys(map).forEach(k=>{ o[k]=a[map[k]]; }); return o; })
    .filter(o=>Object.keys(map).some(k=>gv(o[k])!=='')); };

/* ── Traitement : plan comptable ── */
const processPlan = rows => { const res={cree:0,maj:0,err:[],warn:[]}, seen={}, todo=[], E=(r,m)=>{ res.err.push({l:r._l,m:m}); };
  rows.forEach(r=>{ const code=gv(r.code), lib=gv(r.lib);
    if(!/^\d+$/.test(code)||!LEN[code.length]) return E(r,'Code « '+code+' » invalide : 1, 2, 3 ou 6 chiffres attendus.');
    if(!lib) return E(r,'Compte '+code+' : libellé obligatoire.');
    if(lib.length>150) return E(r,'Compte '+code+' : libellé trop long (150 caractères maximum).');
    if(seen[code]) return E(r,'Compte '+code+' en double dans le fichier (déjà ligne '+seen[code]+').');
    seen[code]=r._l; todo.push({r:r,code:code,lib:lib,niv:LEN[code.length]}); });
  todo.sort((a,b)=>a.niv-b.niv||(a.code<b.code?-1:1));            /* parents avant enfants */
  todo.forEach(t=>{ const r=t.r, code=t.code, niv=t.niv, d=niv===4;
    if(niv>1){ const p=code.slice(0,code.length-NIV[niv-1].len); if(!PC.rows.some(x=>x.code===p)) return E(r,'Compte '+code+' : niveau supérieur '+p+' introuvable.'); }
    let sup; if(niv===1){ sup=gv(r.sup)||code; if(!SUP.some(s=>s[0]===sup)) return E(r,'Compte '+code+' : racine « '+sup+' » invalide ('+SUP.map(s=>s[0]).join(', ')+').'); }
    const sa=d&&yn(r.sa,false);
    const att=d?{an:num(r.an),tiers:yn(r.tiers,false),imm:yn(r.imm,false),let_:yn(r.let_,false),sa:sa,ax:sa?[]:[0,1,2].filter(i=>yn(r['a'+i],false))}:{an:0,tiers:false,imm:false,let_:false,sa:false,ax:[]};
    const actif=yn(r.actif,true), ex=PC.rows.find(x=>x.code===code);
    if(ex){ const lk=locked(ex); ex.lib=t.lib; ex.actif=actif; if(niv===1) ex.sup=sup;
      if(d&&lk){ if(['an','tiers','imm','let_','sa'].some(k=>ex[k]!==att[k])||ex.ax.join()!==att.ax.join()) res.warn.push('Compte '+code+' mouvementé : seuls le libellé et le statut ont été mis à jour.'); }
      else Object.assign(ex,att);
      res.maj++; }
    else { PC.rows.push(Object.assign({id:Math.max(0,...PC.rows.map(x=>x.id))+1,code:code,lib:t.lib,niv:niv,actif:actif,mvt:false,sup:niv===1?sup:undefined},att)); res.cree++; } });
  PC.rows.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0);
  return res; };

/* ── Traitement : codes journaux ── */
const processJ = rows => { const res={cree:0,maj:0,err:[],warn:[]}, seen={};
  rows.forEach(r=>{ const E=m=>{ res.err.push({l:r._l,m:m}); };
    const code=gv(r.code).toUpperCase(), nom=gv(r.lib);
    if(!code||!nom) return E('Code et libellé obligatoires.');
    if(code.length>10) return E('Code « '+code+' » trop long (10 caractères maximum).');
    if(seen[code]) return E('Journal '+code+' en double dans le fichier (déjà ligne '+seen[code]+').'); seen[code]=r._l;
    const type=TYPES.find(x=>norm(x)===norm(r.type)), nature=NATURES.find(x=>norm(x)===norm(r.nature));
    if(!type) return E('Journal '+code+' : type invalide (« '+gv(r.type)+' »). Valeurs : '+TYPES.join(', ')+'.');
    if(!nature) return E('Journal '+code+' : nature invalide (« '+gv(r.nature)+' »). Valeurs : '+NATURES.join(', ')+'.');
    const cpt=gv(r.cpt);
    if(cptReq({type:type})&&!cpt) return E('Journal '+code+' : compte associé obligatoire pour le type '+type+'.');
    if(cpt&&!PC.rows.some(x=>x.code===cpt&&x.niv===4)) return E('Journal '+code+' : compte associé '+cpt+' introuvable dans le plan comptable (niveau 4).');
    const auto=yn(r.auto,false), pre=gv(r.pre), lg=Math.round(+r.lg)||4;
    if(auto&&(!pre||lg<1)) return E('Journal '+code+' : préfixe et longueur du numéro obligatoires pour la numérotation automatique.');
    const o={code:code,nom:nom,type:type,nature:nature,cpt:cpt,auto:auto,pre:auto?pre:'',sep:auto?gv(r.sep):'',lg:lg,suf:auto?gv(r.suf):'',dn:auto?(Math.round(+r.dn)||0):0,drf:yn(r.drf,false),
      st:['non','inactif','0','false','faux'].includes(norm(r.st))?'Inactif':'Actif'};
    const ex=J.rows.find(x=>x.code.toLowerCase()===code.toLowerCase());
    if(ex){ if(ex.ent&&(ex.type!==o.type||ex.nature!==o.nature||ex.cpt!==o.cpt)){ res.warn.push('Journal '+code+' contient des écritures : type, nature et compte associé conservés.'); o.type=ex.type; o.nature=ex.nature; o.cpt=ex.cpt; }
      Object.assign(ex,o); res.maj++; }
    else { J.rows.push(Object.assign(o,{ent:false,s1:null,s2:null,bq:null})); res.cree++; } });
  return res; };

/* ── Import : sélection du fichier, traitement, historique ── */
const IMP = X.imp = {h:[], fresh:false};
const impRun = (kind,f) => readFile(f).then(aoa=>{
    const rows=parseTable(aoa,kind); if(!rows.length) throw new Error('Le fichier ne contient aucune ligne à importer.');
    const res=(kind==='pc'?processPlan:processJ)(rows), bad=res.err.length;
    IMP.h.unshift({d:stamp(),f:f.name,k:kind,n:rows.length,cree:res.cree,maj:res.maj,err:res.err,warn:res.warn}); IMP.fresh=true;
    PC.sel=null; render();
    const msg=res.cree+' créé(s) · '+res.maj+' mis à jour'+(bad?' · '+bad+' ligne(s) rejetée(s)':'');
    if(!res.cree&&!res.maj) ko('Aucune ligne importée',bad+' erreur(s) : voir l\'historique des imports.'); else (bad?ko:ok)(bad?'Import partiel':'Import terminé',msg);
    if(bad||res.warn.length) modal('imp-hist'); })
  .catch(e=>ko('Import impossible',e&&e.message?e.message:String(e)));
const cmpImport = kind => {
  if(ro()) return ko('Lecture seule','Données reprises de SoftCompta : importez-les dans SoftCompta.');
  const i=document.createElement('input'); i.type='file'; i.accept='.xlsx,.xlsm,.xls,.csv';
  i.onchange=()=>{ const f=i.files&&i.files[0]; if(f) impRun(kind,f); }; i.click(); };
W.pcImport = () => cmpImport('pc');
W.cjImport = () => cmpImport('cj');
W.cmpImportFichier = (kind,f) => ro() ? ko('Lecture seule','Données reprises de SoftCompta : importez-les dans SoftCompta.') : impRun(kind,f);   /* fichier choisi dans la fenêtre Importer (ext-docs-import.js) */
W.impHist = () => { IMP.fresh=false; modal('imp-hist'); };
xmodal('imp-hist',()=>({s:'m',t:'Historique des imports',b:IMP.h.length?IMP.h.map((e,i)=>{ const bad=e.err.length, w=e.warn.length;
  return '<div class="card" style="margin-bottom:10px;padding:12px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>'+esc(e.f)+'</b>'+xb(KIND_LIB[e.k],'n')+'<span class="mini" style="margin-left:auto">'+e.d+'</span></div>'
    +'<div class="mini" style="margin-top:6px">'+e.n+' ligne(s) lue(s) · <b>'+e.cree+'</b> créée(s) · <b>'+e.maj+'</b> mise(s) à jour · '+(bad?'<b style="color:var(--danger)">'+bad+' rejetée(s)</b>':'0 rejetée')+(w?' · '+w+' avertissement(s)':'')+'</div>'
    +(bad||w?'<details'+(i===0&&IMP.fresh?' open':'')+' style="margin-top:6px"><summary class="mini" style="cursor:pointer">Détail</summary><div style="max-height:220px;overflow:auto"><ul style="margin:6px 0 0 18px;font-size:12px">'
      +e.err.map(x=>'<li style="color:var(--danger)">Ligne '+x.l+' : '+esc(x.m)+'</li>').join('')+e.warn.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div></details>':'')+'</div>'; }).join('')
  :'<p class="mini">Aucun import enregistré.</p>',f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}));
})();
