/* ══════════════════════════════════════════════════════════════════
   RÈGLEMENTS › ENCAISSEMENT ITINÉRANT › CLÔTURE CAISSE ITINÉRANTE
   Valide la réception en caisse des sommes encaissées et lettrées par les encaisseurs itinérants.
   La clôture se fait par :
     • VAGUE pour l'encaissement à la livraison (X.enc « Encaissé et lettré ») : vague WMS du BL, à défaut
       la tournée du BL ; un encaissement sans BL planifié est regroupé dans « Hors vague » ;
     • PLAN DE RECOUVREMENT pour l'encaissement du recouvrement (X.encRec « Encaissé et lettré »).
   Le règlement étant affecté à la facture dès l'encaissement, il n'y a pas de lettrage après la remise.
   Comptage par mode de règlement (déclaré / remis), écart avec motif obligatoire. La validation crée une
   clôture CCI-AAAA-NNNN (numéro unique) et passe les encaissements « Reçu en caisse » (le résultat de la
   relance du recouvrement est mis à jour).
   Données : X.cci = {seq, list:[{n, date, h, type:'Livraison'|'Recouvrement', ref, lib, enc, lignes:[{src, id, piece, cl, enc, mode, reg, mt}],
             modes:[{mode, decl, remis}], decl, remis, ecart, motif, u}], sel (clé du groupe), voir, remis, excl, motif}
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window; if(!X.enc) return;
const R = '/reglements/caisse-itinerante';
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const qs = s => "'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const ST_ = W.ENC_ST || {LET:'Encaissé et lettré', RECU:'Reçu en caisse'};
X.encRec = X.encRec || [];
const C = X.cci = X.cci || {seq:0, list:[], sel:'', voir:'', remis:{}, excl:{}, motif:''};
const numero = () => 'CCI-2026-'+String(++C.seq).padStart(4,'0');

/* ── Rattachement : vague du BL (WMS) ou tournée ; plan de recouvrement de la facture ── */
function vagueDe(liv){ const l=(X.liv||[]).find(x=>x.n===liv); if(!l||!l.tour) return null;
  const T=(X.tour||[]).find(t=>t.id===l.tour)||{}, w=((X.w&&X.w.vg)||[]).find(v=>(v.livs||[]).includes(l.n));
  const id=T.vague||l.vague||(w&&w.id)||l.tour, veh=(X.veh||[]).find(v=>v.im===T.veh);
  return {id:id, lib:(id===l.tour?'Tournée ':'Vague ')+id+(id!==l.tour?' · '+l.tour:'')+' · '+(T.date||'')+(T.veh?' · '+T.veh:''), veh:T.veh||'', ch:veh?veh.ch:''}; }
const planDe = (fa, plan) => { const L=(X.rp&&X.rp.list)||[]; return L.find(P=>P.n===plan) || L.find(P=>P.st===1&&P.fa.includes(fa)) || L.find(P=>P.fa.includes(fa)) || null; };

/* Sommes encaissées et lettrées, non remises en caisse : une ligne par encaissement, avec son groupe */
const enAttente = () => X.enc.filter(e=>e.st===ST_.LET && (+e.enc||0)>0).map(e=>{ const v=vagueDe(e.liv);
    return {src:'Livraison', id:e.id, piece:e.fa||e.liv, cl:e.cl, enc:e.lv||'—', mode:e.mode||'Espèces', reg:e.reg||'', mt:+e.enc, h:e.h||'',
      g:'V|'+(v?v.id:'—'), glib:v?v.lib:'Hors vague · encaissements sans BL planifié'}; })
  .concat(X.encRec.filter(e=>e.st===ST_.LET && (+e.enc||0)>0).map(e=>{ const P=planDe(e.fa, e.plan);
    return {src:'Recouvrement', id:e.id, piece:e.fa, cl:e.cl, enc:e.rv||'—', mode:e.mode||'Espèces', reg:e.reg||'', mt:+e.enc, h:e.h||'',
      g:'P|'+(P?P.n:'—'), glib:P?'Plan '+P.n+' · '+P.rv+' · '+P.deb+' → '+P.fin:'Hors plan de recouvrement'}; }));
const groupes = src => { const m={}; enAttente().filter(l=>!src||l.src===src).forEach(l=>{ const x=m[l.g]=m[l.g]||{k:l.g, src:l.src, lib:l.glib, L:[], tot:0}; x.L.push(l); x.tot+=l.mt; });
  return Object.values(m).sort((a,b)=>a.lib.localeCompare(b.lib)); };
