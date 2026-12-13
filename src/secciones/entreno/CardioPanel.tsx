import { useState } from 'react';
import { Boton } from '../../ui/index.ts';
import {
  CAMPOS_CARDIO, LIMITES_TRAMO, ORDEN_CAMPOS, cardioSePuedeEscribir, distanciaDeTramo, tiposCardio, totalCardio, valorCardioValido,
  type CampoCardio, type TipoCardio, type Tramo,
} from '../../dominio/index.ts';
import { cambiarPerfil, nuevoId, usePerfil, type BorradorCardio, type TramoBorrador } from '../../datos/index.ts';
import { tramoVacio } from './acciones.ts';

const n = (v: string) => { const x = parseFloat(v.replace(',', '.')); return Number.isFinite(x) ? x : null; };
const km = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

/** Cardio en el entreno: eliges el tipo y apuntas tramos (duración y los datos de ese tipo). */
export function CardioPanel({ cardio, alCambiar }: { cardio: BorradorCardio; alCambiar: (f: (c: BorradorCardio) => void) => void }) {
  const perfil = usePerfil();
  const tipos = tiposCardio(perfil.cardio_tipos);
  const tipo = tipos.find((t) => t.id === cardio.tipo) ?? null;
  const [creando, setCreando] = useState(false);

  const escribir = (i: number, campo: keyof TramoBorrador, valor: string) => {
    const v = valor.replace('.', ',');
    if (!cardioSePuedeEscribir(campo === 'min' ? 'duracion' : campo, v)) return;
    alCambiar((c) => { c.tramos[i] = { ...c.tramos[i], [campo]: v }; });
  };
  const tramos: Tramo[] = cardio.tramos.filter((t) => t.min && valorCardioValido('duracion', t.min)).map((t) => ({
    duracion: Number(t.min) * 60, velocidad: n(t.velocidad), inclinacion: n(t.inclinacion), nivel: n(t.nivel), ritmo: n(t.ritmo), distancia: n(t.distancia), plantas: n(t.plantas),
  }));
  const total = totalCardio(tramos);
  const columnas = tipo ? ['min' as const, ...tipo.campos] : [];

  return (
    <div className="cardio">
      <span className="c-label">TIPO DE CARDIO</span>
      <div className="cardio__tipos" role="radiogroup" aria-label="Tipo de cardio">
        {tipos.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={t.id === cardio.tipo} onClick={() => alCambiar((c) => { c.tipo = t.id; })}
            className={`c-btn ${t.id === cardio.tipo ? 'c-btn--accent' : 'c-btn--outline'}`}>{t.nombre.toUpperCase()}</button>
        ))}
        <button type="button" className="c-btn c-btn--outline" onClick={() => setCreando(true)}>+ AÑADIR TIPO</button>
      </div>

      {creando ? <CrearTipo alCancelar={() => setCreando(false)} alCrear={async (t) => {
        await cambiarPerfil(perfil, { cardio_tipos: [...(perfil.cardio_tipos ?? []), { id: t.id, nombre: t.nombre, campos: t.campos }] });
        alCambiar((c) => { c.tipo = t.id; });
        setCreando(false);
      }} /> : null}

      {tipo ? (
        <>
          <div className="cardio__tabla" style={{ gridTemplateColumns: `28px repeat(${columnas.length}, minmax(0, 1fr)) 28px` }}>
            <span />
            {columnas.map((c) => <span key={c} className="c-label">{c === 'min' ? 'MIN' : CAMPOS_CARDIO[c].corta}</span>)}
            <span />
            {cardio.tramos.map((t, i) => (
              <Fila key={i} numero={i + 1} tramo={t} columnas={columnas} alEscribir={(campo, v) => escribir(i, campo, v)}
                alQuitar={cardio.tramos.length > 1 ? () => alCambiar((c) => { c.tramos.splice(i, 1); }) : undefined} />
            ))}
          </div>
          <Boton onClick={() => alCambiar((c) => { const u = c.tramos.at(-1); c.tramos.push(u ? { ...u, min: '' } : tramoVacio()); })}>Añadir tramo</Boton>
          <div className="cabecera__fila cardio__total">
            <span className="c-label">TOTAL</span>
            <span className="c-label" style={{ color: 'var(--ink)' }}>{total.minutos} MIN{total.km != null ? ` · ${km.format(total.km)} KM` : ''}</span>
          </div>
          <fieldset className="cardio__esfuerzo">
            <legend className="c-label">ESFUERZO · OPCIONAL</legend>
            <div>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
                <button key={v} type="button" aria-pressed={cardio.esfuerzo === v} onClick={() => alCambiar((c) => { c.esfuerzo = c.esfuerzo === v ? null : v; })}
                  className={`c-btn ${cardio.esfuerzo === v ? 'c-btn--accent' : 'c-btn--secondary'}`}>{v}</button>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        <span className="c-empty__text">Elige qué cardio haces para apuntar los tramos.</span>
      )}
    </div>
  );
}

