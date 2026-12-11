/* ══════════════════════════════════════════════════════════════════
   IDENTIFICATION DU CAISSIER (identifiant + mot de passe)
   - Le menu « Portail point de vente » n'ouvre plus la vente au comptoir :
     il affiche le portail (paramètres et accès).
   - La vente au comptoir ne s'ouvre qu'après identification du caissier.
   - « Quitter le point de vente » ferme la session : nouvelle identification.
   Comptes et mots de passe : valeurs de démonstration de la maquette.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const A = X.cais = { users:[
    {id:'hrakoto',nom:'Hery Rakoto',mdp:'Caisse#2026',caisse:'Caisse 1'},
    {id:'lrabe',nom:'Lanto Rabe',mdp:'Shop#2026',caisse:'Caisse 2'}],
  essais:{}, verrou:{} };
const MAX=3;
/* le menu du groupe ouvre le portail, jamais la caisse */
(function(){ const p=NAV.find(n=>n.id==='pos'); if(p) p.r='/point-de-vente/portail'; })();
/* ouverture de la caisse : identification obligatoire */
const ouvrir = window.openPOS;
window.openPOS = function(){
  if(POS) return;
  if(!can('VENTE_CREATION')||S.caissier) return ouvrir.apply(this,arguments);
  modal('pos-login'); };
xmodal('pos-login',()=>({s:'s',t:'Identification du caissier',
  b:'<div class="note note-i" style="margin-bottom:12px"><div>La vente au comptoir est réservée aux caissiers identifiés. Saisissez votre identifiant et votre mot de passe.</div></div>'
   +'<div class="f"><label>Identifiant <span class="req">*</span></label><input data-k="cid" autocomplete="off" style="width:100%" placeholder="ex. hrakoto" onkeydown="if(event.key===\'Enter\')document.querySelector(\'#overlay [data-k=cmd]\').focus()" autofocus></div>'
   +'<div class="f" style="margin-top:10px"><label>Mot de passe <span class="req">*</span></label><input data-k="cmd" type="password" autocomplete="off" style="width:100%" onkeydown="if(event.key===\'Enter\')caisLogin()"></div>'
   +'<div id="cais-err" class="mini" style="color:#BE123C;margin-top:8px;min-height:16px"></div>'
   +'<div class="mini" style="margin-top:6px;color:var(--ink-3)">Maquette · comptes de démonstration : hrakoto / Caisse#2026 · lrabe / Shop#2026</div>',
  f:'<button class="b b-s" onclick="closeModal()">Annuler</button> <button class="b b-p" onclick="caisLogin()">Ouvrir la caisse</button>'}));
window.caisLogin = () => { const m=document.getElementById('overlay'), id=((m.querySelector('[data-k=cid]')||{}).value||'').trim().toLowerCase(), pw=(m.querySelector('[data-k=cmd]')||{}).value||'', err=document.getElementById('cais-err');
  const ko=t=>{ if(err) err.textContent=t; toast('Accès refusé',t,'err'); };
  if(!id||!pw){ ko('Identifiant et mot de passe obligatoires'); return; }
  const u=A.users.find(x=>x.id===id);
  if(u&&A.verrou[id]){ ko('Compte verrouillé après '+MAX+' échecs : contactez le responsable'); return; }
  if(!u||u.mdp!==pw){
    if(!u){ ko('Identifiant ou mot de passe incorrect'); return; }
    A.essais[id]=(A.essais[id]||0)+1;
    if(A.essais[id]>=MAX){ A.verrou[id]=true; ko('Compte verrouillé après '+MAX+' échecs : contactez le responsable'); return; }
    ko('Identifiant ou mot de passe incorrect · '+(MAX-A.essais[id])+' essai(s) restant(s)'); return; }
  A.essais[id]=0; S.caissier=u.nom; S.caisseNo=u.caisse; closeModal(); toast('Session de caisse ouverte',u.nom+' · '+u.caisse);
  ouvrir(); };
/* fin de session : nouvelle identification à la prochaine ouverture */
{ const o=window.closePOS; window.closePOS=function(){ o.apply(this,arguments); S.caissier=null; S.caisseNo=null; }; }
/* l'écran de caisse affiche le caissier identifié */
{ const o=window.renderPOS; window.renderPOS=function(){ o.apply(this,arguments);
    const mt=document.querySelector('.pos .posh .mt'); if(mt&&S.caissier) mt.textContent='Analakely · '+(S.caisseNo||'Caisse 1')+' · '+S.caissier+' · session ouverte'; }; }
})();
