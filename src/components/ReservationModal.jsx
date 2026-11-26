import { useState } from 'react';
import { CalendarDays, ArrowRight, ShieldCheck } from 'lucide-react';
import { Modal, VehicleImage, Field, DateFields, ErrorNotice, Loading } from './UI';
import { useAuth, useResource, useToast } from '../context';
import { api } from '../api';
import { today, nextDay, daysBetween, money } from '../utils';

function CustomerSelect({ value, onChange }) {
  const resource = useResource('/usuarios?perfil=cliente');
  if (resource.loading) return <Loading/>;
  if (resource.error) return <ErrorNotice message={resource.error}/>;
  return <Field label="Cliente">{id => <select id={id} required value={value} onChange={onChange}><option value="">Selecione um cliente</option>{resource.data.map(c => <option key={c.id} value={c.id}>{c.nome} · {c.email}</option>)}</select>}</Field>;
}
export default function ReservationModal({ vehicle, rental, initialStart, initialEnd, onClose, onSuccess }) {
  const { user } = useAuth(), notify = useToast();
  const [start, setStart] = useState(rental?.data_inicio || initialStart || today());
  const [end, setEnd] = useState(rental?.data_fim || initialEnd || nextDay(today(), 3));
  const [client, setClient] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const car = vehicle || rental;
  const daily = Number(rental?.valor_diaria_contratada || vehicle?.valor_diaria);
  const days = daysBetween(start, end);
  async function submit(e) {
    e.preventDefault();
    if (!days || days > 365) { setError('Escolha um período de 1 a 365 diárias.'); return; }
    setBusy(true); setError('');
    try {
      const body = { data_inicio: start, data_fim: end };
      if (!rental) { body.veiculo_id = vehicle.id; if (user.perfil === 'admin') body.usuario_id = Number(client); }
      await api(rental ? `/locacoes/${rental.id}` : '/locacoes', { method: rental ? 'PUT' : 'POST', body });
      notify(rental ? 'Datas da reserva atualizadas.' : 'Reserva confirmada. Prepare-se para o próximo destino!');
      onSuccess(); onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <Modal title={rental ? 'Ajustar sua viagem' : 'Seu próximo destino começa aqui'} subtitle={rental ? `Reserva #${String(rental.id).padStart(4,'0')}` : 'Escolha suas datas e confira os detalhes.'} onClose={onClose} busy={busy} wide><form onSubmit={submit}><div className="reservation-layout"><div><div className="booking-vehicle"><VehicleImage vehicle={car}/><div><span className="eyebrow">{car.categoria_nome}</span><h3>{car.marca} {car.modelo}</h3><p>Foto ilustrativa. Retirada e devolução na loja LocaFácil</p></div></div><div className="form-stack">{user.perfil === 'admin' && !rental && <CustomerSelect value={client} onChange={e => setClient(e.target.value)}/>}<DateFields start={start} end={end} onStart={setStart} onEnd={setEnd} min={today()}/><p className="form-note"><CalendarDays size={16}/>A data de devolução não conta como uma diária.</p></div></div><div className="booking-summary"><span className="eyebrow">RESUMO DA RESERVA</span><h3>Sem complicação.</h3><div className="summary-row"><span>Valor da diária</span><strong>{money(daily)}</strong></div><div className="summary-row"><span>Período</span><strong>{days} {days === 1 ? 'diária' : 'diárias'}</strong></div><div className="summary-total"><span>Total da locação</span><strong>{money(Math.round(daily * 100) * days / 100)}</strong></div><p><ShieldCheck size={17}/>A diária fica garantida na sua reserva.</p><small>Pagamento combinado na retirada. Esta reserva não realiza cobrança online.</small></div></div><ErrorNotice message={error}/><div className="modal-actions"><button type="button" className="button button-ghost" disabled={busy} onClick={onClose}>Voltar</button><button className="button button-primary" disabled={busy || !days}>{busy ? 'Confirmando…' : rental ? 'Salvar novas datas' : 'Confirmar reserva'}<ArrowRight size={18}/></button></div></form></Modal>;
}
