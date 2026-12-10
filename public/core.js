export const REGIONS=['dolnośląskie','kujawsko-pomorskie','lubelskie','lubuskie','łódzkie','małopolskie','mazowieckie','opolskie','podkarpackie','podlaskie','pomorskie','śląskie','świętokrzyskie','warmińsko-mazurskie','wielkopolskie','zachodniopomorskie'];
export const KIND={clinic:'Przychodnia',doctor:'Gabinet lekarski',dentist:'Stomatologia'};
export const normalize=value=>String(value??'').toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const collator=new Intl.Collator('pl',{sensitivity:'base',numeric:true});
export function filterItems(items,filters,favorites=new Set()){
 const query=normalize(filters.query).trim().split(/\s+/).filter(Boolean);
 const city=normalize(filters.city).trim();
 const exactCity=city&&items.some(item=>(!filters.region||item.region===filters.region)&&normalize(item.city)===city);
 return items.filter(item=>(!filters.region||item.region===filters.region)&&(!city||(exactCity?normalize(item.city)===city:normalize(item.city).includes(city)))&&(!filters.kind||item.kind===filters.kind)&&(!filters.phone||phoneLinks(item.phone).length>0)&&(!filters.hours||Boolean(item.hours))&&(!filters.favorites||favorites.has(item.id))&&query.every(word=>normalize([item.name,item.city,item.address,item.postcode,item.speciality,KIND[item.kind],item.region].join(' ')).includes(word)));
}
export function sortItems(items,sort='region'){
 const fields=sort==='name'?['name','region','city']:sort==='city'?['city','region','name']:['region','city','name'];
 return [...items].sort((a,b)=>{for(const key of fields){if(!a[key]&&b[key])return 1;if(a[key]&&!b[key])return -1;const result=collator.compare(a[key],b[key]);if(result)return result;}return a.id.localeCompare(b.id);});
}
export function phoneLinks(value){
 return String(value||'').split(/[;,]/).map(s=>s.trim()).filter(s=>/^\+?[\d\s().-]{5,30}$/.test(s)&&(s.match(/\d/g)||[]).length>=5&&(s.match(/\d/g)||[]).length<=15).map(label=>({label,href:'tel:'+label.replace(/[^\d+]/g,'')}));
}
export function safeWebsite(value){
 try{const url=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);return ['https:','http:'].includes(url.protocol)&&url.hostname.includes('.')&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
export function formatHours(value){
 if(!value)return 'Brak godzin w źródle';
 if(value==='24/7')return 'Całą dobę, 7 dni w tygodniu';
 const days={Mo:'pon.',Tu:'wt.',We:'śr.',Th:'czw.',Fr:'pt.',Sa:'sob.',Su:'niedz.',PH:'święta',SH:'ferie'};
 return value.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b/g,day=>days[day]).replace(/\boff\b/g,'zamknięte').replace(/\bopen\b/g,'otwarte').replace(/\bunknown\b/g,'nieznane');
}
export function copyText(item){return [item.name,[item.address,item.postcode,item.city].filter(Boolean).join(', '),'Woj. '+item.region,'Telefon: '+(item.phone||'brak w źródle'),'Godziny: '+formatHours(item.hours),'Źródło: https://www.openstreetmap.org/'+item.id].join('\n');}
