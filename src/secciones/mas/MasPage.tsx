import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cabecera, Dialogo, FilaMenu, Interruptor, Selector, Titulo } from '../../ui/index.ts';
import { formatoReloj } from '../../ui/Descanso.tsx';
import { cambiarPerfil, db, salir, supabaseConfigurado, useEjerciciosFilas, useObjetivosPersonalizados, usePerfil, useSesion } from '../../datos/index.ts';
import { useEstadoSync } from '../../app/ConPestanas.tsx';
import { exportarCSV, hacerCopia, restaurarCopia } from './acciones.ts';

const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** Más: biblioteca, objetivos, ajustes, tus datos y la cuenta. */
export function MasPage() {
  const perfil = usePerfil();
  const ejercicios = useEjerciciosFilas();
  const personalizados = useObjetivosPersonalizados();
  const sesion = useSesion();
  const sync = useEstadoSync();
  const ultimaCopia = useLiveQuery(() => db.meta.get('ultima_copia'), []);
  const [csv, setCsv] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);

  const cambiar = (c: Parameters<typeof cambiarPerfil>[1]) => void cambiarPerfil(perfil, c);
  const estadoSync = sync.tipo === 'al-dia' ? (sync.ultima ? `AL DÍA · ${new Date(sync.ultima).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : 'AL DÍA')
    : sync.tipo === 'sin-conexion' ? `SIN CONEXIÓN · ${sync.pendientes} PENDIENTES` : sync.tipo === 'sincronizando' ? 'SINCRONIZANDO…' : 'ERROR · TOCA EL AVISO PARA REINTENTAR';

  const restaurar = async (f: File | undefined) => {
    if (!f) return;
    try { setAviso(`Copia restaurada: ${await restaurarCopia(f)} filas.`); }
    catch (e) { setAviso(e instanceof Error ? e.message : 'No se pudo leer la copia.'); }
    if (archivo.current) archivo.current.value = '';
  };

  return (
    <>
      <Cabecera izquierda="//// MÁS" derecha="CARGA 1.0"><Titulo>Más</Titulo></Cabecera>
      <div className="pantalla__contenido">
        <span className="c-label">ENTRENAMIENTO</span>
        <div>
          <FilaMenu texto="Biblioteca de ejercicios" detalle={String(ejercicios.length)} a="/mas/biblioteca" />
          <FilaMenu texto="Objetivo de series" detalle={`GENERAL ${perfil.objetivo_series}${personalizados.size ? ` · ${personalizados.size} PERSONALIZADOS` : ''}`} a="/mas/objetivos" />
        </div>

        <span className="c-label">AJUSTES</span>
        <div>
          <FilaMenu texto="Descanso por defecto" detalle="SI EL EJERCICIO NO TIENE EL SUYO"
            control={<Selector etiqueta="descanso" valor={perfil.descanso_seg} paso={15} min={30} max={600} formato={formatoReloj} alCambiar={(v) => cambiar({ descanso_seg: v })} />} />
          <FilaMenu texto="RIR objetivo" detalle="EL QUE BUSCAN LAS SUGERENCIAS"
            control={<Selector etiqueta="RIR objetivo" valor={perfil.rir_objetivo} min={0} max={4} alCambiar={(v) => cambiar({ rir_objetivo: v })} />} />
          <FilaMenu texto="Sugerencias de carga" detalle={`DOBLE PROGRESIÓN · RIR ${perfil.rir_objetivo}`}
            control={<Interruptor etiqueta="Sugerencias de carga" activo={perfil.sugerencias} alCambiar={(v) => cambiar({ sugerencias: v })} />} />
          <FilaMenu texto="Aviso de estancamiento" detalle="3 SESIONES SIN SUBIR EL 1RM"
            control={<Interruptor etiqueta="Aviso de estancamiento" activo={perfil.aviso_estancamiento} alCambiar={(v) => cambiar({ aviso_estancamiento: v })} />} />
          <FilaMenu texto="Pantalla encendida" detalle="DURANTE EL ENTRENO"
            control={<Interruptor etiqueta="Pantalla encendida" activo={perfil.pantalla_encendida} alCambiar={(v) => cambiar({ pantalla_encendida: v })} />} />
        </div>

        <span className="c-label">DATOS</span>
        <div>
          <FilaMenu texto="Exportar a Excel (CSV)" detalle={csv ? `${csv.toUpperCase()} ✓` : '↓'} alPulsar={async () => setCsv(await exportarCSV())} />
          <FilaMenu texto="Copia de seguridad" detalle={ultimaCopia ? `ÚLTIMA: ${corta.format(new Date(ultimaCopia.valor)).toUpperCase()}` : 'NUNCA'} alPulsar={() => void hacerCopia()} />
          <FilaMenu texto="Restaurar copia" alPulsar={() => archivo.current?.click()} />
          <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(e) => void restaurar(e.target.files?.[0])} />
        </div>

        <span className="c-label">CUENTA</span>
        <div>
          {supabaseConfigurado ? (
            <>
              <FilaMenu texto="Sincronización" control={<span className="c-row__meta">{estadoSync}</span>} />
              <FilaMenu texto="Correo" control={<span className="c-row__meta">{sesion?.user.email?.toUpperCase() ?? '—'}</span>} />
              <FilaMenu texto="Cerrar sesión" alPulsar={() => setConfirmarSalir(true)} />
            </>
          ) : (
            <FilaMenu texto="Sin cuenta" control={<span className="c-row__meta">LOS DATOS SOLO ESTÁN EN ESTE MÓVIL</span>} />
          )}
        </div>
      </div>

      <Dialogo abierto={aviso !== null} titulo="Restaurar copia" texto={aviso ?? ''} confirmar="Vale" alConfirmar={() => setAviso(null)} alCancelar={() => setAviso(null)} />
      <Dialogo abierto={confirmarSalir} titulo="¿Cerrar sesión?" texto="Se borra la copia de este móvil. Tus datos siguen en tu cuenta; los cambios sin subir se perderían." confirmar="Cerrar sesión"
        alCancelar={() => setConfirmarSalir(false)} alConfirmar={() => void salir()} />
    </>
  );
}
