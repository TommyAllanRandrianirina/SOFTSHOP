/* ══════════════════════════════════════════════════════════════════
   DATE SYSTÈME — point d'entrée unique de la date du jour
   Deux modes, réglés dans Paramétrage › Règles de gestion › Validité :
   - simulée : 14/08/2026, la date des données de démonstration (par défaut) ;
   - réelle  : date du PC.
   Tous les modules lisent window.DATE_SYS (aucune date du jour en dur) :
     reel   vrai en mode réel          fr     JJ/MM/AAAA      iso    AAAA-MM-JJ
     jjmm   JJ/MM                      annee  AAAA            date() objet Date (minuit, heure locale)
     simFr / simIso                    date de la démonstration, pour les données d'exemple
   La date est fixée au chargement : les écrans ouverts gardent tous la même. Le changement de mode recharge la page.
   Réglage propre au navigateur : localStorage['softshop.date.v1'] (non envoyé vers Supabase).
   Chargé en premier.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, KEY = 'softshop.date.v1', SIM = '2026-08-14';
const deuxCh = n => String(n).padStart(2,'0');
const isoPc = () => { const d=new Date(); return d.getFullYear()+'-'+deuxCh(d.getMonth()+1)+'-'+deuxCh(d.getDate()); };
const fr = s => s.split('-').reverse().join('/');
let reel = false;
try { reel = localStorage.getItem(KEY)==='reelle'; } catch(e){ /* stockage indisponible : date simulée */ }
const iso = reel ? isoPc() : SIM;
W.DATE_SYS = Object.freeze({reel:reel, iso:iso, fr:fr(iso), jjmm:fr(iso).slice(0,5), annee:iso.slice(0,4),
  simIso:SIM, simFr:fr(SIM), pcFr:()=>fr(isoPc()),
  date:()=>{ const p=iso.split('-'); return new Date(+p[0], p[1]-1, +p[2]); },
  /* Change de mode : faux si le navigateur refuse d'enregistrer le réglage */
  choisir:m=>{ try { localStorage.setItem(KEY, m==='reelle'?'reelle':'simulee'); return true; } catch(e){ return false; } }});
/* Page restée ouverte après minuit en mode réel : prévenir une fois, sans recharger une saisie en cours */
if(reel){ const t=setInterval(()=>{ if(isoPc()===iso) return; clearInterval(t);
  toast('La date du jour a changé','Rechargez la page pour travailler au '+fr(isoPc()),'warn'); }, 60000); }
})();
