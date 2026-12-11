/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — MA FIDÉLITÉ
   Situation des points de fidélité et des bons d'achat PROPRES AU CLIENT, publiée par SoftShop
   (js/ext/ext-portail.js › fidelite) : programme, carte, solde, valeur, expiration, historique des points,
   bons d'achat réservés au compte (valides, utilisés, expirés).
   Isolation : seuls les comptes de l'utilisateur connecté (P.comptesVisibles) sont affichés ; les bons
   « tout client » (au porteur) ne sont rattachés à aucun compte et n'apparaissent pas.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P, E = s => P.esc(s==null?'':String(s));
P.IC.gift = '<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M3 12h18M12 8v13"/><path d="M12 8c-1.5-3-5-3.5-5-1.2C7 8 9.5 8 12 8zm0 0c1.5-3 5-3.5 5-1.2C17 8 14.5 8 12 8z"/>';
['Valide','Gain'].forEach(s=>{ if(!P.CL.ok.includes(s)) P.CL.ok.push(s); });
['Utilisé','Utilisation'].forEach(s=>{ if(!P.CL.info.includes(s)) P.CL.info.push(s); });
if(!P.CL.neutre.includes('Expiration')) P.CL.neutre.push('Expiration');

const F = () => (P.ERP && P.ERP.fidelite) || null;
const conv = pr => { const c=pr.conv||{}; return c.mode==='montant' ? P.n(c.pts)+' points = '+P.m(c.val)+' en bon d\'achat' : P.n(c.pts)+' points = '+P.n(c.val)+' % de remise'; };
const valeurTxt = (pr, v) => (pr.conv||{}).mode==='montant' ? P.m(v) : P.n(v)+' % de remise';
const tbl = (heads, rows, vide) => rows.length
  ? '<div class="tbl-sc"><table class="tbl"><thead><tr>'+heads.map(h=>'<th'+(h[0]==='>'?' class="r"':'')+'>'+E(h.replace(/^>/,''))+'</th>').join('')+'</tr></thead><tbody>'
    +rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(heads[i][0]==='>'?' class="r"':'')+' data-l="'+E(heads[i].replace(/^>/,''))+'">'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
  : '<p class="mini">'+vide+'</p>';
const typeOp = l => /^Gain/i.test(l) ? 'Gain' : /^Expir/i.test(l) ? 'Expiration' : 'Utilisation';

