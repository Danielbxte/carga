import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Boton, Cabecera, Dato, Titulo } from '../../ui/index.ts';
import { cambioPorcentual, formatear, formatearDuracion, resumirEntreno } from '../../dominio/index.ts';
import { useBiblioteca, useEntrenos, useEntrenosFilas } from '../../datos/index.ts';
import { valorarEntreno } from './acciones.ts';

/** Resumen al terminar: cifras del día, comparación con la última vez de la rutina y las dos valoraciones. */
export function ResumenPage() {
  const { id } = useParams();
  const navegar = useNavigate();
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const filas = useEntrenosFilas();
  const [calidad, setCalidad] = useState<number | null>(null);
  const [dificultad, setDificultad] = useState<number | null>(null);

  const fila = filas.find((f) => f.id === id);
  const datos = useMemo(() => {
    if (!biblioteca || !entrenos || !fila) return null;
    const entreno = entrenos.find((e) => e.id === id);
    if (!entreno) return null;
    const resumen = resumirEntreno(entreno, biblioteca);
    const previa = fila.rutina_id
      ? filas.filter((f) => f.rutina_id === fila.rutina_id && f.id !== fila.id && f.tipo === 'completo' && (f.inicio ?? '') < (fila.inicio ?? '')).at(-1)
      : undefined;
    const entrenoPrevio = previa ? entrenos.find((e) => e.id === previa.id) : undefined;
    const anterior = entrenoPrevio ? resumirEntreno(entrenoPrevio, biblioteca) : null;
    return { entreno, resumen, anterior };
  }, [biblioteca, entrenos, fila, filas, id]);

  if (!fila || !datos) return <div className="pantalla" aria-busy="true" />;
  const { entreno, resumen, anterior } = datos;
  const nombre = (ejercicioId: string) => biblioteca?.get(ejercicioId)?.nombre ?? 'Ejercicio';
  const cambio = anterior ? cambioPorcentual(resumen.tonelaje, anterior.tonelaje) : null;

  const terminar = async () => {
    if (calidad !== null || dificultad !== null) await valorarEntreno(fila.id, calidad, dificultad);
    navegar('/', { replace: true });
  };

  return (
    <div className="pantalla">
      <Cabecera izquierda="ENTRENO TERMINADO" derecha={resumen.duracion !== null ? formatearDuracion(resumen.duracion) : undefined}>
        <Titulo>{fila.nombre}</Titulo>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          <Dato valor={String(resumen.series)} etiqueta="SERIES" tono="cabecera" />
          <Dato valor={String(resumen.reps)} etiqueta="REPS" tono="cabecera" />
          <Dato valor={formatear(Math.round(resumen.tonelaje))} etiqueta="KG TOTALES" tono="cabecera" />
        </div>
      </Cabecera>

      <div className="pantalla__contenido">
        {cambio !== null ? (
          <Dato valor={`${cambio > 0 ? '+' : cambio < 0 ? '−' : ''}${Math.abs(cambio)} %`} etiqueta="TONELAJE FRENTE A LA ÚLTIMA VEZ" tono={cambio > 0 ? 'sube' : cambio < 0 ? 'baja' : 'normal'} />
        ) : null}

        <div>
          {entreno.ejercicios.map((h) => {
            const normales = h.series.filter((s) => !s.esDropset);
            const drops = h.series.length - normales.length;
            const mejor = normales.reduce((m, s) => (s.kg > m.kg || (s.kg === m.kg && s.reps > m.reps) ? s : m), normales[0] ?? h.series[0]);
            return (
              <div key={h.ejercicioId} className="c-row">
                <span>{nombre(h.ejercicioId)}</span>
                <span className="c-row__meta">{normales.length} × {mejor ? `${formatear(mejor.kg)} KG · ${mejor.reps}` : '—'}{drops ? ` + ${drops} DROP` : ''}</span>
              </div>
            );
          })}
        </div>

        <Puntuacion etiqueta="¿QUÉ TAL HA IDO? · CALIDAD" valor={calidad} alCambiar={setCalidad} />
        <Puntuacion etiqueta="¿CUÁNTO TE HA COSTADO? · DIFICULTAD" valor={dificultad} alCambiar={setDificultad} />

        <Boton variante="principal" onClick={() => void terminar()}>{calidad !== null || dificultad !== null ? 'Guardar y salir' : 'Salir sin valorar'}</Boton>
      </div>
    </div>
  );
}

function Puntuacion({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: number | null; alCambiar: (v: number | null) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <legend className="c-label" style={{ paddingBottom: 8 }}>{etiqueta}</legend>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 4 }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-pressed={valor === n} onClick={() => alCambiar(valor === n ? null : n)}
            className={`c-btn ${valor === n ? 'c-btn--accent' : 'c-btn--secondary'}`} style={{ minHeight: 44, padding: 0, fontSize: 16 }}>
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
