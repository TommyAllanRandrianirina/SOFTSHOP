/* ══════════════════════════════════════════════════════════════════
   VALIDITÉ DES DATES DE DOCUMENT (Paramétrage › Règles de gestion › Validité)
   Antidatage autorisé, en jours, pour les documents d'achats, de stock et de ventes :
   - vide : date libre ;
   - N jours : date au plus tôt = date système − N jours (0 : pas d'antidatage).
   Date système : date du jour de la maquette (aujourdhui, ext-core.js). Les dates futures gardent leurs règles
   (refusées sur les documents de stock, libres sur les achats et les ventes). Pièces validées : non concernées.
   Les modules appellent window.VALIDITE : min (attribut du champ date), msg (import), refus (saisie, validation).
   Chargé juste après ext-numerotation.js. Réglage conservé dans localStorage['softshop.validite.v1'].
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, KEY = 'softshop.validite.v1';

/* ── Réglage : j = nombre de jours, null = date libre ── */
const C = {j:null};
try { const s = JSON.parse(localStorage.getItem(KEY)||'null'); if(s && Number.isInteger(s.j) && s.j>=0) C.j = s.j; } catch(e){ /* réglage illisible : date libre */ }
const sauver = () => { try { localStorage.setItem(KEY, JSON.stringify(C)); } catch(e){ /* stockage indisponible : réglage de la session seulement */ } };

/* ── Dates : AAAA-MM-JJ ou JJ/MM/AAAA selon les modules ── */
const iso = s => { s=String(s||'').trim(); return /^\d{2}\/\d{2}\/\d{4}$/.test(s) ? s.split('/').reverse().join('-') : /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const fr = s => s.split('-').reverse().join('/');
const moins = (s, n) => { const d=new Date(s+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()-n); return d.toISOString().slice(0,10); };
const nbJ = n => n+' jour'+(n>1?'s':'');
/* Date la plus ancienne autorisée (AAAA-MM-JJ), '' si la date est libre */
const min = () => C.j==null ? '' : moins(iso(aujourdhui), C.j);
/* Message si la date est trop ancienne, '' sinon */
const msg = date => { const m=min(), d=iso(date); return !m || !d || d>=m ? ''
  : (C.j ? 'Antidatage limité à '+nbJ(C.j) : 'Antidatage non autorisé')+' : date au plus tôt le '+fr(m); };
/* Contrôle avec message à l'écran : vrai si la date est refusée */
const refus = date => { const m=msg(date); if(m) toast('Date non autorisée', m, 'err'); return !!m; };
W.VALIDITE = {cfg:C, min:min, msg:msg, refus:refus};

/* ── Écran Paramétrage › Validité ── */
W.valSet = v => { v=String(v).trim(); const m=/^(\d{1,4})\s*(?:j|jours?)?$/i.exec(v);   /* « 3 », « 3j » ou « 3 jours » */
  if(v && !m){ render(); return toast('Valeur invalide','Nombre de jours entier, 0 ou plus ; vide pour une date libre','err'); }
  C.j = m ? +m[1] : null; sauver(); render();
  toast('Validité enregistrée', C.j==null ? 'Date des documents libre' : 'Date au plus tôt le '+fr(min()), 'ok'); };
xscr('/parametrage/validite', 'Validité des dates de document', ['Paramétrage','Validité'], 'REFERENTIEL_GESTION',
  () => xgrid(xcard('Documents d\'achats, de stock et de ventes',
      '<div class="frow fr3"><div class="f"><label for="val-j">Antidatage autorisé (jours)</label><input id="val-j" class="num" inputmode="numeric" value="'+(C.j==null?'':C.j)+'" placeholder="Date libre" onchange="valSet(this.value)"></div>'
      +fld('Date système', esc(aujourdhui), {ro:1})+fld('Date au plus tôt', C.j==null?'Libre':fr(min()), {ro:1})+'</div>'
      /* .mini : les .hint et .note-i sont masqués par components.css */
      +'<div class="mini" style="margin-top:12px">Nombre de jours dont la date d\'un document peut précéder la date système. Vide : le choix de la date est libre.<br>'
      +'Exemple : 3 jours, date système 16/12 → dates autorisées à partir du 13/12.<br>'
      +'S\'applique à la saisie, à la validation, à la transformation et à l\'import Excel. Les pièces déjà validées ne changent pas.</div>','c12')),
  {sub:'Antidatage autorisé sur les documents d\'achats, de stock et de ventes'});
})();
