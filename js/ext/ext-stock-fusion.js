/* ══════════════════════════════════════════════════════════════════
   SECTION STOCKS : COMPLÉMENTS ISSUS DE L'APPLICATION RÉELLE SOFTSHOP
   1. Réapprovisionnement par dépôt : consommation moyenne sur une fenêtre de jours, minimum suggéré
      (consommation × délai fournisseur), quantité suggérée (consommation × jours de couverture), seuil propre
      à chaque dépôt, quantité proposée = minimum + quantité de réappro − stock ; création d'une demande
      d'achat ou d'un bon de commande. Ajouté comme 3e onglet de /stocks/seuils.
   2. Réservations : « Honorer » une réservation, en choisissant la quantité et le lot (règle FEFO proposée).
   3. Lots : création, ajustement par comptage et suppression d'un lot (mouvements tracés).
   4. Reste en stock : ouverture de la fiche article au clic, lots et péremption affichés, filtres
      « péremption proche » et « géré par lot ».
   5. Fiche article : consommation moyenne, couverture en jours, dernières entrée et sortie, seuils par dépôt.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W_ = window;
const AUJ = '14/08/2026';
const ko = (t,d) => { toast(t,d||'','err'); };
const nf = v => String(Math.round(v*100)/100).replace('.',',');
const jdn = d => { const p=d.split('/').map(Number); return Math.round(Date.UTC(p[2],p[1]-1,p[0])/864e5); };
const user = () => (ROLES[S.role]||{}).u||'Utilisateur';
const DEPN = {'Magasin Analakely':'DEP-VENTE','Dépôt Ivato':'DEP-IVATO','Réserve centrale':'DEP-RESERVE'};
const NOMS = Object.keys(DEPN);
const lots = () => ((X.shop&&X.shop.lt)||[]);
const lotsDe = (r,dep) => lots().filter(l=>l.ref===r&&(!dep||DEPN[l.dep]===dep));
const jRest = l => l.dlc?jdn(l.dlc)-jdn(AUJ):99999;
const hm = () => new Date().toTimeString().slice(0,5);
const mvtDate = () => AUJ.slice(0,5)+' '+hm();
const stocke = () => ARTS().filter(a=>a.q!==null);

X.rc = {fen:30,couv:15,dep:'DEP-VENTE',ov:{},crees:{},q:'',sous:false};

/* ── Consommation moyenne journalière : sorties et ventes de la fenêtre, sinon estimation ── */
function conso(r){ const fen=X.rc.fen, lim=jdn(AUJ)-fen; let s=0;
  X.mvt.forEach(m=>{ if(m[4]!==r||m[5]>=0||['Vente','Sortie','Livraison'].indexOf(m[1])<0) return; const j=jdn(m[0].slice(0,5)+'/2026'); if(j>lim) s+=-m[5]; });
  if(s>0) return {v:Math.round(s/fen*100)/100,est:false};
  return {v:Math.round(Math.max(.1,(artDe(r).s||0)/10)*100)/100,est:true}; }
const delai = r => (X.rea.find(p=>p.r===r)||{delai:3}).delai;
const minArt = r => (X.rea.find(p=>p.r===r)||{min:artDe(r).s||0}).min;
const ovDe = (r,dep) => X.rc.ov[r+'|'+dep]||null;
const minEff = (r,dep) => { const o=ovDe(r,dep); return o&&o.min!=null?o.min:minArt(r); };
const rqDe = (r,dep) => { const o=ovDe(r,dep); return o?(o.rq||0):0; };
const propose = (r,dep) => { const st=stkLigne(r,dep).re, mn=minEff(r,dep); return (mn>0&&st<mn)?Math.max(0,Math.round((mn+rqDe(r,dep)-st)*100)/100):0; };

W_.rcSet = (k,v) => { X.rc[k]=(k==='q'||k==='dep')?v:(k==='sous'?!!v:Math.max(1,xnum(v)||1)); render(); };
W_.rcOv = (r,f,v) => { const key=r+'|'+X.rc.dep, o=X.rc.ov[key]||(X.rc.ov[key]={min:null,rq:0}); v=String(v).trim();
  if(f==='min') o.min=v===''?null:Math.max(0,xnum(v)); else o.rq=Math.max(0,xnum(v)); render(); };
