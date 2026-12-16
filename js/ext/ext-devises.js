/* ══════════════════════════════════════════════════════════════════
   COMPTABILITÉ › DEVISES
   • Référentiel des devises : code ISO, libellé, signe, nombre de décimales, active ou non.
   • Devise principale du Shop (devise de tenue) : celle des montants de référence des pièces.
   • Cours par date : 1 unité de devise = x unités de la devise principale. Historique partagé
     avec Ventes › Devises et cours (X.dev).
   • Documents de vente et d'achat : le cours proposé est celui saisi à la date du document pour
     la devise choisie ; à défaut, le cours antérieur le plus proche ; jamais un cours postérieur.
     Cours ajouté, remplacé ou supprimé : repris dans les pièces en brouillon (cours validés figés).
   Chargé avant ext-docs-vente.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
X.devises = X.devises || [
  {code:'MGA', num:'969', lib:'Ariary malgache',        signe:'Ar', dec:0, actif:true},
  {code:'EUR', num:'978', lib:'Euro',                   signe:'€',  dec:2, actif:true},
  {code:'USD', num:'840', lib:'Dollar des États-Unis',  signe:'$',  dec:2, actif:true}
];
/* code ISO 4217 numérique (3 chiffres) */
const ISO_NUM = {MGA:'969', EUR:'978', USD:'840', GBP:'826', CHF:'756', JPY:'392', CNY:'156', ZAR:'710', MUR:'480', CAD:'124', AED:'784', INR:'356', KMF:'174', XOF:'952', XAF:'950'};
X.devises.forEach(x=>{ if(!x.num && ISO_NUM[x.code]) x.num = ISO_NUM[x.code]; });
X.devPrincipale = X.devPrincipale || 'MGA';
X.dev = X.dev || {};                                   /* cours par date : {EUR:[['jj/mm/aaaa', cours], …]} */
X.devUI = X.devUI || {f:'', dev:'', date:aujourdhui};

const dj = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? +(m[3]+m[2]+m[1]) : null; };
const versIso = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? m[3]+'-'+m[2]+'-'+m[1] : ''; };
const depuisIso = v => { const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||''); return m ? m[3]+'/'+m[2]+'/'+m[1] : ''; };
const trier = c => { if(X.dev[c]) X.dev[c].sort((a,b)=>dj(a[0])-dj(b[0])); };
const devDe = c => X.devises.find(x=>x.code===c);

/* ── API utilisée par les documents ── */
W.devPrincipale = () => devDe(X.devPrincipale) || X.devises[0];
W.devisesSaisie = () => X.devises.filter(x=>x.actif!==false && x.code!==X.devPrincipale);
W.signeDevise = c => { const x=devDe(c); return x ? (x.signe||x.code) : c; };
W.decDevise = c => { const x=devDe(c); return x && x.dec!=null ? +x.dec : 2; };
/* Cours à une date : cours saisi à cette date ; à défaut le cours antérieur le plus proche ; null si aucun (jamais un cours postérieur) */
W.coursDevise = (code, date) => {
  const t = dj(date), c = t==null ? null : (X.dev[code]||[]).filter(r=>dj(r[0])<=t).sort((a,b)=>dj(a[0])-dj(b[0])).pop();
  return c ? {cours:c[1], date:c[0], exact:dj(c[0])===t} : null;
};
/* Cours modifié à la main (document ou simulation) : tracé dans « Modifications de cours tracées » */
W.devTracer = (code, prop, cours, motif) => X.dd.log.unshift([aujourdhui+' '+new Date().toTimeString().slice(0,5), (ROLES[S.role]||{}).u||'Utilisateur', code, (prop?FQ(prop):'—')+' → '+FQ(cours), motif]);
/* Paramétrage modifié : cours repris dans les pièces de vente et d'achat en brouillon (ext-docs-vente.js, ext-docs-achat.js) ;
   tout : montants recalculés même à cours égal (décimales). Rend le complément du message affiché. */
