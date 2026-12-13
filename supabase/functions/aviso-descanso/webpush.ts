/**
 * Web Push sin librerías (solo WebCrypto): firma VAPID (ES256) y cifrado aes128gcm (RFC 8291 / RFC 8188).
 * Funciona igual en Deno (Supabase Edge Functions) que en Node 20+.
 */
const te = new TextEncoder();

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function deB64url(texto: string): Uint8Array {
  const b = atob(texto.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((texto.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
const unir = (...partes: Uint8Array[]) => {
  const r = new Uint8Array(partes.reduce((a, p) => a + p.length, 0));
  let i = 0;
  for (const p of partes) { r.set(p, i); i += p.length; }
  return r;
};

async function hmac(clave: Uint8Array, datos: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', clave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, datos));
}
/** HKDF de un solo bloque (hasta 32 bytes), como en la RFC 8291. */
async function hkdf(sal: Uint8Array, ikm: Uint8Array, info: Uint8Array, largo: number): Promise<Uint8Array> {
  const prk = await hmac(sal, ikm);
  return (await hmac(prk, unir(info, new Uint8Array([1])))).slice(0, largo);
}

/** Cifra el contenido para una suscripción (p256dh y auth en base64url). */
export async function cifrar(contenido: Uint8Array, p256dh: string, auth: string, pruebas?: { sal: Uint8Array; privada: CryptoKeyPair }) {
  const uaPublica = deB64url(p256dh);
  const secreto = deB64url(auth);
  const par = pruebas?.privada ?? (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']));
  const asPublica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const clienteKey = await crypto.subtle.importKey('raw', uaPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: clienteKey }, par.privateKey, 256));
  const ikm = await hkdf(secreto, compartido, unir(te.encode('WebPush: info\0'), uaPublica, asPublica), 32);
  const sal = pruebas?.sal ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, unir(contenido, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return unir(sal, rs, new Uint8Array([asPublica.length]), asPublica, cifrado);
}

/** Cabecera Authorization de VAPID para el servicio de notificaciones del endpoint. */
export async function vapid(endpoint: string, publica: string, privada: string, sujeto: string): Promise<string> {
  const pub = deB64url(publica);
  const jwk: JsonWebKey = { kty: 'EC', crv: 'P-256', d: privada, x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33, 65)), ext: true };
  const clave = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const cab = b64url(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = b64url(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sujeto })));
  const firma = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, te.encode(`${cab}.${cuerpo}`)));
  return `vapid t=${cab}.${cuerpo}.${b64url(firma)}, k=${publica}`;
}

export interface Suscripcion { endpoint: string; p256dh: string; auth: string }

/** Manda una notificación. Devuelve el código HTTP (404/410 = la suscripción ya no vale). */
export async function enviar(s: Suscripcion, datos: unknown, claves: { publica: string; privada: string; sujeto: string }): Promise<number> {
  const cuerpo = await cifrar(te.encode(JSON.stringify(datos)), s.p256dh, s.auth);
  const r = await fetch(s.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapid(s.endpoint, claves.publica, claves.privada, claves.sujeto),
      'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '120', Urgency: 'high',
    },
    body: cuerpo,
  });
  return r.status;
}
