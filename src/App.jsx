import { useEffect, useState } from 'react';
import './App.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const avatarBucket = import.meta.env.VITE_SUPABASE_AVATAR_BUCKET || 'avatars';
const storageKey = 'meu-futuro-supabase-session';

async function request(path, options = {}) {
  if (!supabaseUrl || !supabaseKey) throw new Error('Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para conectar ao Supabase.');
  const response = await fetch(`${supabaseUrl}${path}`, {
    ...options,
    headers: { apikey: supabaseKey, 'Content-Type': 'application/json', ...options.headers },
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(data?.msg || data?.message || data?.error_description || data?.error || 'Não foi possível concluir a solicitação.');
  return data;
}

function App() {
  const [screen, setScreen] = useState('login');
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('error');
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (session?.access_token) setScreen('profile');
  }, []); // Restore an existing login once when the app opens.

  function notify(text, type = 'error') { setMessage(text); setMessageType(type); }

  async function uploadAvatar(file, token, userId) {
    if (!file) return '';
    if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
    if (file.size > 5 * 1024 * 1024) throw new Error('A foto deve ter no máximo 5 MB.');
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${userId}/${Date.now()}.${extension}`;
    const response = await fetch(`${supabaseUrl}/storage/v1/object/${avatarBucket}/${path}`, {
      method: 'POST', headers: { apikey: supabaseKey, Authorization: `Bearer ${token}`, 'Content-Type': file.type, 'x-upsert': 'true' }, body: file,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.message || 'Não foi possível enviar a foto. Confira o bucket e as permissões do Storage.');
    return `${supabaseUrl}/storage/v1/object/public/${avatarBucket}/${path}`;
  }

  async function handleSignup(event) {
    event.preventDefault(); setBusy(true); notify('');
    const form = new FormData(event.currentTarget);
    try {
      const email = form.get('email');
      const password = form.get('password');
      const fullName = form.get('fullName').trim();
      const file = form.get('avatar');
      const created = await request('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password, data: { full_name: fullName } }) });
      if (!created.access_token) {
        notify('Conta criada! Confira seu email para confirmar o cadastro e depois entre na sua conta.', 'success');
        setScreen('login'); setBusy(false); return;
      }
      let avatarUrl = '';
      if (file?.size) avatarUrl = await uploadAvatar(file, created.access_token, created.user.id);
      const updatedUser = await request('/auth/v1/user', { method: 'PUT', headers: { Authorization: `Bearer ${created.access_token}` }, body: JSON.stringify({ data: { full_name: fullName, avatar_url: avatarUrl } }) });
      const nextSession = { ...created, user: updatedUser };
      localStorage.setItem(storageKey, JSON.stringify(nextSession)); setSession(nextSession); setScreen('profile');
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function handleLogin(event) {
    event.preventDefault(); setBusy(true); notify('');
    const form = new FormData(event.currentTarget);
    try {
      const data = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      localStorage.setItem(storageKey, JSON.stringify(data)); setSession(data); setScreen('profile');
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function handleLogout() {
    setBusy(true);
    try { if (session?.access_token) await request('/auth/v1/logout', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } }); }
    catch { /* Clear the local session even if the network is unavailable. */ }
    localStorage.removeItem(storageKey); setSession(null); setScreen('login'); setMessage(''); setBusy(false);
  }

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !session?.access_token || !user) return;
    setBusy(true); notify('');
    try {
      const avatarUrl = await uploadAvatar(file, session.access_token, user.id);
      const updatedUser = await request('/auth/v1/user', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ data: { ...metadata, avatar_url: avatarUrl } }),
      });
      const nextSession = { ...session, user: updatedUser };
      localStorage.setItem(storageKey, JSON.stringify(nextSession));
      setSession(nextSession);
      notify('Foto de perfil atualizada!', 'success');
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  const user = session?.user;
  const metadata = user?.user_metadata || {};
  const photo = metadata.avatar_url || '';

  if (screen === 'profile' && user) return (
    <main className="app-shell profile-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar"><a className="wordmark" href="#perfil"><span className="brand-mark">MF</span> meu futuro agora</a><button className="logout-button" onClick={handleLogout} disabled={busy}>Sair <span aria-hidden="true">↗</span></button></header>
      <section className="profile-card" aria-labelledby="profile-title">
        <div className="profile-orbit" aria-hidden="true">✦</div>
        <p className="eyebrow">SUA JORNADA, NO SEU TEMPO</p>
        <div className="profile-avatar">{photo ? <img src={photo} alt={`Foto de ${metadata.full_name || 'perfil'}`} /> : <span>{(metadata.full_name || user.email || '?').charAt(0).toUpperCase()}</span>}</div>
        <label className={`avatar-edit ${busy ? 'disabled' : ''}`} htmlFor="profileAvatar">{busy ? 'Enviando foto…' : photo ? 'Trocar foto' : 'Adicionar foto'}<input id="profileAvatar" type="file" accept="image/*" onChange={handleAvatarChange} disabled={busy} /></label>
        <h1 id="profile-title">Que bom ter você aqui, {metadata.full_name?.split(' ')[0] || 'por aqui'}.</h1>
        <p className="profile-intro">Seu próximo capítulo começa com o passo que você dá hoje.</p>
        {message && <p className={`notice ${messageType}`} role="status">{message}</p>}
        <div className="profile-details"><div><span className="detail-icon">✿</span><div><span className="detail-label">Nome completo</span><strong>{metadata.full_name || 'Não informado'}</strong></div></div><div><span className="detail-icon">✉</span><div><span className="detail-label">Email</span><strong>{user.email}</strong></div></div></div>
        <div className="profile-footer"><span className="status-dot" /> Perfil conectado <span className="footer-sparkle">✧</span></div>
      </section>
      <p className="page-note">UM PASSO DE CADA VEZ. UM FUTURO INTEIRO PELA FRENTE.</p>
    </main>
  );

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <section className="auth-card" aria-labelledby="page-title">
        <div className="brand-mark">MF</div>
        <p className="eyebrow">SEU PRÓXIMO CAPÍTULO COMEÇA AQUI</p>
        <h1 id="page-title">{screen === 'signup' ? 'Sua história começa aqui.' : 'Meu Futuro Agora'}</h1>
        <p className="intro">{screen === 'signup' ? 'Crie sua conta e dê o primeiro passo na sua jornada.' : 'Entre na sua conta para continuar sua jornada.'}</p>
        {message && <p className={`notice ${messageType}`} role="status">{message}</p>}
        {screen === 'signup' ? <form className="auth-form" onSubmit={handleSignup}>
          <label htmlFor="fullName">Nome completo</label><input id="fullName" name="fullName" type="text" placeholder="Como podemos chamar você?" autoComplete="name" required />
          <label htmlFor="signupEmail">Email</label><input id="signupEmail" name="email" type="email" placeholder="voce@exemplo.com" autoComplete="email" required />
          <label htmlFor="signupPassword">Senha</label><input id="signupPassword" name="password" type="password" placeholder="Mínimo de 6 caracteres" autoComplete="new-password" minLength="6" required />
          <label htmlFor="avatar" className="photo-label">Foto de perfil <span>opcional</span></label>
          <label className={`upload-area ${preview ? 'has-preview' : ''}`} htmlFor="avatar">{preview ? <img src={preview} alt="Prévia da foto de perfil" /> : <><span className="upload-icon">＋</span><span>Escolha uma foto <small>JPG ou PNG, até 5 MB</small></span></>}<input id="avatar" name="avatar" type="file" accept="image/*" onChange={(event) => setPreview(event.target.files[0] ? URL.createObjectURL(event.target.files[0]) : '')} /></label>
          <button type="submit" disabled={busy}>{busy ? 'Criando conta…' : 'Criar minha conta'} <span aria-hidden="true">→</span></button>
        </form> : <form className="auth-form" onSubmit={handleLogin}>
          <label htmlFor="email">Email</label><input id="email" name="email" type="email" placeholder="voce@exemplo.com" autoComplete="email" required />
          <div className="password-label"><label htmlFor="password">Senha</label></div><input id="password" name="password" type="password" placeholder="Digite sua senha" autoComplete="current-password" required />
          <button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'} <span aria-hidden="true">→</span></button>
        </form>}
        <p className="signup">{screen === 'signup' ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'} <button className="text-button" onClick={() => { setScreen(screen === 'signup' ? 'login' : 'signup'); setMessage(''); setPreview(''); }}>{screen === 'signup' ? 'Entrar' : 'Criar conta'}</button></p>
      </section>
      <p className="page-note">UM PASSO DE CADA VEZ. UM FUTURO INTEIRO PELA FRENTE.</p>
    </main>
  );
}

export default App;