const majPieces = (code, tout) => { const L = ['docvMajCours','achatMajCours'].flatMap(f=>typeof W[f]==='function' ? W[f](code, tout) : []);
  return L.length ? ' · '+L.length+' pièce(s) en brouillon mise(s) à jour : '+L.slice(0,3).join(', ')+(L.length>3?'…':'') : ''; };

/* ── Devise de tenue : choisie une seule fois au paramétrage, verrouillée dès que des données existent ── */
X.devTenueFixee = X.devTenueFixee || null;          /* {date, par} une fois la devise de tenue validée */
const nb = a => Array.isArray(a) ? a.length : 0;
/* Données saisies qui reposent sur la devise de tenue */
W.devTenueUsages = () => [
  ['document(s) de vente',        nb(DB.docs)],
  ['document(s) d\'achat',         nb(DB.achats)],
  ['échéancier(s) enregistré(s)', (DB.docs||[]).concat(DB.achats||[]).filter(d=>d.ech && d.ech.length).length],
  ['règlement(s)',                nb(DB.reglements)],
  ['pièce(s) comptable(s)',       nb(DB.pieces)],
  ['session(s) de caisse',        nb(DB.sessions)],
  ['mouvement(s) d\'espèces',      nb(DB.mvtEsp)],
  ['cours de devise',             Object.keys(X.dev).reduce((s,c)=>s+nb(X.dev[c]),0)]
].filter(x=>x[1]>0);
W.devTenueModifiable = () => !X.devTenueFixee && !devTenueUsages().length;

