const $ = selector => document.querySelector(selector);
const esc = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => new Intl.NumberFormat('fr-MA',{maximumFractionDigits:2}).format(value)+' DH';
const price = p => p.offer || p.price;
let products=[], filter='Tous', basket={}, retry=null, phone, timer;
try {basket=JSON.parse(localStorage.getItem('elixora-basket'))||{}} catch {}
function prepareOrder(id, details) {
  const items=lines();
  if (!items.length) throw new Error('Votre panier est vide.');
  const total=items.reduce((sum,p)=>sum+price(p)*p.qty,0);
  const message=[
    'Bonjour Élixora Parfum, je souhaite passer la commande '+id+'.',
    '',
    ...items.map(p=>p.qty+' × '+p.name+' — '+money(price(p))+' / unité'),
    '',
    'Sous-total articles : '+money(total),
    'Livraison : à confirmer avec la boutique',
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
  $('#products').innerHTML=visible.map(p=>`<article class="card"><div class="photo${/^\/img\/(?:p[0-4]|parfums\/[a-z0-9-]+)\.webp$/.test(p.image)?' product-photo':''}">${p.image?`<img src="${esc(p.image.replace(/^\/img\//,'./img/'))}" alt="${esc(p.name)}" loading="lazy">`:'<span class="photo-pending">Photo à venir</span>'}${!p.available||p.badge||p.offer?`<span class="badge">${esc(!p.available?'Indisponible':p.badge||'Offre')}</span>`:''}</div><div class="card-body"><p class="category">${esc(p.category)}</p><h3>${esc(p.name)}</h3><p class="desc">${esc(p.description)}</p><div class="card-buy"><strong>${p.offer?`<del class="old">${money(p.price)}</del>`:''}${money(price(p))}</strong><button class="button" data-add="${esc(p.id)}" aria-label="Ajouter ${esc(p.name)} au panier" ${p.available?'':'disabled'}>Ajouter au panier</button></div></div></article>`).join('')||'<p>Aucun parfum dans cette sélection.</p>';
}
const lines = () => products.flatMap(p=>p.available&&Number.isInteger(basket[p.id])&&basket[p.id]>0?[{...p,qty:Math.min(basket[p.id],20)}]:[]);
function renderCart() {
  const rows=lines();
  $('#count').textContent=rows.reduce((total,p)=>total+p.qty,0);
  $('#cart-items').innerHTML=rows.map(p=>`<div class="cart-row"><div><strong>${esc(p.name)}</strong><br>${money(price(p)*p.qty)}</div><div class="stepper"><button data-minus="${esc(p.id)}" aria-label="Retirer une unité de ${esc(p.name)}">−</button><span>${p.qty}</span><button data-plus="${esc(p.id)}" aria-label="Ajouter une unité de ${esc(p.name)}" ${p.qty===20?'disabled':''}>+</button></div></div>`).join('')||'<p>Votre panier est vide.</p>';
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
function change(id,delta) {
  basket[id]=Math.max(0,Math.min(20,(basket[id]||0)+delta));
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
    if (event.submitter?.value==='instagram') {
      $('#instagram-message').value=result.message;
      $('#instagram-order').hidden=false;
      $('#cart-notice').textContent='Référence '+result.id+'. Copiez le récapitulatif pour l’envoyer sur Instagram.';
      $('#copy-instagram').focus();
    } else {
      $('#whatsapp-link').href=result.link;
      $('#whatsapp-link').hidden=false;
      $('#cart-notice').textContent='Référence '+result.id+'. Envoyez le message dans WhatsApp pour transmettre votre commande.';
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
  const button=event.target.closest('button,a');
  if (!button) return;
  const d=button.dataset;
  if ('filter' in d) {filter=d.filter;$('#catalogue-search').value='';renderProducts()}
  if ('cart' in d) {renderCart();$('#cart').showModal()}
  if ('close' in d) button.closest('dialog').close();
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