function Fila({ numero, tramo, columnas, alEscribir, alQuitar }: { numero: number; tramo: TramoBorrador; columnas: ('min' | CampoCardio)[]; alEscribir: (c: keyof TramoBorrador, v: string) => void; alQuitar?: () => void }) {
  const auto = tramo.distancia === '' && tramo.velocidad && tramo.min ? distanciaDeTramo({ duracion: Number(tramo.min) * 60, velocidad: n(tramo.velocidad) }) : null;
  return (
    <>
      <span className="c-label" style={{ alignSelf: 'center' }}>{String(numero).padStart(2, '0')}</span>
      {columnas.map((c) => {
        const valor = tramo[c];
        const mal = valor !== '' && !valorCardioValido(c === 'min' ? 'duracion' : c, valor);
        const limites = c === 'min' ? `${LIMITES_TRAMO.min}–${LIMITES_TRAMO.max}` : `${CAMPOS_CARDIO[c].min}–${CAMPOS_CARDIO[c].max}`;
        return (
          <label key={c} className="cardio__celda">
            <input className={`c-field${mal ? ' c-field--mal' : ''}`} inputMode={c === 'inclinacion' ? 'text' : c === 'min' || CAMPOS_CARDIO[c as CampoCardio]?.decimales === 0 ? 'numeric' : 'decimal'}
              aria-label={`${c === 'min' ? 'Minutos' : CAMPOS_CARDIO[c].etiqueta} del tramo ${numero}`} value={valor} onChange={(e) => alEscribir(c, e.target.value)} />
            <span className="c-delta">{mal ? limites : ''}</span>
          </label>
        );
      })}
      <button type="button" className="c-label cardio__quitar" aria-label={`Quitar tramo ${numero}`} disabled={!alQuitar} onClick={alQuitar}>{alQuitar ? '×' : ''}</button>
      {auto != null ? <span className="c-label cardio__auto" style={{ gridColumn: '2 / -1' }}>≈ {km.format(auto)} KM</span> : null}
    </>
  );
}

function CrearTipo({ alCrear, alCancelar }: { alCrear: (t: TipoCardio) => void; alCancelar: () => void }) {
  const [nombre, setNombre] = useState('');
  const [campos, setCampos] = useState<CampoCardio[]>([]);
  const alternar = (c: CampoCardio) => setCampos((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : xs.length >= 3 ? xs : [...xs, c]));
  return (
    <form className="cardio__crear" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) alCrear({ id: `propio-${nuevoId().slice(0, 8)}`, nombre: nombre.trim().slice(0, 40), campos: ORDEN_CAMPOS.filter((c) => campos.includes(c)) }); }}>
      <span className="c-label">TIPO NUEVO</span>
      <input className="c-field" placeholder="Nombre (p. ej. Bici de aire)" value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400 }} />
      <span className="c-label">QUÉ APUNTAS ADEMÁS DE LOS MINUTOS · HASTA 3</span>
      <div className="cardio__tipos">
        {ORDEN_CAMPOS.map((c) => (
          <button key={c} type="button" aria-pressed={campos.includes(c)} onClick={() => alternar(c)} className={`c-btn ${campos.includes(c) ? 'c-btn--accent' : 'c-btn--outline'}`}>{CAMPOS_CARDIO[c].etiqueta.toUpperCase()}</button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <Boton onClick={alCancelar}>Cancelar</Boton>
        <Boton type="submit" variante="acento" disabled={!nombre.trim()}>Crear tipo</Boton>
      </div>
    </form>
  );
}