/* ── Écran ── */
const peutParam = () => can('COMPTA_PARAMETRAGE') || can('REFERENTIEL_GESTION');
const peutCours = () => peutParam() || can('COMPTA_SAISIE') || can('REGLEMENT_GESTION');
xscr('/comptabilite/devises','Devises et cours',['Comptabilité','Devises et cours'],'COMPTA_CONSULTATION',()=>{
  const P = devPrincipale(), U = X.devUI, edP = peutParam(), edC = peutCours();
  const autres = X.devises.filter(x=>x.code!==P.code);
  if(!U.dev || !autres.some(x=>x.code===U.dev)) U.dev = (autres[0]||{}).code||'';
  const dernier = c => { const L=(X.dev[c]||[]); return L.length ? L.slice().sort((a,b)=>dj(a[0])-dj(b[0])).pop() : null; };
  /* Devise principale */
  /* bande compacte en pleine largeur : choix, signe, décimales et avertissement côte à côte, repliés sur écran étroit */
  const libre = devTenueModifiable(), us = devTenueUsages(), F0 = X.devTenueFixee;
  if(!U.tenue || !X.devises.some(x=>x.code===U.tenue)) U.tenue = P.code;
  const pourquoi = F0 ? 'Choisie lors du paramétrage le '+esc(F0.date)+' par '+esc(F0.par)+'.'
    : 'Des données reposent déjà sur elle : '+us.map(x=>'<b>'+x[1]+'</b> '+x[0]).join(', ')+'.';
  const principale = xcard('Devise principale du Shop',
    '<div style="display:flex;flex-wrap:wrap;gap:12px 16px;align-items:flex-start">'
    +'<div class="f" style="margin:0;flex:1 1 280px;max-width:380px"><label>Devise de tenue</label>'
      +(edP && libre ? xsel(X.devises.filter(x=>x.actif!==false).map(x=>[x.code, x.code+' — '+x.lib+' ('+x.signe+')']), U.tenue, 'X.devUI.tenue=this.value', '100%')
        : '<input value="'+esc(P.code+' — '+P.lib+' ('+P.signe+')')+'" readonly>')
      +'<span class="hint">Montants de référence des pièces, listes, encours et règlements</span></div>'
    +'<div class="f" style="margin:0;width:90px"><label>Signe</label><input value="'+esc(P.signe)+'" readonly></div>'
    +'<div class="f" style="margin:0;width:110px"><label>Décimales</label><input value="'+P.dec+'" readonly></div>'
    +(edP && libre ? '<div style="align-self:center;margin-top:8px"><button class="b b-p" onclick="modal(\'dev-tenue\')">Valider la devise de tenue</button></div>' : '')
    +(libre
      ? '<div class="note note-w" style="margin:0;flex:1 1 320px"><div>La devise de tenue se choisit <b>une seule fois</b>, au paramétrage. Une fois validée, ou dès qu\'une donnée est saisie (document, échéancier, règlement, caisse, cours…), elle n\'est plus modifiable.</div></div>'
      : '<div class="note note-o" style="margin:0;flex:1 1 320px"><div>'+xb('🔒 Verrouillée','n')+' La devise de tenue n\'est plus modifiable. '+pourquoi+'</div></div>')
    +'</div>','c12');
  /* Référentiel */
  const ref = xcard('Devises',
    '<div class="tw"><table><thead><tr><th>Code</th><th>ISO num.</th><th>Libellé</th><th>Signe</th><th class="r">Décimales</th><th class="r">Dernier cours</th><th>État</th><th></th></tr></thead><tbody>'
    +X.devises.map(x=>{ const dc=dernier(x.code), pr=x.code===P.code;
      return '<tr><td class="mono"><b>'+esc(x.code)+'</b></td><td class="mono">'+esc(x.num||'—')+'</td><td>'+esc(x.lib)+(pr?' '+xb('Devise de tenue','i'):'')+'</td><td>'+esc(x.signe)+'</td><td class="n">'+x.dec+'</td>'
        +'<td class="n">'+(pr?'<span class="mini">—</span>':dc?FQ(dc[1])+' <span class="mini">au '+esc(dc[0])+'</span>':'<span class="mini" style="color:var(--warn)">aucun cours</span>')+'</td>'
        +'<td>'+(x.actif!==false?xb('Active','o'):xb('Inactive','n'))+'</td>'
        +'<td class="act" style="white-space:nowrap">'+(edP?'<button class="ra" title="Modifier" onclick="modal(\'devise\',\''+x.code+'\')">✎</button>'
          +(pr?'':' <button class="ra" title="'+(x.actif!==false?'Désactiver':'Activer')+'" onclick="devActif(\''+x.code+'\')">'+(x.actif!==false?'⏸':'▶')+'</button>'):'')+'</td></tr>'; }).join('')
    +'</tbody></table></div>','c12', edP?'<button class="b b-p b-sm" style="margin-left:auto" onclick="modal(\'devise\')">+ Nouvelle devise</button>':'');
  /* Cours par date */
  const lignes = Object.keys(X.dev).filter(c=>c!==P.code && (!U.f || U.f===c))
    .flatMap(c=>{ const L=X.dev[c].slice().sort((a,b)=>dj(a[0])-dj(b[0])); return L.map((r,i)=>({c:c, d:r[0], v:r[1], prec:i?L[i-1][1]:null})); })
    .sort((a,b)=>dj(b.d)-dj(a.d) || a.c.localeCompare(b.c));
  const saisie = edC && autres.length ? '<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px">'
      +'<div class="f" style="margin:0;width:150px"><label>Devise</label>'+xsel(autres.filter(x=>x.actif!==false).map(x=>[x.code, x.code+' ('+x.signe+')']), U.dev, 'X.devUI.dev=this.value')+'</div>'
      +'<div class="f" style="margin:0;width:170px"><label>Date du cours</label><input type="date" id="dev-date" value="'+versIso(U.date)+'" min="2000-01-01" max="9999-12-31" title="Saisissez la date ou choisissez-la dans le calendrier" onchange="X.devUI.date=depuisIsoDev(this.value)"></div>'
      +'<div class="f" style="margin:0;width:200px"><label>Cours (1 devise = … '+esc(P.signe)+')</label><input id="dev-cours" class="num" placeholder="ex. 4 962" onkeydown="if(event.key===\'Enter\')devAjouterCours()"></div>'
      +'<button class="b b-p" onclick="devAjouterCours()">Enregistrer le cours</button>'
      +'<span class="mini" style="align-self:center">Un cours déjà saisi à cette date est remplacé.</span></div>' : '';
  const hist = xcard('Cours par date',
    saisie
    +'<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><span class="mini">Afficher :</span>'
      +xsel([['','Toutes les devises']].concat(autres.map(x=>[x.code,x.code])), U.f, 'X.devUI.f=this.value;render()')+'</div>'
    +'<div class="tw"><table><thead><tr><th>Devise</th><th>Date</th><th class="r">Cours ('+esc(P.signe)+')</th><th class="r">Variation</th><th></th></tr></thead><tbody>'
    +(lignes.map(r=>{ const va=r.prec?((r.v-r.prec)/r.prec*100):null;
        return '<tr><td class="mono"><b>'+esc(r.c)+'</b> <span class="mini">'+esc(signeDevise(r.c))+'</span></td><td class="mono">'+esc(r.d)+'</td><td class="n"><b>'+FQ(r.v)+'</b></td>'
          +'<td class="n mini" style="color:'+(va==null?'var(--ink-3)':va>=0?'var(--ok)':'var(--danger)')+'">'+(va==null?'—':(va>=0?'+':'')+va.toFixed(2).replace('.',',')+' %')+'</td>'
          +'<td class="act">'+(edC?'<button class="ra" title="Supprimer ce cours" onclick="devSupprCours(\''+r.c+'\',\''+r.d+'\')">✕</button>':'')+'</td></tr>'; }).join('')
      || '<tr><td colspan="5" style="text-align:center;color:var(--ink-3);padding:18px">Aucun cours saisi</td></tr>')
    +'</tbody></table></div>','c12');
  return xgrid(principale + ref + hist + simulDoc(P, autres) + journalModifs());
},{sub:'Référentiel des devises, devise de tenue, cours par date, cours proposé sur un document et écarts de change'});

