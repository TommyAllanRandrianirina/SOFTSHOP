/* ══════════════════════════════════════════════════════════════════
   HABILITATIONS — MODIFICATIONS SENSIBLES SOUMISES À VALIDATION
   Domaines protégés : tarifs et remises, prix de la fiche article, promotions (droit TARIF_GESTION),
   programme de fidélité et bons d'achat (droit FIDELITE_GESTION).
   • Profil habilité : modification directe, comme avant.
   • Autre profil : écran en CONSULTATION. « Proposer des modifications » ouvre une session de saisie ;
     à l'enregistrement, une fenêtre propose :
       1. la confirmation immédiate par une personne habilitée (identifiant + mot de passe) ;
       2. l'envoi pour validation : la modification est STOCKÉE, l'état réel est rétabli, une notification
          est envoyée ; elle ne s'applique qu'après validation par un profil habilité (Accueil › Validations).
     Quitter l'écran ou annuler abandonne la saisie (état réel rétabli).
   Données : X.hab = {sess:{dom, snap}, prixEdit, demandes:[{id, dom, lib, perm, par, role, date, resume[], etat, valideur, com, motif, nouveau | appliquer}]}
   Chargé après app.js (enveloppe render).
   ══════════════════════════════════════════════════════════════════ */
(function(){
  const W = window;
  const H = X.hab = X.hab || {sess:null, prixEdit:false, demandes:[], seq:0};

  /* ── Droits : nouveau droit FIDELITE_GESTION (gérant ; administrateur = tous) ── */
  if(Array.isArray(PERMS.GERANT) && PERMS.GERANT.indexOf('FIDELITE_GESTION')<0) PERMS.GERANT.push('FIDELITE_GESTION');
  const gCat = PERM_LIST.find(g=>g[0]==='CATALOGUE'); if(gCat && gCat[1].indexOf('FIDELITE_GESTION')<0) gCat[1].push('FIDELITE_GESTION');
  const lblOrig = W.PERM_LBL; W.PERM_LBL = p => p==='FIDELITE_GESTION' ? 'Modifier la fidélité client et les bons d\'achat' : lblOrig(p);

  /* ── Domaines protégés (état réel lu / rétabli en place : les modules gardent leurs références) ── */
  const clone = v => JSON.parse(JSON.stringify(v));
  const remplacer = (cible, src) => { if(Array.isArray(cible)){ cible.splice(0, cible.length, ...clone(src)); }
    else { Object.keys(cible).forEach(k=>delete cible[k]); Object.assign(cible, clone(src)); } };
  /* type de prix absent ≡ HT : évite des différences fictives quand la grille standard l'écrit sur tous les articles */
  const prixArts = () => DB.articles.map(a=>({r:a.r, pv:a.pv, pvType:a.pvType||'HT', pa:a.pa}));
  const setPrixArts = v => v.forEach(x=>{ const a=DB.articles.find(y=>y.r===x.r); if(a){ a.pv=x.pv; a.pvType=x.pvType; a.pa=x.pa; } });
  const DOMS = [
    {id:'tarifs', lib:'Tarifs et remises', routes:['/catalogue/tarifs'], perm:'TARIF_GESTION',
     get:()=>({tarCl:X.tarCl, tarGr:X.tarGr, remCl:X.remCl, remGr:X.remGr, hier:X.hier, grillesDef:X.grillesDef||null, arts:prixArts()}),
     set:v=>{ ['tarCl','tarGr','remCl','remGr','hier'].forEach(k=>remplacer(X[k], v[k])); if(v.grillesDef&&X.grillesDef) remplacer(X.grillesDef, v.grillesDef); setPrixArts(v.arts); X.trf=null; X.grilleForm=null; }},
    {id:'promos', lib:'Promotions', routes:['/catalogue/promotions'], perm:'TARIF_GESTION',
     get:()=>({p:CAT_PROMOS}), set:v=>remplacer(CAT_PROMOS, v.p)},
    {id:'fidelite', lib:'Programme de fidélité', routes:['/ventes/fidelite'], perm:'FIDELITE_GESTION',
     get:()=>({p:X.fid2}), set:v=>{ remplacer(X.fid2, v.p); X.fidF=null; }},
    {id:'bons', lib:'Bons d\'achat', routes:['/ventes/bons-achat'], perm:'FIDELITE_GESTION',
     get:()=>({b:X.bons}), set:v=>remplacer(X.bons, v.b)}
  ];
  const DPRIX = {id:'prix', lib:'Prix de l\'article', perm:'TARIF_GESTION'};
  /* Domaine dynamique « fournisseurs de l'article » : ajout, modification, suppression, fournisseur principal.
     La fiche de l'article est retenue à l'ouverture : la validation peut se faire plus tard depuis un autre écran. */
  H.dyn = H.dyn || {};
  const LIB_F = {lib:'fournisseur', id:'code', refArt:'réf. article fourn.', prix:'prix d\'achat', uniteAchatId:'unité d\'achat', uniteAchatAbr:'unité', enumId:'énuméré',
    qteAchat:'qté cond.', qteVente:'qté vente', delai:'délai (j)', principal:'principal'};
  function fournDom(ref){
    const id='fourn:'+ref;
    if(!H.dyn[id]){ const obj=artExtCourant();
      H.dyn[id]={id:id, lib:'Fournisseurs de l\'article '+ref, perm:'TARIF_GESTION', ref:ref,
        get:()=>({f:obj.fournisseurs||[]}), set:v=>{ obj.fournisseurs=clone(v.f); },
        actif:()=>key()==='/catalogue/articles' && typeof ART!=='undefined' && ART.mode!=='list' && ART.cur===ref && ART.tab==='logistique',
        chemin:(x, nv, av)=>x.replace(/^f : (\d+) → (\d+) élément\(s\)$/, 'Nombre de fournisseurs : $1 → $2')
          .replace(/^f\[(\d+)\]\.?(\w*)/, (m,i,k)=>{ const f=(nv.f[i]||av.f[i]||{}); return 'Fournisseur '+(f.lib||f.id||('n° '+(+i+1)))+(k?' · '+(LIB_F[k]||k):''); })
          .replace(/^(Fournisseur .*) : ajouté$/, (m,t)=>{ const f=nv.f.find(x=>t==='Fournisseur '+(x.lib||x.id))||{};
            return t+' : ajouté · prix d\'achat '+(f.prix!=null?F(f.prix)+' Ar':'—')+(f.uniteAchatAbr?' / '+f.uniteAchatAbr:'')+' · délai '+(f.delai!=null?f.delai+' j':'—')+(f.refArt?' · réf. '+f.refArt:''); })}; }
    return H.dyn[id]; }
  const domDe = id => DOMS.find(d=>d.id===id) || H.dyn[id] || (id==='prix'?DPRIX:null);
  const domRoute = k => DOMS.find(d=>d.routes.indexOf(k)>=0);
  /* Les écrans protégés restent consultables par les autres profils */
  ['/catalogue/tarifs','/catalogue/promotions'].forEach(r=>{ if(SCR[r]) SCR[r].perm='CATALOGUE_CONSULTATION'; });

  /* ── Comptes habilités (démonstration : mot de passe 1234) ── */
  const comptes = perm => Object.keys(ROLES).filter(r=>ROLES[r].u&&ROLES[r].u!=='—').filter(r=>PERMS[r]==='*'||(Array.isArray(PERMS[r])&&PERMS[r].indexOf(perm)>=0))
    .map(r=>({id:r==='ADMIN'?'admin':ROLES[r].u.toLowerCase().normalize('NFD').replace(/[^a-z]/g,''), nom:ROLES[r].u, role:ROLES[r].n}));
  const MDP = '1234';

  /* ── Différences lisibles entre deux états ── */
  const vide = v => v==null || v==='';
  function diff(a, b, p, out){ if(out.length>=40) return out;
    if(JSON.stringify(a)===JSON.stringify(b) || (vide(a)&&vide(b))) return out;   /* vide ≡ absent */
    if(vide(a) && b && typeof b==='object' && !Array.isArray(b)){ out.push(p+' : ajouté'); return out; }
    if(vide(b) && a && typeof a==='object' && !Array.isArray(a)){ out.push(p+' : retiré'); return out; }
    if(a && b && typeof a==='object' && typeof b==='object'){
      if(Array.isArray(a)&&Array.isArray(b)&&a.length!==b.length) out.push(p+' : '+a.length+' → '+b.length+' élément(s)');
      [...new Set(Object.keys(a).concat(Object.keys(b)))].forEach(k=>diff(a[k], b[k], p?(p+(Array.isArray(a)?'['+k+']':'.'+k)):k, out)); return out; }
    const f = v => v==null||v==='' ? '—' : typeof v==='object' ? (Array.isArray(v)?v.length+' élément(s)':'{…}') : typeof v==='number' ? FQ(v) : String(v);
    out.push(p+' : '+f(a)+' → '+f(b)); return out; }
  const LIB_T = {tarCl:'Tarif particulier client', tarGr:'Grille de quantités', remCl:'Remise client', remGr:'Remise par groupe', hier:'Ordre de priorité', grillesDef:'Grille tarifaire'};
  const libChemin = s => s.replace(/^arts\[(\d+)\]\.(\w+)/, (m,i,k)=>'Article '+(DB.articles[i]||{}).r+' · '+({pv:'prix de vente',pa:'prix d\'achat',pvType:'type de prix'}[k]||k))
    .replace(/^(tarCl|tarGr|remCl|remGr|grillesDef) : (\d+) → (\d+) élément\(s\)$/, (m,k,x,y)=>LIB_T[k]+' · nombre de lignes : '+x+' → '+y)
    .replace(/^(tarCl|tarGr|remCl|remGr|hier|grillesDef)(?:\[(\d+)\])?\.?/, (m,k,i)=>LIB_T[k]+(i!=null?' n° '+(+i+1):'')+(m.endsWith('.')?' · ':''))
    .replace(/^p\[(\d+)\]/, (m,i)=>'Élément '+(+i+1)).replace(/^b\[(\d+)\]/, (m,i)=>'Bon '+(+i+1)).replace(/^p\./,'');

  /* ── Application différée sans écraser les changements intervenus depuis la demande ──
     Fusion à trois états (avant la demande → proposé, appliquée sur l'état actuel) :
     objets clé par clé, listes élément par élément (retraits, remplacements, ajouts),
     valeurs simples seulement si elles n'ont pas changé entre-temps. Conflit → rien n'est appliqué. */
  const eq = (x, y) => JSON.stringify(x)===JSON.stringify(y) || (vide(x)&&vide(y));
  function fusion(base, nv, cur){
    if(eq(base, nv)) return {v:cur};
    if(eq(cur, base) || eq(cur, nv)) return {v:clone(nv)};
    if(Array.isArray(base) && Array.isArray(nv) && Array.isArray(cur)){
      const res=clone(cur), ret=base.filter(x=>!nv.some(y=>eq(x,y))), ajt=nv.filter(y=>!base.some(x=>eq(x,y)));
      const pos=[]; for(const x of ret){ const i=res.findIndex(y=>eq(x,y)); if(i<0) return {conflit:1}; pos.push(i); res[i]=undefined; }
      ajt.forEach((y,k)=>{ if(k<pos.length) res[pos[k]]=clone(y); else res.push(clone(y)); });
      return {v:res.filter(x=>x!==undefined)}; }
    if(base && nv && cur && typeof base==='object' && typeof nv==='object' && typeof cur==='object' && !Array.isArray(base) && !Array.isArray(cur)){
      const res=clone(cur);
      for(const k of new Set(Object.keys(base).concat(Object.keys(nv)))){ const r=fusion(base[k], nv[k], cur[k]); if(r.conflit) return r;
        if(r.v===undefined) delete res[k]; else res[k]=r.v; }
      return {v:res}; }
    return {conflit:1}; }

  /* ── Session de saisie (profil non habilité) ── */
  W.habProposer = id => { const d=domDe(id); H.sess={dom:id, snap:clone(d.get())}; render(); toast('Saisie de propositions', d.lib+' · vos modifications seront soumises à validation à l\'enregistrement','ok'); };
  const annulerSess = msg => { if(!H.sess) return; const d=domDe(H.sess.dom); d.set(H.sess.snap); H.sess=null; if(msg) toast('Modifications abandonnées', d.lib+' · état réel rétabli','warn'); };
  W.habAnnuler = () => { annulerSess(true); H.pending=null; closeModal(); render(); };
  W.habEnregistrer = () => { const s=H.sess; if(!s) return; const d=domDe(s.dom), nouveau=clone(d.get()), L=diff(s.snap, nouveau, '', []);
    if(!L.length) return toast('Aucune modification', 'Rien à enregistrer pour '+d.lib,'warn');
    H.pending = {dom:d.id, lib:d.lib, perm:d.perm, resume:L.map(x=>d.chemin?d.chemin(x, nouveau, s.snap):libChemin(x)), nouveau:nouveau, avant:clone(s.snap)};
    modal('hab-valider'); };

  /* ── Fenêtre : confirmation habilitée ou envoi pour validation ── */
  xmodal('hab-valider', () => { const p=H.pending, C=comptes(p.perm);
    return {s:'l', t:'Modification soumise à habilitation · '+p.lib, b:
      xnote('Votre profil (<b>'+esc(ROLES[S.role].n)+'</b>) ne peut pas appliquer seul cette modification : droit « '+esc(PERM_LBL(p.perm))+' » requis.','w')
      +'<div class="ch"><h3>Modifications ('+p.resume.length+')</h3></div><div style="max-height:150px;overflow:auto;font-size:12.5px;border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin-bottom:12px">'
        +p.resume.slice(0,40).map(x=>'<div class="mono" style="padding:2px 0">'+esc(x)+'</div>').join('')+'</div>'
      +'<div class="frow fr2" style="align-items:start">'
        +'<div class="card" style="padding:14px"><h3 style="margin:0 0 6px">1. Confirmer maintenant</h3><div class="mini" style="margin-bottom:8px">Une personne habilitée saisit son identifiant et son mot de passe : la modification s\'applique immédiatement.</div>'
          +'<div class="f"><label>Identifiant <span class="req">*</span></label><input id="hab-id" list="hab-ids" autocomplete="off" placeholder="'+esc((C[0]||{}).id||'')+'"><datalist id="hab-ids">'+C.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.nom+' · '+c.role)+'</option>').join('')+'</datalist></div>'
          +'<div class="f"><label>Mot de passe <span class="req">*</span></label><input id="hab-mdp" type="password" autocomplete="new-password" onkeydown="if(event.key===\'Enter\')habConfirmer()"></div>'
          +'<div class="mini" style="color:var(--ink-3)">Démonstration : '+C.map(c=>'<span class="mono">'+esc(c.id)+'</span>').join(', ')+' · mot de passe <span class="mono">'+MDP+'</span></div>'
          +'<div style="margin-top:10px">'+xbtn('Confirmer et appliquer','habConfirmer()','p')+'</div></div>'
        +'<div class="card" style="padding:14px"><h3 style="margin:0 0 6px">2. Envoyer pour validation</h3><div class="mini" style="margin-bottom:8px">La modification est enregistrée en attente et <b>ne s\'applique pas</b> : les profils habilités ('+esc([...new Set(C.map(c=>c.role))].join(', '))+') sont notifiés et la valident ou la refusent.</div>'
          +'<div class="f"><label>Commentaire</label><textarea id="hab-com" rows="3" placeholder="Motif de la modification"></textarea></div>'
          +'<div style="margin-top:10px">'+xbtn('Envoyer pour validation','habEnvoyer()','p')+'</div></div>'
      +'</div>',
      f:'<button class="b b-s" onclick="closeModal()">Continuer la saisie</button><div class="sp"><button class="b b-s" onclick="habAnnuler()">Abandonner les modifications</button></div>'}; });
  const fin = () => { H.pending=null; H.sess=null; H.prixEdit=false; closeModal(); render(); };
  function trace(p, etat, par, com){ const d={id:'VAL-'+String(++H.seq).padStart(4,'0'), dom:p.dom, lib:p.lib, perm:p.perm, par:ROLES[S.role].u, role:ROLES[S.role].n,
      date:DATE_SYS.fr+' '+new Date().toTimeString().slice(0,5), resume:p.resume, etat:etat, valideur:par||'', com:com||'', motif:'', nouveau:p.nouveau, avant:p.avant, appliquer:p.appliquer, verif:p.verif};
    H.demandes.unshift(d); return d; }
  W.habConfirmer = () => { const p=H.pending, id=String((document.getElementById('hab-id')||{}).value||'').trim().toLowerCase(), mdp=(document.getElementById('hab-mdp')||{}).value||'';
    const c=comptes(p.perm).find(x=>x.id===id);
    if(!c) return toast('Identifiant non habilité', (id||'(vide)')+' n\'a pas le droit « '+PERM_LBL(p.perm)+' »','err');
    if(mdp!==MDP) return toast('Mot de passe incorrect','Confirmation refusée','err');
    if(p.appliquer) p.appliquer(); else domDe(p.dom).set(p.nouveau);
    trace(p, 'Confirmée', c.nom+' (confirmation sur place)');
    fin(); toast('Modification appliquée', p.lib+' · confirmée par '+c.nom,'ok'); };
  W.habEnvoyer = () => { const p=H.pending, com=String((document.getElementById('hab-com')||{}).value||'').trim();
    const dmd = trace(p, 'En attente', '', com);
    if(H.sess) domDe(H.sess.dom).set(H.sess.snap);   /* l'état réel est rétabli : rien ne s'applique avant validation */
    if(p.dom==='prix') W.ART_PV_CUR=null;            /* fiche article : le brouillon de prix est abandonné */
    DB.alertes.unshift({l:2, t:'Validation requise : '+p.lib, m:dmd.id+' · '+ROLES[S.role].u+' · '+p.resume.length+' modification(s) · profils habilités', a:'à l\'instant', r:'/accueil/validations', u:1});
    fin(); toast('Envoyé pour validation', dmd.id+' · '+p.lib+' · non appliqué tant qu\'un profil habilité ne l\'a pas validé','ok'); };

  /* ── Accueil › Validations : traitement par un profil habilité ── */
  { const a=NAV.find(n=>n.id==='accueil'); if(a && !a.sub.some(s=>s[1]==='/accueil/validations')) a.sub.push(['Validations des modifications','/accueil/validations']); }
  W.habValider = id => { const d=H.demandes.find(x=>x.id===id); if(!can(d.perm)) return toast('Non habilité','Droit « '+PERM_LBL(d.perm)+' » requis','err');
    if(H.sess && H.sess.dom===d.dom) annulerSess(false);
    const conflit = () => toast('Validation impossible : données modifiées depuis la demande', d.id+' · les valeurs d\'origine ont changé entre-temps ; rien n\'a été appliqué. Refusez la demande et faites-la ressaisir.','err');
    if(d.appliquer){ const e=d.verif&&d.verif(); if(e) return conflit(); d.appliquer(); }
    else { const dm=domDe(d.dom);
      if(d.avant){ const r=fusion(d.avant, d.nouveau, clone(dm.get())); if(r.conflit) return conflit(); dm.set(r.v); }
      else dm.set(d.nouveau); }
    d.etat='Validée'; d.valideur=ROLES[S.role].u; render(); toast('Modification validée et appliquée', d.id+' · '+d.lib,'ok'); };
  xmodal('hab-refus', id => ({s:'s', t:'Refuser '+id, b:'<div class="f"><label>Motif du refus <span class="req">*</span></label><textarea id="hab-motif" rows="3"></textarea></div>',
    f:xpied(1,'habRefuser(\''+id+'\')','Refuser')}));
  W.habRefuser = id => { const d=H.demandes.find(x=>x.id===id), m=String((document.getElementById('hab-motif')||{}).value||'').trim();
    if(!m) return toast('Motif obligatoire','Indiquez la raison du refus','err');
    d.etat='Refusée'; d.motif=m; d.valideur=ROLES[S.role].u; closeModal(); render(); toast('Modification refusée', d.id+' · rien n\'a été appliqué','warn'); };
  W.habRetirer = id => { const d=H.demandes.find(x=>x.id===id); d.etat='Retirée'; render(); toast('Demande retirée', d.id,'ok'); };
  xmodal('hab-detail', id => { const d=H.demandes.find(x=>x.id===id);
    return {s:'m', t:d.id+' · '+d.lib, b:'<div class="mini" style="margin-bottom:8px">Demandée par <b>'+esc(d.par)+'</b> ('+esc(d.role)+') le '+esc(d.date)+(d.com?' · « '+esc(d.com)+' »':'')+'</div>'
      +'<div style="max-height:320px;overflow:auto;font-size:12.5px;border:1px solid var(--line);border-radius:8px;padding:8px 12px">'+d.resume.map(x=>'<div class="mono" style="padding:2px 0">'+esc(x)+'</div>').join('')+'</div>',
      f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; });
  const badge = e => xb(e, {'En attente':'w','Validée':'o','Confirmée':'o','Refusée':'d','Retirée':'n'}[e]||'n');
  xscr('/accueil/validations','Validations des modifications',['Accueil','Validations'],null,()=>{
    const L=H.demandes, att=L.filter(d=>d.etat==='En attente');
    return xnote('Les modifications de <b>prix, tarifs, promotions, fidélité et bons d\'achat</b> faites par un profil non habilité ne s\'appliquent qu\'après validation ici, ou après confirmation immédiate par une personne habilitée.','i')
      +xgrid(xkpi('En attente',att.length,'',att.filter(d=>can(d.perm)).length+' à valider par vous')+xkpi('Validées',L.filter(d=>d.etat==='Validée'||d.etat==='Confirmée').length,'','')+xkpi('Refusées',L.filter(d=>d.etat==='Refusée').length,'','')
      +xcard('Demandes de modification',xtable(['N°','Domaine','Demandé par','Date','Modifications','État','Traité par',''],L.map(d=>[
        '<a href="javascript:void(0)" onclick="modal(\'hab-detail\',\''+d.id+'\')"><b class="mono">'+d.id+'</b></a>',esc(d.lib),esc(d.par)+'<br><span class="mini">'+esc(d.role)+'</span>',esc(d.date),
        '<span class="mini">'+esc(d.resume.slice(0,2).join(' · '))+(d.resume.length>2?' · +'+(d.resume.length-2):'')+'</span>',badge(d.etat)+(d.motif?'<br><span class="mini">'+esc(d.motif)+'</span>':''),esc(d.valideur||'—'),
        d.etat!=='En attente' ? '' : can(d.perm) ? xbtn('Valider',"habValider('"+d.id+"')",'p',1)+' '+xbtn('Refuser',"modal('hab-refus','"+d.id+"')",'s',1)
          : (d.par===ROLES[S.role].u ? xbtn('Retirer',"habRetirer('"+d.id+"')",'s',1) : '<span class="mini">profil habilité requis</span>')]),
        '<span>'+L.length+' demande(s)</span>'),'c12'));
  },{sub:'Demandes de modification de prix, tarifs, promotions, fidélité et bons d\'achat'});

  /* ── Fiche article : bloc Prix (brouillon ART_PV_CUR, appliqué à l'enregistrement de la fiche) ── */
  const artOrig = W.artEnregistrer;
  W.artEnregistrer = function(isNew){
    const P=W.ART_PV_CUR, a=P&&!isNew&&DB.articles.find(x=>x.r===P.r);
    if(ART.mode!=='view' && artIdRefus(isNew)) return;   /* désignation, catégorie, unité, référence */
    /* nouvel article : son prix de vente et d'achat est soumis à validation */
    if(isNew && !can('TARIF_GESTION') && P && P.val>0){ const self=this, v={type:P.type, val:P.val, pa:P.pa, paType:P.paType, paTTC:P.paTTC}, id=W.ART_ID_CUR, fiche=W.ART_EXT_CUR;
      H.pending = {dom:'prix', lib:'Prix du nouvel article', perm:'TARIF_GESTION',
        resume:['Nouvel article · prix de vente : '+F(v.val)+' '+v.type].concat(v.pa>0?['Nouvel article · prix d\'achat : '+F(v.pa)]:[]),
        appliquer:()=>{ const s=W.ART_PV_CUR; W.ART_PV_CUR=Object.assign({}, s||{}, v); W.ART_ID_CUR=id; W.ART_EXT_CUR=fiche; artOrig.call(self, true); }};
      return modal('hab-valider'); }
    if(!a || can('TARIF_GESTION') || !(P.val>0)) return artOrig.apply(this, arguments);
    const s0 = typeof artPrixSaisi==='function' ? artPrixSaisi(a) : {type:a.pvType||'HT', val:a.pv};
    const pa0 = a.pa!==undefined ? (a.pa||0) : (a.cmup||0), paTTC0=+a.paTTC||0, resume=[];
    if(P.val!==s0.val || P.type!==s0.type) resume.push('Article '+a.r+' · prix de vente : '+F(s0.val)+' '+s0.type+' → '+F(P.val)+' '+P.type);
    if((P.pa||0)!==pa0) resume.push('Article '+a.r+' · prix d\'achat : '+F(pa0)+' → '+F(P.pa||0));
    if((P.paType||'HT')!==(a.paType||'HT')) resume.push('Article '+a.r+' · type du prix d\'achat : '+(a.paType||'HT')+' → '+(P.paType||'HT'));
    if((P.paTTC||0)!==paTTC0) resume.push("Article "+a.r+" · dernier prix d'achat TTC : "+F(paTTC0)+" → "+F(P.paTTC||0));
    if(!resume.length) return artOrig.apply(this, arguments);
    const v={type:P.type, val:P.val, pa:P.pa, paType:P.paType, paTTC:P.paTTC}, r=a.r;
    /* ce qui n'est pas un prix (photo, publication portail) s'enregistre tout de suite, sans validation */
    const ph=(typeof artImgEnregistrer==='function'?artImgEnregistrer(r):'')+(typeof artPubEnregistrer==='function'?artPubEnregistrer(r):'')+artIdEnregistrer(r);
    if(ph) toast('Enregistré', 'Fiche '+r+ph+' · le prix reste soumis à validation','ok');
    const orig={pv:a.pv, pvType:a.pvType||'HT', pa:a.pa||null, paType:a.paType||'HT', paTTC:a.paTTC||null};
    H.pending = {dom:'prix', lib:'Prix de l\'article '+r, perm:'TARIF_GESTION', resume:resume,
      verif:()=>{ const x=DB.articles.find(y=>y.r===r); return !x || x.pv!==orig.pv || (x.pvType||'HT')!==orig.pvType || (x.pa||null)!==orig.pa
        || (x.paType||'HT')!==orig.paType || (x.paTTC||null)!==orig.paTTC; },
      appliquer:()=>{ const x=DB.articles.find(y=>y.r===r); if(!x) return; x.pa=v.pa>0?v.pa:null; x.paType=v.paType||'HT'; x.paTTC=v.paTTC>0?v.paTTC:null; artSetPrix(x, v.type, v.val); W.ART_PV_CUR=null; }};
    modal('hab-valider');
  };

  /* Fiche article › Fournisseur article : le prix d'achat fournisseur suit la même règle.
     Les autres informations du rattachement (référence, unité, délai) s'enregistrent normalement ;
     un prix modifié est remis à sa valeur et soumis à confirmation ou validation. */
  const fournOrig = W.artFournAdd;
  W.artFournAdd = function(){
    if(can('TARIF_GESTION') || typeof artExtCourant!=='function' || W.habFournEdit()) return fournOrig.apply(this, arguments);
    const ext=artExtCourant(), avant=clone(ext.fournisseurs||[]), art=(ART&&ART.cur)||'';
    /* le message « prix mis à jour » d'origine n'est affiché que si aucun prix n'est en jeu */
    const t0=W.toast, msgs=[]; W.toast=function(){ msgs.push(arguments); };
    try{ fournOrig.apply(this, arguments); } finally { W.toast=t0; }
    const apres_=ext.fournisseurs||[], chg=[];
    apres_.forEach(l=>{ const o=avant.find(x=>x.id===l.id); const p0=o?o.prix:null;
      if((p0||null)!==(l.prix||null)){ chg.push({id:l.id, lib:l.lib, de:p0, vers:l.prix}); l.prix=p0; } });
    if(!chg.length){ msgs.forEach(m=>t0.apply(W, m)); return; }
    render();
    H.pending = {dom:'prix', lib:'Tarification fournisseur '+art, perm:'TARIF_GESTION',
      resume:chg.map(c=>'Article '+art+' · prix d\'achat '+c.lib+' : '+(c.de!=null?F(c.de):'—')+' → '+(c.vers!=null?F(c.vers):'—')),
      verif:()=>chg.some(c=>{ const l=(ext.fournisseurs||[]).find(x=>x.id===c.id); return !l || (l.prix||null)!==(c.de||null); }),
      appliquer:()=>{ chg.forEach(c=>{ const l=(ext.fournisseurs||[]).find(x=>x.id===c.id); if(l) l.prix=c.vers; }); }};
    modal('hab-valider');
  };

  /* Bascule consultation / proposition des prix de la fiche ; la fenêtre fournisseur ouverte est rechargée
     (ses champs sont remplis après l'affichage) */
  W.habFournEdit = () => !!(H.sess && typeof ART!=='undefined' && H.sess.dom==='fourn:'+ART.cur);
  W.habFournProposer = () => { const d=fournDom(ART.cur); H.sess={dom:d.id, snap:clone(d.get())}; render();
    toast('Saisie de propositions', d.lib+' · ajout, modification et suppression soumis à validation à l\'enregistrement','ok'); };
  W.habPrixEdit = on => { H.prixEdit=!!on; if(!on) W.ART_PV_CUR=null;
    const fm = typeof ART_FOURN_MODAL!=='undefined' && ART_FOURN_MODAL.open ? ART_FOURN_MODAL.idx : null;
    render(); if(fm!==null) artFournOpenModal(fm); };

  /* ── Affichage : bandeau et verrouillage en consultation ── */
  const BANNIERE = 'hab-banner';
  function verrouiller(zone, sauf){ if(!zone) return;
    zone.querySelectorAll('input,select,textarea,button').forEach(el=>{ if(el.closest('.'+BANNIERE+',.tabsl,.filters'+(sauf?','+sauf:''))) return;
      if(el.tagName==='BUTTON' && /export|colonnes|imprimer|fermer/i.test(el.textContent)) return;
      el.disabled=true; el.title='Consultation : modification réservée aux profils habilités'; });
    zone.querySelectorAll('[onclick]').forEach(el=>{ if(el.closest('.'+BANNIERE+',.tabsl')||/^(A|BUTTON)$/.test(el.tagName)) return;
      if(/Toggle|Suppr|Del|Edit|Open|Actif|Set|Save/.test(el.getAttribute('onclick'))) el.style.pointerEvents='none'; }); }
  function apres(){
    const k=key(), pg=$('pg'); if(!pg) return;
    const enAtt = d => H.demandes.filter(x=>x.dom===d&&x.etat==='En attente').length;
    /* fiche article : bloc Prix */
    /* Fiche article : tous les prix (vente, achat, pack, tarification fournisseur), sur tous les onglets */
    if(k==='/catalogue/articles' && typeof ART!=='undefined' && ART.mode!=='list' && !can('TARIF_GESTION')){
      const n=enAtt('prix'), ban='<div class="'+BANNIERE+' note '+(H.prixEdit?'note-w':'note-i')+'" style="margin-bottom:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><div>'
          +(H.prixEdit?'<b>Proposition de prix</b> : les prix (vente, achat, pack, tarification fournisseur) sont modifiables ; à l\'enregistrement, une personne habilitée les confirme ou ils sont envoyés pour validation. '
                      :'<b>Prix en consultation</b> : prix de vente, d\'achat, du pack et tarification fournisseur réservés au droit « '+esc(PERM_LBL('TARIF_GESTION'))+' ». ')
          /* sans droit de gestion du catalogue, la fiche n'a pas de bouton « Enregistrer » : le bandeau le fournit */
          +(H.prixEdit?(can('CATALOGUE_GESTION')?'':xbtn('Soumettre la proposition','artEnregistrer(false)','p',1)+' ')+xbtn('Annuler','habPrixEdit(false)','s',1)
                      :xbtn('Proposer une modification de prix','habPrixEdit(true)','s',1))
          +(n?' <a href="#/accueil/validations">'+n+' demande(s) en attente</a>':'')+'</div></div>';
      const surF = ART.tab==='logistique', fEd = W.habFournEdit(), nF=enAtt('fourn:'+ART.cur);
      const banF = '<div class="'+BANNIERE+' note '+(fEd?'note-w':'note-i')+'" style="margin-bottom:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><div style="flex:1">'
          +(fEd ? '<b>Saisie de propositions · fournisseurs de l\'article</b> : ajoutez, modifiez ou retirez des fournisseurs ; rien n\'est appliqué avant la confirmation d\'une personne habilitée ou la validation.'
                : '<b>Fournisseurs en consultation</b> : ajout et modification des fournisseurs et de leur tarification réservés au droit « '+esc(PERM_LBL('TARIF_GESTION'))+' ».')
          +(nF?' <a href="#/accueil/validations">'+nF+' demande(s) en attente</a>':'')
          +'<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">'
          +(fEd ? xbtn('Enregistrer les modifications','habEnregistrer()','p',1)+xbtn('Annuler','habAnnuler()','s',1) : xbtn('Proposer des modifications','habFournProposer()','s',1))
          +'</div></div></div>';
      const onglets=pg.querySelector('button[onclick*="artTab(\'fiche\')"]');
      if(surF){ if(onglets && onglets.parentNode) onglets.parentNode.insertAdjacentHTML('afterend', banF);
        if(!fEd) [...pg.querySelectorAll('button')].forEach(b=>{ if(/artFourn/.test(b.getAttribute('onclick')||'')){ b.disabled=true; b.title='Consultation : « Proposer des modifications »'; } });
        return; }
      if(onglets && onglets.parentNode) onglets.parentNode.insertAdjacentHTML('afterend', ban);
      else { const c=document.getElementById('art-sec-prix'); if(c) c.insertAdjacentHTML('beforebegin', ban); }
      if(H.prixEdit && !can('CATALOGUE_GESTION')){
        /* la fiche est rendue en lecture seule pour ce profil : seuls les champs de prix sont ouverts à la proposition */
        const c=document.getElementById('art-sec-prix'), z=c&&(c.querySelector('.da-coll-body')||c);
        if(z) z.querySelectorAll('input,select,textarea').forEach(el=>{ el.readOnly=false; el.disabled=false; el.removeAttribute('readonly'); el.removeAttribute('disabled'); });
        const pf=document.getElementById('fourn-modal-prix'); if(pf){ pf.readOnly=false; pf.disabled=false; }
      }
      if(!H.prixEdit){
        const c=document.getElementById('art-sec-prix'); if(c) verrouiller(c.querySelector('.da-coll-body')||c);
        const pf=document.getElementById('fourn-modal-prix'); if(pf){ pf.disabled=true; pf.title='Consultation : prix réservé aux profils habilités';
          /* la fenêtre recouvre le bandeau : proposition possible depuis la fenêtre */
          pf.insertAdjacentHTML('afterend','<div class="'+BANNIERE+' mini" style="margin-top:4px">Prix en consultation · <a href="javascript:void(0)" onclick="habPrixEdit(true)">Proposer une modification de prix</a></div>'); }
        [...pg.querySelectorAll('label')].filter(l=>/PRIX DU PACK/.test(l.textContent)).forEach(l=>{ const i=l.parentNode.querySelector('input'); if(i){ i.disabled=true; i.title='Consultation'; } });
      } }
    else H.prixEdit=false;
    const d=domRoute(k); if(!d || can(d.perm)) return;
    const ed = H.sess && H.sess.dom===d.id, n=enAtt(d.id);
    const ban='<div class="'+BANNIERE+' note '+(ed?'note-w':'note-i')+'" style="margin-bottom:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><div style="flex:1">'
      +(ed ? '<b>Saisie de propositions · '+esc(d.lib)+'</b> : vos modifications ne sont pas appliquées. À l\'enregistrement, une personne habilitée les confirme, ou elles sont envoyées pour validation.'
           : '<b>Consultation</b> · '+esc(d.lib)+' : modification réservée au droit « '+esc(PERM_LBL(d.perm))+' ».')
      +(n?' <a href="#/accueil/validations">'+n+' demande(s) en attente de validation</a>':'')
      +'<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">'
      +(ed ? xbtn('Enregistrer les modifications','habEnregistrer()','p',1)+xbtn('Annuler','habAnnuler()','s',1) : xbtn('Proposer des modifications',"habProposer('"+d.id+"')",'s',1))
      +'</div></div></div>';
    const h=pg.querySelector('.pgh'); if(h) h.insertAdjacentHTML('afterend', ban); else pg.insertAdjacentHTML('afterbegin', ban);
    if(!ed) verrouiller(pg, '.pgh .acts');
  }
  const rOrig = W.render;
  W.render = function(){
    /* quitter l'écran d'une session de saisie (ou passer à un profil habilité) l'abandonne */
    if(H.sess){ const d=domDe(H.sess.dom); const ici = d.actif ? d.actif() : (d.routes && d.routes.indexOf(key())>=0); if(!ici || can(d.perm)) annulerSess(true); }
    const r = rOrig.apply(this, arguments); try{ apres(); }catch(e){ console.error(e); } return r; };
  render();
})();