W_.rcAppliquer = r => { const c=conso(r), key=r+'|'+X.rc.dep; X.rc.ov[key]={min:Math.round(c.v*delai(r)),rq:Math.round(c.v*X.rc.couv)}; render(); toast('Seuil du dépôt mis à jour','Minimum '+X.rc.ov[key].min+' · réappro '+X.rc.ov[key].rq+' ('+X.rc.dep+')'); };
W_.rcReset = r => { delete X.rc.ov[r+'|'+X.rc.dep]; render(); toast('Seuil du dépôt réinitialisé','Le minimum de l\'article s\'applique de nouveau'); };
W_.rcCreer = (r,type) => { const q=propose(r,X.rc.dep), a=artDe(r); if(!(q>0)) return ko('Rien à réapprovisionner','Le stock est au niveau du minimum.');
  const ty=type==='DA'?'DA':'BC', ht=Math.round(q*(a.cmup||a.pv||0)), n=ty+'-2026-'+('000000'+(DB.achats.length+90)).slice(-6);
  DB.achats.unshift({n:n,ty:ty,tyl:ty==='DA'?"Demande d'achat":'Bon de commande',d:AUJ,ec:null,t:'À définir',tc:'',dep:X.rc.dep,ht:ht,ttc:Math.round(ht*1.2),rr:0,e:1,el:'Brouillon',rel:0,cr:user()});
  X.rc.crees[r+'|'+X.rc.dep]=n; render(); toast((ty==='DA'?'Demande d\'achat':'Bon de commande')+' créé(e)',n+' · '+FQ(q)+' '+a.u+' · en brouillon'); };

W_.reaCalcul = function(){ const dep=X.rc.dep, F_=X.rc;
  let L=X.rea.map(p=>({r:p.r,a:artDe(p.r)})).filter(x=>!F_.q||sansAccent((x.a.d+' '+x.r).toLowerCase()).indexOf(sansAccent(F_.q.toLowerCase()))>=0);
  if(F_.sous) L=L.filter(x=>propose(x.r,dep)>0);
  const nb=X.rea.filter(p=>propose(p.r,dep)>0).length, val=X.rea.reduce((s,p)=>s+propose(p.r,dep)*(artDe(p.r).cmup||0),0);
  return xnote('Chaque dépôt peut avoir son propre minimum. Le <b>minimum suggéré</b> = consommation moyenne × délai fournisseur ; la <b>quantité de réappro suggérée</b> = consommation moyenne × jours de couverture ; la <b>quantité proposée</b> = minimum + quantité de réappro − stock (si le stock est sous le minimum).','i')
   +'<div class="filters"><div class="f"><label>Dépôt</label>'+xsel(DB.depots.map(d=>[d.c,d.c+' · '+d.n]),dep,"rcSet('dep',this.value)",'230px')+'</div>'
   +'<div class="f"><label>Fenêtre de consommation (jours)</label><input class="num" style="width:90px" value="'+F_.fen+'" onchange="rcSet(\'fen\',this.value)"></div>'
   +'<div class="f"><label>Jours de couverture</label><input class="num" style="width:90px" value="'+F_.couv+'" onchange="rcSet(\'couv\',this.value)"></div>'
   +'<div class="f"><label>Recherche</label><input value="'+esc(F_.q)+'" placeholder="Article ou référence" onchange="rcSet(\'q\',this.value)" style="width:190px"></div>'
   +'<div class="f" style="justify-content:flex-end"><label class="perm"><input type="checkbox" '+(F_.sous?'checked':'')+' onchange="rcSet(\'sous\',this.checked)"> <span>Sous le minimum uniquement</span></label></div></div>'
   +xgrid(xkpi('Articles à réapprovisionner',nb,'','sous le minimum du dépôt')+xkpi('Valeur proposée',F(val),'Ar','au CMUP')+xkpi('Fenêtre',F_.fen,'jours','consommation moyenne')+xkpi('Couverture visée',F_.couv,'jours',''))
   +'<div style="height:14px"></div>'
   +(L.length?xtable(['Article','>Stock','>Minimum article','>Minimum dépôt','>Conso. / jour','>Minimum suggéré','>Qté de réappro','>Qté proposée','Actions'],L.map(x=>{ const r=x.r, a=x.a, st=stkLigne(r,dep).re, c=conso(r), o=ovDe(r,dep), pr=propose(r,dep), sm=Math.round(c.v*delai(r)), sq=Math.round(c.v*F_.couv), cree=F_.crees[r+'|'+dep];
     return ['<b>'+esc(a.d)+'</b><br><span class="mini">'+r+' · délai '+delai(r)+' j</span>','<b style="color:'+(pr?'var(--danger)':'inherit')+'">'+FQ(st)+'</b>',FQ(minArt(r)),
       '<input class="num" style="width:80px" placeholder="'+FQ(minArt(r))+'" value="'+(o&&o.min!=null?nf(o.min):'')+'" onchange="rcOv(\''+r+'\',\'min\',this.value)">',
       nf(c.v)+(c.est?' <span class="mini" title="Peu de sorties sur la fenêtre : valeur estimée">estimée</span>':''),FQ(sm),
       '<input class="num" style="width:80px" value="'+(o?nf(o.rq||0):'0')+'" onchange="rcOv(\''+r+'\',\'rq\',this.value)"><br><span class="mini">suggérée '+FQ(sq)+'</span>',
       pr?'<b>'+FQ(pr)+'</b><br><span class="mini">'+F(pr*(a.cmup||0))+' Ar</span>':'<span class="mini">—</span>',
       '<div style="display:flex;gap:6px;flex-wrap:wrap;white-space:nowrap"><button class="b b-s b-sm" onclick="rcAppliquer(\''+r+'\')">Appliquer les suggestions</button>'+(o?'<button class="b b-s b-sm" onclick="rcReset(\''+r+'\')">Réinitialiser</button>':'')
       +(cree?'<span class="mono mini" style="align-self:center">'+cree+'</span>':(pr&&can('STOCK_GESTION')?'<button class="b b-p b-sm" onclick="rcCreer(\''+r+'\',\'DA\')">Demande d\'achat</button><button class="b b-s b-sm" onclick="rcCreer(\''+r+'\',\'BC\')">Bon de commande</button>':''))+'</div>']; }),
     '<span>'+L.length+' article(s) · dépôt '+dep+'</span>'):xnote('Aucun article ne correspond aux filtres.','i')); };

