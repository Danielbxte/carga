import { useState, type FormEvent } from 'react';
import { Boton, Cabecera, Titulo } from '../../ui/index.ts';
import { crearCuenta, entrar, entrarConGoogle, errorAlVolver, recuperarClave } from '../../datos/index.ts';

const correoValido = (c: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c);

/** Acceso: entrar o crear cuenta con correo y contraseña. La sesión se queda guardada. */
export function AccesoPage() {
  const [modo, setModo] = useState<'entrar' | 'crear'>('entrar');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState(errorAlVolver ?? '');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);
  const entrando = modo === 'entrar';

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setOk('');
    if (!correoValido(correo)) return setError('ESCRIBE UN CORREO VÁLIDO');
    if (clave.length < 8) return setError('LA CONTRASEÑA NECESITA 8 CARACTERES O MÁS');
    setEnviando(true);
    const fallo = entrando ? await entrar(correo, clave) : await crearCuenta(correo, clave);
    setEnviando(false);
    if (fallo) setError(fallo.toUpperCase());
    else if (!entrando) setOk('TE HEMOS ENVIADO UN CORREO PARA CONFIRMAR LA CUENTA');
  };

  const olvido = async () => {
    setError(''); setOk('');
    if (!correoValido(correo)) return setError('ESCRIBE PRIMERO TU CORREO');
    const fallo = await recuperarClave(correo);
    if (fallo) setError(fallo.toUpperCase()); else setOk('TE HEMOS ENVIADO UN ENLACE PARA CAMBIARLA');
  };

  const google = async () => {
    setError(''); setOk('');
    setEnviando(true);
    const fallo = await entrarConGoogle();
    if (fallo) { setEnviando(false); setError(fallo); }
  };

  return (
    <div className="pantalla">
      <Cabecera izquierda="//// CARGA">
        <Titulo>{entrando ? 'Entrar' : 'Crear cuenta'}</Titulo>
        <span className="c-label">{entrando ? 'LA SESIÓN SE QUEDA GUARDADA EN ESTE IPHONE' : 'GRATIS · TUS DATOS SOLO LOS VES TÚ'}</span>
      </Cabecera>
      <form className="pantalla__contenido" onSubmit={(e) => void enviar(e)} noValidate>
        <Boton variante="secundario" onClick={() => void google()} disabled={enviando} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <LogoGoogle />Continuar con Google
        </Boton>
        <div className="acceso__o" aria-hidden="true"><span className="c-label">O CON CORREO</span></div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">CORREO</span>
          <input className="c-field" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" value={correo} onChange={(e) => setCorreo(e.target.value.trim())} style={{ textAlign: 'left', padding: '0 12px' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">CONTRASEÑA</span>
          <input className="c-field" type="password" autoComplete={entrando ? 'current-password' : 'new-password'} value={clave} onChange={(e) => setClave(e.target.value)} style={{ textAlign: 'left', padding: '0 12px' }} />
        </label>
        {error ? <span className="c-label" role="alert" style={{ color: 'var(--drop)' }}>{error}</span> : null}
        {ok ? <span className="c-label c-up" role="status">{ok}</span> : null}
        <Boton type="submit" variante="negativo" disabled={enviando}>{enviando ? '…' : entrando ? 'Entrar' : 'Crear cuenta'}</Boton>
        {entrando ? <button type="button" className="c-label" onClick={() => void olvido()} style={{ background: 'none', border: 0, padding: '12px 0', textAlign: 'left', color: 'var(--muted)' }}>HE OLVIDADO LA CONTRASEÑA →</button> : null}
        <div className="cabecera__fila" style={{ marginTop: 24, borderTop: '1px solid var(--hairline)', paddingTop: 12 }}>
          <span className="c-label">{entrando ? '¿PRIMERA VEZ?' : '¿YA TIENES CUENTA?'}</span>
          <button type="button" className="c-label" onClick={() => { setModo(entrando ? 'crear' : 'entrar'); setError(''); setOk(''); }} style={{ background: 'none', border: 0, padding: '12px 0', color: 'var(--accent-light)' }}>{entrando ? 'CREAR CUENTA →' : 'ENTRAR →'}</button>
        </div>
      </form>
    </div>
  );
}

/** Marca de Google en sus colores oficiales (lo exigen sus normas de marca). */
function LogoGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
    </svg>
  );
}
