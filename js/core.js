/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉTAT DE L'APPLICATION
   État global, contrôle des permissions, navigation et notifications.
   ══════════════════════════════════════════════════════════════════ */

let S = {role:'ADMIN', route:'/pilotage', state:'ok', mini:false, alerts:false,
         cart:[], client:null, sel:new Set(), openG:null, tab:0, wiz:1, profil:'ADMIN',
         /* Interactions ajoutées par la reproduction (voir README) :
            f filtres par écran · pop menu déroulant ouvert · drawer menu en tiroir
            fdrawer tiroir de filtres · snoozed alertes en sommeil · held paniers
            en attente · cols colonnes par écran et par profil · pay encaissement
            fc / fj fermeture de session · lg lignes de la pièce comptable */
         f:{}, pop:null, drawer:false, fdrawer:false, snoozed:new Set(), held:[], cols:{},
         pay:null, fc:null, fj:null, lg:null};

const can = p => !p || PERMS[S.role]==='*' || PERMS[S.role].includes(p);
const $ = id => document.getElementById(id);
const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function go(r){ S.route=r; S.sel=new Set(); S.tab=0; S.wiz=1; S.pop=null; S.fdrawer=false; location.hash=r; render(); }

/* ══ Notifications ══
   undo : une fonction rend l'action réellement réversible (§10.2) ; toute
   autre valeur vraie affiche seulement le bouton, comme dans la maquette. */
function toast(t,d,k,undo){
  const el=document.createElement('div');
  el.className='toast '+(k||'ok');
  el.innerHTML='<div style="flex:1"><div class="tt">'+esc(t)+'</div>'+(d?'<div class="td">'+esc(d)+'</div>':'')+'</div>'
    +(undo?'<button class="tu">Annuler</button>':'');
  $('toasts').appendChild(el);
  if(undo) el.querySelector('.tu').onclick=()=>{el.remove();if(typeof undo==='function')undo();toast('Action annulée','','ok');};
  if(k!=='err') setTimeout(()=>el.remove(), k==='warn'?8000:4000);
  else { el.style.cursor='pointer'; el.onclick=()=>el.remove(); }
}

/* Registre des écrans : chaque écran déclare titre, sous-titre, permission,
   fil d'Ariane, actions de barre et rendu (voir js/screens/). */
const SCR = {};
