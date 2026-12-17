/* ══════════════════════════════════════════════════════════════════
   STOCKAGE — couche unique d'enregistrement des réglages et données conservés par la maquette
   Même interface que localStorage (getItem, setItem, removeItem) : les modules l'appellent à sa place.
   - Sans configuration : stockage du navigateur uniquement, comme avant.
   - Supabase configuré et relié : chaque écriture part aussi dans la table softshop_store (cle, valeur, maj),
     par l'API REST du projet (PostgREST), sans bibliothèque. Script : docs/supabase/schema.sql.
   Au chargement, Supabase est relu : une valeur modifiée ailleurs remplace la valeur locale, puis la page est
   rechargée une fois (les modules lisent leurs réglages à l'ouverture). Hors connexion, la copie locale sert et
   les écritures attendent (liste ATT) ; elles partent au retour du réseau. Dernier enregistrement gagnant.
   L'adresse et la clé restent dans ce navigateur : localStorage['softshop.supabase.v1'], jamais envoyées ni publiées.
   Les référentiels (sites, articles, tiers…) ont leurs propres tables : js/ext/ext-referentiels.js, qui passe par STOCKAGE.rest.
   Les documents (ventes, achats, stocks) vivent en mémoire dans la maquette : ils ne passent pas par cette couche.
   Chargé en premier, après date-systeme.js. Écran : js/ext/ext-base-donnees.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, L = W.localStorage, CFG = 'softshop.supabase.v1', ATT = 'softshop.supabase.attente', GARDE = 'softshop.supabase.recharge';
const TABLE = 'softshop_store', DELAI = 800, LIMITE = 8000, REESSAI = 60000;
/* Seules ces clés sont échangées : une ligne inconnue de la table est ignorée. Non partagés : connexion
   (propre au navigateur), échanges avec le portail client (écrits en direct par le portail). */
const CLES = {
  'softshop.profils.v1':'Profils et permissions',
  'softshop.habilitations.v1':'Sites autorisés par utilisateur',
  'softshop.numerotation.v1':'Numérotation',
  'softshop.validite.v1':'Validité des dates de document',
  'softshop.depot-impose.v1':'Dépôts et emplacements imposés',
  'softshop.champsSaisie':'Champs affichés dans les documents',
  'softshop.etatsPerso.v1':'États personnalisés',
  'softshop.relances.v1':'Relances clients',
  'softshop.articles.img.v1':'Photos des articles',
  'softshop.articles.portail.v1':'Publication des articles sur le portail'
};
const lireJ = (k, def) => { try { return JSON.parse(L.getItem(k)||'null') || def; } catch(e){ return def; } };
const poser = (k, v) => { try { L.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } };
/* jsonb ne garde pas l'ordre des propriétés : comparaison sur une forme triée */
const trie = v => Array.isArray(v) ? v.map(trie) : v && typeof v==='object' ? Object.keys(v).sort().reduce((o,k)=>{ o[k]=trie(v[k]); return o; },{}) : v;
const canon = v => JSON.stringify(trie(v));
const valeur = k => { try { return JSON.parse(L.getItem(k)); } catch(e){ return null; } };

let cfg = lireJ(CFG, null), attente = new Set(lireJ(ATT, []).filter(k=>CLES[k]));
/* etat : local | lecture | connecte | erreur ; pret : lecture initiale terminée, les envois peuvent partir */
let etat = 'local', message = '', dernier = '', pret = false, gele = false, envoi = null, minuterie = 0;
const version = {};
const relie = () => !!(cfg && cfg.lie);
const noter = (e, m) => { etat=e; message=m||''; if(API.surEtat) API.surEtat(); };
const heure = () => new Date().toTimeString().slice(0,5);

/* ── Saisie de la connexion ── */
function adresse(u){ u=String(u||'').trim(); if(!u) throw new Error('Saisissez l\'adresse du projet');
  let x; try { x=new URL(u); } catch(e){ throw new Error('Adresse invalide : attendu https://votre-projet.supabase.co'); }
  const pc = x.hostname==='localhost' || x.hostname==='127.0.0.1';
  if(x.protocol!=='https:' && !(pc && x.protocol==='http:')) throw new Error('L\'adresse doit commencer par https://');
  return x.origin; }
