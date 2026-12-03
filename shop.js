const $ = selector => document.querySelector(selector);
const esc = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => new Intl.NumberFormat('fr-MA',{maximumFractionDigits:2}).format(value)+' DH';
const price = p => p.offer || p.price;
const track=(...args)=>window.elixoraTrack?.(...args);
const productEvent=p=>({content_ids:[p.id],content_name:p.name,content_type:'product',value:price(p),currency:'MAD'});
let trackedCheckout=null;
const packId = 'pack';
const packModes = {
  duo:['Pour elle','Pour elle','Pour lui','Pour lui'],
  women:Array(4).fill('Pour elle'),
  men:Array(4).fill('Pour lui')
};
let products=[], filter='Tous', basket={}, retry=null, phone, timer;
try {basket=JSON.parse(localStorage.getItem('elixora-basket'))||{}} catch {}
function prepareOrder(id, details) {
  const items=lines();
  if (!items.length) throw new Error('Votre panier est vide.');
  const total=items.reduce((sum,p)=>sum+price(p)*p.qty,0);
  const message=[
    'Bonjour Élixora Parfum, je souhaite passer la commande '+id+'.',
    '',
    ...items.map(p=>p.qty+' × '+p.name+' — '+money(price(p))+' / unité'+(p.selection?'\n  '+p.selection.join(' · '):'')),
    '',
    'Sous-total articles : '+money(total),
    items.every(p=>p.selection)?'Livraison : offerte pour ce pack':'Livraison : à confirmer avec la boutique'+(items.some(p=>p.selection)?' (offerte pour le pack découverte)':''),
    'Nom : '+details.name.trim(),
    'Ville : '+details.city.trim(),
    'Adresse : '+details.address.trim()
  ].join('\n');
  return {id,message,link:'https://wa.me/'+phone+'?text='+encodeURIComponent(message)};
}
function say(message) {
  $('#toast').textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#toast').textContent='',2000);
}
function renderProducts() {
  const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const terms=normalize($('#catalogue-search').value.trim()).split(/\s+/).filter(Boolean);
  const visible=products.filter(p=>{
    const matchesCategory=filter==='Tous'||p.category===filter||(filter==='Packs'&&p.offer);
    const title=normalize(p.name);
    return matchesCategory&&terms.every(term=>title.includes(term));
  });
  document.querySelectorAll('.filters [data-filter]').forEach(b=>{
    const selected=b.dataset.filter===filter;
    b.classList.toggle('active',selected);
    b.setAttribute('aria-pressed',String(selected));
  });
  $('#products').innerHTML=visible.map(p=>`<article class="card" data-product="${esc(p.id)}"><div class="photo${/^\/img\/(?:p[0-4]|parfums\/[a-z0-9-]+)\.webp$/.test(p.image)?' product-photo':''}">${p.image?`<img src="${esc(p.image.replace(/^\/img\//,'./img/'))}" alt="${esc(p.name)}" loading="lazy">`:'<span class="photo-pending">Photo à venir</span>'}${!p.available||p.badge||p.offer?`<span class="badge">${esc(!p.available?'Indisponible':p.badge||'Offre')}</span>`:''}</div><div class="card-body"><p class="category">${esc(p.category)}</p><h3>${esc(p.name)}</h3><p class="desc">${esc(p.description)}</p><div class="card-buy"><strong>${p.offer?`<del class="old">${money(p.price)}</del>`:''}${money(price(p))}</strong><button class="button" ${p.id===packId?'data-compose':`data-add="${esc(p.id)}"`} ${p.available?'':'disabled'}>${p.id===packId?'Composer mon pack':'Ajouter au panier'}</button></div></div></article>`).join('')||'<p>Aucun parfum dans cette sélection.</p>';
}
function packSelection(ids) {
  if (ids.length!==4 || new Set(ids).size!==4) return null;
  const selected=ids.map(id=>products.find(p=>p.id===id&&p.available));
  if (selected.some(p=>!p)) return null;
  const women=selected.filter(p=>p.category==='Pour elle').length;
  const men=selected.filter(p=>p.category==='Pour lui').length;
  return women+men===4 && [0,2,4].includes(women) ? selected : null;
}
function lines() {
  return Object.entries(basket).flatMap(([key,count])=>{
    if (!Number.isInteger(count)||count<1) return [];
    const pack=key.startsWith(packId+':');
    const product=products.find(p=>p.id===(pack?packId:key)&&p.available);
    const selection=pack?packSelection(key.slice(packId.length+1).split(',')):null;
    if (!product||(pack?!selection:key===packId)) return [];
    return [{...product,key,qty:Math.min(count,20),selection:selection?.map(p=>p.name)}];
  });
}
function renderPackChoices() {
  const mode=$('#pack-mode').value;
  $('#pack-error').textContent='';
  $('#pack-choices').innerHTML=packModes[mode].map((category,i)=>{
    const group=category==='Pour elle'?'Femme':'Homme';
    const options=products.filter(p=>p.available&&p.category===category);
    return `<label>Parfum ${i+1} · ${group}<select name="perfume" required><option value="">Choisir un parfum</option>${options.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>`;
  }).join('');
}
$('#pack-mode').addEventListener('change',renderPackChoices);
$('#pack-form').addEventListener('submit',event=>{
  event.preventDefault();
  const ids=new FormData(event.currentTarget).getAll('perfume');
  if (!packSelection(ids)) {
    $('#pack-error').textContent='Choisissez quatre parfums différents.';
    return;
  }
  change(packId+':'+ids.sort().join(','),1,true);
  $('#pack-dialog').close();
  $('#cart').showModal();
});
function renderCart() {
  const rows=lines();
  $('#count').textContent=rows.reduce((total,p)=>total+p.qty,0);
  $('#cart-items').innerHTML=rows.map(p=>`<div class="cart-row"><div><strong>${esc(p.name)}</strong>${p.selection?`<br><small>${esc(p.selection.join(' · '))}</small>`: ''}<br>${money(price(p)*p.qty)}</div><div class="stepper"><button data-minus="${esc(p.key)}" aria-label="Retirer une unité de ${esc(p.name)}">−</button><span>${p.qty}</span><button data-plus="${esc(p.key)}" aria-label="Ajouter une unité de ${esc(p.name)}" ${p.qty===20?'disabled':''}>+</button></div></div>`).join('')||'<p>Votre panier est vide.</p>';
  $('#checkout').hidden=!rows.length;
  $('#total').textContent=money(rows.reduce((sum,p)=>sum+price(p)*p.qty,0));
}
function loadShop() {
  ({products,phone}=window.elixoraCatalogue);
  renderProducts();
  renderCart();
}
function resetOrderLink() {
  $('#whatsapp-link').hidden=true;
  $('#instagram-order').hidden=true;
  $('#instagram-message').value='';
  $('#cart-notice').textContent='';
}
function change(id,delta,composed=false) {
  const before=basket[id]||0;
  basket[id]=Math.max(0,Math.min(20,before+delta));
  const item=lines().find(p=>p.key===id);
  if (item && basket[id]>before) {
    track('AddToCart',{...productEvent(item),contents:[{id:item.id,quantity:basket[id]-before,item_price:price(item)}]});
    if (composed) track('PackDiscovery',productEvent(item),true);
  }
  if (!basket[id]) delete basket[id];
  try {localStorage.setItem('elixora-basket',JSON.stringify(basket))} catch {}
  retry=null;
  resetOrderLink();
  renderCart();
}
$('#checkout').addEventListener('input',()=>{retry=null;resetOrderLink()});
$('#checkout').addEventListener('submit',event=>{
  event.preventDefault();
  resetOrderLink();
  try {
    if (!retry) {
      const random=crypto.getRandomValues(new Uint8Array(8));
      retry='ELX-'+Array.from(random,n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
    }
    const details=Object.fromEntries(new FormData(event.currentTarget));
    if (Object.values(details).some(value=>!value.trim())) {
      throw new Error('Renseignez votre nom, votre ville et votre adresse.');
    }
    const result=prepareOrder(retry,details);
    if (trackedCheckout!==retry) {
      const items=lines();
      track('InitiateCheckout',{
        content_ids:[...new Set(items.map(p=>p.id))],
        contents:items.map(p=>({id:p.id,quantity:p.qty,item_price:price(p)})),
        content_type:'product',num_items:items.reduce((n,p)=>n+p.qty,0),
        value:items.reduce((n,p)=>n+price(p)*p.qty,0),currency:'MAD'
      });
      if (typeof window.fbq==='function') trackedCheckout=retry;
    }
    if (event.submitter?.value==='instagram') {
      $('#instagram-message').value=result.message;
      $('#instagram-order').hidden=false;
      $('#cart-notice').textContent='Référence '+result.id+'. Copiez le récapitulatif pour l’envoyer sur Instagram.';
      $('#copy-instagram').focus();
    } else {
      $('#whatsapp-link').href=result.link;
      $('#whatsapp-link').hidden=false;
      $('#cart-notice').textContent='Référence '+result.id+'. Envoyez le message dans WhatsApp pour transmettre votre commande.';
      track('Contact',{channel:'whatsapp'});
      window.location.assign(result.link);
    }
  } catch(error) {
    $('#cart-notice').textContent=error.message;
  }
});
$('#copy-instagram').addEventListener('click',async()=>{
  const message=$('#instagram-message');
  try {
    await navigator.clipboard.writeText(message.value);
    $('#cart-notice').textContent='Récapitulatif copié.';
  } catch {
    message.focus();
    message.select();
    $('#cart-notice').textContent='Le récapitulatif est sélectionné. Vous pouvez le copier manuellement.';
  }
});
document.addEventListener('click',event=>{
  const card=event.target.closest('[data-product]');
  if (card && !event.target.closest('button,a')) {
    const product=products.find(p=>p.id===card.dataset.product);
    if (product) track('ViewContent',productEvent(product));
  }
  const button=event.target.closest('button,a');
  if (!button) return;
  const d=button.dataset;
  if ('filter' in d) {filter=d.filter;$('#catalogue-search').value='';renderProducts()}
  if ('cart' in d) {renderCart();$('#cart').showModal()}
  if ('close' in d) button.closest('dialog').close();
  if ('compose' in d) {
    const pack=products.find(p=>p.id===packId&&p.available);
    if (!pack) return;
    track('ViewContent',productEvent(pack));
    $('#pack-form').reset();
    $('#pack-price').textContent=money(price(pack))+' · Livraison offerte pour ce pack';
    renderPackChoices();
    $('#pack-dialog').showModal();
  }
  if ('add' in d) {change(d.add,1);say('Panier mis à jour')}
  if ('minus' in d) change(d.minus,-1);
  if ('plus' in d) change(d.plus,1);
});
$('#search-form').addEventListener('submit',event=>{
  event.preventDefault();
  $('#collection').scrollIntoView();
});
$('#catalogue-search').addEventListener('input',()=>{
  filter='Tous';
  renderProducts();
});
loadShop();