/* ── Repris de l'ancien écran Ventes › Devises et cours : cours proposé sur un document, écart de change,
      modifications de cours tracées (X.dd) ── */
X.dd = X.dd || {dev:'EUR', date:'12/08/2026', mt:1000, manuel:null, log:[]};
if(!Array.isArray(X.dd.log)) X.dd.log = [];
function simulDoc(P, autres){
  const D = X.dd; if(!autres.some(x=>x.code===D.dev)) D.dev = (autres[0]||{}).code||'';
  if(!D.dev) return '';
  const c0 = coursDevise(D.dev, D.date), prop = c0 ? c0.cours : 0, cours = D.manuel || prop;
  const cr = coursDevise(D.dev, aujourdhui), reglt = cr ? cr.cours : prop, ecart = D.mt*(reglt-cours), s = P.signe;
  return xcard('Cours proposé sur un document',
    '<div class="frow fr3"><div class="f"><label>Devise</label>'+xsel(autres.map(x=>[x.code, x.code+' ('+x.signe+')']), D.dev, 'X.dd.dev=this.value;X.dd.manuel=null;render()')+'</div>'
    +'<div class="f"><label>Date du document</label><input value="'+esc(D.date)+'" placeholder="jj/mm/aaaa" onchange="X.dd.date=this.value;X.dd.manuel=null;render()"></div>'
    +'<div class="f"><label>Montant en devise</label><input class="num" value="'+FQ(D.mt)+'" onchange="X.dd.mt=xnum(this.value);render()"></div></div>'
    +'<div class="frow fr2"><div class="f"><label>Cours proposé à la date</label><input class="num" value="'+(prop?FQ(prop):'—')+'" readonly>'
      +'<span class="hint">'+(!c0 ? 'Aucun cours '+esc(D.dev)+' à cette date ni avant' : c0.exact ? 'Cours du '+esc(c0.date) : 'Pas de cours à cette date : cours antérieur le plus proche ('+esc(c0.date)+')')+'</span></div>'
    +'<div class="f"><label>Cours retenu (modifiable, tracé)</label><input class="num" value="'+(cours?FQ(cours):'')+'" onchange="devSimCours(this.value)"></div></div>'
    +'<div class="tot" style="border:1px solid var(--line);border-radius:var(--r-lg)"><div class="tr"><span>Contre-valeur du document</span><b>'+F(D.mt*cours)+' '+esc(s)+'</b></div>'
    +'<div class="tr"><span>Cours au règlement ('+esc(aujourdhui)+')</span><b>'+FQ(reglt)+'</b></div>'
    +'<div class="tr big"><span>Écart de change au règlement</span><b style="color:'+(ecart<0?'var(--danger)':'var(--ok)')+'">'+(ecart>0?'+':'')+F(ecart)+' '+esc(s)+'</b></div></div>','c6');
}
function journalModifs(){
  return xcard('Modifications de cours tracées', xtable(['Date','Utilisateur','Devise','Cours','Motif'], X.dd.log.map(r=>r.map(esc)),
    '<span>Toute modification du cours proposé sur un document est tracée</span>'),'c6');
}
W.devSimCours = v => { const n=xnum(v); if(!(n>0)) return; const D=X.dd, c0=coursDevise(D.dev, D.date), prop=c0?c0.cours:0;
  D.manuel = n===prop ? null : n;
  if(D.manuel) devTracer(D.dev, prop, n, 'Modification manuelle sur document');
  render(); };