const parMode = L => { const m={}; L.forEach(l=>{ m[l.mode]=(m[l.mode]||0)+l.mt; }); return Object.keys(m).map(k=>({mode:k, decl:m[k]})); };
const encaisseursDe = L => [...new Set(L.map(l=>l.enc))].join(', ');

/* Clôture de démonstration : vague déjà reçue en caisse */
if(!C.list.length){ const e=X.enc.find(x=>x.id==='ENC-0111'&&x.st===ST_.RECU), v=e&&vagueDe(e.liv);
  if(e){ const L=[{src:'Livraison', id:e.id, piece:e.fa||e.liv, cl:e.cl, enc:e.lv, mode:e.mode||'Espèces', reg:e.reg||'', mt:+e.enc}]; e.cci='CCI-2026-0001'; C.seq=1;
    C.list.push({n:'CCI-2026-0001', date:'13/08/2026', h:'13/08 18:10', type:'Livraison', ref:v?v.id:'—', lib:v?v.lib:'Hors vague', enc:e.lv, lignes:L,
      modes:[{mode:L[0].mode, decl:L[0].mt, remis:L[0].mt}], decl:L[0].mt, remis:L[0].mt, ecart:0, motif:'', u:'T. Randria'}); } }

/* ── Actions ── */
W.cciOuvrir = k => { C.sel=k; C.voir=''; C.remis={}; C.excl={}; C.motif=''; render(); window.scrollTo(0,0); };
W.cciVoir = n => { C.voir=n; C.sel=''; render(); window.scrollTo(0,0); };
W.cciFermer = () => { C.sel=''; C.voir=''; render(); };
W.cciExcl = (id,v) => { if(v) delete C.excl[id]; else C.excl[id]=true; C.remis={}; render(); };
W.cciRemis = (mode,v) => { const x=xnum(v); if(isNaN(x)||x<0) return toast('Montant invalide','Saisissez un montant supérieur ou égal à 0','err'); C.remis[mode]=Math.round(x); render(); };
W.cciMotif = v => { C.motif=v; };
const groupeSel = () => groupes().find(g=>g.k===C.sel);
const selection = () => { const g=groupeSel(); return g ? g.L.filter(l=>!C.excl[l.id]) : []; };
const modesSel = () => parMode(selection()).map(p=>({mode:p.mode, decl:p.decl, remis:C.remis[p.mode]!=null?C.remis[p.mode]:p.decl}));
W.cciValider = () => { const g=groupeSel(), L=selection(); if(!g||!L.length) return toast('Aucun encaissement','Cochez au moins un encaissement à recevoir en caisse','err');
  const M=modesSel(), decl=M.reduce((s,m)=>s+m.decl,0), remis=M.reduce((s,m)=>s+m.remis,0), ecart=remis-decl, motif=(C.motif||'').trim();
  if(ecart && !motif) return toast('Motif obligatoire','Écart de '+(ecart>0?'+':'')+F(ecart)+' Ar entre la somme remise et la somme déclarée : précisez le motif','err');
  const n=numero();
  L.forEach(l=>{ if(l.src==='Livraison'){ const e=X.enc.find(x=>x.id===l.id); if(e){ e.st=ST_.RECU; e.cci=n; } }
    else { const e=X.encRec.find(x=>x.id===l.id); if(e){ e.st=ST_.RECU; e.cci=n; const r=(X.rec||[]).find(x=>x.fa===e.fa); if(r&&r.res) r.res=r.res.replace('· à remettre en caisse','· reçu en caisse ('+n+')'); } } });
  C.list.unshift({n:n, date:aujourdhui, h:heureNow(), type:g.src, ref:g.k.slice(2), lib:g.lib, enc:encaisseursDe(L), lignes:L.map(l=>({src:l.src, id:l.id, piece:l.piece, cl:l.cl, enc:l.enc, mode:l.mode, reg:l.reg, mt:l.mt})),
    modes:M, decl:decl, remis:remis, ecart:ecart, motif:ecart?motif:'', u:user()});
  if(ecart) DB.alertes.unshift({l:3, t:'Caisse itinérante : écart à la clôture', m:n+' · '+g.lib+' · '+(ecart>0?'+':'')+F(ecart)+' Ar · '+motif, a:'à l\'instant', r:R, u:1});
  C.sel=''; C.voir=n; render();
  toast('Réception en caisse validée', n+' · '+g.lib+' · '+L.length+' encaissement(s) · remis '+F(remis)+' Ar'+(ecart?' · écart '+(ecart>0?'+':'')+F(ecart)+' Ar':''), ecart?'warn':'ok'); };

