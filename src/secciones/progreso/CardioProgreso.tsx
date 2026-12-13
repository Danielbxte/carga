import { useMemo } from 'react';
import { Grafica } from '../../ui/index.ts';
import { formatear, hoyLocal, lunesDe, sumarDias, tiposCardio, totalCardio, type Entreno } from '../../dominio/index.ts';
import { usePerfil } from '../../datos/index.ts';

const SEMANAS = 12;
const dia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const corta = (iso: string) => dia.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();

/** Progreso del cardio: minutos por semana (12 semanas) y lo hecho de cada tipo. */
export function CardioProgreso({ entrenos }: { entrenos: Entreno[] }) {
  const perfil = usePerfil();
  const datos = useMemo(() => {
    const hechos = entrenos.filter((e) => e.tipo === 'completo').flatMap((e) => e.ejercicios.filter((h) => h.cardio?.tramos.length).map((h) => ({ fecha: e.fecha, cardio: h.cardio! })));
    if (!hechos.length) return null;
    const lunes = lunesDe(hoyLocal());
    const semanas = Array.from({ length: SEMANAS }, (_, i) => sumarDias(lunes, -7 * (SEMANAS - 1 - i)));
    const minutos = semanas.map((s) => hechos.filter((h) => h.fecha >= s && h.fecha < sumarDias(s, 7)).reduce((a, h) => a + totalCardio(h.cardio.tramos).minutos, 0));
    const nombres = new Map(tiposCardio(perfil.cardio_tipos).map((t) => [t.id, t.nombre]));
    const porTipo = new Map<string, { nombre: string; veces: number; minutos: number; km: number | null }>();
    for (const h of hechos) {
      const id = h.cardio.tipo ?? 'sin-tipo';
      const x = porTipo.get(id) ?? { nombre: nombres.get(id) ?? 'Sin tipo', veces: 0, minutos: 0, km: null };
      const t = totalCardio(h.cardio.tramos);
      x.veces++; x.minutos += t.minutos;
      if (t.km != null) x.km = Math.round(((x.km ?? 0) + t.km) * 100) / 100;
      porTipo.set(id, x);
    }
    return { semanas, minutos, tipos: [...porTipo.values()].sort((a, b) => b.minutos - a.minutos) };
  }, [entrenos, perfil.cardio_tipos]);

  if (!datos) return null;
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 8 }}>
      <div className="cabecera__fila">
        <span className="c-label">CARDIO · MINUTOS POR SEMANA</span>
        <span className="c-label" style={{ color: 'var(--ink)' }}>ESTA SEMANA {datos.minutos.at(-1)} MIN</span>
      </div>
      <Grafica valores={datos.minutos} decimales={0} etiquetas={[corta(datos.semanas[0]), 'ESTA SEMANA']} descripcion="Minutos de cardio por semana en las últimas 12 semanas" />
      <div>
        {datos.tipos.map((t) => (
          <div key={t.nombre} className="c-row">
            <span>{t.nombre}</span>
            <span className="c-row__meta">{t.veces} {t.veces === 1 ? 'VEZ' : 'VECES'} · {t.minutos} MIN{t.km != null ? ` · ${formatear(t.km)} KM` : ''}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
