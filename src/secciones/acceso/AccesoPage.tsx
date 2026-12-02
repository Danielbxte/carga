import { useState, type FormEvent } from 'react';
import { Boton, Cabecera, Titulo } from '../../ui/index.ts';
import { crearCuenta, entrar, recuperarClave } from '../../datos/index.ts';

const correoValido = (c: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c);

/** Acceso: entrar o crear cuenta con correo y contraseña. La sesión se queda guardada. */
export function AccesoPage() {
  const [modo, setModo] = useState<'entrar' | 'crear'>('entrar');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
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

  return (
    <div className="pantalla">
      <Cabecera izquierda="//// CARGA">
        <Titulo>{entrando ? 'Entrar' : 'Crear cuenta'}</Titulo>
        <span className="c-label">{entrando ? 'LA SESIÓN SE QUEDA GUARDADA EN ESTE IPHONE' : 'GRATIS · TUS DATOS SOLO LOS VES TÚ'}</span>
      </Cabecera>
      <form className="pantalla__contenido" onSubmit={(e) => void enviar(e)} noValidate>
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
