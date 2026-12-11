/* ══════════════════════════════════════════════════════════════════
   CATALOGUE › CONTRÔLE D'UNICITÉ DES CODES-BARRES
   Un code-barres n'identifie qu'une seule chose dans tout le catalogue :
     • le code-barres d'un article (ART_EXT[réf].cb) est unique : aucun autre article ne peut l'avoir ;
     • un code-barres déjà saisi sur une fiche article ne peut pas être utilisé comme code-barres
       de conditionnement, et inversement ;
     • deux conditionnements (du même article ou d'articles différents) ne peuvent pas partager un code.
   Sources contrôlées : ART_EXT[réf].cb, ART_EXT[réf].conds[].cb, ART_EXT[réf].conditionnements[].cb,
   plus la fiche en cours de création (ART_EXT_CUR).
   Points de contrôle : saisie du code-barres de la fiche article, ajout / modification d'un
   conditionnement, enregistrement de la fiche article.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const norm = v => String(v==null?'':v).replace(/\s+/g,'');
const fiches = () => (typeof ART_EXT!=='undefined' ? ART_EXT : {});
const desig = r => { const a=(typeof DB!=='undefined'&&DB.articles||[]).find(x=>x.r===r); return a ? a.d : ''; };
const libEnumCb = id => { for(const u of (typeof CAT_UNITES!=='undefined'?CAT_UNITES:[])){ const x=(u.enum||[]).find(y=>y.id===id); if(x) return x.lib; } return id||'conditionnement'; };

/* Tous les emplacements où un code-barres est saisi : {code, art, ext, champ:'cb'|'conds'|'conditionnements', idx, lib} */
function usages(){ const out=[], vus=new Set();
  const lire = (r, e) => { if(!e || vus.has(e)) return; vus.add(e);
    if(norm(e.cb)) out.push({code:norm(e.cb), art:r, ext:e, champ:'cb', idx:-1, lib:'code-barres article'});
    (e.conds||[]).forEach((c,i)=>{ if(norm(c.cb)) out.push({code:norm(c.cb), art:r, ext:e, champ:'conds', idx:i, lib:'conditionnement « '+libEnumCb(c.enumId)+' »'}); });
    (e.conditionnements||[]).forEach((c,i)=>{ if(norm(c.cb)) out.push({code:norm(c.cb), art:r, ext:e, champ:'conditionnements', idx:i, lib:'conditionnement « '+(c.lib||libEnumCb(c.enumId))+' »'}); }); };
  const F=fiches(); Object.keys(F).forEach(r=>lire(r, F[r]));
  /* fiche en cours (nouvel article pas encore rangé dans ART_EXT) */
  if(W.ART_EXT_CUR) lire((typeof ART!=='undefined' && ART.mode!=='new' && ART.cur) || 'nouvel article', W.ART_EXT_CUR);
  return out; }

/* Contrôle d'un code pour un emplacement donné (cible = {ext, champ, idx}) ; renvoie le message d'erreur ou '' */
W.cbControle = (code, cible) => { code=norm(code); if(!code) return '';
  const u = usages().find(x=>x.code===code && !(x.ext===cible.ext && x.champ===cible.champ && x.idx===cible.idx));
  if(!u) return '';
  const qui = u.ext===cible.ext ? 'cet article' : 'l\'article '+u.art+(desig(u.art)?' ('+desig(u.art)+')':'');
  return 'Le code-barres '+code+' est déjà utilisé par '+qui+' comme '+u.lib+'. Un code-barres ne peut identifier qu\'un seul article ou conditionnement.'; };
W.cbDoublons = () => { const m={}; usages().forEach(u=>{ (m[u.code]=m[u.code]||[]).push(u); }); return Object.keys(m).filter(k=>m[k].length>1).map(k=>({code:k, usages:m[k]})); };

const fiche = () => typeof artExtCourant==='function' ? artExtCourant() : (W.ART_EXT_CUR = W.ART_EXT_CUR || {});
const refus = msg => toast('Code-barres en double', msg, 'err');
const marquer = (id, ko) => { const i=document.getElementById(id); if(i){ i.style.borderColor=ko?'var(--danger)':''; i.style.boxShadow=ko?'0 0 0 3px rgba(220,38,38,.12)':''; } };

/* ── Fiche article : code-barres de l'article (contrôlé dès la saisie) ── */
W.artCbChange = v => { const e=fiche(), code=norm(v), msg=W.cbControle(code, {ext:e, champ:'cb', idx:-1});
  if(msg){ refus(msg); marquer('art-cb', true); const i=document.getElementById('art-cb'); if(i){ i.value=e.cb||''; i.focus(); } return false; }
  e.cb=code; marquer('art-cb', false); return true; };

/* ── Conditionnement : code-barres contrôlé à l'ajout et à la modification ── */
const condOrig = W.artCondAdd;
if(condOrig) W.artCondAdd = function(){
  const e=fiche(); W.ART_EXT_CUR=e;                       /* rattache la saisie à la fiche de l'article affiché */
  const i=document.getElementById('cond-modal-cb'), code=norm(i?i.value:'');
  const idx=(typeof ART_COND_MODAL!=='undefined' && ART_COND_MODAL.editIdx>=0) ? ART_COND_MODAL.editIdx : -2;   /* -2 : nouvelle ligne */
  const msg=W.cbControle(code, {ext:e, champ:'conditionnements', idx:idx});
  if(msg){ refus(msg); marquer('cond-modal-cb', true); if(i) i.focus(); return; }
  if(i) i.value=code;
  return condOrig.apply(this, arguments); };

/* ── Enregistrement de la fiche : dernier contrôle de tous les codes de l'article ── */
const enregOrig = W.artEnregistrer;
if(enregOrig) W.artEnregistrer = function(){
  const i=document.getElementById('art-cb'); if(i && norm(i.value)!==norm(fiche().cb) && !W.artCbChange(i.value)) return;
  const e=fiche(), d=W.cbDoublons().find(x=>x.usages.some(u=>u.ext===e));
  if(d){ const u=d.usages.find(x=>x.ext===e), o=d.usages.find(x=>x!==u); return refus(W.cbControle(d.code, {ext:u.ext, champ:u.champ, idx:u.idx}) || ('Le code-barres '+d.code+' est utilisé deux fois ('+u.lib+' et '+o.lib+').')); }
  return enregOrig.apply(this, arguments); };
})();
