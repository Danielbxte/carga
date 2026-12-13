import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Boton, Cabecera, Titulo } from '../../ui/index.ts';
import { useSesion } from '../../datos/index.ts';
import { codigoBonito, guardarCompartida, limpiarCodigo, verCompartida, type RutinaCompartida } from './acciones.ts';

/**
 * Rutina compartida. Con el enlace (#/r/CÓDIGO) se ve en Safari aunque no tengas cuenta;
 * desde la app (Rutinas › Importar) se escribe el código. En los dos casos se puede guardar en tus rutinas.
 */
export function RutinaCompartidaPage({ importar = false }: { importar?: boolean }) {
  const { codigo: delEnlace } = useParams();
  const navegar = useNavigate();
  const sesion = useSesion();
  const [texto, setTexto] = useState('');
  const [codigo, setCodigo] = useState<string | null>(() => (delEnlace ? limpiarCodigo(delEnlace) : null));
  const [rutina, setRutina] = useState<RutinaCompartida | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardada, setGuardada] = useState<string | null>(null);

  useEffect(() => {
    if (!codigo) { if (!importar) setRutina(null); return; }
    let vivo = true;
    setError(null); setRutina(undefined);
    verCompartida(codigo).then((r) => { if (vivo) setRutina(r); }).catch((e: Error) => { if (vivo) { setError(e.message); setRutina(null); } });
    return () => { vivo = false; };
  }, [codigo, importar]);

  const guardar = async () => {
    if (!rutina) return;
    setGuardando(true);
    try { setGuardada(await guardarCompartida(rutina)); }
    catch { setError('No se pudo guardar la rutina.'); }
    finally { setGuardando(false); }
  };
  const irA = (ruta: string) => {
    if (importar) navegar(ruta);
    else location.hash = `#${ruta}`;
  };
  const abrir = () => {
    const c = limpiarCodigo(texto);
    if (!c) { setError('El código tiene 6 letras y números, como K7P-2QX.'); return; }
    setCodigo(c);
  };

  return (
    <div className="pantalla">
      <Cabecera izquierda={importar ? 'RUTINAS' : '//// CARGA'} volverA={importar ? '/mas/rutinas' : undefined}
        derecha={codigo ? codigoBonito(codigo) : undefined}>
        <span className="c-label">RUTINA COMPARTIDA</span>
        <Titulo>{rutina ? rutina.nombre : importar && !codigo ? 'Importar' : 'Rutina'}</Titulo>
      </Cabecera>
      <div className="pantalla__contenido">
        {importar && !rutina ? (
          <form className="compartida__codigo" onSubmit={(e) => { e.preventDefault(); abrir(); }}>
            <label className="c-label" htmlFor="codigo-rutina">CÓDIGO DE LA RUTINA</label>
            <input id="codigo-rutina" className="c-field" autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="K7P-2QX" maxLength={8}
              value={texto} onChange={(e) => { setTexto(e.target.value.toUpperCase()); setError(null); }} />
            <Boton type="submit" variante="principal" disabled={!texto.trim()}>Abrir</Boton>
          </form>
        ) : null}

        {error ? <span className="c-empty__text" role="alert">{error}</span> : null}
        {codigo && rutina === undefined ? <span className="c-label" aria-busy="true">ABRIENDO…</span> : null}
        {codigo && rutina === null && !error ? <span className="c-empty__text">Esta rutina no existe o ya no se comparte.</span> : null}

        {rutina ? (
          <>
            <section>
              <span className="c-label" style={{ display: 'block', paddingBottom: 4 }}>{rutina.contenido.ejercicios.length} EJERCICIOS</span>
              {rutina.contenido.ejercicios.map((x, i) => (
                <div key={i} className="c-row">
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(i + 1).padStart(2, '0')}&nbsp;&nbsp;{x.ficha.nombre}</span>
                  <span className="c-row__meta">{x.series ? `${x.series} ${x.series === 1 ? 'SERIE' : 'SERIES'}` : ''}</span>
                </div>
              ))}
            </section>

            {guardada ? (
              <>
                <span className="c-label" style={{ color: 'var(--ink)' }}>✓ GUARDADA EN TUS RUTINAS</span>
                <Boton variante="principal" onClick={() => irA(`/rutina/${guardada}`)}>Ver rutina</Boton>
              </>
            ) : sesion ? (
              <Boton variante="principal" disabled={guardando} onClick={() => void guardar()}>{guardando ? 'Guardando…' : 'Guardar en mis rutinas'}</Boton>
            ) : (
              <section className="compartida__pasos">
                <span className="c-label">PARA COPIARLA</span>
                <p>Abre <b>Carga</b>, ve a <b>Más › Rutinas › Importar</b> y escribe este código:</p>
                <span className="compartida__grande">{codigoBonito(rutina.codigo)}</span>
                <Boton variante="contorno" onClick={() => irA('/')}>Abrir Carga</Boton>
              </section>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
