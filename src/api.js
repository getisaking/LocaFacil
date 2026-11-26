let token = '';
export const setToken = value => { token = value || ''; };

export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    method: options.method || 'GET',
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({ message: 'O servidor retornou uma resposta inesperada.' }));
  if (!response.ok) {
    if (response.status === 401 && token) window.dispatchEvent(new Event('auth-expired'));
    throw new Error(payload?.message || 'Não foi possível completar a operação.');
  }
  return payload;
}
