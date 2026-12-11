/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — FRAGMENTS RÉUTILISABLES
   Pastilles, états d'écran, pagination, barre de filtres, graphiques, champs.
   ══════════════════════════════════════════════════════════════════ */

const badge = (e,l) => {
  const m={1:'bg-n',2:'bg-i',3:'bg-w',4:'bg-i',5:'bg-i',6:'bg-o',7:'bg-d',8:'bg-n'};
  return '<span class="bg '+(m[e]||'bg-n')+'">'+esc(l)+'</span>';
};
function skeleton(rows){
  let h='<div class="tw" style="padding:14px">';
  for(let i=0;i<(rows||6);i++) h+='<div class="skel" style="height:'+(i?16:22)+'px;margin-bottom:12px;width:'+(100-i*4)+'%"></div>';
  return h+'</div>';
}
function emptyState(t,p,acts){
  return '<div class="tw"><div class="empty">'
    +'<svg class="ei" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 5V3M16 5V3"/></svg>'
    +'<h4>'+esc(t)+'</h4><p>'+esc(p)+'</p><div class="ea">'+(acts||'')+'</div></div></div>';
}
function errState(t){
  return '<div class="tw" style="padding:22px"><div class="err-box"><h4>'+esc(t)+'</h4>'
    +'<p>Le serveur n\'a pas répondu dans le délai imparti. Les autres zones de l\'écran restent utilisables.</p>'
    +'<button class="b b-s b-sm" onclick="S.state=\'ok\';document.getElementById(\'stateSel\').value=\'ok\';render()">Réessayer</button></div></div>';
}
function denied(perm){
  return '<div class="denied">'
    +'<svg class="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
    +'<h2>Accès refusé</h2>'
    +"<p>Vous n'avez pas l'autorisation d'accéder à cet écran.</p>"
    +'<p>Permission requise : <code>'+esc(perm)+'</code></p>'
    +'<p style="margin-top:14px"><button class="b b-p" onclick="go(ROLES[S.role].home)">Retour à l\'accueil</button></p></div>';
}
function pager(n,total){
  return '<div class="pager"><span>Affichage de 1 à '+n+' sur '+total+' résultats</span>'
    +'<div class="sp"><button class="b b-s b-sm" disabled>Précédent</button>'
    +'<button class="b b-s b-sm" onclick="toast(\'Page 2\',\'Pagination par clé, jamais OFFSET profond (ENF-02)\')">Suivant</button></div></div>';
}
function chart(vals,prev,h){
  const H=h||120,W=560,max=Math.max(...vals,...(prev||[0]))*1.12;
  const pt=(a,i)=>[(i/(vals.length-1))*W, H-(a/max)*H];
  const path=a=>a.map((v,i)=>{const[x,y]=pt(v,i);return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);}).join(' ');
  let g='';
  for(let i=0;i<=4;i++) g+='<line x1="0" y1="'+(H*i/4)+'" x2="'+W+'" y2="'+(H*i/4)+'" stroke="var(--line)" stroke-width="1"/>';
  const last=pt(vals[vals.length-1],vals.length-1);
  return '<svg viewBox="0 0 '+W+' '+(H+4)+'" style="width:100%;height:auto;overflow:visible">'+g
    +(prev?'<path d="'+path(prev)+'" fill="none" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="4 3"/>':'')
    +'<path d="'+path(vals)+' L '+W+' '+H+' L 0 '+H+' Z" fill="var(--accent)" opacity=".10"/>'
    +'<path d="'+path(vals)+'" fill="none" stroke="var(--accent)" stroke-width="2.2"/>'
    +'<circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="4" fill="var(--accent)"/></svg>';
}
function bars(items){
  const max=Math.max(...items.map(i=>i.v))||1;
  return items.map(i=>'<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">'
    +'<span>'+esc(i.l)+'</span><b class="mini" style="color:var(--ink);font-size:12px">'+F(i.v)+' Ar</b></div>'
    +'<div class="bar"><i style="width:'+(i.v/max*100).toFixed(1)+'%;background:'+(i.c||'var(--accent)')+'"></i></div></div>').join('');
}

/* Champ de formulaire. Options : req obligatoire · ro lecture seule · num montant
   · ta zone de texte · sel liste (val : option choisie, chg : au changement)
   · ph exemple · hint aide · err erreur · type type de saisie · on à la frappe
   · k repère conservant le focus quand la modale se redessine. */
function fld(l,v,o){o=o||{};return '<div class="f'+(o.bad?' bad':'')+'"><label>'+l+(o.req?' <span class="req">*</span>':'')+'</label>'
  +(o.ta?'<textarea '+(o.ro?'readonly':'')+' placeholder="'+(o.ph||'')+'">'+(v||'')+'</textarea>'
    :o.sel?'<select'+(o.k?' data-k="'+o.k+'"':'')+(o.chg?' onchange="'+o.chg+'"':'')+'>'+o.sel.map(x=>'<option'+(o.val!=null&&x===o.val?' selected':'')+'>'+x+'</option>').join('')+'</select>'
    :'<input'+(o.type?' type="'+o.type+'"':'')+' class="'+(o.num?'num':'')+'" value="'+(v==null?'':v)+'" placeholder="'+(o.ph||'')+'" '+(o.ro?'readonly':'')
      +(o.on?' oninput="'+o.on+'"':'')+(o.k?' data-k="'+o.k+'"':'')+'>')
  +(o.hint?'<span class="hint">'+o.hint+'</span>':'')+(o.err?'<span class="err">'+o.err+'</span>':'')+'</div>';}