/* ── Réservations : honorer ── */
W_.rsvHonorer = i => { const r=X.rsv[i]; if(!r||r.lib||r.q-r.liv<=0) return ko('Rien à honorer','Cette réservation est libérée ou déjà soldée.'); modal('rsv-hon',i); };
W_.rsvHonOk = i => { const r=X.rsv[i], m=mb(), q=xnum(m.querySelector('[data-k=hq]').value), lot=m.querySelector('[data-k=hl]').value, a=artDe(r.r), rest=r.q-r.liv;
  if(!(q>0)) return ko('Quantité invalide','Saisissez une quantité supérieure à 0.'); if(q>rest) return ko('Quantité trop élevée','Il reste '+FQ(rest)+' à honorer sur cette réservation.');
  const stk=stkLigne(r.r,r.dep).re; if(q>stk) return ko('Stock insuffisant','Seulement '+FQ(stk)+' en stock dans '+r.dep+'.');
  if(lot){ const l=lotsDe(r.r,r.dep).find(x=>x.lot===lot); if(!l||q>l.q) return ko('Lot insuffisant','Le lot '+lot+' ne contient que '+FQ(l?l.q:0)+'.'); l.q-=q; }
  r.liv+=q; a.q-=q; const s=DB.stkDep[r.r]&&DB.stkDep[r.r][r.dep]; if(s) s.re-=q; X.mvt.unshift([mvtDate(),'Livraison',r.id,r.dep,r.r,-q,user()]);
  closeModal(); render(); toast('Réservation honorée',r.id+' · '+FQ(q)+' livré(s)'+(lot?' · lot '+lot:'')+(r.q-r.liv<=0?' · réservation soldée':'')); };
