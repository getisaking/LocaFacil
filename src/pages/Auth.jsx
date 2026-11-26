import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Eye, EyeOff, MapPin, Route } from 'lucide-react';
import { Brand, CarArt, Field, ErrorNotice } from '../components/UI';
import { useAuth } from '../context';

export default function Auth({ register = false }) {
  const auth = useAuth(), navigate = useNavigate();
  const [form, setForm] = useState({ nome: '', email: '', senha: '', telefone: '' });
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [visible, setVisible] = useState(false);
  if (auth.user) return <Navigate to="/inicio" replace/>;
  const change = key => e => setForm({ ...form, [key]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await (register ? auth.register(form) : auth.login({ email: form.email, senha: form.senha })); navigate('/inicio'); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <main className="auth-layout"><section className="auth-story"><Brand light/><div className="story-copy"><span className="eyebrow light"><i/> MAIS LIBERDADE, MENOS COMPLICAÇÃO</span><h1>O caminho é seu.<br/><span>Vá de LocaFácil.</span></h1><p>Da rotina à próxima aventura, encontre o carro certo para acompanhar seus planos.</p></div><div className="auth-illustration"><div className="orb orb-one"/><div className="orb orb-two"/><div className="route-label"><MapPin size={17}/><span>Seu próximo destino</span><ArrowRight size={16}/></div><CarArt color="Branco" category="SUV"/><div className="travel-label"><Route size={20}/><div><strong>Novas histórias</strong><span>começam pelo caminho.</span></div></div></div><footer className="story-footer"><span>Mobilidade do seu jeito.</span><span>EST. 2026 <span className="tiny-arrow">↗</span></span></footer></section><section className="auth-form-area"><div className="mobile-brand"><Brand/></div><div className="auth-form-wrap"><span className="eyebrow">BEM-VINDO À LOCAFÁCIL</span><h2>{register ? 'Vamos começar?' : 'Bom ter você aqui.'}</h2><p>{register ? 'Crie sua conta e encontre seu próximo carro.' : 'Entre na sua conta para continuar a viagem.'}</p><ErrorNotice message={error || (auth.expired ? 'Sua sessão expirou. Entre novamente para continuar.' : '')}/><form onSubmit={submit} className="form-stack" key={register ? 'cadastro' : 'login'}>
    {register && <Field label="Nome completo" value={form.nome} onChange={change('nome')} autoComplete="name" required minLength={2} maxLength={120} placeholder="Como podemos chamar você?"/>}
    <Field label="E-mail" type="email" value={form.email} onChange={change('email')} autoComplete="email" required maxLength={254} placeholder="voce@exemplo.com"/>
    <Field label="Senha">{id => <div className="password-field"><input id={id} type={visible ? 'text' : 'password'} value={form.senha} onChange={change('senha')} autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 10 : 1} required placeholder={register ? 'Pelo menos 10 caracteres' : 'Digite sua senha'}/><button type="button" aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div>}</Field>
    {register && <Field label="Telefone (opcional)" type="tel" value={form.telefone} onChange={change('telefone')} autoComplete="tel" maxLength={20} placeholder="(11) 99999-9999"/>}
    <button disabled={busy} className="button button-primary auth-submit">{busy ? 'Aguarde…' : register ? 'Criar minha conta' : 'Entrar na minha conta'}<ArrowRight size={19}/></button>
    </form><p className="auth-switch">{register ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'} <Link to={register ? '/login' : '/cadastro'} onClick={() => { setError(''); setForm({ nome: '', email: '', senha: '', telefone: '' }); }}>{register ? 'Entrar' : 'Cadastre-se'}</Link></p><div className="auth-trust"><ShieldCheck size={20}/><span>Seus dados protegidos.<br/><strong>Sua próxima viagem, mais simples.</strong></span></div></div><footer className="auth-footer">© 2026 LocaFácil. Feito para seguir em frente.</footer></section></main>;
}
