import { useMemo } from 'react';
import { Navigate, useParams } from 'react-router';
import { Cabecera, Dato, Titulo } from '../../ui/index.ts';
import { cargaDeSerie, formatear, formatearDuracion, resumirEntreno, textoHorario } from '../../dominio/index.ts';
import { useBiblioteca, useEntrenos, useEntrenosFilas } from '../../datos/index.ts';

const largo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
const toneladas = (kg: number) => `${formatear(Math.round(kg / 100) / 10)} t`;

/** Entreno de un día pasado: solo lectura. */
export function DiaPage() {
  const { id } = useParams();
  const filas = useEntrenosFilas();
  const entrenos = useEntrenos();
  const biblioteca = useBiblioteca();
  const fila = filas.find((f) => f.id === id);
  const entreno = entrenos?.find((e) => e.id === id);
  const resumen = useMemo(() => (entreno && biblioteca ? resumirEntreno(entreno, biblioteca) : null), [entreno, biblioteca]);

  if (!entrenos || !biblioteca || filas.length === 0) return <div className="pantalla" aria-busy="true" />;
  if (!fila || !entreno || !resumen) return <Navigate to="/calendario" replace />;

  return (
    <div className="pantalla">
      <Cabecera izquierda="CALENDARIO" volverA="/calendario" derecha={largo.format(new Date(fila.fecha + 'T12:00')).toUpperCase()}>
        <span className="c-label">{fila.tipo === 'parcial' ? 'MARCADO A MANO' : textoHorario(fila.inicio, fila.fin) ?? 'ENTRENAMIENTO'}</span>
        <Titulo>{fila.nombre}</Titulo>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          <Dato valor={resumen.duracion !== null ? formatearDuracion(resumen.duracion) : '—'} etiqueta="DURACIÓN" tono="cabecera" />
          <Dato valor={String(resumen.series)} etiqueta="SERIES" tono="cabecera" />
          <Dato valor={toneladas(resumen.tonelaje)} etiqueta="TONELAJE" tono="cabecera" />
        </div>
      </Cabecera>

      <div className="pantalla__contenido">
        {[fila.calidad, fila.dificultad, fila.sueno, fila.alimentacion].some((v) => v != null) ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px 16px' }}>
            <span className="c-label">CALIDAD {fila.calidad ?? '—'}</span>
            <span className="c-label">DIFICULTAD {fila.dificultad ?? '—'}</span>
            <span className="c-label">SUEÑO {fila.sueno ?? '—'}</span>
            <span className="c-label">ALIMENTACIÓN {fila.alimentacion ?? '—'}</span>
          </div>
        ) : null}

        {entreno.ejercicios.map((h, i) => {
          const ej = biblioteca.get(h.ejercicioId);
          const nombre = ej?.nombre ?? 'Ejercicio';
          const tonelaje = ej ? h.series.reduce((a, s) => a + cargaDeSerie(ej, s) * s.reps, 0) : 0;
          let n = 0;
          return (
            <section key={`${h.ejercicioId}-${i}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div className="cabecera__fila" style={{ borderBottom: '1px solid var(--hairline)', paddingBottom: 6 }}>
                <span style={{ fontSize: 19, fontWeight: 500, color: 'var(--ink)' }}>{String(i + 1).padStart(2, '0')}&nbsp;&nbsp;{nombre}</span>
                <span className="c-label">{formatear(Math.round(tonelaje))} KG</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(3, minmax(0, 1fr))', rowGap: 4 }}>
                {['SERIE', 'PESO', 'REP.', 'RIR'].map((t) => <span key={t} className="c-label">{t}</span>)}
                {h.series.map((s, j) => {
                  const peso = ej?.pesoCorporal ? `${formatear(s.pesoCorporalKg ?? 0)} ${s.kg >= 0 ? '+' : '−'} ${formatear(Math.abs(s.kg))}` : formatear(s.kg);
                  const etiqueta = s.esDropset ? 'DROP' : String(++n).padStart(2, '0');
                  return [
                    <span key={`${j}a`} className="c-label" style={{ color: s.esDropset ? 'var(--drop)' : undefined }}>{etiqueta}</span>,
                    <span key={`${j}b`} style={{ color: 'var(--ink)' }}>{peso}</span>,
                    <span key={`${j}c`} style={{ color: 'var(--ink)' }}>{s.reps}</span>,
                    <span key={`${j}d`} style={{ color: 'var(--ink)' }}>{s.rir ?? ''}</span>,
                  ];
                })}
              </div>
            </section>
          );
        })}
        <span className="c-label">SOLO LECTURA: LOS ENTRENOS PASADOS NO SE EDITAN.</span>
      </div>
    </div>
  );
}