xmodal('rsv-hon',i=>{ const r=X.rsv[i], a=artDe(r.r), rest=r.q-r.liv, L=lotsDe(r.r,r.dep).sort((x,y)=>jdn(x.dlc)-jdn(y.dlc));
  return {s:'m',t:'Honorer la réservation '+r.id,b:'<p><b>'+esc(a.d)+'</b> · '+esc(r.doc||'')+'<br><span class="mini">Dépôt '+r.dep+' · réservé '+FQ(r.q)+' · déjà livré '+FQ(r.liv)+' · reste '+FQ(rest)+'</span></p>'
    +'<div class="frow fr2"><div class="f"><label>Quantité livrée <span class="req">*</span></label><input class="num" data-k="hq" value="'+rest+'"></div>'
    +'<div class="f"><label>Lot</label><select data-k="hl"><option value="">Sans lot</option>'+L.map((l,k)=>'<option value="'+l.lot+'"'+(k===0?' selected':'')+'>'+l.lot+' · '+FQ(l.q)+' · DLC '+l.dlc+(k===0?' (FEFO)':'')+'</option>').join('')+'</select><span class="hint">Le lot le plus proche de sa date limite est proposé.</span></div></div>',
    f:xpied(0,'rsvHonOk('+i+')','Honorer')}; });

/* ── Fiche article : navigation, couverture, lots ── */
W_.ficheArticle = r => { X.shop.fa.r=r; go('/stocks/fiche-article'); };
W_.lotsInfo = r => { const L=lotsDe(r); if(!L.length) return ''; if(!L.some(l=>l.dlc)) return '<br><span class="mini">'+L.length+' lot(s) · sans date limite</span>'; const p=L.filter(l=>l.dlc).sort((x,y)=>jRest(x)-jRest(y))[0], j=jRest(p);
  return '<br><span class="mini">'+L.length+' lot(s) · prochain DLC '+p.dlc+' '+(j<0?'<b style="color:var(--danger)">périmé</b>':j<=30?'<b style="color:var(--warn)">dans '+j+' j</b>':'(dans '+j+' j)')+'</span>'; };
const proche = r => lotsDe(r).some(l=>jRest(l)<=30);

(function(){ const K='/stocks/reste-en-stock'; if(typeof LISTES!=='undefined'&&LISTES[K]&&LISTES[K].chips){
  LISTES[K].chips.push({l:'Péremption proche (30 j)',k:'oui',t:a=>proche(a.r)},{l:'Géré par lot',k:'oui',t:a=>lotsDe(a.r).length>0}); } })();

(function(){ const K='/stocks/fiche-article', o=SCR[K]; if(!o||!o.r) return; const r0=o.r;
  o.r=function(){ const base=r0.apply(this,arguments); let a; try{ a=artDe(X.shop.fa.r||ARTS()[0].r); }catch(e){ return base; }
    const c=conso(a.r), st=a.q, cov=c.v>0?Math.round(st/c.v):null, ent=X.mvt.find(m=>m[4]===a.r&&m[5]>0), sor=X.mvt.find(m=>m[4]===a.r&&m[5]<0), L=lotsDe(a.r);
    return base+'<div style="height:14px"></div>'+xgrid(xcard('Consommation et couverture',
      '<div class="frow fr3" style="align-items:end"><div class="f"><label>Fenêtre de consommation (jours)</label><input class="num" value="'+X.rc.fen+'" onchange="rcSet(\'fen\',this.value)"></div></div>'
      +xtable(['Indicateur','>Valeur'],[['Consommation moyenne par jour',nf(c.v)+' '+esc(a.u)+(c.est?' <span class="mini">(estimée, peu de sorties)</span>':'')],['Stock actuel',FQ(st)+' '+esc(a.u)],
        ['Couverture',cov==null?'—':'<b style="color:'+(cov<delai(a.r)?'var(--danger)':'inherit')+'">'+cov+' jours</b>'],['Délai fournisseur',delai(a.r)+' jours'],['Minimum suggéré (conso × délai)',FQ(Math.round(c.v*delai(a.r)))],
        ['Dernière entrée',ent?ent[0]+' · '+esc(ent[1])+' · +'+FQ(ent[5]):'—'],['Dernière sortie',sor?sor[0]+' · '+esc(sor[1])+' · '+FQ(sor[5]):'—']]),'c6')
      +xcard('Seuil par dépôt',xtable(['Dépôt','>Stock','>Minimum','Origine'],DB.depots.filter(d=>d.c!=='DEP-QUAR').map(d=>{ const ov=ovDe(a.r,d.c); return [d.c,FQ(stkLigne(a.r,d.c).re),FQ(minEff(a.r,d.c)),ov&&ov.min!=null?'<span class="bg bg-i">propre au dépôt</span>':'<span class="mini">minimum de l\'article</span>']; }),
        '<span>Modifiable dans Seuils et réappro. › Calcul par dépôt</span>'),'c6')
      +(L.length?xcard('Lots de l\'article',xtable(['Lot','Dépôt','>Quantité','Date limite','>Jours restants'],L.map(l=>['<span class="mono">'+l.lot+'</span>',l.dep,FQ(l.q),l.dlc||'—',!l.dlc?'—':jRest(l)<0?'<b style="color:var(--danger)">périmé</b>':jRest(l)+' j'])),'c12'):'')); }; })();

