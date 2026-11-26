import { useState } from 'react';
import { UserRound, ShieldCheck, Save, KeyRound } from 'lucide-react';
import { useAuth,useToast } from '../context';
import { api } from '../api';
import { PageTitle,Field,ErrorNotice } from '../components/UI';

export default function Profile() {
  const {user,setUser,acceptSession}=useAuth(),notify=useToast();
  const [form,setForm]=useState({nome:user.nome,email:user.email,telefone:user.telefone||''});
  const [passwords,setPasswords]=useState({senha_atual:'',nova_senha:'',confirmacao:''});
  const [error,setError]=useState(''),[passwordError,setPasswordError]=useState(''),[busy,setBusy]=useState(false),[passwordBusy,setPasswordBusy]=useState(false);
  const [emailPassword,setEmailPassword]=useState('');
  const changingEmail = form.email.trim().toLowerCase() !== user.email;
  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = changingEmail ? { ...form, senha_atual: emailPassword } : form;
      setUser(await api('/usuarios/me', { method: 'PUT', body }));
      setEmailPassword('');
      notify('Perfil atualizado.');
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function savePassword(e){e.preventDefault();setPasswordError('');if(passwords.nova_senha!==passwords.confirmacao){setPasswordError('A confirmação deve ser igual à nova senha.');return;}setPasswordBusy(true);try{acceptSession(await api('/usuarios/me/senha',{method:'PUT',body:{senha_atual:passwords.senha_atual,nova_senha:passwords.nova_senha}}));setPasswords({senha_atual:'',nova_senha:'',confirmacao:''});notify('Senha alterada. As outras sessões foram encerradas.');}catch(e){setPasswordError(e.message);}finally{setPasswordBusy(false);}}
  return <><PageTitle eyebrow="SUA CONTA" title="Do seu jeito.">Mantenha seus dados atualizados e sua conta protegida.</PageTitle><div className="profile-layout"><aside className="profile-card"><div className="profile-avatar">{user.nome[0].toUpperCase()}</div><h2>{user.nome}</h2><p>{user.email}</p><span className="role-pill">{user.perfil==='admin'?'Administrador':'Cliente LocaFácil'}</span><div className="profile-card-note"><ShieldCheck size={23}/><p>Seus dados fazem parte<br/>de uma viagem tranquila.</p></div></aside><div className="profile-forms"><section className="panel profile-panel"><div className="panel-title"><UserRound size={21}/><div><h2>Informações pessoais</h2><p>Como podemos falar com você.</p></div></div><form onSubmit={saveProfile} className="form-stack"><Field label="Nome completo" required minLength={2} maxLength={120} autoComplete="name" value={form.nome} onChange={e=>setForm({...form,nome:e.target.value})}/><div className="form-grid"><Field label="E-mail" required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><Field label="Telefone (opcional)" type="tel" maxLength={20} autoComplete="tel" value={form.telefone} onChange={e=>setForm({...form,telefone:e.target.value})}/></div>{changingEmail && <Field label="Confirme sua senha para alterar o e-mail" required type="password" autoComplete="current-password" value={emailPassword} onChange={e=>setEmailPassword(e.target.value)}/>}<ErrorNotice message={error}/><div className="form-actions"><button className="button button-primary" disabled={busy}><Save size={17}/>{busy?'Salvando…':'Salvar alterações'}</button></div></form></section><section className="panel profile-panel"><div className="panel-title"><KeyRound size={21}/><div><h2>Segurança da conta</h2><p>Use uma senha exclusiva, com pelo menos 10 caracteres.</p></div></div><form onSubmit={savePassword} className="form-stack"><Field label="Senha atual" required type="password" autoComplete="current-password" value={passwords.senha_atual} onChange={e=>setPasswords({...passwords,senha_atual:e.target.value})}/><div className="form-grid"><Field label="Nova senha" required minLength={10} type="password" autoComplete="new-password" value={passwords.nova_senha} onChange={e=>setPasswords({...passwords,nova_senha:e.target.value})}/><Field label="Confirmar nova senha" required minLength={10} type="password" autoComplete="new-password" value={passwords.confirmacao} onChange={e=>setPasswords({...passwords,confirmacao:e.target.value})}/></div><ErrorNotice message={passwordError}/><div className="form-actions"><button className="button button-ghost" disabled={passwordBusy}>{passwordBusy?'Alterando…':'Alterar senha'}</button></div></form></section></div></div></>;
}
