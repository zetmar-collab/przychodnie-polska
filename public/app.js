import {REGIONS,KIND,filterItems,sortItems,phoneLinks,safeWebsite,formatHours,copyText} from './core.js';
const $=id=>document.getElementById(id);
const PAGE_SIZE=12;
let items=[],updatedAt='',page=1,savedOnly=false,view=[],installPrompt=null,toastTimer,debounce;
let offlineDataReady=false,offlineWorkerReady=false,offlineUnsupported=false;
function offlineMessage(){
 $('offline-info').textContent=offlineUnsupported?'Przeglądarka nie pozwoliła przygotować trybu offline. Katalog działa z internetem.':offlineDataReady&&offlineWorkerReady?'Katalog zapisany do użytku offline. Połączenia telefoniczne i mapy wymagają odpowiedniej usługi.':'Przygotowywanie katalogu do użytku offline…';
}
let favorites=new Set();
try{const saved=JSON.parse(localStorage.getItem('pp-favorites')||'[]');if(Array.isArray(saved))favorites=new Set(saved.filter(id=>typeof id==='string'));}catch{}
const number=value=>value.toLocaleString('pl-PL');
function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
function icon(name){const paths={pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',phone:'<path d="m7 3 3 5-2 2c1 3 3 5 6 6l2-2 5 3c0 3-2 5-5 4C8 19 3 14 2 7c0-3 2-4 5-4Z"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'};const span=node('span');span.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[name]+'</svg>';return span.firstChild;}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
function filters(){return {query:$('query').value,region:$('region').value,city:$('city').value,kind:$('kind').value,phone:$('has-phone').checked,hours:$('has-hours').checked,favorites:savedOnly};}
function updateCities(){const cities=[...new Set(items.filter(r=>!$('region').value||r.region===$('region').value).map(r=>r.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pl'));const fragment=document.createDocumentFragment();for(const city of cities){const option=node('option');option.value=city;fragment.append(option);}$('cities').replaceChildren(fragment);}
for(const name of REGIONS){const option=node('option','',name[0].toUpperCase()+name.slice(1));option.value=name;$('region').append(option);}
function link(text,href,className='button outline'){const el=node('a',className,text);el.href=href;if(!href.startsWith('tel:')){el.target='_blank';el.rel='noopener noreferrer';}return el;}
function card(item){
 const article=node('article','card');
 const top=node('div','card-top');top.append(node('span','kind-label',KIND[item.kind]||'Placówka'));
 const star=node('button','favorite',favorites.has(item.id)?'★':'☆');star.type='button';star.dataset.action='favorite';star.dataset.id=item.id;star.setAttribute('aria-label',(favorites.has(item.id)?'Usuń z zapisanych: ':'Zapisz: ')+item.name);star.setAttribute('aria-pressed',String(favorites.has(item.id)));top.append(star);
 const title=node('h3','',item.name);
 const location=node('p','location-line',(item.city||'Miejscowość niepodana')+' · '+item.region);
 const address=node('p','place',[item.address||'Adres niepodany w źródle',item.postcode].filter(Boolean).join(', '));
 const details=node('div','details');
 const phone=node('div','detail');phone.append(icon('phone'));const phoneBody=node('div');phoneBody.append(node('strong','','Telefon do placówki'));
 const phones=phoneLinks(item.phone);if(phones.length){phones.forEach((value,i)=>{if(i)phoneBody.append(document.createTextNode(' · '));phoneBody.append(link(value.label,value.href,''));});}else phoneBody.append(node('span','missing',item.phone||'Brak telefonu w źródle'));phone.append(phoneBody);
 const hours=node('div','detail hours');hours.append(icon('clock'));const hoursBody=node('div');hoursBody.append(node('strong','','Godziny według źródła'),node('span',item.hours?'':'missing',formatHours(item.hours)));hours.append(hoursBody);details.append(phone,hours);
 const actions=node('div','card-actions');actions.append(link('Pokaż na mapie ↗','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(item.lat+','+item.lon)));
 const copy=node('button','button outline','Kopiuj');copy.type='button';copy.dataset.action='copy';copy.dataset.id=item.id;copy.setAttribute('aria-label','Kopiuj dane: '+item.name);actions.append(copy);
 const website=safeWebsite(item.website);if(website)actions.append(link('Strona ↗',website,'text-link'));
 actions.append(link('Źródło ↗','https://www.openstreetmap.org/'+item.id,'text-link'));
 article.append(top,title,location,address,details,actions);return article;
}
function updateCounts(){const available=new Set(items.map(item=>item.id));$('saved-count').textContent=number([...favorites].filter(id=>available.has(id)).length);$('all-count').textContent=number(items.length);$('total').textContent=number(items.length);}
function render(reset=true){
 if(reset)page=1;
 const active=filters();view=sortItems(filterItems(items,active,favorites),$('sort').value);
 const pages=Math.max(1,Math.ceil(view.length/PAGE_SIZE));page=Math.min(page,pages);
 const shown=view.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE),fragment=document.createDocumentFragment();
 if(!shown.length){const empty=node('div','empty');empty.append(node('h3','',savedOnly?'Brak zapisanych wyników':'Nie znaleziono placówek'),node('p','',savedOnly?'Zapisz placówkę gwiazdką. Sprawdź też aktywne filtry.':'Zmień miejscowość lub usuń część filtrów. Katalog nie obejmuje wszystkich placówek i nie każdy wpis ma podaną miejscowość.'));fragment.append(empty);}else for(const item of shown)fragment.append(card(item));
 $('list').replaceChildren(fragment);$('list').setAttribute('aria-busy','false');
 $('results-context').textContent=active.region||'CAŁA POLSKA';$('results-title').textContent=savedOnly?'Twoje zapisane placówki':active.city?'Placówki: '+active.city:'Przychodnie i gabinety';
 $('status').textContent=number(view.length)+' wyników'+(view.length?' · pokazano '+number((page-1)*PAGE_SIZE+1)+'–'+number(Math.min(page*PAGE_SIZE,view.length)):'');
 $('page-status').textContent='Strona '+page+' z '+pages;$('previous').disabled=page===1;$('next').disabled=page===pages;
 $('all-tab').classList.toggle('active',!savedOnly);$('saved-tab').classList.toggle('active',savedOnly);$('all-tab').setAttribute('aria-pressed',String(!savedOnly));$('saved-tab').setAttribute('aria-pressed',String(savedOnly));updateCounts();
}
async function load(){
 $('reload').disabled=true;$('list').setAttribute('aria-busy','true');$('status').textContent='Wczytywanie katalogu…';
 try{
  const response=await fetch('./clinics.json',{cache:'reload'});if(!response.ok)throw Error('HTTP '+response.status);const offlineCopy=response.clone();const data=await response.json();
  if(!Array.isArray(data.items)||!data.items.length||!data.items.every(r=>typeof r.id==='string'&&/^(node|way|relation)\/\d+$/.test(r.id)&&typeof r.name==='string'&&typeof r.city==='string'&&typeof r.region==='string'&&REGIONS.includes(r.region)&&typeof r.address==='string'&&Number.isFinite(r.lat)&&Number.isFinite(r.lon)))throw Error('Nieprawidłowa baza');
  items=data.items;updatedAt=data.updatedAt;updateCities();render();
  $('data-date').textContent='Stan danych źródłowych: '+new Date(updatedAt).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw',dateStyle:'long',timeStyle:'short'});
  try{const cache=await caches.open('przychodnie-data');await cache.put(new URL('./clinics.json',location.href),offlineCopy);offlineDataReady=true;}catch{offlineUnsupported=true;}offlineMessage();
 }catch{
  if(items.length){render(false);toast('Nie udało się odświeżyć bazy. Pozostawiono wczytane dane.');}
  else{const empty=node('div','empty');empty.append(node('h3','','Nie udało się wczytać bazy'),node('p','','Sprawdź połączenie z internetem i spróbuj ponownie. Pierwsze uruchomienie wymaga pobrania katalogu.'));const retry=node('button','button primary','Spróbuj ponownie');retry.onclick=load;empty.append(retry);$('list').replaceChildren(empty);$('status').textContent='Baza jest chwilowo niedostępna.';$('list').setAttribute('aria-busy','false');}
 }finally{$('reload').disabled=false;}
}
$('search-form').addEventListener('submit',event=>{event.preventDefault();clearTimeout(debounce);if(!items.length){load();return;}render();$('results').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});$('results').focus({preventScroll:true});});
for(const id of ['query','city'])$(id).addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{if(items.length)render();},180);});
for(const id of ['region','kind','has-phone','has-hours','sort'])$(id).addEventListener('change',()=>{if(id==='region'){$('city').value='';updateCities();}if(items.length)render();});
$('clear').onclick=()=>{$('search-form').reset();updateCities();if(items.length)render();};
$('all-tab').onclick=()=>{savedOnly=false;if(items.length)render();};$('saved-tab').onclick=()=>{savedOnly=true;if(items.length)render();};
for(const [id,direction] of [['previous',-1],['next',1]])$(id).onclick=()=>{page+=direction;render(false);$('results').scrollIntoView({block:'start'});$('results').focus({preventScroll:true});};
$('list').addEventListener('click',async event=>{
 const button=event.target.closest('button[data-action]');if(!button)return;const item=items.find(r=>r.id===button.dataset.id);if(!item)return;
 if(button.dataset.action==='favorite'){
  const next=new Set(favorites);if(next.has(item.id))next.delete(item.id);else next.add(item.id);
  try{localStorage.setItem('pp-favorites',JSON.stringify([...next]));favorites=next;render(false);if(!savedOnly){const nextButton=[...$('list').querySelectorAll('button[data-action="favorite"]')].find(el=>el.dataset.id===item.id);nextButton?.focus({preventScroll:true});}toast(next.has(item.id)?'Dodano do zapisanych na tym urządzeniu.':'Usunięto z zapisanych.');}catch{toast('Przeglądarka zablokowała zapis. Sprawdź ustawienia pamięci witryny.');}
 }else if(button.dataset.action==='copy'){
  try{await navigator.clipboard.writeText(copyText(item));toast('Skopiowano dane placówki.');}catch{const area=node('textarea');area.value=copyText(item);area.setAttribute('aria-label','Dane placówki do skopiowania');const dialog=$('install-dialog');$('install-help').replaceChildren(node('p','','Kopiowanie zostało zablokowane. Zaznacz tekst poniżej i skopiuj go ręcznie.'),area);dialog.showModal();area.focus();area.select();}
 }
});
$('reload').onclick=load;
function connection(){const offline=!navigator.onLine;$('connection').textContent=offline?'Tryb offline':'Dostęp online';$('connection').classList.toggle('offline',offline);}
addEventListener('online',connection);addEventListener('offline',connection);connection();
addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('install').textContent='Zainstaluj aplikację';});
addEventListener('appinstalled',()=>{installPrompt=null;$('install').textContent='Aplikacja zainstalowana';toast('Aplikacja została zainstalowana.');});
$('install').onclick=async()=>{
 if(installPrompt){const prompt=installPrompt;installPrompt=null;try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted')return;}catch{toast('Okno instalacji jest niedostępne. Skorzystaj z menu przeglądarki.');}}
 const ua=navigator.userAgent;let instructions;
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)instructions='Korzystasz już z zainstalowanej aplikacji.';
 else if(/iPhone|iPad|iPod/.test(ua)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)instructions='Na iPhonie i iPadzie otwórz tę stronę w Safari. Wybierz Udostępnij, a następnie Do ekranu początkowego.';
 else if(/Android/.test(ua))instructions='W Chrome otwórz menu ⋮ i wybierz Zainstaluj aplikację lub Dodaj do ekranu głównego. Nazwa opcji zależy od wersji przeglądarki.';
 else instructions='W Chrome lub Edge poszukaj ikony instalacji po prawej stronie paska adresu. Możesz również otworzyć menu przeglądarki i wyszukać opcję instalacji strony jako aplikacji. Jeśli jej nie ma, otwórz stronę w aktualnej wersji Chrome lub Edge w zwykłym oknie.';
 $('install-help').replaceChildren(node('p','',instructions));$('install-dialog').showModal();
};
for(const id of ['close-dialog','dialog-ok'])$(id).onclick=()=>$('install-dialog').close();
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(registration=>{
 const offer=()=>{if(!registration.waiting)return;const banner=node('div','install-update');const text=node('span','','Dostępna jest nowsza wersja aplikacji. ');const button=node('button','button outline','Wczytaj aktualizację');button.onclick=()=>registration.waiting?.postMessage('ACTIVATE');banner.append(text,button);$('results').prepend(banner);};
 if(registration.waiting)offer();registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)offer();});});
 return navigator.serviceWorker.ready;
}).then(()=>{offlineWorkerReady=true;offlineMessage();}).catch(()=>{offlineUnsupported=true;offlineMessage();});
 const previouslyControlled=Boolean(navigator.serviceWorker.controller);let reloading=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading||!previouslyControlled)return;reloading=true;location.reload();});}else{offlineUnsupported=true;offlineMessage();}
await load();