W_.rsvReserve = ref => (X.rsv||[]).filter(r=>r.r===ref&&!r.lib).reduce((s,r)=>s+(r.mode==='livre'?r.q-r.liv:r.q),0);

/* ── Reste en stock : fenêtre « Interrogation de l'article » (clic sur une ligne) ──
   Menu vertical Stock / Stock réservé / Tarifs / Mouvements, filtres Site › Dépôt › Emplacement en cascade (sauf Tarifs),
   tableau, encadré d'informations de l'article et encadré de totaux. Réservé : X.rsv (Stocks › Réservations), comme la liste. */
X.ia = {r:null, m:'stock', site:'*', dep:'*', emp:'*'};
const IA_MENUS = [['stock','▦','Stock'],['rsv','◧','Stock réservé'],['prix','¤','Tarifs'],['mvt','⇅','Mouvements']];
const resteRsv = x => x.mode==='livre' ? x.q-x.liv : x.q;
const rsvDep = (r,dep) => (X.rsv||[]).filter(x=>x.r===r&&x.dep===dep&&!x.lib).reduce((s,x)=>s+resteRsv(x),0);
/* emplacements d'un dépôt : structure des dépôts (LIEUX), complétée par les emplacements WMS (X.emp) */
const empsDep = dep => { const L=W_.LIEUX ? (LIEUX.empls(dep)||[]).map(e=>[e.code, e.code+(e.zone?' · '+e.zone:'')]) : [];
  (X.emp||[]).filter(e=>e[0]===dep && !L.some(x=>x[0]===e[1])).forEach(e=>L.push([e[1], e[1]+' · '+e[2]])); return L; };
const empArt = (r,dep) => ((X.emp||[]).find(e=>e[0]===dep&&e[3]===r)||[])[1]||'';   // emplacement de rangement de l'article
const qEmp = (r,dep,emp) => (X.emp||[]).filter(e=>e[0]===dep&&e[1]===emp&&e[3]===r).reduce((s,e)=>s+e[4],0);
/* stock réel d'un dépôt, ou de l'emplacement filtré */
const reIa = (r,c) => X.ia.emp==='*' ? ((DB.stkDep[r]||{})[c]||{re:0}).re : qEmp(r,c,X.ia.emp);
/* dépôts retenus par les filtres ; l'emplacement ne garde que les dépôts où l'article y est rangé */
const depsIa = () => { const F_=X.ia; return DB.depots.filter(d=>(F_.site==='*'||d.site===F_.site)&&(F_.dep==='*'||d.c===F_.dep)&&(F_.emp==='*'||empArt(F_.r,d.c)===F_.emp||qEmp(F_.r,d.c,F_.emp)>0)).map(d=>d.c); };
const lignesDoc = d => { if(d.lignes&&d.lignes.length) return d.lignes; if(d.n==='FV-2026-000142'&&typeof LIGNES!=='undefined') return LIGNES;
  try{ return typeof lignesDemo==='function' ? lignesDemo(d) : []; }catch(e){ return []; } };
const remDe = l => typeof l.rem==='number' ? l.rem : parseFloat(String(l.rem||'').replace(',','.'))||0;
/* historique des prix : lignes de l'article sur les pièces d'achat (hors demandes d'achat) ou de vente, de la plus récente à la plus ancienne */
const histoPrix = (r,achat) => { const out=[];
  (achat?DB.achats:DB.docs).filter(d=>d.ty!=='DA'&&d.el!=='Annulé'&&d.d).forEach(d=>lignesDoc(d).filter(l=>l.a===r).forEach(l=>{ const q=+l.q||0, pn=(+l.pu||0)*(1-remDe(l)/100);
    out.push({d:d.d, n:d.n, ty:d.tyl||d.ty, t:d.t||'—', q:q, pn:Math.round(pn), rem:remDe(l), ht:l.ht!=null?+l.ht:Math.round(q*pn)}); }));
  return out.sort((x,y)=>jdn(y.d)-jdn(x.d)); };
