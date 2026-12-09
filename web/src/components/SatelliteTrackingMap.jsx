import React, { useEffect, useRef, useState } from 'react';

// Fixed fictional route. Never uses the customer's actual address or a driver's GPS.
const START = [5.35035,-3.92352];
const END = [5.3672,-3.9584];
const FALLBACK = [START,END];
const DURATION = 25000;
function positionAt(points,fraction) {
  const lengths = points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],(p[1]-points[i][1])*Math.cos(p[0]*Math.PI/180)));
  const total=lengths.reduce((a,b)=>a+b,0);
  let left=Math.max(0,Math.min(1,fraction))*total;
  for(let i=0;i<lengths.length;i++){
    if(left<=lengths[i] || i===lengths.length-1){
      const t=lengths[i] ? Math.min(1,left/lengths[i]) : 0;
      return points[i].map((v,j)=>v+(points[i+1][j]-v)*t);
    }
    left-=lengths[i];
  }
  return points[0];
}
export default function SatelliteTrackingMap({enabled=true,onArrive}) {
  const element=useRef(null), marker=useRef(null), map=useRef(null), line=useRef(null);
  const [points,setPoints]=useState(FALLBACK);
  const [routeState,setRouteState]=useState('loading');
  const [progress,setProgress]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [satellite,setSatellite]=useState(true);
  const [mapAvailable,setMapAvailable]=useState(false);
  const [tileFailed,setTileFailed]=useState(false);
  const arrived=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10000);
    const url='https://router.project-osrm.org/route/v1/driving/'+START[1]+','+START[0]+';'+END[1]+','+END[0]+'?overview=full&geometries=geojson';
    let active=true;
    fetch(url,{signal:controller.signal}).then(res=>res.ok?res.json():null).then(data=>{
      if(!active)return;
      const route=data?.code==='Ok'?data.routes?.[0]?.geometry?.coordinates:null;
      if(Array.isArray(route)&&route.length>1&&route.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))){
        setPoints(route.map(([lng,lat])=>[lat,lng]));setRouteState('road');
      }else setRouteState('schematic');
    }).catch(()=>{if(active)setRouteState('schematic')}).finally(()=>clearTimeout(timeout));
    return ()=>{active=false;controller.abort();clearTimeout(timeout)};
  },[]);
  useEffect(()=>{
    if(!element.current||!window.L)return;
    const L=window.L;
    const m=L.map(element.current,{zoomControl:true,scrollWheelZoom:false,attributionControl:true});
    map.current=m;
    m.fitBounds([START,END],{padding:[28,28],maxZoom:15});
    const icon=L.divIcon({className:'tracking-marker-wrap',html:'<span class="tracking-marker tracking-marker-rider">🏍️</span>',iconSize:[44,44],iconAnchor:[22,22]});
    marker.current=L.marker(START,{icon,title:'Moto fictive'}).addTo(m);
    const pin=L.divIcon({className:'tracking-marker-wrap',html:'<span class="tracking-marker tracking-marker-rider" style="background:#1745ad">📍</span>',iconSize:[44,44],iconAnchor:[22,22]});
    L.marker(END,{icon:pin,title:'Destination fictive'}).addTo(m);
    L.circleMarker(START,{radius:7,color:'#fff',fillColor:'#1745ad',fillOpacity:1}).addTo(m).bindTooltip('Dépôt de test');
    line.current=L.polyline(FALLBACK,{color:'#2581ff',weight:6,opacity:0.95,dashArray:'8 6'}).addTo(m);
    setMapAvailable(true);
    return ()=>{m.remove();map.current=null;marker.current=null;line.current=null};
  },[]);
  useEffect(()=>{
    if(!map.current||!window.L)return;
    const L=window.L,m=map.current;
    setTileFailed(false);
    const layer=L.tileLayer(satellite?'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}':'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {maxZoom:19,attribution:satellite?'Imagerie © Esri, Maxar et contributeurs GIS':'© OpenStreetMap contributors'});
    layer.on('tileerror',()=>setTileFailed(true));layer.addTo(m);
    return ()=>{layer.off();layer.remove()};
  },[mapAvailable,satellite]);
  useEffect(()=>{
    if(!line.current||!map.current)return;
    map.current.invalidateSize();
    line.current.setLatLngs(points).setStyle({dashArray:routeState==='road'?null:'8 6'});
    map.current.fitBounds(line.current.getBounds(),{padding:[32,32],maxZoom:15});
  },[points,routeState,mapAvailable]);
  const pos=positionAt(points,progress);
  useEffect(()=>{marker.current?.setLatLng(pos)},[pos[0],pos[1],mapAvailable]);
  useEffect(()=>{
    if(!playing||!enabled)return;
    let previous=performance.now();
    const timer=setInterval(()=>{
      const now=performance.now(),delta=now-previous;previous=now;
      setProgress(p=>Math.min(1,p+delta/DURATION));
    },100);
    return ()=>clearInterval(timer);
  },[playing,enabled]);
  useEffect(()=>{
    if(progress>=1){setPlaying(false);if(!arrived.current){arrived.current=true;onArrive?.()}}
  },[progress,onArrive]);
  const reset=()=>{setPlaying(false);setProgress(0);arrived.current=false};
  const sketch = p=>[24+(p[1]-START[1])/(END[1]-START[1])*232,128-(p[0]-START[0])/(END[0]-START[0])*100];
  const [x,y]=sketch(pos);
  return <section className="tracking-map-card" aria-label="Carte de livraison simulée">
    <div className="tracking-map-heading"><b>Déplacement du livreur</b><span>Simulation</span></div>
    <div className="route-map" ref={element} style={{display:mapAvailable?'block':'none'}}/>
    {!mapAvailable&&<svg viewBox="0 0 280 155" width="100%" role="img" aria-label="Schéma fictif du déplacement"><rect width="280" height="155" rx="12" fill="#e6edf4"/><path d="M0 45H280M0 95H280M75 0V155M190 0V155" stroke="#fff" strokeWidth="8"/><polyline points={points.map(p=>sketch(p).join(',')).join(' ')} stroke="#1745ad" strokeWidth="5" fill="none" strokeDasharray={routeState==='road'?undefined:'7 5'}/><circle cx="256" cy="28" r="8" fill="#1745ad"/><text x={x} y={y} fontSize="22" textAnchor="middle">🏍️</text></svg>}
    <div className="tracking-map-legend"><span>🏍️ Moto fictive</span><span>📍 Destination fictive</span></div>
    <p>Départ : Abatta · Destination : point de démonstration à Abidjan.</p>
    <small>{routeState==='loading'?'Chargement du trajet…':routeState==='road'?'Trajet routier de démonstration (OSRM).':'Trajet schématique : calcul routier indisponible.'} {tileFailed?'Certaines images cartographiques ne sont pas disponibles.':''}</small>
    <progress aria-label="Progression du trajet simulé" max="100" value={Math.round(progress*100)}/>
    <p role="status">{Math.round(progress*100)} % · {progress>=1?'Arrivé à destination':playing&&enabled?'En déplacement':'À l’arrêt'}</p>
    <div className="google-map-actions">
      <button type="button" className="primary-cta" disabled={!enabled||routeState==='loading'||progress>=1} onClick={()=>setPlaying(p=>!p)}>{playing&&enabled?'Mettre en pause':progress>0?'Reprendre le trajet':'Démarrer la moto'}</button>
      <button type="button" className="account-button" onClick={reset}>Recommencer le trajet</button>
      {mapAvailable&&<button type="button" className="account-button" onClick={()=>setSatellite(v=>!v)}>{satellite?'Vue plan':'Vue satellite'}</button>}
    </div>
    {!enabled&&<small>Avancez le suivi jusqu’à « En cours de livraison » pour démarrer la moto.</small>}
    <small>Animation accélérée de 25 secondes. Aucun GPS réel, aucun livreur contacté.</small>
  </section>;
}
