/* ═══ Caisses : paramétrage des caisses rattachées aux dépôts, avec affectation FACULTATIVE à un site ═══
   Menu : Paramétrage › Organisation › Caisses (route /parametrage/caisses).
   À charger EN DERNIER dans index.html (après ext-etats-perso.js, donc après ext-param.js, ext-depots.js,
   ext-caissier.js, ext-caisse-itinerante.js…), pour que cet écran remplace tout écran Caisses précédent.

   Dépendances :
     · ext-param.js  → X.sites, X.projActif, siteChamp / siteLire / siteLibelle / siteListe
     · data.js       → DB.depots  ([{c:'DEPOT01', n:'DEPOT PRINCIPAL'}, …])
     · core / ext-core → xscr, xmodal, xcard, xtable, xgrid, xsel, xbtn, xb, xpied, xfin, prmActs, fld, esc, sansAccent, toast, modal, render

   Modèle d'une caisse (X.caisses) :
     { code:'CAI01', lib:'CAISSE 01', depot:'DEPOT01', site:'TNR' | '', seuil:0, actif:true }
     site = '' → caisse non affectée à un site.

   API publique pour les autres modules (POS, caissier, caisse itinérante, clôture, états…) :
     caisseListe({actives,site,depot}) · caisseGet(code) · caisseLibelle(code)
     caisseSiteCode(code) · caissesDuSite(site) · caissesDuDepot(depot) · caisseSeuilEcart(code)
     caisseDepotUtilise(depot)                      → pour interdire la suppression d'un dépôt
     caisseUsageAjouter(fn)                         → fn(code) renvoie le nb d'opérations liées (sessions, tickets…)
                                                       ; une caisse utilisée ne peut plus être supprimée
     CAISSE_HOOKS.push((type,caisse)=>…)            → type : 'cree' | 'modifie' | 'supprime'
     événement document « softshop:caisses »        → detail:{type,caisse}
*/
(function(){
if(typeof X==='undefined'||typeof xscr!=='function'||typeof DB==='undefined'){ console.warn('ext-caisse : socle SoftShop indisponible, module ignoré.'); return; }

/* ── Données ─────────────────────────────────────────────────────────────── */
/* Reprend un magasin de caisses déjà présent (X.caisses ou DB.caisses) et complète les champs manquants,
   sans rien retirer : les modules qui lisent déjà ces objets continuent de fonctionner. */
if(!Array.isArray(X.caisses)) X.caisses = Array.isArray(DB.caisses) ? DB.caisses : [];
const depotDefaut = () => { const d=(DB.depots||[])[0]; return d?d.c:'DEPOT01'; };
if(!X.caisses.length){
  const tnr=(X.sites||[]).some(s=>s.code==='TNR')?'TNR':'';
  X.caisses.push({code:'CAI01',lib:'CAISSE 01',depot:depotDefaut(),site:tnr,seuil:0,actif:true},
                 {code:'CAI02',lib:'CAISSE 02',depot:depotDefaut(),site:tnr,seuil:0,actif:true});
}
const norm = c => {
  if(c.code===undefined) c.code = c.c||c.id||'';
  if(c.lib===undefined)  c.lib  = c.designation||c.nom||c.n||c.code;
  if(c.depot===undefined) c.depot = c.dep||c.d||depotDefaut();
  if(c.site===undefined) c.site = '';
  if(c.seuil===undefined) c.seuil = c.ecart!==undefined?+c.ecart||0:0;
  if(c.actif===undefined) c.actif = c.etat?/^(active?|actif)/i.test(String(c.etat)):true;
  return c; };
X.caisses.forEach(norm);

/* Menu : ajoute la route sous « Organisation » si aucun groupe ne la porte déjà */
(function(){ if(typeof PARAM_GROUPES==='undefined') return;
  if(PARAM_GROUPES.some(g=>g[1].indexOf('/parametrage/caisses')>=0)) return;
  const g=PARAM_GROUPES.find(x=>x[0]==='Organisation'); if(!g) return;
  let i=g[1].indexOf('/parametrage/depots'); if(i<0) i=g[1].indexOf('/parametrage/sites');
  g[1].splice(i<0?g[1].length:i+1,0,'/parametrage/caisses'); })();

/* ── API publique ────────────────────────────────────────────────────────── */
window.CAISSE_HOOKS = window.CAISSE_HOOKS || [];
window.CAISSE_USAGES = window.CAISSE_USAGES || [];
window.caisseUsageAjouter = fn => { if(typeof fn==='function') CAISSE_USAGES.push(fn); };
const usages = code => CAISSE_USAGES.reduce((n,f)=>{ try{ return n+(+f(code)||0); }catch(e){ return n; } },0);
const notif = (type,c) => { try{ document.dispatchEvent(new CustomEvent('softshop:caisses',{detail:{type:type,caisse:c}})); }catch(e){}
  CAISSE_HOOKS.forEach(f=>{ try{ f(type,c); }catch(e){ console.warn('CAISSE_HOOKS',e); } }); };
window.caisseListe = o => { o=o||{}; return X.caisses.filter(c=>(!o.actives||c.actif)&&(o.site===undefined||c.site===o.site)&&(o.depot===undefined||c.depot===o.depot)); };
window.caisseGet = code => X.caisses.find(c=>c.code===code)||null;
window.caisseLibelle = code => { const c=caisseGet(code); return c?c.code+' — '+c.lib:(code||'—'); };
window.caisseSiteCode = code => { const c=caisseGet(code); return c?c.site:''; };
window.caissesDuSite = site => caisseListe({site:site||''});
window.caissesDuDepot = depot => caisseListe({depot:depot});
window.caisseSeuilEcart = code => { const c=caisseGet(code); return c?(+c.seuil||0):0; };
window.caisseDepotUtilise = depot => X.caisses.some(c=>c.depot===depot);

/* Un site affecté à des caisses ne peut plus être supprimé (liaison avec Paramétrage › Sites) */
if(typeof window.siteSupp==='function' && !window.siteSupp.__cai){ const o=window.siteSupp;
  window.siteSupp = function(i){ const s=(X.sites||[])[i], n=s?X.caisses.filter(c=>c.site===s.code).length:0;
    if(n) return toast('Suppression impossible','Le site « '+s.code+' » est affecté à '+n+' caisse(s) : retirez d\'abord cette affectation.','err');
    return o.apply(this,arguments); };
  window.siteSupp.__cai = 1; }

/* ── Libellés ────────────────────────────────────────────────────────────── */
const depLib = code => { const p=(DB.depots||[]).find(x=>x.c===code); return p?p.c+' — '+p.n:(code||'—'); };
const siteCell = s => s?esc(siteLibelle(s)):'<span class="mini">— Non affectée</span>';

/* ── Liste ───────────────────────────────────────────────────────────────── */
X.caisseF = {q:'',site:'Tous les sites',etat:'Tous les états',pp:25,pg:1};
const siteOpts = () => ['Tous les sites','Sans site'].concat((X.sites||[]).filter(s=>s.projet===X.projActif).sort((a,b)=>a.code.localeCompare(b.code)).map(s=>siteLibelle(s.code)));
const filtrees = () => { const F=X.caisseF, q=sansAccent(F.q.trim());
  return X.caisses.map((c,i)=>[c,i]).filter(([c])=>
      (!q||sansAccent(c.code+' '+c.lib+' '+depLib(c.depot)+' '+(c.site?siteLibelle(c.site):'')).includes(q))
    &&(F.site==='Tous les sites'||(F.site==='Sans site'?!c.site:(c.site&&siteLibelle(c.site)===F.site)))
    &&(F.etat==='Tous les états'||(F.etat==='Actives')===c.actif))
    .sort((a,b)=>a[0].code.localeCompare(b[0].code)); };

xscr('/parametrage/caisses','Caisses',['Paramétrage','Caisses'],'REFERENTIEL_GESTION',()=>{
  const F=X.caisseF, L=filtrees(), nb=L.length, pages=Math.max(1,Math.ceil(nb/F.pp)), pg=Math.min(F.pg,pages), d=(pg-1)*F.pp, P=L.slice(d,d+F.pp);
  return '<div class="filters"><div class="f"><label>Recherche</label><input class="cai-q" style="width:520px" placeholder="Code ou désignation…" value="'+esc(F.q)+'" oninput="caisseRecherche(this)"></div>'
    +'<div class="f"><label>Site</label>'+xsel(siteOpts(),F.site,'X.caisseF.site=this.value;X.caisseF.pg=1;render()','320px')+'</div>'
    +'<div class="f"><label>État</label>'+xsel(['Tous les états','Actives','Inactives'],F.etat,'X.caisseF.etat=this.value;X.caisseF.pg=1;render()','220px')+'</div></div>'
   +xgrid(xcard('Caisses ('+nb+')',
      xtable(['Code','Désignation','Dépôt','Site','État','Actions'],P.map(([c,i])=>[
        xb(c.code,'i'),esc(c.lib),esc(depLib(c.depot)),siteCell(c.site),xb(c.actif?'Active':'Inactive',c.actif?'o':'w'),
        prmActs([['eye','Voir','caisseVoir('+i+')'],['edit','Modifier','caisseEdit('+i+')'],['trash','Supprimer','caisseSupp('+i+')']])]),
        '<span>'+(nb?'Affichage de '+(d+1)+' à '+(d+P.length)+' sur '+nb+' éléments':'Aucun élément')+'</span>'
        +'<span style="margin-left:auto;display:flex;align-items:center;gap:8px"><label class="mini">Lignes par page</label>'+xsel(['10','25','50'],String(F.pp),'X.caisseF.pp=+this.value;X.caisseF.pg=1;render()','72px')
        +'<button class="b"'+(pg<=1?' disabled':'')+' onclick="X.caisseF.pg='+(pg-1)+';render()">‹ Précédent</button>'
        +'<button class="b b-p" disabled>'+pg+'</button>'
        +'<button class="b"'+(pg>=pages?' disabled':'')+' onclick="X.caisseF.pg='+(pg+1)+';render()">Suivant ›</button></span>'),'c12'));
},{sub:'Paramétrage · caisses rattachées aux dépôts, avec site facultatif',acts:()=>xbtn('Exporter','caisseExport()')+xbtn('+ Nouvelle caisse','caisseEdit(-1)','p')});

window.caisseRecherche = el => { const pos=el.selectionStart; X.caisseF.q=el.value; X.caisseF.pg=1; render();
  const i=document.querySelector('#pg .cai-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } };

/* Export CSV de la liste filtrée (séparateur « ; », ouvrable dans Excel) */
window.caisseExport = () => { const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"',
    rows=[['Code','Désignation','Dépôt','Site','Seuil d\'écart','État']].concat(filtrees().map(([c])=>[c.code,c.lib,depLib(c.depot),c.site?siteLibelle(c.site):'',c.seuil,c.actif?'Active':'Inactive'])),
    blob=new Blob(['\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='caisses.csv'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast('Export terminé',(rows.length-1)+' caisse(s) · caisses.csv','ok'); };

/* ── Fenêtre de saisie ───────────────────────────────────────────────────── */
window.caisseEdit = i => modal('caisse-fiche',String(i<0?'':i));
xmodal('caisse-fiche',a=>{ const i=a===''?-1:+a, nw=i<0, c=nw?{code:'',lib:'',depot:'',site:'',seuil:0,actif:true}:X.caisses[i];
  const deps=DB.depots||[];
  return {s:'m',t:nw?'Nouvelle caisse':'Modifier la caisse',
   b:'<div class="f"><label>Dépôt <span class="req">*</span></label>'
      +(nw?'<select data-k="cad"><option value="">Sélectionner un dépôt…</option>'+deps.map(p=>'<option value="'+esc(p.c)+'">'+esc(p.c+' — '+p.n)+'</option>').join('')+'</select>'
          :'<input value="'+esc(depLib(c.depot))+'" disabled>')+'</div>'
    +'<div style="height:12px"></div><div class="f"><label>Code <span class="req">*</span></label><input data-k="cac" maxlength="20" value="'+esc(c.code)+'"'+(nw?'':' disabled')+' style="text-transform:uppercase">'
      +'<div class="mini" style="margin-top:4px">20 caractères maximum, enregistré en majuscules</div></div>'
    +'<div style="height:12px"></div>'+fld('Désignation',c.lib,{req:1,k:'cal'})
    /* Site : saisie automatique sur les sites créés dans Paramétrage › Sites, affectation facultative */
    +'<div style="height:12px"></div>'+siteChamp(c.site,'casite')
    +'<div style="height:12px"></div><div class="f"><label>Seuil d\'écart toléré à la fermeture</label><input type="number" min="0" step="any" data-k="cas" value="'+esc(String(c.seuil))+'">'
      +'<div class="mini" style="margin-top:4px">Au-delà de ce montant, sur un mode de paiement, le caissier devra justifier l\'écart. 0 = tout écart doit être justifié.</div></div>'
    +'<label class="perm" style="margin-top:12px"><input type="checkbox" data-k="caa"'+(c.actif?' checked':'')+'> <span>Caisse active</span></label>',
   f:xpied(1,'caisseSave('+i+')','Enregistrer')}; });

window.caisseSave = i => { const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']'), nw=i<0,
    code=(nw?g('cac').value:X.caisses[i].code).trim().toUpperCase(), lib=g('cal').value.trim(), depot=nw?g('cad').value:X.caisses[i].depot,
    seuil=parseFloat(String(g('cas').value).replace(',','.')), st=siteLire(m,'casite');
  if(!depot||!code||!lib) return toast('Saisie incomplète','Dépôt, code et désignation sont obligatoires.','err');
  if(X.caisses.some((x,k)=>k!==i&&x.code===code)) return toast('Code déjà utilisé',code+' existe déjà.','err');
  if(!st.ok) return toast('Site introuvable','Choisissez un site de la liste ou laissez le champ vide (caisse non affectée).','err');
  if(isNaN(seuil)||seuil<0) return toast('Seuil invalide','Le seuil d\'écart doit être un montant positif ou nul.','err');
  const o={code:code,lib:lib,depot:depot,site:st.code,seuil:seuil,actif:g('caa').checked};
  let r; if(nw){ X.caisses.push(r=norm(o)); } else { r=Object.assign(X.caisses[i],o); }
  notif(nw?'cree':'modifie',r);
  xfin([nw?'Caisse créée':'Caisse modifiée',r.code+' · '+r.lib+' · '+(r.site?siteLibelle(r.site):'sans site')]); };

/* ── Consultation et suppression ─────────────────────────────────────────── */
window.caisseVoir = i => { const c=X.caisses[i];
  toast(c.code+' · '+c.lib,depLib(c.depot)+' · '+(c.site?siteLibelle(c.site):'non affectée à un site')+' · écart toléré '+c.seuil+' · '+(c.actif?'Active':'Inactive')); };
window.caisseSupp = i => { const c=X.caisses[i], n=usages(c.code);
  if(n) return toast('Suppression impossible','La caisse « '+c.code+' » a '+n+' opération(s) liée(s) : désactivez-la plutôt.','err');
  X.caisses.splice(i,1); notif('supprime',c); render(); toast('Caisse supprimée',c.code+' · '+c.lib,'ok'); };
})();