const totIa = L => xtable(['Total','>Valeur'], L);

W_.interroArt = r => { X.ia.r=r; if(!X.ia.m) X.ia.m='stock'; modal('art-interro'); };
W_.iaAfficher = r => { if(!r) return; X.ia.r=r; X.ia.emp='*'; renderOverlay(); };
W_.iaMenu = m => { X.ia.m=m; renderOverlay(); };
W_.iaLieu = (f,v) => { X.ia[f]=v; if(f==='site'){ X.ia.dep='*'; X.ia.emp='*'; } if(f==='dep') X.ia.emp='*'; renderOverlay(); };   /* cascade site › dépôt › emplacement */

function iaStock(a){ const r=a.r, L=depsIa().filter(c=>(DB.stkDep[r]||{})[c]).map(c=>{ const m=DB.stkDep[r][c], d=DB.depots.find(x=>x.c===c)||{};
    const re=reIa(r,c), rs=rsvDep(r,c); return {c:c, n:d.n||c, site:d.site||'—', re:re, en:m.en||0, rs:rs, t:re+(m.en||0)-rs}; });
  const T=L.reduce((s,x)=>({re:s.re+x.re, en:s.en+x.en, rs:s.rs+x.rs, t:s.t+x.t}),{re:0,en:0,rs:0,t:0});
  return {tab:xtable(['Intitulé dépôt','Site','Unité','>Stock réel','>Commandé','>Réservé','>Stock à terme'], L.map(x=>['<b>'+esc(x.n)+'</b> <span class="mini">'+esc(x.c)+'</span>', esc(x.site), esc(a.u), FQ(x.re), FQ(x.en), FQ(x.rs), '<b>'+FQ(x.t)+'</b>'])
      .concat(L.length?[['<b>Total</b>','','','<b>'+FQ(T.re)+'</b>','<b>'+FQ(T.en)+'</b>','<b>'+FQ(T.rs)+'</b>','<b>'+FQ(T.t)+'</b>']]:[])),
    tot:totIa([['Stock réel',FQ(T.re)+' '+esc(a.u)],['Commandé (achats en cours)',FQ(T.en)],['Réservé',FQ(T.rs)],['Stock à terme (réel + commandé − réservé)','<b>'+FQ(T.t)+'</b>']])}; }
function iaRsv(a){ const r=a.r, D_=depsIa(), re=D_.reduce((s,c)=>s+reIa(r,c),0);
  const L=(X.rsv||[]).filter(x=>x.r===r&&D_.indexOf(x.dep)>=0), rs=L.filter(x=>!x.lib).reduce((s,x)=>s+resteRsv(x),0);
  return {tab:xtable(['Date','N° pièce','Origine / demandeur','Dépôt','Emplacement','>Quantité réservée','État'], L.map(x=>{ const q=resteRsv(x);
      return [esc(x.cre), '<span class="mono">'+esc(x.id)+'</span>', esc(x.doc), esc(x.dep), esc(empArt(r,x.dep)||'—'), FQ(q), x.lib?xb('Libérée','n'):xb(q>0?'Active':'Soldée',q>0?'o':'n')]; })),
    tot:totIa([['Stock disponible',FQ(re)+' '+esc(a.u)],['Total réservé',FQ(rs)],['Disponible après réservation','<b>'+FQ(re-rs)+'</b>']])}; }
/* changements de prix déduits des pièces successives (P.U. net différent de la pièce précédente) : la pièce qui l'a généré
   et le nombre de pièces passées ensuite au même prix ; du plus récent au plus ancien */
const chgPrix = L => { const out=[]; L.slice().reverse().forEach(x=>{ const c=out[out.length-1];
    if(c && c.p1===x.pn){ c.n++; return; } out.push({x:x, p0:c?c.p1:null, p1:x.pn, n:1}); });
  return out.reverse(); };
