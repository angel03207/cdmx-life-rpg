// Approximate starting points. Features are projected from the source, never stretched to fit.
export const places=[
 ['CDMX · Tepito',19.44556,-99.12833],
 ['CDMX · Zócalo',19.43261,-99.13322],
 ['CDMX · Bellas Artes',19.4352,-99.1412],
 ['CDMX · Garibaldi',19.4402,-99.1393],
 ['CDMX · La Merced',19.4253,-99.1241],
 ['CDMX · Coyoacán',19.3495,-99.1622],
 ['CDMX · Ángel de la Independencia',19.427,-99.1677],
 ['CDMX · Xochimilco',19.2625,-99.1026],
 ['CDMX · Iztapalapa',19.358,-99.093],
 ['Aguascalientes · Centro',21.8818,-102.296],
 ['Baja California · Mexicali',32.664,-115.477],
 ['Baja California · Tijuana',32.532,-117.036],
 ['Baja California Sur · La Paz',24.161,-110.315],
 ['Campeche · San Francisco de Campeche',19.845,-90.536],
 ['Chiapas · Tuxtla Gutiérrez',16.753,-93.115],
 ['Chihuahua · Centro',28.635,-106.077],
 ['Coahuila · Saltillo',25.421,-101.001],
 ['Colima · Centro',19.243,-103.728],
 ['Durango · Centro',24.025,-104.67],
 ['Estado de México · Toluca',19.293,-99.656],
 ['Estado de México · Nezahualcóyotl',19.4,-98.989],
 ['Guanajuato · Centro',21.016,-101.253],
 ['Guerrero · Chilpancingo',17.551,-99.501],
 ['Hidalgo · Pachuca',20.128,-98.732],
 ['Jalisco · Guadalajara',20.677,-103.347],
 ['Michoacán · Morelia',19.703,-101.193],
 ['Morelos · Cuernavaca',18.921,-99.234],
 ['Nayarit · Tepic',21.512,-104.894],
 ['Nuevo León · Monterrey',25.671,-100.31],
 ['Oaxaca · Centro',17.06,-96.725],
 ['Puebla · Centro',19.043,-98.198],
 ['Querétaro · Centro',20.593,-100.393],
 ['Quintana Roo · Chetumal',18.503,-88.305],
 ['Quintana Roo · Cancún',21.161,-86.826],
 ['San Luis Potosí · Centro',22.152,-100.977],
 ['Sinaloa · Culiacán',24.809,-107.394],
 ['Sonora · Hermosillo',29.074,-110.958],
 ['Tabasco · Villahermosa',17.989,-92.919],
 ['Tamaulipas · Ciudad Victoria',23.732,-99.145],
 ['Tlaxcala · Centro',19.318,-98.238],
 ['Veracruz · Xalapa',19.527,-96.923],
 ['Yucatán · Mérida',20.967,-89.624],
 ['Zacatecas · Centro',22.775,-102.573]
];
const rad=Math.PI/180,scale=16384;
const tile=(lat,lon)=>[(lon+180)*scale/360,(1-Math.asinh(Math.tan(lat*rad))/Math.PI)*scale/2];
const coord=(x,y)=>({lon:x*360/scale-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))/rad});
const decoder=new TextDecoder();
function reader(bytes){
  let i=0;
  function int(){
    let n=0;
    for(let shift=0;shift<70&&i<bytes.length;shift+=7){
      const v=bytes[i++];n+=(v&127)*2**shift;if(v<128)return n;
    }
    throw Error('Dato vectorial incompleto');
  }
  return {int,more:()=>i<bytes.length,fields(fn){
    while(i<bytes.length){
      const tag=int(),wire=tag&7;
      if(!wire){fn(tag>>>3,int());continue;}
      const size=wire===2?int():wire===1?8:wire===5?4:-1;
      if(size<0||size>bytes.length-i)throw Error('Formato de mapa inválido');
      const part=bytes.subarray(i,i+size);i+=size;
      fn(tag>>>3,part,wire);
    }
  }};
}
function paths(data,x0,y0,extent){
  const r=reader(data),lines=[];
  let x=0,y=0;
  const signed=n=>(n>>>1)^-(n&1);
  while(r.more()){
    const cmd=r.int(),op=cmd&7,n=cmd>>>3;
    if(op===7){if(lines.at(-1)?.length)lines.at(-1).push(lines.at(-1)[0]);continue;}
    if(op!==1&&op!==2)break;
    for(let k=0;k<n;k++){
      x+=signed(r.int());y+=signed(r.int());
      if(op===1)lines.push([]);
      lines.at(-1).push(coord(x0+x/extent,y0+y/extent));
    }
  }
  return lines;
}
function value(data){
  let v;
  reader(data).fields((k,a,w)=>{
    if(k===1)v=decoder.decode(a);
    else if(w===5||w===1){const d=new DataView(a.buffer,a.byteOffset,a.length);v=w===5?d.getFloat32(0,true):d.getFloat64(0,true);}
    else v=k===6?(a>>>1)^-(a&1):a;
  });
  return v;
}
export function parseTile(bytes,x,y,emit){
  reader(bytes).fields((field,layer)=>{
    if(field!==3)return;
    const keys=[],values=[],features=[];let name,extent=4096;
    reader(layer).fields((k,a)=>{
      if(k===1)name=decoder.decode(a);
      if(k===2)features.push(a);
      if(k===3)keys.push(decoder.decode(a));
      if(k===4)values.push(a);
      if(k===5)extent=a;
    });
    if(!['building','transportation','transportation_name','poi','water','park','landcover'].includes(name))return;
    const strings=values.map(value);
    for(const feature of features){
      const tags=Object.create(null);let type,geometry;
      reader(feature).fields((k,a)=>{
        if(k===2){const t=reader(a);while(t.more())tags[keys[t.int()]]=strings[t.int()];}
        if(k===3)type=a;
        if(k===4)geometry=a;
      });
      if(!geometry||(name==='transportation'&&type!==2)||(name==='building'&&type!==3))continue;
      for(const segment of paths(geometry,x,y,extent))emit(name,tags,segment,type);
    }
  });
}
const memo=new Map();
async function request(url){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),15000);
  try{
    const res=await fetch(url,{signal:ac.signal,credentials:'omit'});
    if(!res.ok)throw Error('HTTP '+res.status);
    const bytes=new Uint8Array(await res.arrayBuffer());
    if(bytes.length>6000000)throw Error('Zona demasiado grande');
    return bytes;
  }finally{clearTimeout(timer);}
}
async function vectorMap(center){
  const [,lat,lon]=center,dy=.00204,dx=dy/Math.cos(lat*rad);
  const [l,t]=tile(lat+dy,lon-dx),[r,b]=tile(lat-dy,lon+dx);
  const tasks=[];
  for(let x=Math.floor(l);x<=Math.floor(r);x++)for(let y=Math.floor(t);y<=Math.floor(b);y++)
    tasks.push(request('https://tiles.openfreemap.org/planet/latest/14/'+x+'/'+y+'.pbf').then(bytes=>({bytes,x,y})));
  const elements=[],seen=new Set(),names=[],surfaces=[];
  for(const {bytes,x,y} of await Promise.all(tasks))parseTile(bytes,x,y,(layer,tags,g,type)=>{
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const p of g){minX=Math.min(minX,p.lon);minY=Math.min(minY,p.lat);maxX=Math.max(maxX,p.lon);maxY=Math.max(maxY,p.lat);}
    if(minX>lon+dx||maxX<lon-dx||minY>lat+dy||maxY<lat-dy)return;
    const key=[layer,g[0].lon,g[0].lat,g.length,g[1]?.lon,g[1]?.lat,tags.name].join(':');
    if(seen.has(key))return;seen.add(key);
    const id=elements.length+1;
    if(layer==='poi'&&tags.name&&type===1)elements.push({type:'node',...g[0],tags:{name:tags.name}});
    if(layer==='transportation_name'&&tags.name)names.push({g,name:tags.name});
    if(layer==='transportation'&&!['rail','transit','ferry','aerialway','runway','taxiway'].includes(tags.class)&&tags.brunnel!=='tunnel')
      elements.push({id,type:'way',geometry:g,tags:{highway:tags.class==='minor'?'residential':tags.class||'service',name:tags.name}});
    if(type!==3||g.length<4)return;
    const area=g.slice(1).reduce((a,p,i)=>a+(p.lon-g[i].lon)*(p.lat+g[i].lat-2*lat),0);
    if(area<=0)return;
    if(layer==='building')elements.push({id,type:'way',geometry:g,tags:{building:'yes',height:tags.render_height}});
    if(layer==='park'||layer==='water'||layer==='landcover'&&['grass','wood'].includes(tags.class))surfaces.push({water:layer==='water',g});
  });
  for(const e of elements)if(e.tags.highway&&!e.tags.name){
    const p=e.geometry[Math.floor(e.geometry.length/2)];let best=.000065**2;
    for(const n of names)for(let j=1;j<n.g.length;j++){
      const a=n.g[j-1],b=n.g[j],u=b.lon-a.lon,v=b.lat-a.lat;
      const f=Math.max(0,Math.min(1,((p.lon-a.lon)*u+(p.lat-a.lat)*v)/(u*u+v*v||1)));
      const d=(p.lon-a.lon-u*f)**2+(p.lat-a.lat-v*f)**2;
      if(d<best){best=d;e.tags.name=n.name;}
    }
  }
  return {elements,surfaces,source:'OpenFreeMap'};
}
export async function region(center,report){
  const [,lat,lon]=center,key=lat+','+lon;
  if(memo.has(key))return memo.get(key);
  let data;
  try{
    report('Leyendo calles y edificios…');data=await vectorMap(center);
    if(!data.elements.some(e=>e.tags.building)||!data.elements.some(e=>e.tags.highway))throw Error('Cobertura incompleta');
  }catch{
    report('Consultando el plano alternativo de OpenStreetMap…');
    const dx=.00204/Math.cos(lat*rad),box=[lat-.00204,lon-dx,lat+.00204,lon+dx].join(',');
    const q='[out:json][timeout:12];(way[highway]('+box+');way[building]('+box+');node[name][shop]('+box+');node[name][amenity]('+box+'););out geom;';
    data=JSON.parse(decoder.decode(await request('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(q))));
    if(!data.elements?.some(e=>e.tags?.building))throw Error('Sin edificios registrados en este sector');
    data.source='OpenStreetMap';
  }
  if(memo.size>=5)memo.delete(memo.keys().next().value);
  memo.set(key,data);return data;
}

export function addAtlas(host,canvas,active,travel,close,redraw){
  const section=document.createElement('section');section.id='atlas';
  section.innerHTML=`<div class="mxTitle">MÉXICO · VIAJE RÁPIDO</div>
  <div class="mxRow"><select aria-label="Destino en México"></select><button>Viajar</button></div>
  <div class="mxRow steps"><span>Sector vecino</span></div>
  <div role="status"></div>
  <div class="mxRow"><select aria-label="Lugares cercanos"></select><button>Marcar ruta</button></div>
  <small>Toca el plano para marcar una ruta a pie. Los nombres provienen del mapa. Las fachadas y alturas son aproximadas.</small>`;
  host.prepend(section);
  const [place,poi]=section.querySelectorAll('select'),[go,pin]=section.querySelectorAll('button');
  const status=section.querySelector('[role=status]');
  places.forEach(([name],i)=>place.add(new Option(name,i)));
  go.onclick=()=>travel(places[+place.value]);
  const buttons=[];
  for(const [label,n,e] of [['N ↑',1,0],['S ↓',-1,0],['O ←',0,-1],['E →',0,1]]){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=()=>{
      const [name,lat,lon]=active()?.center||places[0];
      travel([name.split(' · ')[0]+' · Alrededores',lat+n*.00345,lon+e*.00345/Math.cos(lat*rad)]);
    };
    section.querySelector('.steps').append(b);buttons.push(b);
  }
  function mark(p){
    const w=active();if(!w?.navigate||!p)return;
    w.navigate(p);redraw();close();
  }
  pin.onclick=()=>mark(active()?.pois[+poi.value]);
  canvas.addEventListener('click',e=>{
    const w=active();if(!w?.navigate)return;
    const box=canvas.getBoundingClientRect(),x=((e.clientX-box.left)*320/box.width-160)*660.8/300,z=((e.clientY-box.top)*320/box.height-160)*660.8/300;
    let best=21,p;
    for(const o of w.pois){
      const d=Math.hypot(x-o.x,z-o.z);
      if(d<best){best=d;p=o;}
    }
    mark(p||{name:'Punto marcado',x:Math.max(-325,Math.min(325,x)),z:Math.max(-329,Math.min(329,z))});
  });
  return {busy(value,message=''){
    status.textContent=message;
    for(const b of [go,place,...buttons])b.disabled=value;
  },refresh(){
    const w=active();poi.replaceChildren();
    w?.pois.forEach((p,i)=>poi.add(new Option(p.name,i)));
    poi.parentElement.hidden=!poi.length;
    section.querySelector('.steps').hidden=!w;
  }};
}
