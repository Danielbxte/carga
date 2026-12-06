/**
 * Vibración corta en el iPhone. Safari no deja vibrar desde una web, pero desde iOS 18 al cambiar un
 * interruptor nativo (<input type="checkbox" switch>) el sistema da un toque háptico. Se usa uno oculto.
 * En Android se usa navigator.vibrate. Si nada de eso existe, no hace nada.
 */
let etiqueta: HTMLLabelElement | null = null;

function preparar(): HTMLLabelElement | null {
  if (etiqueta) return etiqueta;
  if (typeof document === 'undefined') return null;
  const l = document.createElement('label');
  l.setAttribute('aria-hidden', 'true');
  l.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
  const i = document.createElement('input');
  i.type = 'checkbox';
  i.setAttribute('switch', '');
  i.tabIndex = -1;
  l.appendChild(i);
  document.body.appendChild(l);
  etiqueta = l;
  return l;
}

export function vibrar(): void {
  try {
    if ('vibrate' in navigator && /Android/i.test(navigator.userAgent)) { navigator.vibrate(12); return; }
    preparar()?.click();
  } catch { /* sin vibración */ }
}
