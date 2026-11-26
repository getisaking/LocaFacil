import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { api, setToken } from './api';

const AuthContext = createContext(null);
const ToastContext = createContext(null);
export function Providers({ children }) {
  const [user, setUser] = useState(null);
  const [expired, setExpired] = useState(false);
  const [toast, setToast] = useState('');
  const timer = useRef();
  useEffect(() => {
    const expire = () => { setUser(null); setToken(''); setExpired(true); };
    window.addEventListener('auth-expired', expire);
    return () => { window.removeEventListener('auth-expired', expire); clearTimeout(timer.current); };
  }, []);
  function acceptSession(data) { setToken(data.token); setUser(data.usuario); setExpired(false); }
  const auth = {
    user, expired, setUser, acceptSession,
    async login(input) { acceptSession(await api('/auth/login', { method: 'POST', body: input })); },
    async register(input) { acceptSession(await api('/auth/registro', { method: 'POST', body: input })); },
    async logout() {
      try { await api('/auth/logout', { method: 'POST' }); }
      catch { notify('Sessão local encerrada. A revogação no servidor não foi confirmada.'); }
      finally { setToken(''); setUser(null); setExpired(false); }
    },
  };
  function notify(message) { setToast(message); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 4500); }
  return <AuthContext.Provider value={auth}><ToastContext.Provider value={notify}>{children}{toast && <div role="status" className="toast-message"><span>✓</span>{toast}<button aria-label="Fechar aviso" onClick={() => setToast('')}>×</button></div>}</ToastContext.Provider></AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
export const useToast = () => useContext(ToastContext);

export function useResource(path) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    setState(previous => ({ ...previous, loading: true, error: '' }));
    api(path).then(data => { if (alive) setState({ data, loading: false, error: '' }); }).catch(error => { if (alive) setState({ data: null, loading: false, error: error.message }); });
    return () => { alive = false; };
  }, [path, revision]);
  return { ...state, reload: () => setRevision(n => n + 1) };
}
