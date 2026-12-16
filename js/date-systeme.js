/* ══════════════════════════════════════════════════════════════════
   DATE SYSTÈME — point d'entrée unique de la date du jour : celle du PC
   Tous les modules lisent window.DATE_SYS (aucune date du jour en dur) :
     fr     JJ/MM/AAAA      iso    AAAA-MM-JJ      jjmm   JJ/MM      annee  AAAA
     mois   « décembre 2026 »                      semaine  numéro de semaine ISO
     date() objet Date (minuit, heure locale)
   La date est fixée au chargement : les écrans ouverts gardent tous la même.
   Chargé en premier.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const deuxCh = n => String(n).padStart(2,'0');
const isoPc = () => { const d=new Date(); return d.getFullYear()+'-'+deuxCh(d.getMonth()+1)+'-'+deuxCh(d.getDate()); };
const fr = s => s.split('-').reverse().join('/');
const iso = isoPc(), date = () => { const p=iso.split('-'); return new Date(+p[0], p[1]-1, +p[2]); };
/* Semaine ISO : celle du jeudi */
const semaine = () => { const d=new Date(iso+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7)); return Math.ceil(((d-Date.UTC(d.getUTCFullYear(),0,1))/864e5+1)/7); };
window.DATE_SYS = Object.freeze({iso:iso, fr:fr(iso), jjmm:fr(iso).slice(0,5), annee:iso.slice(0,4),
  mois:date().toLocaleDateString('fr-FR',{month:'long',year:'numeric'}), semaine:semaine(), date:date});
/* Page restée ouverte après minuit : prévenir une fois, sans recharger une saisie en cours */
const t = setInterval(()=>{ if(isoPc()===iso) return; clearInterval(t);
  toast('La date du jour a changé','Rechargez la page pour travailler au '+fr(isoPc()),'warn'); }, 60000);
})();
