import { useEffect } from 'react';

/** Mantiene la pantalla encendida mientras la pantalla del entreno está abierta (iOS 18.4+ en la app instalada). */
export function usePantallaEncendida(activa: boolean): void {
  useEffect(() => {
    if (!activa || !('wakeLock' in navigator)) return;
    let cerrojo: WakeLockSentinel | null = null;
    const pedir = () => navigator.wakeLock.request('screen').then((c) => { cerrojo = c; }).catch(() => {});
    const alVolver = () => { if (document.visibilityState === 'visible') void pedir(); };
    void pedir();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      void cerrojo?.release();
    };
  }, [activa]);
}