/* Ancienne adresse Ventes › Devises et cours : même écran */
SCR['/ventes/devises'] = SCR['/comptabilite/devises'];

/* ── Actions ── */
W.depuisIsoDev = depuisIso;
/* Validation unique de la devise de tenue (confirmation) ; refusée dès que des données existent */
xmodal('dev-tenue', () => { const c=X.devUI.tenue||X.devPrincipale, x=devDe(c);
  return {s:'s', t:'Valider la devise de tenue', b:
    '<div class="note note-w"><div>Vous allez fixer <b>'+esc(c+' — '+x.lib+' ('+x.signe+')')+'</b> comme devise de tenue du Shop. '
    +'Ce choix est <b>définitif</b> : il ne pourra plus être modifié.</div></div>',
    f:xpied(1, 'devValiderTenue()', 'Valider définitivement')}; });
W.devValiderTenue = () => {
  if(!devTenueModifiable()){ closeModal(); render(); return toast('Modification impossible','La devise de tenue est verrouillée','err'); }
  const c = X.devUI.tenue || X.devPrincipale; X.devPrincipale = c; X.devTenueFixee = {date:aujourdhui, par:(ROLES[S.role]||{}).u||'Utilisateur'};
  xfin(['Devise de tenue validée', c+' · '+devDe(c).lib+' — elle n\'est plus modifiable']); };
W.devChoisirPrincipale = c => { if(!devTenueModifiable()) return toast('Modification impossible','La devise de tenue est verrouillée','err');
  X.devUI.tenue = c; modal('dev-tenue'); };
W.devActif = c => { const x=devDe(c); if(!x || c===X.devPrincipale) return; x.actif = x.actif===false; render();
  toast(x.actif?'Devise activée':'Devise désactivée', c+(x.actif?' · proposée dans les pièces':' · plus proposée dans les nouvelles pièces'),'ok'); };