const lienDoc = n => '<a class="mono" href="javascript:void 0" onclick="closeModal();go(\'/document/'+esc(n)+'\')" title="Ouvrir la pièce">'+esc(n)+'</a>';
/* hausse : défavorable à l'achat (rouge), favorable à la vente (vert) */
const varPrix = (c,achat) => { if(c.p0==null) return '<span class="ic">•</span>Premier prix'; const v=c.p0?(c.p1-c.p0)/c.p0*100:0;
  return '<span class="ic" style="color:'+((v>0)===achat?'var(--danger)':'var(--ok)')+'">'+(v>0?'▲':'▼')+'</span>'+(v>0?'+':'')+FQ(Math.round(v*10)/10)+' %'; };
function iaPrix(a){ const achat=xt('iaPrix')===0, L=histoPrix(a.r,achat), C=chgPrix(L), P=L.map(x=>x.pn), qt=L.reduce((s,x)=>s+x.q,0), ht=L.reduce((s,x)=>s+x.ht,0);
  return {tab:xtabs('iaPrix',['Prix d\'achat','Prix de vente'])+'<div style="height:10px"></div>'
      +'<div class="igt">Historique des prix</div>'
      +xtable(['Date','>Ancien prix','>Nouveau prix','Variation','Document à l\'origine','Type',achat?'Fournisseur':'Client','>Pièces à ce prix'], C.map(c=>[esc(c.x.d), c.p0==null?'—':F(c.p0), '<b>'+F(c.p1)+'</b>',
        '<span class="iav">'+varPrix(c,achat)+'</span>', lienDoc(c.x.n), esc(c.x.ty), esc(c.x.t), c.n]))
      +'<div class="igt">Documents</div>'
      +xtable(['Date','N° pièce','Type',achat?'Fournisseur':'Client','>Quantité','>P.U. net','>Remise','>Montant HT'], L.map(x=>[esc(x.d), lienDoc(x.n), esc(x.ty), esc(x.t), FQ(x.q), F(x.pn), x.rem?FQ(x.rem)+' %':'—', F(x.ht)])),
    tot:totIa([['Changements de prix',C.length?C.length-1:'—'],['Prix moyen (pondéré)',qt?F(Math.round(ht/qt)):'—'],['Dernier prix',L.length?F(L[0].pn):'—'],['Prix minimum',P.length?F(Math.min.apply(null,P)):'—'],['Prix maximum',P.length?F(Math.max.apply(null,P)):'—']])}; }
function iaMvt(a){ const r=a.r, D_=depsIa(), L=X.mvt.filter(m=>m[4]===r&&D_.indexOf(m[3])>=0);
  let s=D_.reduce((t,c)=>t+((DB.stkDep[r]||{})[c]||{re:0}).re,0); const ent=L.filter(m=>m[5]>0).reduce((t,m)=>t+m[5],0), sor=L.filter(m=>m[5]<0).reduce((t,m)=>t-m[5],0);
  return {tab:xtable(['Date','N° pièce','Type','Dépôt','Emplacement','>Entrée','>Sortie','>Stock après'], L.map(m=>{ const ap=s; s-=m[5];   /* stock du dépôt (les mouvements ne portent pas l'emplacement), du plus récent au plus ancien */
      return [esc(m[0]), '<span class="mono">'+esc(m[2])+'</span>', esc(m[1]), esc(m[3]), esc(empArt(r,m[3])||'—'), m[5]>0?FQ(m[5]):'', m[5]<0?FQ(-m[5]):'', '<b>'+FQ(ap)+'</b>']; })),
    tot:totIa([['Total entrées',FQ(ent)],['Total sorties',FQ(sor)],['Solde','<b>'+(ent-sor>0?'+':'')+FQ(ent-sor)+'</b>']])}; }

