import { useMemo } from 'react';
import { Navigate, useParams } from 'react-router';
import { Cabecera, Dato, Titulo } from '../../ui/index.ts';
import { cargaDeSerie, formatear, formatearDuracion, resumirEntreno, textoHorario, textoTramo, tiposCardio, totalCardio } from '../../dominio/index.ts';
import { useBiblioteca, useEntrenos, useEntrenosFilas, usePerfil, useUnidad } from '../../datos/index.ts';

const largo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

/** Entreno de un día pasado: solo lectura. */
export function DiaPage() {
  const un = useUnidad();
  const perfil = usePerfil();
  // en kilos, toneladas; en libras, miles de libras
  const toneladas = (kg: number) => (un.u === 'lb' ? `${formatear(Math.round(un.n(kg) / 100) / 10)}k lb` : `${formatear(Math.round(kg / 100) / 10)} t`);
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
          if (h.cardio) {
            const total = totalCardio(h.cardio.tramos);
            const tipo = tiposCardio(perfil.cardio_tipos).find((t) => t.id === h.cardio!.tipo)?.nombre;
            return (
              <section key={`${h.ejercicioId}-${i}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div className="cabecera__fila" style={{ borderBottom: '1px solid var(--hairline)', paddingBottom: 6 }}>
                  <span style={{ fontSize: 19, fontWeight: 500, color: 'var(--ink)' }}>{String(i + 1).padStart(2, '0')}&nbsp;&nbsp;{nombre}{tipo ? <span className="c-label"> ({tipo.toLowerCase()})</span> : null}</span>
                  <span className="c-label" style={{ whiteSpace: 'nowrap', flex: 'none' }}>{`${total.minutos}\u00a0MIN`}{total.km != null ? `\u00a0· ${formatear(total.km)}\u00a0KM` : ''}</span>
                </div>
                {h.cardio.tramos.map((t, j) => (
                  <div key={j} style={{ display: 'grid', gridTemplateColumns: '56px 64px minmax(0, 1fr)', alignItems: 'baseline' }}>
                    <span className="c-label">{String(j + 1).padStart(2, '0')}</span>
                    <span style={{ color: 'var(--ink)' }}>{Math.round(t.duracion / 60)} min</span>
                    <span className="c-label">{textoTramo(t)}</span>
                  </div>
                ))}
                {h.cardio.esfuerzo ? <span className="c-label">ESFUERZO {h.cardio.esfuerzo}</span> : null}
              </section>
            );
          }
          let n = 0;
          return (
            <section key={`${h.ejercicioId}-${i}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div className="cabecera__fila" style={{ borderBottom: '1px solid var(--hairline)', paddingBottom: 6 }}>
                <span style={{ fontSize: 19, fontWeight: 500, color: 'var(--ink)' }}>{String(i + 1).padStart(2, '0')}&nbsp;&nbsp;{nombre}</span>
                <span className="c-label">{un.p(tonelaje, 0)} {un.et}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(3, minmax(0, 1fr))', rowGap: 4 }}>
                {['SERIE', un.u === 'lb' ? 'PESO LB' : 'PESO', 'REP.', 'RIR'].map((t) => <span key={t} className="c-label">{t}</span>)}
                {h.series.map((s, j) => {
                  const peso = ej?.pesoCorporal ? `${un.p(s.pesoCorporalKg ?? 0, 1)} ${s.kg >= 0 ? '+' : '−'} ${un.p(Math.abs(s.kg))}` : (s.kg < 0 ? '−' : '') + un.p(Math.abs(s.kg));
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
