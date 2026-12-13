import { useEffect, useState } from 'react';
import { Boton } from '../../ui/index.ts';
import { codigoBonito, compartirRutina, dejarDeCompartir, enlaceDe, miCompartida, type MiCompartida } from './acciones.ts';

/** Bloque «Compartir rutina» dentro de la rutina: crea el código, lo envía y deja de compartir. */
export function CompartirRutina({ rutinaId, nombre }: { rutinaId: string; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [actual, setActual] = useState<MiCompartida | null | undefined>(undefined);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    let vivo = true;
    miCompartida(rutinaId).then((c) => { if (vivo) setActual(c); }).catch(() => { if (vivo) { setActual(null); setAviso('Sin conexión: no se puede compartir ahora.'); } });
    return () => { vivo = false; };
  }, [abierto, rutinaId]);

  const hacer = async (f: () => Promise<void>) => {
    setOcupado(true); setAviso(null);
    try { await f(); } catch (e) { setAviso(e instanceof Error ? e.message : 'Algo ha fallado.'); } finally { setOcupado(false); }
  };
  const enviar = (c: MiCompartida) => hacer(async () => {
    const texto = `Te paso mi rutina ${nombre} en Carga: ${enlaceDe(c.codigo)} · código ${codigoBonito(c.codigo)}`;
    if (navigator.share) { try { await navigator.share({ text: texto }); } catch { /* cancelado */ } }
    else { await navigator.clipboard.writeText(texto); setAviso('Copiado: pégalo en el chat.'); }
  });

  if (!abierto) return <Boton variante="contorno" onClick={() => setAbierto(true)}>Compartir rutina</Boton>;
  return (
    <section className="compartida__panel">
      <div className="cabecera__fila">
        <span className="c-label">COMPARTIR RUTINA</span>
        <button type="button" className="c-label" onClick={() => setAbierto(false)} style={{ background: 'none', border: 0, padding: '8px 0', cursor: 'pointer' }}>CERRAR</button>
      </div>
      {actual === undefined ? <span className="c-label" aria-busy="true">COMPROBANDO…</span> : actual ? (
        <>
          <span className="compartida__grande">{codigoBonito(actual.codigo)}</span>
          <span className="c-label">{actual.copias === 0 ? 'NADIE LA HA COPIADO TODAVÍA' : `${actual.copias} ${actual.copias === 1 ? 'COPIA' : 'COPIAS'}`}</span>
          <Boton variante="principal" disabled={ocupado} onClick={() => void enviar(actual)}>Enviar enlace y código</Boton>
          <Boton variante="contorno" disabled={ocupado} onClick={() => void hacer(async () => { await compartirRutina(rutinaId, nombre); setAviso('Copia compartida actualizada con la rutina de ahora.'); })}>Actualizar lo compartido</Boton>
          <Boton variante="contorno" disabled={ocupado} style={{ color: 'var(--drop)' }} onClick={() => void hacer(async () => { await dejarDeCompartir(actual.codigo); setActual(null); })}>Dejar de compartir</Boton>
        </>
      ) : (
        <>
          <p className="compartida__texto">Se comparten los ejercicios, las series y sus fichas. Nada de tus entrenos, pesos ni notas.</p>
          <Boton variante="principal" disabled={ocupado} onClick={() => void hacer(async () => { const c = await compartirRutina(rutinaId, nombre); setActual(c); await enviar(c); })}>Crear enlace y código</Boton>
        </>
      )}
      {aviso ? <span className="c-label" role="status" style={{ color: 'var(--ink)' }}>{aviso}</span> : null}
    </section>
  );
}
