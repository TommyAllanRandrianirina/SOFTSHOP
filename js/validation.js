/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — VALIDATION DES FORMULAIRES
   État « Données invalides » (§10.1) : message sous le champ concerné,
   champ encadré, focus déplacé sur le premier champ en erreur, résumé en
   tête du formulaire au-delà de trois erreurs. Les règles propres à chaque
   modale reprennent la colonne « Validation » du catalogue des modales (§6).
   ══════════════════════════════════════════════════════════════════ */

const RE_MAIL=/^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]{2,}$/;
/* Date au format jj/mm/aaaa, ou null si elle n'existe pas. */
function dateFr(v){
  const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v==null?'':v).trim()); if(!m) return null;
  const d=new Date(+m[3],+m[2]-1,+m[1]);
  return d.getDate()===+m[1]&&d.getMonth()===+m[2]-1 ? d : null;
}

/* Contrôle d'un champ désigné par le début de son libellé. */
function champ(root, lib){
  const f=[...root.querySelectorAll('.f')].find(f=>{const l=f.querySelector('label'); return l&&l.textContent.trim().startsWith(lib);});
  return f ? f.querySelector('input,select,textarea') : null;
}
const libelleChamp = el => { const l=el.closest('.f')&&el.closest('.f').querySelector('label'); return l?l.firstChild.textContent.trim():''; };
/* Règle de format de date pour un champ facultatif ou déjà rempli. */
function regleDate(root, lib){
  const d=champ(root,lib);
  return d&&d.value.trim()&&!dateFr(d.value) ? [[d,'Saisissez une date au format jj/mm/aaaa.']] : [];
}

/* ── Affichage des erreurs ─────────────────────────────────────────── */
function marquerErreur(el, msg){
  const f=el.closest('.f');
  if(f){
    f.classList.add('bad');
    let e=f.querySelector('.err');
    if(!e){ e=document.createElement('span'); e.className='err'; f.appendChild(e); }
    e.textContent=msg; return;
  }
  /* Champ d'un tableau ou bloc entier : cadre rouge + message sous le tableau. */
  el.classList.add('bad');
  const zone=el.closest('.tw')||el;
  let e=zone.nextElementSibling;
  if(!e||!e.classList.contains('form-err')){ e=document.createElement('div'); e.className='form-err'; zone.after(e); }
  if(!e.textContent.includes(msg)) e.textContent=(e.textContent?e.textContent+' ':'')+msg;
}
function effacerErreur(el){
  if(!el||!el.closest) return;
  const f=el.closest('.f');
  if(f){ f.classList.remove('bad'); const e=f.querySelector('.err'); if(e) e.remove(); return; }
  el.classList.remove('bad');
  const zone=el.closest('.tw');
  if(zone && !zone.querySelector('.bad')){ zone.classList.remove('bad'); const e=zone.nextElementSibling; if(e&&e.classList.contains('form-err')) e.remove(); }
}
function effacerErreurs(root){
  root.querySelectorAll('.f.bad').forEach(f=>{ f.classList.remove('bad'); const e=f.querySelector('.err'); if(e) e.remove(); });
  root.querySelectorAll('.bad').forEach(el=>el.classList.remove('bad'));
  root.querySelectorAll('.form-err,.form-sum').forEach(e=>e.remove());
}

/* Vérifie un formulaire : champs obligatoires (libellé marqué *), puis les
   règles propres, qui renvoient une liste de [élément, message]. */
function checkForm(root, regles){
  effacerErreurs(root);
  const errs=[];
  root.querySelectorAll('.f').forEach(f=>{
    const el=f.querySelector('input,select,textarea');
    if(!f.querySelector('label .req')||!el||el.readOnly||el.disabled) return;
    if(!String(el.value).trim()) errs.push([el,'Renseignez le champ « '+libelleChamp(el)+' ».']);
    else if(el.hasAttribute('data-date')&&!dateFr(el.value)) errs.push([el,'Saisissez une date au format jj/mm/aaaa.']);
  });
  if(regles) (regles(root)||[]).forEach(e=>{ if(e&&e[0]&&!errs.some(x=>x[0]===e[0])) errs.push(e); });
  errs.forEach(([el,msg])=>marquerErreur(el,msg));
  if(errs.length>3){
    const n=document.createElement('div');
    n.className='note note-d form-sum';
    n.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
      +'<div><b>'+errs.length+' champs sont à corriger.</b> Chaque erreur est signalée sous le champ concerné.</div>';
    root.prepend(n);
  }
  if(errs.length){
    const el=errs[0][0];
    if(el.focus) el.focus();
    if(el.scrollIntoView) el.scrollIntoView({block:'nearest'});
  }
  return !errs.length;
}