/* ── Écrans ── */
const lignesTable = (L, coch) => xtable((coch?['']:[]).concat(['Pièce','Client','Encaisseur','Règlement','Mode','>Montant déclaré']).concat(coch?['Saisi le']:[]),
  L.map(l=>(coch?['<input type="checkbox"'+(C.excl[l.id]?'':' checked')+' onchange="cciExcl('+qs(l.id)+',this.checked)">']:[])
    .concat(['<span class="mono">'+esc(l.piece||'—')+'</span><div class="mini">'+esc(l.id)+'</div>', esc(l.cl), esc(l.enc||'—'), l.reg?'<span class="mono">'+esc(l.reg)+'</span>':'—',
      esc(l.mode), '<b>'+F(l.mt)+'</b>']).concat(coch?[esc(l.h||'')]:[])));
function ficheCloture(){ const g=groupeSel(); if(!g){ C.sel=''; return liste(); }
  const L=selection(), M=modesSel(), decl=M.reduce((s,m)=>s+m.decl,0), remis=M.reduce((s,m)=>s+m.remis,0), ec=remis-decl;
  return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+xbtn('← Vagues et plans','cciFermer()','s')+xbtn('Valider la réception en caisse','cciValider()','p')+'</div>'
    +xnote('<b>'+(g.src==='Livraison'?'Encaissement à la livraison':'Encaissement du recouvrement')+'</b> · '+esc(g.lib)+'. Comptez la somme remise pour chaque mode de règlement ; un écart exige un motif, tracé dans la clôture et signalé en alerte.','i')
    +xgrid(xkpi('Encaissements',L.length+' / '+g.L.length,'',esc(encaisseursDe(g.L)))+xkpi('Déclaré',F(decl),'Ar','encaissé et lettré')+xkpi('Remis',F(remis),'Ar','compté en caisse')
      +xkpi('Écart',(ec>0?'+':'')+F(ec),'Ar',ec?'motif obligatoire':'aucun écart'))
    +'<div style="height:14px"></div>'+xgrid(xcard((g.src==='Livraison'?'Encaissements de la ':'Encaissements du ')+esc(g.lib), lignesTable(g.L, true), 'c12'))
    +'<div style="height:14px"></div>'+xgrid(xcard('Comptage par mode de règlement',
      xtable(['Mode','>Déclaré','>Remis en caisse','>Écart'], M.map(m=>{ const e=m.remis-m.decl;
        return [esc(m.mode), F(m.decl), '<input class="num" style="width:130px" value="'+m.remis+'" onchange="cciRemis('+qs(m.mode)+',this.value)">', e?'<b style="color:var(--danger)">'+(e>0?'+':'')+F(e)+'</b>':'—']; }),
        '<span>Total déclaré <b>'+F(decl)+' Ar</b></span><span>Total remis <b>'+F(remis)+' Ar</b></span>')
      +'<div class="f" style="margin-top:12px"><label>Motif de l\'écart'+(ec?' <span class="req">*</span>':'')+'</label><input value="'+esc(C.motif)+'" placeholder="Billet manquant, erreur de rendu, paiement non remis…" onchange="cciMotif(this.value)"></div>', 'c12')); }
function ficheVoir(){ const P=C.list.find(x=>x.n===C.voir); if(!P){ C.voir=''; return liste(); }
  return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+xbtn('← Clôtures','cciFermer()','s')+xbtn('Imprimer le bordereau',"toast('Bordereau de remise','"+P.n+" · fichier PDF généré')",'s')+'</div>'
    +xgrid(xcard('Clôture caisse itinérante · <span class="mono">'+esc(P.n)+'</span> '+xb('Validée','o')+' '+xb(P.type||'Livraison', P.type==='Recouvrement'?'w':'i'),
      '<div class="frow fr4"><div class="f"><label>'+(P.type==='Recouvrement'?'Plan de recouvrement':'Vague')+'</label><input readonly value="'+esc(P.lib||P.ref||'')+'"></div><div class="f"><label>Date</label><input readonly value="'+esc(P.h||P.date)+'"></div>'
      +'<div class="f"><label>Encaisseur(s)</label><input readonly value="'+esc(P.enc)+'"></div><div class="f"><label>Validée par</label><input readonly value="'+esc(P.u)+'"></div></div>'
      +(P.ecart?'<div class="mini" style="margin-top:8px;color:var(--danger)">Écart '+(P.ecart>0?'+':'')+F(P.ecart)+' Ar · '+esc(P.motif)+'</div>':''),'c12'))
    +'<div style="height:14px"></div>'+xgrid(xkpi('Encaissements',P.lignes.length,'','reçus en caisse')+xkpi('Déclaré',F(P.decl),'Ar','')+xkpi('Remis',F(P.remis),'Ar','')+xkpi('Écart',(P.ecart>0?'+':'')+F(P.ecart),'Ar',''))
    +'<div style="height:14px"></div>'+xgrid(xcard('Encaissements reçus', lignesTable(P.lignes, false), 'c12'))
    +'<div style="height:14px"></div>'+xgrid(xcard('Comptage par mode', xtable(['Mode','>Déclaré','>Remis','>Écart'], P.modes.map(m=>[esc(m.mode), F(m.decl), F(m.remis), m.remis-m.decl?'<b style="color:var(--danger)">'+F(m.remis-m.decl)+'</b>':'—'])), 'c12')); }
