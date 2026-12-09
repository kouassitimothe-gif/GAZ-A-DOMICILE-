import React, {useState} from 'react';
const key = (import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY || '').trim();
export function coordinates(value) {
  if (value?.latitude == null || value?.longitude == null || value.latitude === '' || value.longitude === '') return null;
  const lat=Number(value.latitude),lng=Number(value.longitude);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180 ? lat+','+lng : null;
}
export function mapsDirections(destination, origin) {
  const url=new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  url.searchParams.set('destination',destination);
  if(origin) url.searchParams.set('origin',origin);
  url.searchParams.set('travelmode','driving');
  if(!origin) url.searchParams.set('dir_action','navigate');
  return url.href;
}
export default function GoogleDeliveryMap({destination,origin,title='Localisation sur Google Maps',navigation=false}) {
  const [show,setShow]=useState(false);
  const [satellite,setSatellite]=useState(false);
  const point=coordinates(destination), start=coordinates(origin);
  if(!point) return null;
  const url=new URL('https://www.google.com/maps/search/');
  url.searchParams.set('api','1');url.searchParams.set('query',point);
  const embed=key ? new URL('https://www.google.com/maps/embed/v1/'+(start?'directions':'place')) : null;
  if(embed) {
    embed.searchParams.set('key',key);
    if(start) {embed.searchParams.set('origin',start);embed.searchParams.set('destination',point);embed.searchParams.set('mode','driving');}
    else {embed.searchParams.set('q',point);embed.searchParams.set('zoom','16');}
    embed.searchParams.set('maptype',satellite?'satellite':'roadmap');
    embed.searchParams.set('language','fr');
  }
  return <section className="google-delivery-map"><h3>{title}</h3>
    {embed && <div className="google-map-actions"><button type="button" className="account-button" onClick={()=>setShow(!show)}>{show?'Masquer la carte':'Afficher la carte Google Maps'}</button>{show&&<button type="button" className="account-button" onClick={()=>setSatellite(!satellite)}>{satellite?'Vue plan':'Vue satellite'}</button>}</div>}
    {show&&embed&&<><iframe title={title} src={embed.href} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/><small>Carte Google Maps. Les coordonnées affichées sont transmises à Google.</small></>}
    <div className="google-map-actions"><a className="account-button" href={url.href} target="_blank" rel="noopener noreferrer">Voir la position sur Google Maps ↗</a>
    {(navigation||start)&&<a className="account-button" href={mapsDirections(point)} target="_blank" rel="noopener noreferrer">Démarrer l’itinéraire ↗</a>}
    {start&&<a className="account-button" href={mapsDirections(point,start)} target="_blank" rel="noopener noreferrer">Trajet dépôt → adresse ↗</a>}</div>
  </section>;
}