P.ECR['/fidelite'] = () => {
  const f=F(), ids=P.comptesVisibles();
  if(!f) return P.page('Ma fidélité','Points de fidélité et bons d\'achat','', P.carte('', '<p>Le programme de fidélité est géré par SoftShop. Votre situation sera disponible après la prochaine synchronisation avec l\'ERP.</p>'));
  const pr=f.programme, Cs=ids.map(id=>({id:id, c:P.compte(id), p:(f.comptes||{})[id]||null})), bons=(f.bons||[]).filter(b=>ids.includes(b.tc));
  const tot=Cs.reduce((s,x)=>s+((x.p&&x.p.solde)||0),0), val=Cs.reduce((s,x)=>s+((x.p&&x.p.valeur)||0),0);
  const valides=bons.filter(b=>b.etat==='Valide'), mtValides=valides.reduce((s,b)=>s+b.m,0);
  const prochains=Cs.map(x=>x.p&&x.p.expire).filter(Boolean).sort((a,b)=>a.split('/').reverse().join('').localeCompare(b.split('/').reverse().join('')));
  const kpis='<div class="kpis">'
    +P.kpi('Points disponibles', P.n(tot), tot>=pr.seuil?'utilisables':'seuil d\'utilisation : '+P.n(pr.seuil)+' points', tot>=pr.seuil?'ok':'')
    +P.kpi('Valeur de vos points', (pr.conv||{}).mode==='montant'?P.m(val):P.n(val)+' %', conv(pr), 'brand')
    +P.kpi('Bons d\'achat valides', valides.length, valides.length?P.m(mtValides)+' à utiliser':'aucun bon à utiliser', valides.length?'ok':'')
    +P.kpi('Prochaine expiration des points', E(prochains[0]||'—'), 'points valables '+P.n(pr.validite)+' mois après l\'achat', '')+'</div>';
  const programme=P.carte(E(pr.nom)+(pr.code?' <span class="mini">· '+E(pr.code)+'</span>':''),
    '<dl class="dl"><dt>Statut</dt><dd>'+(pr.actif?P.badge('Actif'):P.badge('Inactif'))+'</dd><dt>Période</dt><dd>'+E(pr.debut)+' → '+E(pr.fin)+'</dd>'
    +'<dt>Conversion</dt><dd>'+E(conv(pr))+'</dd><dt>Seuil d\'utilisation</dt><dd>'+P.n(pr.seuil)+' points</dd><dt>Validité des points</dt><dd>'+P.n(pr.validite)+' mois après l\'achat</dd></dl>'
    +'<p class="mini">Vos points et bons d\'achat s\'utilisent en paiement en magasin, en caisse ou sur vos factures.</p>');
  const comptes=Cs.map(x=>{ const p=x.p, nom=x.c?x.c.nom:x.id;
    if(!p) return P.carte(E(nom)+' <span class="mini">· '+x.id+'</span>', '<p class="mini">Aucun point de fidélité sur ce compte.</p>');
    const manque=Math.max(0, pr.seuil-p.solde);
    return P.carte(E(nom)+' <span class="mini">· '+x.id+'</span>',
      '<div class="grid3"><div><h4>Carte de fidélité</h4><p><b>'+E(p.carte||'Non attribuée')+'</b></p></div>'
      +'<div><h4>Solde</h4><p><b style="font-size:20px">'+P.n(p.solde)+'</b> points</p><p class="mini">'+(manque?'Encore '+P.n(manque)+' points avant de pouvoir les utiliser':'Valeur : '+E(valeurTxt(pr, p.valeur)))+'</p></div>'
      +'<div><h4>Expiration</h4><p>'+E(p.expire||'—')+'</p><p class="mini">Points du dernier achat</p></div></div>'
      +'<h4 style="margin-top:12px">Historique des points</h4>'
      +tbl(['Date','Opération','Type','>Points'], (p.h||[]).map(h=>[E(h[0]), E(h[1]), P.badge(typeOp(h[1])), '<b style="color:'+(h[2]>0?'var(--ok)':'var(--bad)')+'">'+(h[2]>0?'+':'')+P.n(h[2])+'</b>']), 'Aucun mouvement de points.')); }).join('');
  const multi=ids.length>1;
  const tabBons=P.carte('Mes bons d\'achat', tbl(['N° du bon'].concat(multi?['Compte']:[]).concat(['>Montant','Émis le','Valable jusqu\'au','État','Utilisé sur']),
    bons.sort((a,b)=>(a.etat==='Valide'?0:1)-(b.etat==='Valide'?0:1)).map(b=>['<b>'+E(b.n)+'</b>'].concat(multi?[E((P.compte(b.tc)||{}).nom||b.tc)]:[])
      .concat([P.m(b.m), E(b.emis), E(b.valid), P.badge(b.etat), E(b.usage||'—')])),
    'Aucun bon d\'achat réservé à votre compte.'));
  return P.page('Ma fidélité', 'Points de fidélité et bons d\'achat de '+(multi?'vos '+ids.length+' comptes':E((P.compte(ids[0])||{}).nom||ids[0]))+' · situation publiée par SoftShop', '',
    kpis+tabBons+comptes+programme);
};

/* ══ Consultation des points SANS CONNEXION (écran de connexion › « Consulter mes points de fidélité ») ══
   Fonction distincte de l'espace client : le numéro de carte est la seule clé. Affiche uniquement le solde, la valeur,
   le seuil d'utilisation, l'expiration et les derniers mouvements de points ; aucune autre donnée du compte
   (commandes, factures, encours, bons d'achat) ; nom du titulaire masqué.
   Après 5 numéros inconnus, la recherche est suspendue 30 s (limite les essais au hasard). */
