/* Lógica pura: repeticiones, lenguaje natural, calendario (.ics) */
const L=(()=>{
const pad=n=>String(n).padStart(2,'0');
const UL={minutes:['minuto','minutos'],hours:['hora','horas'],days:['día','días'],weeks:['semana','semanas'],months:['mes','meses'],years:['año','años']};
const DS=['dom','lun','mar','mié','jue','vie','sáb'];
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const WD='(domingo|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)';
const wdIdx=s=>({domingo:0,lunes:1,martes:2,miercoles:3,'miércoles':3,jueves:4,viernes:5,sabado:6,'sábado':6})[s.toLowerCase()];
const key=d=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const local=ms=>{const d=new Date(ms);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};

function add(ms,n,u){
  if(u==='minutes')return ms+n*6e4;
  if(u==='hours')return ms+n*36e5;
  const d=new Date(ms);
  if(u==='days')d.setDate(d.getDate()+n);
  else if(u==='weeks')d.setDate(d.getDate()+7*n);
  else if(u==='months')d.setMonth(d.getMonth()+n);
  else d.setFullYear(d.getFullYear()+n);
  return d.getTime();
}
function step(r,x){
  if(r.rep==='interval')return add(x,r.n||1,r.unit);
  if(r.rep==='weekdays'&&r.days&&r.days.length){
    const d=new Date(x);
    for(let i=0;i<7;i++){d.setDate(d.getDate()+1);if(r.days.includes(d.getDay()))return d.getTime()}
  }
  return null;
}
const ended=(r,t)=>r.end&&t>new Date(r.end+'T23:59:59').getTime();
/* Siguiente aparición posterior a "from" */
function next(r,from){
  let t=r.due,g=0;
  do{t=step(r,t);g++}while(t!==null&&t<=from&&g<9999);
  return t===null||ended(r,t)?null:t;
}
/* Apariciones dentro de [from,to) */
function occ(r,from,to){
  const o=[];let t=r.due,g=0;
  while(t!==null&&t<to&&g<1500){
    if(t>=from)o.push(t);
    if(r.rep==='none')break;
    t=step(r,t);if(t!==null&&ended(r,t))break;g++;
  }
  return o;
}
function repText(r){
  if(r.rep==='interval'){const n=r.n||1;return n===1?'cada '+UL[r.unit][0]:`cada ${n} ${UL[r.unit][1]}`}
  if(r.rep==='weekdays'){const d=r.days||[];return d.length===7?'cada día':d.map(i=>DS[i]).join(', ')}
  return '';
}

/* Lenguaje natural: "cada 2 semanas el lunes a las 9 pagar alquiler" */
function parse(src,now=new Date()){
  let t=' '+src.replace(/[,;]/g,' ')+' ',m;
  const cut=re=>{const x=t.match(re);if(x)t=t.replace(re,' ');return x};
  const o={rep:'none',n:1,unit:'weeks',days:[]};
  const d=new Date(now);let dateSet=false,h=null,mi=0,rel=null,wd=null,dm=null;

  if(m=cut(new RegExp(' (?:cada|todos los|todas las) '+WD+'s? ','i'))){o.rep='weekdays';o.days=[wdIdx(m[1])];wd=o.days[0]}
  else if(m=cut(/ (?:cada|todos los|todas las) (\d+ )?(minutos?|horas?|d[ií]as?|semanas?|mes(?:es)?|a[nñ]os?) /i)){
    const u=m[2].toLowerCase();
    o.rep='interval';o.n=parseInt(m[1])||1;
    o.unit=u.startsWith('min')?'minutes':u.startsWith('hor')?'hours':u[0]==='d'?'days':u.startsWith('sem')?'weeks':u.startsWith('mes')?'months':'years';
  }
  if(cut(/ por la ma[ñn]ana /i))h=9;
  else if(cut(/ por la tarde /i))h=17;
  else if(cut(/ por la noche /i))h=21;

  if(m=cut(/ en (\d+) (minutos?|min|horas?|h|d[ií]as?|semanas?) /i)){
    const n=+m[1],u=m[2].toLowerCase();
    rel=u.startsWith('m')?n*6e4:u[0]==='h'?n*36e5:u[0]==='d'?n*864e5:n*6048e5;
  }else if(cut(/ pasado ma[ñn]ana /i)){d.setDate(d.getDate()+2);dateSet=true}
  else if(cut(/ ma[ñn]ana /i)){d.setDate(d.getDate()+1);dateSet=true}
  else if(cut(/ hoy /i))dateSet=true;
  else if(cut(/ esta noche /i)){dateSet=true;h=21}

  if(rel===null&&!dateSet&&wd===null&&(m=cut(new RegExp(' (?:el |este |pr[oó]ximo )?'+WD+' ','i'))))wd=wdIdx(m[1]);
  if(wd!==null&&rel===null&&!dateSet){let k=(wd-d.getDay()+7)%7;if(k===0)k=7;d.setDate(d.getDate()+k);dateSet=true}
  if(rel===null&&!dateSet&&(m=cut(new RegExp(' el (\\d{1,2})(?: de ('+MESES.join('|')+'))? ','i'))))dm={dd:+m[1],mon:m[2]?MESES.indexOf(m[2].toLowerCase()):null};

  const setT=(g1,g2,suf,part)=>{
    h=+g1;mi=+(g2||0);suf=(suf||'').toLowerCase();part=(part||'').toLowerCase();
    if((suf==='pm'||part==='tarde'||part==='noche')&&h<12)h+=12;
    if(suf==='am'&&h===12)h=0;
  };
  if(m=cut(/ (?:a las|a la|sobre las|sobre la) (\d{1,2})(?:[:.h](\d{2}))? ?(am|pm|h)?(?: de la (tarde|noche|ma[ñn]ana))? /i))setT(m[1],m[2],m[3],m[4]);
  else if(m=cut(/ (\d{1,2})[:.h](\d{2}) ?(am|pm)? /i))setT(m[1],m[2],m[3]);
  else if(m=cut(/ (\d{1,2}) ?(am|pm|h) /i))setT(m[1],0,m[2]);

  let due,found={date:false,time:h!==null||rel!==null};
  if(rel!==null){due=now.getTime()+rel;found.date=found.time=true}
  else if(dm){
    d.setDate(dm.dd);if(dm.mon!==null)d.setMonth(dm.mon);
    d.setHours(h??9,mi,0,0);
    if(d<now){dm.mon!==null?d.setFullYear(d.getFullYear()+1):d.setMonth(d.getMonth()+1)}
    due=d.getTime();found.date=found.time=true;
  }else if(dateSet||h!==null){
    d.setHours(h??9,mi,0,0);
    if(!dateSet&&d<now)d.setDate(d.getDate()+1);
    due=d.getTime();found.date=found.time=true;
  }else{
    d.setHours(d.getHours()+1,0,0,0);due=d.getTime();
  }
  let title=t.replace(/\s+/g,' ').trim().replace(/^(recu[eé]rdame|recordarme|recordar)\s+(que\s+)?/i,'');
  title=title.charAt(0).toUpperCase()+title.slice(1);
  return {...o,title,due,found};
}

/* Exportar a .ics (con repetición y alarma) */
const icsP=(ms,tz)=>{
  if(!tz){const d=new Date(ms);return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`}
  const p={};new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value);
  return `${p.year}${p.month}${p.day}T${p.hour}${p.minute}00`;
};
const stamp=()=>new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
const dt=(k,ms,tz)=>tz?`${k};TZID=${tz}:${icsP(ms,tz)}`:`${k}:${icsP(ms)}`;
const esc=s=>String(s||'').replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n');
function ics(list,tz){
  const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Recuerdame//ES','CALSCALE:GREGORIAN'];
  list.forEach(r=>{
    const U=r.end?';UNTIL='+r.end.replace(/-/g,'')+'T235959'+(tz?'Z':''):'';
    let rr='';
    if(r.rep==='interval')rr=`RRULE:FREQ=${{minutes:'MINUTELY',hours:'HOURLY',days:'DAILY',weeks:'WEEKLY',months:'MONTHLY',years:'YEARLY'}[r.unit]};INTERVAL=${r.n||1}${U}`;
    else if(r.rep==='weekdays'&&r.days.length)rr=`RRULE:FREQ=WEEKLY;BYDAY=${r.days.map(i=>['SU','MO','TU','WE','TH','FR','SA'][i]).join(',')}${U}`;
    const desc=[r.notes,...(r.sub||[]).map(s=>(s.d?'☑ ':'☐ ')+s.t)].filter(Boolean).join('\n');
    out.push('BEGIN:VEVENT','UID:'+r.id+'@recuerdame','DTSTAMP:'+stamp(),dt('DTSTART',r.due,tz),dt('DTEND',r.due+9e5,tz),
      'SUMMARY:'+esc(r.title),'DESCRIPTION:'+esc(desc),rr,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(r.title),'TRIGGER:-PT'+(r.adv||0)+'M','END:VALARM','END:VEVENT');
  });
  out.push('END:VCALENDAR');
  return out.filter(Boolean).join('\r\n');
}
return {key,local,next,occ,repText,parse,ics,UL};
})();
if(typeof module!=='undefined')module.exports=L;
