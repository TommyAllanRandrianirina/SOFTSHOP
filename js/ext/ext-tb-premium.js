/* ══════════════════════════════════════════════════════════════════
   TABLEAUX DE BORD — PRÉSENTATION ERP SaaS (habillage commun)
   Même langage visuel que le tableau de bord des relances (ext-relances.js) appliqué aux autres
   tableaux de bord, sans réécrire leurs écrans : seuls les composants communs sont habillés
   (cartes .card, indicateurs .kpi, évolutions .up/.dn, barres .bar, tableaux, badges).
     • la classe body.tbp n'est posée que sur les écrans de tableau de bord (estTB ci-dessous) ;
     • chaque indicateur reçoit une pastille d'icône choisie d'après son libellé.
   Les données, calculs et actions des écrans ne changent pas.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
/* écrans de tableau de bord : l'accueil et le pilotage (sauf les éditeurs et listes) */
const HORS = ['/pilotage/rapports','/pilotage/etats-perso','/pilotage/affectations','/pilotage/ocr'];
const estTB = k => k==='/accueil' || k==='/accueil/a-traiter' || ((k==='/pilotage' || k.indexOf('/pilotage/')===0) && !HORS.includes(k));

const ICO = {
  coin:'<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-1-1.6-1.7-2.8-1.7-1.7 0-3 1-3 2.3 0 3 6 1.6 6 4.6 0 1.3-1.3 2.4-3 2.4-1.3 0-2.5-.7-3-1.8M12 6v1.5M12 16.6V18"/>',
  trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  box:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  truck:'<rect x="1.5" y="7" width="13" height="9" rx="1"/><path d="M14.5 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wallet:'<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7V6a2 2 0 0 1 2-2h11v3M16 13h2"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'};
/* l'ordre compte : la première règle qui correspond au libellé l'emporte */
const REGLES = [
  [/créance|impay|retard|alerte|écart|retour|avoir|litige|négati|rupture|anomal|urgent/i,'alert','var(--danger)'],
  [/trésor|caisse|session|banque|solde/i,'wallet','var(--accent)'],
  [/marge|rentab|taux|évolution|croissance|progress/i,'trend','var(--ok)'],
  [/chiffre|\bca\b|vente|encaiss|recette|montant|valeur|achat|dépense|coût|revient|cumul|panier/i,'coin','var(--accent)'],
  [/stock|article|rotation|inventaire|dépôt|produit/i,'box','#C9A227'],
  [/client|représentant|vendeur|collaborat|équipe|fournisseur|tiers/i,'users','#5B7BC8'],
  [/livraison|tournée|camion|logist|expédi|véhicule|picking/i,'truck','#5B7BC8'],
  [/délai|durée|heure|jour|attente/i,'clock','var(--warn)'],
  [/commande|pièce|devis|document|facture|ticket|bon|réception|tâche/i,'doc','var(--accent)']];
const choix = t => REGLES.find(r=>r[0].test(t)) || [null,'chart','var(--accent)'];
const pastille = (k,c) => '<span class="tbp-ic" style="--c:'+c+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICO[k]+'</svg></span>';

function habiller(){
  const k = typeof key==='function' ? key() : (S.route||''), on = estTB(k);
  document.body.classList.toggle('tbp', on); if(!on) return;
  document.querySelectorAll('#pg .kpi > .l').forEach(l=>{ if(l.parentNode.querySelector(':scope > .tbp-kh')) return;
    const r=choix(l.textContent), h=document.createElement('div'); h.className='tbp-kh'; h.innerHTML=pastille(r[1],r[2]);
    l.parentNode.insertBefore(h,l); h.appendChild(l); });
  /* évolution écrite en texte (« +23,61 % vs N-1 ») : le pourcentage de tête devient une pastille */
  document.querySelectorAll('#pg .kpi .cmp').forEach(c=>{ if(c.dataset.tbp || c.querySelector('.up,.dn')) return; c.dataset.tbp='1';
    c.innerHTML=c.innerHTML.replace(/^(\s*)([+\-−]\s?\d[\d\s  ,.]*\s?%)/, (m,a,p)=>a+'<span class="'+(p.trim()[0]==='+'?'up':'dn')+'">'+p.replace(/^[+\-−]\s?/,'')+'</span>'); });
}
const render0 = W.render;
W.render = function(){ const out=render0.apply(this, arguments); try { habiller(); } catch(e){ /* l'habillage ne doit jamais empêcher l'affichage de l'écran */ } return out; };

(()=>{ if(document.getElementById('tbp-css')) return; const s=document.createElement('style'); s.id='tbp-css';
  const P='body.tbp #pg ';
  s.textContent=P+'.grid{gap:16px}'
   +P+'.card{border:1px solid var(--line);border-radius:14px;box-shadow:0 1px 2px rgba(36,40,48,.04),0 4px 14px rgba(36,40,48,.03);background:var(--surface)}'
   +P+'.card .card{box-shadow:none;border:0;padding:0;border-radius:0}'
   +P+'.card .ch{align-items:center;margin-bottom:14px}'+P+'.card .ch h3{font-size:14.5px;font-weight:650;color:var(--ink);letter-spacing:0}'
   +P+'.card .ch .mini{color:var(--ink-3)}'
   +P+'.card .ch .more{font-size:12px;font-weight:600;text-decoration:none;color:var(--ink-2);border:1px solid var(--line);border-radius:8px;padding:4px 10px;background:var(--surface)}'
   +P+'.card .ch .more:hover{background:var(--neutral-50);text-decoration:none}'
   /* indicateurs */
   +P+'.kpi{display:flex;flex-direction:column;gap:6px;transition:box-shadow .15s,border-color .15s}'
   +P+'.kpi:hover{border-color:var(--neutral-300);box-shadow:0 6px 18px rgba(36,40,48,.08)}'
   +P+'.tbp-kh{display:flex;align-items:center;gap:10px;margin-bottom:2px}'
   +P+'.kpi .l{margin:0;font-size:12.5px;font-weight:550;color:var(--ink-3)}'
   +P+'.kpi .v{font-family:inherit;font-size:26px;font-weight:700;color:var(--ink);letter-spacing:-.4px;line-height:1.15;font-variant-numeric:tabular-nums}'
   +P+'.kpi .u{font-size:13px;font-weight:500;color:var(--ink-3)}'
   +P+'.kpi .cmp{font-size:12px;color:var(--ink-3);align-items:center;margin-top:2px}'
   +P+'.kpi .cmp .up,'+P+'.kpi .cmp .dn{display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-weight:650;padding:2px 8px;border-radius:999px}'
   +P+'.kpi .cmp .up{background:#E7F4EE;color:var(--ok)}'+P+'.kpi .cmp .up::before{content:"▲";font-size:8.5px}'
   +P+'.kpi .cmp .dn{background:#FBE9EE;color:var(--danger)}'+P+'.kpi .cmp .dn::before{content:"▼";font-size:8.5px}'
   +'.tbp-ic{width:34px;height:34px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;color:var(--c);background:color-mix(in srgb,var(--c) 11%,transparent);flex:0 0 34px}.tbp-ic svg{width:18px;height:18px}'
   /* barres, badges, tableaux */
   +P+'.bar{height:8px;border-radius:999px;background:var(--neutral-100)}'+P+'.bar i{border-radius:999px}'
   +P+'.bg{border-radius:999px;padding:2px 9px;font-weight:600}'
   +P+'.card table th{background:transparent;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--ink-3);border-bottom:1px solid var(--line)}'
   +P+'.card table td{border-bottom:1px solid var(--neutral-100)}'+P+'.card table tbody tr:hover td{background:var(--neutral-50)}'
   +P+'.card .tw{border:0;border-radius:10px}'
   +P+'.tfoot{border-radius:0 0 14px 14px}'
   /* cartes « tranche » cliquables (balance âgée) */
   +P+'.card.tranche{box-shadow:none;transition:border-color .15s,box-shadow .15s}'+P+'.card.tranche:hover{box-shadow:0 6px 18px rgba(36,40,48,.08)}';
  document.head.appendChild(s); })();
})();