const tableGroupes = (G, lib) => G.length ? xtable([lib,'Encaisseur(s)','>Encaissements','Modes','>Montant à remettre',''], G.map(g=>['<b>'+esc(g.lib)+'</b>', esc(encaisseursDe(g.L)), g.L.length,
    parMode(g.L).map(p=>esc(p.mode)+' '+F(p.decl)).join(' · '), '<b>'+F(g.tot)+'</b>', xbtn('Clôturer','cciOuvrir('+qs(g.k)+')','p',1)]), '<span>Total <b>'+F(G.reduce((s,g)=>s+g.tot,0))+' Ar</b></span>')
  : xnote('Aucune somme à remettre en caisse.','o');
function liste(){ const t=xt('cci'), GL=groupes('Livraison'), GR=groupes('Recouvrement'), saisi=X.enc.filter(e=>e.st==='Saisi').length;
  const tot=L=>L.reduce((s,g)=>s+g.tot,0);
  return xtabs('cci',['Livraison · par vague ('+GL.length+')','Recouvrement · par plan ('+GR.length+')','Clôtures validées ('+C.list.length+')'])+'<div style="height:14px"></div>'
    +(t===2
      /* Tableau compact (8 colonnes) : date sous le n°, type au-dessus de la vague / du plan, déclaré et écart sous le remis */
      ? (C.list.length?'<div class="rg-tab">'+xtable(['N°','Vague / plan','Encaisseur(s)','>Encaissements','>Remis','Validée par',''], C.list.map(P=>['<a href="javascript:void 0" onclick="cciVoir('+qs(P.n)+')"><b class="mono">'+P.n+'</b></a><div class="mini">'+esc(P.h||P.date)+'</div>',
          xb(P.type||'Livraison', P.type==='Recouvrement'?'w':'i')+'<div class="mini">'+esc(P.lib||P.ref||'')+'</div>', esc(P.enc), P.lignes.length,
          '<b>'+F(P.remis)+'</b><div class="mini">déclaré '+F(P.decl)+'</div>'+(P.ecart?'<div class="mini" style="color:var(--danger);font-weight:600">écart '+(P.ecart>0?'+':'')+F(P.ecart)+'</div>':''),
          esc(P.u), xbtn('Consulter','cciVoir('+qs(P.n)+')','s',1)]),'<span>'+C.list.length+' clôture(s)</span>')+'</div>':xnote('Aucune clôture validée.','i'))
      : xgrid(xkpi('À remettre en caisse',F(tot(GL)+tot(GR)),'Ar',enAttente().length+' encaissement(s) encaissé(s) et lettré(s)')+xkpi('Livraison',F(tot(GL)),'Ar',GL.length+' vague(s)')
          +xkpi('Recouvrement',F(tot(GR)),'Ar',GR.length+' plan(s)')+xkpi('À encaisser',saisi,'','encaissement(s) livreur « Saisi »'))
        +'<div style="height:14px"></div>'
        +(t===1
          ? xnote('Sélectionnez le <b>plan de recouvrement</b> : la clôture reçoit en caisse les sommes encaissées et lettrées sur les factures du plan.','i')+tableGroupes(GR,'Plan de recouvrement')
          : xnote('Sélectionnez la <b>vague</b> de livraison : la clôture reçoit en caisse les sommes encaissées et lettrées sur les BL de la vague.','i')
            +(saisi?xnote(saisi+' encaissement(s) livreur encore « Saisi » : à encaisser par le règlement de la facture avant la clôture (<a href="#/logistique/encaissements">Encaissement livreur</a>).','w'):'')
            +tableGroupes(GL,'Vague'))); }

xscr(R,'Clôture caisse itinérante',['Règlements','Clôture caisse itinérante'],'REGLEMENT_GESTION',()=>
  C.voir ? ficheVoir() : C.sel ? ficheCloture() : liste(),
  {sub:'Réception en caisse par vague (encaissement à la livraison) ou par plan de recouvrement · comptage par mode, écart et motif'});
})();
