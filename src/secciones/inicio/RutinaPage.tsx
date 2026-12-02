import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Boton, Cabecera, Dialogo, ListaOrdenable } from '../../ui/index.ts';
import { ultimaVez } from '../../dominio/index.ts';
import { useBorrador, useEjerciciosFilas, useEntrenos, useRutina, type RutinaEjercicio } from '../../datos/index.ts';
import { iniciarEntreno } from '../entreno/acciones.ts';
import { ElegirEjercicio } from '../entreno/ElegirEjercicio.tsx';
import { añadirALaRutina, borrarRutina, cambiarRutina, ordenarLineas, quitarDeLaRutina } from './acciones.ts';

/** Rutina: vista previa y edición (nombre, código, ejercicios y su orden) y botón de empezar. */
export function RutinaPage() {
  const { id } = useParams();
  const navegar = useNavigate();
  const datos = useRutina(id);
  const ejercicios = useEjerciciosFilas();
  const entrenos = useEntrenos();
  const borrador = useBorrador();
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [lineas, setLineas] = useState<RutinaEjercicio[]>([]);
  const [elegir, setElegir] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    if (!datos) return;
    setNombre(datos.rutina.nombre);
    setCodigo(datos.rutina.codigo);
  }, [datos?.rutina.id, datos?.rutina.nombre, datos?.rutina.codigo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (datos) setLineas(datos.lineas); }, [datos]);

  if (datos === undefined) return <div className="pantalla" aria-busy="true" />;
  if (datos === null) return <Navigate to="/" replace />;
  const { rutina } = datos;

  const ficha = (ejercicioId: string) => ejercicios.find((e) => e.id === ejercicioId);
  const seriesDe = (ejercicioId: string) => {
    const u = entrenos ? ultimaVez(entrenos, ejercicioId) : null;
    return u ? u.series.filter((s) => !s.esDropset).length : 3;
  };
  const total = lineas.reduce((a, l) => a + seriesDe(l.ejercicio_id), 0);
  const guardarTextos = () => void cambiarRutina(rutina, { nombre, codigo });

  const empezar = async () => {
    guardarTextos();
    if (!borrador && entrenos) await iniciarEntreno(rutina.id, entrenos);
    navegar('/entreno');
  };

  return (
    <div className="pantalla">
      <Cabecera izquierda="INICIO" volverA="/" derecha={`RUTINA ${rutina.codigo}`}>
        <div style={{ display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">CÓDIGO</span>
            <input className="c-field" value={codigo} maxLength={4} onChange={(e) => setCodigo(e.target.value.toUpperCase())} onBlur={guardarTextos} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">NOMBRE</span>
            <input className="c-field" value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardarTextos} style={{ textAlign: 'left', padding: '0 12px' }} />
          </label>
        </div>
        <span className="c-label">{lineas.length} EJERCICIOS · {total} SERIES</span>
      </Cabecera>

      <div className="pantalla__contenido">
        <span className="c-label">EJERCICIOS · ARRASTRA ≡ PARA ORDENAR</span>
        <ListaOrdenable
          elementos={lineas}
          clave={(l) => l.id}
          etiqueta={(l) => ficha(l.ejercicio_id)?.nombre ?? 'ejercicio'}
          alOrdenar={(nuevas) => { setLineas(nuevas); void ordenarLineas(nuevas); }}
          pintar={(l, i) => (
            <div style={{ display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto 44px', alignItems: 'center', gap: 8, minHeight: 52 }}>
              <span className="c-label">{String(i + 1).padStart(2, '0')}</span>
              <span style={{ fontSize: 17, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ficha(l.ejercicio_id)?.nombre ?? '—'}</span>
              <span className="c-label">{seriesDe(l.ejercicio_id)} ×</span>
              <button type="button" aria-label="Quitar de la rutina" onClick={() => void quitarDeLaRutina(l)} style={{ height: 44, background: 'none', border: 0, color: 'var(--muted)', fontSize: 18 }}>×</button>
            </div>
          )}
        />
        <Boton onClick={() => setElegir(true)}>Añadir ejercicio</Boton>
        <span className="c-label">LAS SERIES SON LAS DE LA ÚLTIMA VEZ.</span>
      </div>

      <nav style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 8, padding: '10px 20px calc(env(safe-area-inset-bottom) + 12px)', borderTop: '1px solid var(--hairline)' }}>
        <Boton variante="contorno" onClick={() => setConfirmar(true)} style={{ color: 'var(--drop)', borderColor: 'var(--hairline)' }}>BORRAR</Boton>
        <Boton variante="principal" disabled={lineas.length === 0 && !borrador} onClick={() => void empezar()}>{borrador ? 'Seguir entreno en curso' : 'Empezar entreno'}</Boton>
      </nav>

      <ElegirEjercicio abierta={elegir} titulo="AÑADIR A LA RUTINA" alCerrar={() => setElegir(false)}
        alElegir={(ej) => { void añadirALaRutina(rutina.id, ej, lineas); setElegir(false); }} />
      <Dialogo abierto={confirmar} titulo={`¿Borrar ${rutina.codigo} · ${rutina.nombre}?`} texto="Se borra la rutina. Tus entrenos ya hechos se quedan en el calendario." confirmar="Borrar"
        alCancelar={() => setConfirmar(false)} alConfirmar={async () => { await borrarRutina(rutina.id); navegar('/', { replace: true }); }} />
    </div>
  );
}
