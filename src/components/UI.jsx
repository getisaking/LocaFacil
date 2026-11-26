import { useId, useRef, useEffect, useState } from 'react';
import { X, ArrowUpRight, AlertCircle, LoaderCircle, CarFront, MapPin, CalendarDays } from 'lucide-react';
import { money, statusLabels } from '../utils';
import { vehiclePhotoById } from '../../shared/vehiclePhotos.js';

export function Brand({ light = false }) {
  return <span className={`brand ${light ? 'brand-light' : ''}`}><span className="brand-icon">L<ArrowUpRight size={17} strokeWidth={3}/></span><span>loca<span className="brand-thin">fácil</span><span className="brand-dot">.</span></span></span>;
}
export function ErrorNotice({ message }) { return message ? <div role="alert" className="error-notice"><AlertCircle size={18}/><span>{message}</span></div> : null; }
export function Loading() { return <div className="loading-state" role="status"><LoaderCircle className="spin"/>Carregando…</div>; }
export function Empty({ title, children, action }) { return <div className="empty-state"><span className="empty-icon"><CarFront size={30}/></span><h3>{title}</h3><p>{children}</p>{action}</div>; }
export function Field({ label, children, hint, ...props }) {
  const fieldId = useId();
  return <div className="field"><label htmlFor={fieldId}>{label}</label>{children ? <div>{children(fieldId)}</div> : <input id={fieldId} {...props}/>} {hint && <small>{hint}</small>}</div>;
}
export function Status({ value }) { return <span className={`status status-${value}`}><i/>{statusLabels[value] || value}</span>; }
export function Modal({ title, subtitle, children, onClose, busy = false, wide = false }) {
  const ref = useRef();
  const titleId = useId();
  useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => dialog.close(); }, []);
  return <dialog ref={ref} aria-labelledby={titleId} className={`modal ${wide ? 'modal-wide' : ''}`} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className="modal-heading"><div><h2 id={titleId}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={busy}><X size={21}/></button></div>{children}
  </dialog>;
}
export function Confirm({ title, children, action = 'Confirmar', onConfirm, onClose, danger = false }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit() { setBusy(true); setError(''); try { await onConfirm(); onClose(); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  return <Modal title={title} onClose={onClose} busy={busy}><div className="confirm-copy">{children}</div><ErrorNotice message={error}/><div className="modal-actions"><button className="button button-ghost" onClick={onClose} disabled={busy}>Voltar</button><button className={`button ${danger ? 'button-danger' : 'button-primary'}`} onClick={submit} disabled={busy}>{busy ? 'Aguarde…' : action}</button></div></Modal>;
}
export function PageTitle({ eyebrow, title, children, action }) { return <div className="page-title"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{children && <p>{children}</p>}</div>{action}</div>; }

export function CarArt({ color = 'Prata', category = '', className = '' }) {
  const unique = useId().replace(/:/g, '');
  const colors = { Branco: ['#f8faf8','#bac5c2'], Prata: ['#e7ecea','#81908b'], Verde: ['#607c6e','#294b3e'], Azul: ['#6d8fa7','#304c69'], Cinza: ['#b4b9b7','#5a6460'], Preto: ['#686f70','#232d2e'], Laranja: ['#da9b71','#a35432'] };
  const [top, bottom] = colors[color] || colors.Prata;
  const suv = category === 'SUV';
  return <svg viewBox="0 0 520 250" className={`car-art ${className}`} role="img" aria-label={`Ilustração de veículo ${color.toLowerCase()}`}>
    <defs><linearGradient id={`body-${unique}`} x1="0" y1="0" x2="0.3" y2="1"><stop stopColor={top}/><stop offset="1" stopColor={bottom}/></linearGradient><linearGradient id={`glass-${unique}`}><stop stopColor="#6f8586"/><stop offset="1" stopColor="#1f373a"/></linearGradient><radialGradient id={`shadow-${unique}`}><stop stopColor="#172e29" stopOpacity=".2"/><stop offset="1" stopColor="#172e29" stopOpacity="0"/></radialGradient></defs>
    <ellipse cx="266" cy="211" rx="225" ry="24" fill={`url(#shadow-${unique})`}/>
    <path d={suv ? 'M52 142 84 123 137 65 Q148 55 179 55 L320 55 Q345 56 368 88 L406 125 460 138 Q476 143 475 165 L472 188 43 188 40 166Z' : 'M50 146 91 132 150 84 Q165 73 195 72 L298 72 Q325 73 349 92 L399 131 457 142 Q479 148 478 171 L470 188 42 188 38 167Z'} fill={`url(#body-${unique})`} stroke={bottom} strokeWidth="2"/>
    <path d={suv ? 'M102 122 150 69 215 69 215 123Z M228 69 315 69 Q333 69 350 92 L378 124 228 123Z' : 'M111 130 163 87 217 85 217 130Z M230 85 296 85 Q318 86 338 101 L376 131 230 131Z'} fill={`url(#glass-${unique})`} stroke="#50655f" strokeWidth="2"/>
    <path d="M59 151 Q241 142 452 150M164 154l-6 27M222 137v48M375 144l12 39" fill="none" stroke={bottom} strokeWidth="2" opacity=".7"/>
    <path d="M52 172h410" stroke="#fff" strokeOpacity=".28"/>
    <path d="M44 153 74 148 72 161 43 166Z" fill="#ef8b72"/><path d="m445 150 27 9-3 10-32-7Z" fill="#f2f7d6"/>
    <path d="M48 184h421" stroke="#253938" strokeWidth="9" strokeLinecap="round"/>
    {[125,392].map(x => <g key={x}><circle cx={x} cy="184" r="36" fill="#1c292a"/><circle cx={x} cy="184" r="27" fill="#394344" stroke="#73817c" strokeWidth="2"/><circle cx={x} cy="184" r="21" fill="#c5ceca"/>{[0,60,120].map(angle => <path key={angle} d={`M${x} 164v40`} stroke="#62716d" strokeWidth="6" transform={`rotate(${angle} ${x} 184)`}/>)}<circle cx={x} cy="184" r="8" fill="#344542"/><circle cx={x} cy="184" r="4" fill="#d5ded8"/></g>)}
    <path d="M185 143h17m126 0h17" stroke="#3e5650" strokeWidth="4" strokeLinecap="round"/><path d="m365 125 16 1 7 9-20 1Z" fill={bottom}/><path d="m77 140 64-10m257 5 41 7" stroke="#fff" strokeOpacity=".6" strokeWidth="2"/>
  </svg>;
}
export function VehicleImage({ vehicle, className = '' }) {
  const photo = Object.hasOwn(vehiclePhotoById, vehicle.foto_id) ? vehiclePhotoById[vehicle.foto_id] : null;
  const [failedSrc, setFailedSrc] = useState(null);
  if (!photo || failedSrc === photo.src) return <div className={`vehicle-photo-placeholder ${className}`} role="img" aria-label="Foto não disponível"><CarFront size={44}/><span>Foto não disponível</span></div>;
  return <img className={`vehicle-photo ${className}`} src={photo.src} alt={`Foto ilustrativa: ${photo.marca} ${photo.modelo}`} loading="lazy" decoding="async" onError={() => setFailedSrc(photo.src)}/>;
}
export function VehicleCard({ vehicle, onReserve }) {
  return <article className="vehicle-card"><div className={`vehicle-picture tone-${vehicle.id % 4}`}><span className="category-tag">{vehicle.categoria_nome}</span><VehicleImage vehicle={vehicle}/><span className="model-year">{vehicle.ano}</span></div><div className="vehicle-info"><span className="vehicle-brand">{vehicle.marca}</span><h3>{vehicle.modelo}</h3><div className="vehicle-details"><span><CarFront size={15}/>{vehicle.cor}</span><span><MapPin size={15}/>Retirada na loja</span></div><div className="vehicle-card-bottom"><div><strong>{money(vehicle.valor_diaria)}</strong><span> / diária</span></div><button className="reserve-icon" aria-label={`Reservar ${vehicle.marca} ${vehicle.modelo}`} onClick={() => onReserve(vehicle)}><ArrowUpRight size={21}/></button></div></div></article>;
}
export function DateFields({ start, end, onStart, onEnd, min }) {
  return <div className="form-grid"><Field label="Data de retirada" type="date" required value={start} min={min} max="2100-12-30" onChange={e => onStart(e.target.value)}/><Field label="Data de devolução" type="date" required value={end} min={start || min} max="2100-12-31" onChange={e => onEnd(e.target.value)}/></div>;
}