const norm = s => String(s||'').toUpperCase().replace(/\s+/g,'');
const chiffres = s => norm(s).replace(/\D/g,'');
const masque = n => String(n||'').split(' ').map(w=>w.length>2 ? w.slice(0,2)+'•'.repeat(Math.min(w.length-2,6)) : w).join(' ');
const FP = {echecs:0, bloqueJusqua:0};
P.fidPublic = () => P.modal(P.ic('gift',18)+' Consulter mes points de fidélité',
  '<p class="mini">Saisissez ou scannez le numéro de votre carte de fidélité. Aucune connexion n\'est nécessaire.</p>'
  +'<form class="form" onsubmit="event.preventDefault();P.fidPublicVoir()" autocomplete="off"><label>N° de carte<input id="fp-carte" placeholder="FID-000142" required autofocus></label>'
  +'<button class="btn btn-p" type="submit" style="margin-top:10px">Consulter</button></form><div id="fp-res" style="margin-top:14px" aria-live="polite"></div>', '', 'm');
P.fidPublicVoir = () => { const res=document.getElementById('fp-res'), v=(document.getElementById('fp-carte')||{}).value||'', f=F();
  if(Date.now()<FP.bloqueJusqua) return res.innerHTML='<div class="alerte" role="alert">Trop d\'essais : réessayez dans '+Math.ceil((FP.bloqueJusqua-Date.now())/1000)+' s.</div>';
  if(!f || !f.programme) return res.innerHTML='<div class="alerte" role="alert">Le programme de fidélité n\'est pas encore disponible. Réessayez plus tard.</div>';
  const C=f.comptes||{}, n=norm(v), d=chiffres(v);
  const id=Object.keys(C).find(k=>C[k].carte && norm(C[k].carte)===n) || (d.length>=4 ? Object.keys(C).find(k=>C[k].carte && chiffres(C[k].carte)===d) : null);
  if(!id){ FP.echecs++; if(FP.echecs>=5){ FP.echecs=0; FP.bloqueJusqua=Date.now()+30000; }
    return res.innerHTML='<div class="alerte" role="alert">Aucune carte ne correspond à ce numéro. Vérifiez le numéro imprimé sur votre carte.</div>'; }
  FP.echecs=0; const p=C[id], pr=f.programme, manque=Math.max(0,(pr.seuil||0)-p.solde);
  let nom=''; try{ nom=(P.compte(id)||{}).nom||''; }catch(e){}
  res.innerHTML='<div class="carte" style="padding:14px 16px"><p class="mini">'+E(pr.nom||'Programme fidélité')+(nom?' · titulaire '+E(masque(nom)):'')+' · carte <b>'+E(p.carte)+'</b></p>'
    +'<div class="grid3" style="margin-top:8px"><div><h4>Solde</h4><p><b style="font-size:22px">'+P.n(p.solde)+'</b> points</p></div>'
    +'<div><h4>Valeur</h4><p>'+(manque?'<span class="mini">Encore '+P.n(manque)+' points avant de pouvoir les utiliser</span>':E(valeurTxt(pr,p.valeur)))+'</p></div>'
    +'<div><h4>Expiration</h4><p>'+E(p.expire||'—')+'</p></div></div>'
    +'<h4 style="margin-top:12px">Derniers mouvements</h4>'
    +tbl(['Date','Opération','>Points'], (p.h||[]).slice(0,5).map(h=>[E(h[0]), P.badge(typeOp(h[1])), '<b style="color:'+(h[2]>0?'var(--ok)':'var(--bad)')+'">'+(h[2]>0?'+':'')+P.n(h[2])+'</b>']), 'Aucun mouvement de points.')
    +'<p class="mini" style="margin-top:10px">'+E(conv(pr))+' · pour le détail et vos bons d\'achat, connectez-vous à votre espace client.</p></div>'; };
})();
