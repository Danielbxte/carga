import { useMemo, useState } from 'react';
import { Cabecera, Grafica, Segmentado, Titulo } from '../../ui/index.ts';
import { cambioPorcentual, formatear, sesionesDeEjercicio } from '../../dominio/index.ts';
import { useBiblioteca, useEntrenos, useUnidad } from '../../datos/index.ts';

type Metrica = 'rm' | 'mejor' | 'ton';
const fecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: '2-digit' });
const corta = (iso: string) => fecha.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();

/** Progresión de un ejercicio: gráfica y sesión a sesión. Se abre como capa (p. ej. durante el entreno). */
export function HistorialEjercicio({ ejercicioId, volver, alCerrar }: { ejercicioId: string; volver: string; alCerrar: () => void }) {
  const biblioteca = useBiblioteca();
  const un = useUnidad();
  const entrenos = useEntrenos();
  const [metrica, setMetrica] = useState<Metrica>('rm');
  const sesiones = useMemo(() => (biblioteca && entrenos ? sesionesDeEjercicio(entrenos, biblioteca, ejercicioId) : []), [biblioteca, entrenos, ejercicioId]);
  const nombre = biblioteca?.get(ejercicioId)?.nombre ?? 'Ejercicio';
  const ultimas = sesiones.slice(-20);
  const valores = ultimas.map((s) => un.n(metrica === 'rm' ? s.mejorRm ?? 0 : metrica === 'mejor' ? s.cargaMaxima : s.tonelaje));
  const cambio = valores.length > 1 ? cambioPorcentual(valores.at(-1)!, valores[0]) : null;

  return (
    <div className="capa" style={{ background: 'var(--ground)', justifyContent: 'flex-start', overflowY: 'auto' }}>
      <div className="pantalla" style={{ minHeight: '100%' }}>
        <Cabecera izquierda={volver} alVolver={alCerrar} derecha={`${sesiones.length} SESIONES`}>
          <Titulo>{nombre}</Titulo>
        </Cabecera>
        <div className="pantalla__contenido">
          {sesiones.length === 0 ? <span className="c-empty__text">Todavía no hay sesiones de este ejercicio.</span> : (
            <>
              <Segmentado etiqueta="Métrica" valor={metrica} alCambiar={setMetrica} opciones={[{ valor: 'rm', texto: '1RM EST.' }, { valor: 'mejor', texto: 'CARGA MÁX.' }, { valor: 'ton', texto: 'TONELAJE' }]} />
              <div className="cabecera__fila">
                <span style={{ fontSize: 30, fontWeight: 500, color: 'var(--ink)' }}>{formatear(Math.round(valores.at(-1)! * 10) / 10)} {un.min}</span>
                {cambio !== null ? <span className={`c-label ${cambio > 0 ? 'c-up' : cambio < 0 ? 'c-down' : ''}`}>{cambio > 0 ? '+' : cambio < 0 ? '−' : ''}{Math.abs(cambio)} % EN {valores.length} SESIONES</span> : null}
              </div>
              {valores.length > 1 ? <Grafica valores={valores} decimales={metrica === 'ton' ? 0 : 1} etiquetas={[corta(ultimas[0].fecha), corta(ultimas.at(-1)!.fecha)]} descripcion={`${nombre}: evolución`} /> : null}

              <span className="c-label" style={{ paddingTop: 8 }}>SESIÓN A SESIÓN</span>
              <div>
                {[...sesiones].reverse().map((s) => {
                  let n = 0;
                  return (
                    <div key={s.entrenoId} style={{ borderBottom: '1px solid var(--hairline)', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div className="cabecera__fila">
                        <span className="c-label" style={{ color: 'var(--ink)' }}>{corta(s.fecha)}</span>
                        <span className="c-label">{s.mejorRm !== null ? `1RM ${un.p(s.mejorRm, 1)}` : ''} · {un.p(s.tonelaje, 0)} {un.et}</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                        {s.series.map((x, i) => (
                          <span key={i} style={{ font: '500 15px var(--font-display)', color: x.esDropset ? 'var(--drop)' : 'var(--ink)' }}>
                            <span className="c-label" style={{ marginRight: 4 }}>{x.esDropset ? 'D' : String(++n).padStart(2, '0')}</span>
                            {x.kg < 0 ? "−" : ""}{un.p(Math.abs(x.kg))}×{x.reps}{x.rir !== null && x.rir !== undefined ? <span className="c-label"> @{x.rir}</span> : null}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