/* Seule la clé publique est acceptée : une clé secrète donnerait tous les droits sur le projet */
function cle(c){ c=String(c||'').replace(/\s+/g,''); if(!c) throw new Error('Saisissez la clé publique (anon ou publishable)');
  let role=''; if(/^eyJ/.test(c)) try { role=JSON.parse(atob(c.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role||''; } catch(e){ /* jeton illisible : Supabase répondra */ }
  if(/^sb_secret_/.test(c) || role==='service_role') throw new Error('Clé secrète refusée : utilisez la clé publique (anon ou publishable)');
  if(!/^[\w.-]+$/.test(c)) throw new Error('Clé invalide : caractères non autorisés');
  return c; }

/* ── Appels REST ── */
async function appel(c, methode, table, filtre, corps){
  const stop = new AbortController(), t = setTimeout(()=>stop.abort(), LIMITE), H = {apikey:c.cle};
  if(/^eyJ/.test(c.cle)) H.Authorization = 'Bearer '+c.cle;
  if(corps){ H['Content-Type']='application/json'; H.Prefer='resolution=merge-duplicates,return=minimal'; }
  try {
    let r; try { r = await fetch(c.url+'/rest/v1/'+table+filtre, {method:methode, headers:H, body:corps?JSON.stringify(corps):undefined,
      signal:stop.signal, credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer'}); }
    catch(e){ throw new Error(stop.signal.aborted ? 'Supabase ne répond pas' : 'Supabase injoignable : vérifiez l\'adresse et la connexion Internet'); }
    if(r.ok) return methode==='GET' ? await r.json().catch(()=>{ throw new Error('Réponse inattendue : vérifiez l\'adresse du projet'); }) : null;
    const d = await r.json().catch(()=>({})) || {}, script = 'exécutez docs/supabase/'+(table===TABLE?'schema':'referentiels')+'.sql dans Supabase';
    const absente = r.status===404 || ['42P01','PGRST205','42703','PGRST204'].includes(d.code);   /* table ou colonne inconnue */
    throw Object.assign(new Error(absente ? 'Table '+table+' absente ou incomplète : '+script
      : d.code==='42501' ? 'Accès refusé par la table '+table+' : '+script
      : r.status===401 || r.status===403 ? 'Clé refusée par Supabase'
      : d.code==='23503' ? 'Table '+table+' : une fiche liée a été supprimée sur un autre poste'
      : 'Erreur Supabase '+r.status+(table===TABLE ? '' : ' sur la table '+table+(d.code ? ' ('+d.code+')' : ''))), {absente:absente});
  } finally { clearTimeout(t); } }
const lire = async c => { const R = await appel(c, 'GET', TABLE, '?select=cle,valeur,maj');
  if(!Array.isArray(R)) throw new Error('Réponse inattendue : vérifiez l\'adresse du projet');
  return R.filter(x=>x && CLES[x.cle] && x.valeur!=null); };

/* ── Envoi des écritures en attente ── */
function marquer(k){ version[k]=(version[k]||0)+1; attente.add(k); poser(ATT,[...attente]); planifier(DELAI); }
function planifier(ms){ if(!pret) return; clearTimeout(minuterie); minuterie=setTimeout(()=>envoyer().catch(()=>{}), ms); }
function envoyer(){ if(envoi) return envoi; if(!relie() || !attente.size) return Promise.resolve(0);
  const c=cfg, K=[...attente], vu={}; K.forEach(k=>{ vu[k]=version[k]; });
  const pleines=K.filter(k=>valeur(k)!=null), vides=K.filter(k=>valeur(k)==null);
  envoi = (async()=>{ try {
      if(pleines.length) await appel(c,'POST',TABLE,'?on_conflict=cle', pleines.map(k=>({cle:k, valeur:valeur(k), maj:new Date().toISOString()})));
      for(const k of vides) await appel(c,'DELETE',TABLE,'?cle=eq.'+encodeURIComponent(k));
      if(c!==cfg) return 0;
      K.forEach(k=>{ if(version[k]===vu[k]) attente.delete(k); }); poser(ATT,[...attente]);   /* modifiée pendant l'envoi : repart au suivant */
      dernier=heure(); noter('connecte'); return K.length;
    } catch(e){ if(c===cfg) noter('erreur', e.message); throw e;
    } finally { envoi=null; if(attente.size && relie()) planifier(etat==='erreur'?REESSAI:DELAI); } })();
  return envoi; }

/* ── Relecture ── */
function appliquer(R){ try { R.forEach(x=>{ L.setItem(x.cle, JSON.stringify(x.valeur)); attente.delete(x.cle); }); }
  catch(e){ throw new Error('Espace du navigateur insuffisant pour recopier les données'); }
  finally { poser(ATT,[...attente]); } }
/* Plus aucune écriture avant le rechargement : la page en cours porte encore les anciennes valeurs */
function recharger(){ gele=true; clearTimeout(minuterie); location.reload(); }
async function demarrer(){
  const avant={}, deja=new Set(attente); let touche=false, garde=false;
  Object.keys(CLES).forEach(k=>{ avant[k]=canon(valeur(k)); });
  try { garde=sessionStorage.getItem(GARDE)==='1'; sessionStorage.removeItem(GARDE); } catch(e){ /* pas de session : pas de rechargement automatique */ garde=true; }
  const t=()=>{ touche=true; }; ['pointerdown','keydown'].forEach(e=>addEventListener(e,t,{once:true,capture:true}));
  noter('lecture');
  try {
    const R = await lire(cfg), neuf = R.filter(x=>!deja.has(x.cle) && canon(x.valeur)!==avant[x.cle]);
    if(neuf.length && !garde && (!touche || confirm('Des réglages plus récents sont disponibles dans Supabase. Recharger la page pour les utiliser ? Les saisies en cours seront perdues.'))){
      appliquer(neuf); try { sessionStorage.setItem(GARDE,'1'); } catch(e){} return recharger(); }
    dernier=heure(); noter('connecte');
  } catch(e){ noter('erreur', e.message); }
  pret=true; planifier(etat==='erreur'?REESSAI:0); }

const API = W.STOCKAGE = {
  getItem:k=>L.getItem(k),
  setItem(k,v){ if(gele || L.getItem(k)===String(v)) return; L.setItem(k,v); if(CLES[k] && relie()) marquer(k); },
  removeItem(k){ if(gele) return; L.removeItem(k); if(CLES[k] && relie()) marquer(k); },
  surEtat:null,
  /* Appel direct d'une table du projet relié, sans exposer la clé (ext-referentiels.js) ; GET renvoie un tableau */
  async rest(methode, table, filtre, corps){ if(!cfg) throw new Error('Aucune base configurée'); const R=await appel(cfg, methode, table, filtre, corps);
    if(methode==='GET' && !Array.isArray(R)) throw new Error('Réponse inattendue : vérifiez l\'adresse du projet'); return R; },
  etat:()=>({url:cfg?cfg.url:'', configure:!!cfg, relie:relie(), etat:etat, message:message, dernier:dernier, attente:attente.size}),
  /* [clé, libellé, taille en octets, en attente d'envoi] */
  liste:()=>Object.keys(CLES).map(k=>[k, CLES[k], (L.getItem(k)||'').length, attente.has(k)]),
  /* Essaie la connexion et la garde si elle répond ; renvoie le nombre d'enregistrements trouvés. c vide : clé déjà enregistrée */
  async connecter(u, c){ const n={url:adresse(u)};
    if(!c && cfg && cfg.url!==n.url) throw new Error('Saisissez la clé publique de ce projet');
    n.cle = !c && cfg ? cfg.cle : cle(c);
    const R=await lire(n), meme=cfg && cfg.url===n.url; n.lie = !!(meme && cfg.lie); cfg=n;
    if(!meme){ attente.clear(); L.removeItem(ATT); }
    if(!poser(CFG,cfg)) throw new Error('Le navigateur refuse d\'enregistrer la connexion');
    pret=true; dernier=heure(); noter('connecte'); if(relie()) planifier(0); return R.length; },
  deconnecter(){ cfg=null; attente.clear(); clearTimeout(minuterie); L.removeItem(CFG); L.removeItem(ATT); dernier=''; noter('local'); },
  async toutEnvoyer(){ if(envoi) await envoi.catch(()=>{}); const K=Object.keys(CLES).filter(k=>valeur(k)!=null);
    cfg.lie=true; poser(CFG,cfg); pret=true; K.forEach(k=>{ version[k]=(version[k]||0)+1; attente.add(k); }); poser(ATT,[...attente]);
    clearTimeout(minuterie); return envoyer(); },
  /* avant : appelé juste avant le rechargement de la page */
  async toutRecharger(avant){ const R=await lire(cfg);
    appliquer(R); cfg.lie=true; if(avant) avant(); poser(CFG,cfg); try { sessionStorage.setItem(GARDE,'1'); } catch(e){} recharger(); }
};
addEventListener('online', ()=>planifier(0));
if(relie()) demarrer(); else if(cfg){ pret=true; etat='connecte'; }
})();