/* Validation de la modale ouverte : appelée par son bouton principal. */
function valider(k){
  const mb=document.querySelector('#overlay .mod .mb');
  return !mb || checkForm(mb, REGLES[k]);
}

/* ── Règles propres aux modales (catalogue §6) ─────────────────────── */
const REGLES = {
  /* M-12 — nom obligatoire, détection de doublon sur le nom et le téléphone (TIE-06). */
  'client-rapide': r=>{
    const e=[], nom=champ(r,'Nom'), tel=champ(r,'Téléphone'), mail=champ(r,'Courriel');
    const n=nom.value.trim().toLowerCase(), dup=n&&DB.tiers.find(t=>t.n.toLowerCase()===n);
    if(dup) e.push([nom,'Un tiers porte déjà ce nom : '+dup.c+' · '+dup.n+'.']);
    const tv=tel.value.replace(/\s/g,'');
    if(tv){
      if(!/^\+?\d{9,13}$/.test(tv)) e.push([tel,'Saisissez un numéro de téléphone valide, par exemple 034 00 000 00.']);
      else { const d=DB.tiers.find(t=>t.tel.replace(/\s/g,'')===tv); if(d) e.push([tel,'Ce numéro est déjà celui de '+d.n+' ('+d.c+').']); }
    }
    if(mail.value.trim()&&!RE_MAIL.test(mail.value.trim())) e.push([mail,'Saisissez une adresse de courriel valide, par exemple nom@domaine.mg.']);
    return e;
  },
  /* M-10 — au moins un destinataire, format d'adresse. */
  'envoyer': r=>{
    const d=champ(r,'Destinataires'), bad=d.value.split(';').map(s=>s.trim()).filter(a=>a&&!RE_MAIL.test(a));
    return bad.length ? [[d,'Adresse de courriel invalide : '+bad.join(' ; ')+'.']] : [];
  },
  'nouveau-doc': r=>regleDate(r,'Date'),
  /* M-20 — au moins une ligne, quantité ≤ quantité restante (DOC-10). */
  'transformer': r=>{
    const e=regleDate(r,'Date du document cible');
    /* lignes d'articles seulement (data-i) : les sous-lignes de répartition des emplacements n'ont pas de case */
    const lignes=[...r.querySelectorAll('tbody tr[data-i]')].filter(tr=>{ const c=tr.querySelector('input[type=checkbox]'); return c && c.checked; });
    if(!lignes.length) e.push([r.querySelector('.tw'),'Cochez au moins une ligne à transformer.']);
    lignes.forEach(tr=>{ const i=tr.querySelector('input.num'), v=NUM(i.value), max=+i.dataset.max;
      if(!(v>0)) e.push([i,'La quantité à transformer doit être supérieure à zéro.']);
      else if(v>max) e.push([i,'Quantité supérieure à la quantité restante ('+max+').']); });
    return e;
  },
  'reglement': r=>reglesReglement(r),
  /* M-29 — quantité > 0, stock suffisant pour une sortie. */
  'mvt-stock': r=>{
    const e=[], lignes=[...r.querySelectorAll('tbody input.num')];
    if(!lignes.length) e.push([r.querySelector('.tw'),'Ajoutez au moins une ligne d\'article.']);
    const sortie=champ(r,'Nature').value.indexOf('Sortie')===0;
    lignes.forEach(i=>{ const q=NUM(i.value), st=+i.dataset.stock;
      if(!(q>0)) e.push([i,'La quantité doit être supérieure à zéro.']);
      else if(sortie&&q>st) e.push([i,'Stock insuffisant sur '+i.dataset.ref+' : '+FQ(st)+' disponibles, '+FQ(q)+' demandés.']); });
    return e;
  },
  /* M-30 — dépôts différents, stock suffisant. */
  'transfert': r=>{
    const e=[], src=champ(r,'Dépôt source'), dst=champ(r,'Dépôt destination'), q=r.querySelector('tbody input.num');
    if(src.value===dst.value) e.push([dst,'Choisissez un dépôt de destination différent du dépôt source.']);
    const v=NUM(q.value), max=+q.dataset.max;
    if(!(v>0)) e.push([q,'La quantité doit être supérieure à zéro.']);
    else if(v>max) e.push([q,'Stock insuffisant au dépôt source : '+max+' disponibles, '+FQ(v)+' demandés.']);
    return e;
  },
  'fermeture': r=>reglesFermeture(r),
  'ouvrir-session': r=>{ const f=champ(r,'Fond'); return f.value.trim()&&!(NUM(f.value)>=0)?[[f,'Saisissez un montant positif ou nul.']]:[]; },
  /* M-36 — montant > 0. */
  'mvt-especes': r=>{ const m=champ(r,'Montant'); return m.value.trim()&&!(NUM(m.value)>0)?[[m,'Le montant doit être supérieur à zéro.']]:[]; },
  /* M-33 — seuil ≥ 0. */
  'seuil': r=>{
    const e=[], s=champ(r,'Seuil minimal'), q=champ(r,'Quantité de réapprovisionnement');
    if(s.value.trim()&&!(NUM(s.value)>=0)) e.push([s,'Le seuil doit être un nombre positif ou nul.']);
    if(q.value.trim()&&!(NUM(q.value)>=0)) e.push([q,'La quantité doit être un nombre positif ou nul.']);
    return e;
  },
  'article': r=>{
    const e=[], c=champ(r,'Coefficient');
    if(c.value.trim()&&!(NUM(c.value)>0)) e.push([c,'Le coefficient doit être supérieur à zéro (CAT-11).']);
    [['Seuil minimal','Le seuil'],['Qté de réapprovisionnement','La quantité'],['Marge minimale','La marge']].forEach(([l,n])=>{
      const i=champ(r,l); if(i&&i.value.trim()&&!(NUM(i.value)>=0)) e.push([i,n+' doit être un nombre positif ou nul.']); });
    const m=champ(r,'Marge minimale'); if(m&&NUM(m.value)>100) e.push([m,'La marge minimale ne peut pas dépasser 100 %.']);
    return e;
  },
  /* M-03 — rétention de trois ans, saisie de confirmation. */
  'purge-audit': r=>{
    const e=[], d=champ(r,'Purger'), c=champ(r,'Saisissez'), dt=dateFr(d.value);
    if(d.value.trim()){
      if(!dt) e.push([d,'Saisissez une date au format jj/mm/aaaa.']);
      else if(dt>new Date(2023,7,14)) e.push([d,'La rétention minimale est de trois ans : choisissez une date antérieure ou égale au 14/08/2023.']);
    }
    if(c.value.trim()&&c.value.trim()!=='PURGER') e.push([c,'Saisissez PURGER en capitales pour confirmer.']);
    return e;
  },
  'extourne': r=>regleDate(r,"Date d'extourne"),
  'relance': r=>[...r.querySelectorAll('tbody input[type=checkbox]')].some(i=>i.checked)?[]:[[r.querySelector('.tw'),'Cochez au moins un client à relancer.']],
  'gen-da': r=>{
    const e=[], lignes=[...r.querySelectorAll('tbody tr')].filter(tr=>tr.querySelector('input[type=checkbox]').checked);
    if(!lignes.length) e.push([r.querySelector('.tw'),'Cochez au moins un article.']);
    lignes.forEach(tr=>{ const i=tr.querySelector('input.num'); if(!(NUM(i.value)>0)) e.push([i,'La quantité proposée doit être supérieure à zéro.']); });
    return e;
  },
  'profil-new': r=>{
    const c=champ(r,'Code'), v=c.value.trim();
    if(v&&!/^[A-Z0-9_]+$/.test(v)) return [[c,'Le code ne contient que des capitales, des chiffres et des soulignés, par exemple CHEF_RAYON.']];
    if(v&&ROLES[v]) return [[c,'Ce code existe déjà : choisissez-en un autre.']];
    return [];
  },
  'colonnes': r=>r.querySelector('input[type=checkbox]:checked')?[]:[[r.querySelector('.cols'),'Affichez au moins une colonne.']]
};