W.devAjouterCours = () => {
  const U=X.devUI, c=U.dev, el=document.getElementById('dev-cours'), v=xnum(el&&el.value), dt=depuisIso((document.getElementById('dev-date')||{}).value)||U.date;
  if(!c) return toast('Devise requise','Créez d\'abord une devise autre que la devise de tenue','err');
  if(!dj(dt)) return toast('Date invalide','Choisissez la date du cours','err');
  if(!(v>0)){ toast('Cours invalide','Saisissez un cours supérieur à 0','err'); if(el) el.focus(); return; }
  const L = X.dev[c] || (X.dev[c]=[]), i = L.findIndex(r=>r[0]===dt);
  if(i>=0) L[i][1]=v; else L.push([dt, v]); trier(c); U.date=dt; const maj=majPieces(c); render();
  toast(i>=0?'Cours remplacé':'Cours enregistré', '1 '+c+' = '+FQ(v)+' '+devPrincipale().signe+' au '+dt+maj,'ok');
};
W.devSupprCours = (c, dt) => { const L=X.dev[c]; if(!L) return; const i=L.findIndex(r=>r[0]===dt); if(i<0) return; const r=L.splice(i,1)[0];
  if(!L.length) delete X.dev[c]; const maj=majPieces(c); render();
  toast('Cours supprimé', c+' au '+dt+maj, 'ok', ()=>{ (X.dev[c]||(X.dev[c]=[])).push(r); trier(c); majPieces(c); render(); }); };

/* Création / modification d'une devise */
xmodal('devise', code => { const x = code ? devDe(code) : null;
  return {s:'s', t:x?'Modifier la devise '+x.code:'Nouvelle devise', b:
    '<div class="frow fr2">'+fld('Code ISO (3 lettres)', x?esc(x.code):'', {req:1, k:'dv-code', ro:!!x, ph:'ex. GBP', on:'devIsoNum(this.value)'})+fld('Signe', x?esc(x.signe):'', {req:1, k:'dv-signe', ph:'ex. £'})+'</div>'
    +fld('Libellé', x?esc(x.lib):'', {req:1, k:'dv-lib', ph:'ex. Livre sterling'})
    +'<div class="frow fr2">'+fld('Code ISO numérique (3 chiffres)', x?esc(x.num||''):'', {req:1, k:'dv-num', ph:'ex. 826', hint:'Norme ISO 4217'})
    +fld('Décimales', x?String(x.dec):'2', {num:1, k:'dv-dec', hint:'Nombre de décimales des montants (0 à 4)'})+'</div>'
    +(x?'<div class="mini">Le code alphabétique d\'une devise existante ne peut pas être modifié.</div>':''),
    f:xpied(1, 'devEnregistrer(\''+(code||'')+'\')', 'Enregistrer')}; });
/* code alphabétique connu : code numérique ISO 4217 proposé (modifiable) */
W.devIsoNum = v => { const n=document.querySelector('#overlay [data-k="dv-num"]'), k=ISO_NUM[String(v||'').trim().toUpperCase()];
  if(n && k && (!n.value || n.dataset.auto)){ n.value=k; n.dataset.auto=1; } };
W.devEnregistrer = code => {
  const m=document.querySelector('#overlay .mod'), g=k=>((m.querySelector('[data-k="'+k+'"]')||{}).value||'').trim();
  const c = code || g('dv-code').toUpperCase(), signe=g('dv-signe'), lib=g('dv-lib'), dec=Math.max(0, Math.min(4, Math.round(xnum(g('dv-dec')))));
  if(!/^[A-Z]{3}$/.test(c)) return toast('Code invalide','Code ISO de 3 lettres (ex. GBP)','err');
  if(!code && devDe(c)) return toast('Devise existante', c+' existe déjà','err');
  if(!signe || !lib) return toast('Champs obligatoires','Signe et libellé requis','err');
  const num = g('dv-num');
  if(!/^\d{3}$/.test(num)) return toast('Code ISO numérique invalide','3 chiffres (ex. 826 pour GBP)','err');
  const dbl = X.devises.find(y=>y.num===num && y.code!==c); if(dbl) return toast('Code ISO numérique déjà utilisé', num+' est le code de '+dbl.code,'err');
  const x = devDe(c), decAv = x ? +x.dec : dec;
  if(x){ Object.assign(x, {num:num, signe:signe, lib:lib, dec:dec}); if(dec!==decAv) majPieces(c, true); }
  else { X.devises.push({code:c, num:num, lib:lib, signe:signe, dec:dec, actif:true}); X.devUI.dev=c; }
  xfin([x?'Devise modifiée':'Devise créée', c+' · '+lib+(x?'':' · saisissez son cours par date')]);
};
})();