xmodal('art-interro', () => { const F_=X.ia, a=artDe(F_.r), m=F_.m, dep1=F_.dep!=='*'?F_.dep:'';
  const V = m==='rsv' ? iaRsv(a) : m==='prix' ? iaPrix(a) : m==='mvt' ? iaMvt(a) : iaStock(a);
  const p = W_.reaParam ? reaParam(a.r, dep1) : {min:minArt(a.r), max:'—', secu:'—'};
  const menu='<div class="iam">'+IA_MENUS.map(([k,ic,l])=>'<button class="'+(m===k?'on':'')+'" onclick="iaMenu(\''+k+'\')"><span class="ic">'+ic+'</span>'+l+'</button>').join('')+'</div>';
  /* filtres de lieu : barre du haut, à côté de l'article (masqués sur Tarifs) */
  const filtres = m==='prix' ? '' : '<div class="f"><label>Site</label>'+xsel([['*','Tous les sites']].concat([...new Set(DB.depots.map(d=>d.site))].map(s=>[s,s])),F_.site,"iaLieu('site',this.value)",'160px')+'</div>'
    +'<div class="f"><label>Dépôt</label>'+xsel([['*','Tous les dépôts']].concat(DB.depots.filter(d=>F_.site==='*'||d.site===F_.site).map(d=>[d.c,d.c+' · '+d.n])),F_.dep,"iaLieu('dep',this.value)",'220px')+'</div>'
    +'<div class="f"><label>Emplacement</label>'+(F_.dep==='*' ? '<select disabled style="width:200px"><option>Tous les emplacements</option></select>'
      : xsel([['*','Tous les emplacements']].concat(empsDep(F_.dep)),F_.emp,"iaLieu('emp',this.value)",'200px'))+'</div>';
  const info=totIa([['Unité',esc(a.u)],['Mode de suivi de stock','CMUP · '+F(a.cmup||0)+' Ar'],['Stock minimum / maximum'+(dep1?' ('+esc(dep1)+')':''),FQ(p.min)+' / '+(p.max==='—'?'—':FQ(p.max))],
    ['Stock sécurité',p.secu==='—'?'—':FQ(p.secu)],['Suivi par lot',lotsDe(a.r).length?lotsDe(a.r).length+' lot(s)':'Non']]).replace('<th>Total</th>','<th>Information</th>');
  return {s:'xl', t:'Interrogation de l\'article : '+a.r+' '+a.d,
    b:'<div class="filters" style="margin-bottom:12px"><div class="f"><label>Article</label>'
      +'<select id="iaSel" style="width:260px">'+ARTS().filter(x=>x.q!==null).map(x=>'<option value="'+esc(x.r)+'"'+(x.r===a.r?' selected':'')+'>'+esc(x.r+' · '+x.d)+'</option>').join('')+'</select></div>'
      +filtres+'<div class="f"><label>&nbsp;</label>'+xbtn('Afficher',"iaAfficher(document.getElementById('iaSel').value)",'s')+'</div></div>'
      +'<div class="iag"><div>'+menu+'</div><div>'+V.tab
      +'<div style="height:12px"></div>'+xgrid(xcard('Informations',info,'c6')+xcard('Totaux',V.tot,'c6'))+'</div></div>',
    f:'<div class="sp">'+xbtn('Fermer','closeModal()','p')+'</div>'}; });
{ const st=document.createElement('style');   /* menu vertical de la fenêtre : icônes alignées dans une colonne de largeur fixe */
  st.textContent='.iag{display:grid;grid-template-columns:200px 1fr;gap:16px;align-items:start}.iam{display:flex;flex-direction:column;gap:4px}'
    +'.iam button{display:flex;align-items:center;gap:8px;text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:8px 10px;font-size:13px;cursor:pointer;color:var(--ink-2)}'
    +'.iam button.on{border-color:var(--primary);color:var(--primary);font-weight:600}.iam .ic{width:18px;flex:none;text-align:center}'
    +'.iav .ic{display:inline-block;width:16px;margin-right:4px;text-align:center}';   /* variation de prix : flèches alignées */
  document.head.appendChild(st); }

/* ── Branchement sur les écrans existants ── */
(function(){ const o=SCR['/stocks/seuils']; if(!o) return; const r0=o.r;
  o.r=function(){ const pr=propositionsRea().filter(p=>!(X.reaOk||{})[p.r+p.type]), lab=['Propositions automatiques ('+pr.length+')','Paramétrage min / max'], t3=xtabs('rea',lab.concat('Calcul par dépôt'));
    if(xt('rea')===2) return t3+W_.reaCalcul(); return r0.apply(this,arguments).replace(xtabs('rea',lab),t3); }; })();
(function(){ const o=SCR['/stocks/reservations']; if(!o) return; const r0=o.r;
  o.r=function(){ return r0.apply(this,arguments).replace(/<button class="b b-s b-sm" onclick="libererRsv\((\d+)\)">Libérer<\/button>/g,
    (m,i)=>'<div style="display:flex;gap:6px;white-space:nowrap">'+(can('STOCK_GESTION')?'<button class="b b-p b-sm" onclick="rsvHonorer('+i+')">Honorer</button>':'')+m+'</div>'); }; })();
})();
