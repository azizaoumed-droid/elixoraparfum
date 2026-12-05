(() => {
  const key='elixora-meta-consent';
  let active=false;
  function start(){
    if(active)return;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    active=true;fbq('consent','grant');fbq('init','1858698852058868');fbq('track','PageView');
  }
  window.elixoraTrack=(name,params={},custom=false)=>{if(active)window.fbq(custom?'trackCustom':'track',name,params)};
  const banner=document.getElementById('meta-consent');
  function save(value){try{localStorage.setItem(key,value)}catch{} banner.hidden=true;if(value==='yes')start();else if(active){fbq('consent','revoke');active=false;location.reload()}}
  document.getElementById('meta-accept').onclick=()=>save('yes');
  document.getElementById('meta-refuse').onclick=()=>save('no');
  document.getElementById('meta-settings').onclick=()=>{banner.hidden=false};
  let choice;try{choice=localStorage.getItem(key)}catch{}
  if(choice==='yes')start();else if(choice!=='no')banner.hidden=false;
  document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;try{const host=new URL(a.href).hostname;if(host==='wa.me'||host==='api.whatsapp.com')elixoraTrack('Contact',{channel:'whatsapp'});if(host==='instagram.com'||host==='www.instagram.com'||host==='ig.me'){elixoraTrack('Contact',{channel:'instagram'});elixoraTrack('InstagramClick',{},true)}}catch{}});
})();
