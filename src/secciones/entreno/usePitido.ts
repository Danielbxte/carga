/** Pitido corto al terminar el descanso (Web Audio; funciona con la app abierta). */
let contexto: AudioContext | null = null;

/** iOS solo deja sonar audio después de un toque: llamar a esto en el primer toque del entreno. */
export function prepararAudio(): void {
  if (!contexto) contexto = new AudioContext();
  if (contexto.state === 'suspended') void contexto.resume();
}

export function pitar(): void {
  if (!contexto) return;
  const t = contexto.currentTime;
  for (const [inicio, frecuencia] of [[0, 880], [0.18, 1175]] as const) {
    const osc = contexto.createOscillator();
    const vol = contexto.createGain();
    osc.frequency.value = frecuencia;
    vol.gain.setValueAtTime(0.0001, t + inicio);
    vol.gain.exponentialRampToValueAtTime(0.3, t + inicio + 0.01);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + inicio + 0.15);
    osc.connect(vol).connect(contexto.destination);
    osc.start(t + inicio);
    osc.stop(t + inicio + 0.16);
  }
}
