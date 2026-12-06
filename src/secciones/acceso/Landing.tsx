import { useState } from 'react';
import './landing.css';

/**
 * Portada para quien abre el enlace en el navegador (sin la app instalada).
 * Explica qué es Carga, enseña la app y cómo instalarla. La app instalada no la ve nunca.
 */
interface Props {
  alEntrar: () => void;
}

const BASE = import.meta.env.BASE_URL;

const PANTALLAS = [
  { img: 'inicio', texto: 'Tu semana de un vistazo: qué músculos llevan sus series y cuáles faltan.' },
  { img: 'entreno', texto: 'Apuntas peso, repeticiones y RIR. Ves lo que hiciste la última vez.' },
  { img: 'resumen', texto: 'Al terminar, el resumen: tonelaje, músculos trabajados y cómo te has sentido.' },
  { img: 'progreso', texto: 'Progreso por músculo y por ejercicio, semana a semana.' },
];

const esAndroid = /android/i.test(navigator.userAgent);
const esIosSinSafari = /iphone|ipad/i.test(navigator.userAgent) && /crios|fxios|edgios|instagram|whatsapp|fban|fbav/i.test(navigator.userAgent);

export function Landing({ alEntrar }: Props) {
  const [sistema, setSistema] = useState<'ios' | 'android'>(esAndroid ? 'android' : 'ios');

  return (
    <div className="landing">
      <header className="landing__portada">
        <div className="landing__marca">
          <span>//// CARGA</span>
        </div>
        <h1 className="landing__titulo">Carga</h1>
        <p className="landing__lema">Apunta cada serie. Mira cómo sube.</p>
        <p className="landing__intro">
          Una app para registrar tus entrenamientos de gimnasio en el móvil: series, pesos, rutinas y tu progreso por músculo.
          Gratis y sin anuncios.
        </p>
        <div className="landing__acciones">
          <a className="landing__boton" href="#instalar" onClick={(e) => { e.preventDefault(); document.getElementById('instalar')?.scrollIntoView({ behavior: 'smooth' }); }}>
            Instalar en el móvil
          </a>
          <button type="button" className="landing__enlace" onClick={alEntrar}>Ya la tengo · Entrar</button>
        </div>
      </header>

      <section className="landing__pantallas" aria-label="Cómo es la app">
        <div className="landing__tira">
          {PANTALLAS.map((p) => (
            <figure key={p.img} className="landing__pantalla">
              <img src={`${BASE}landing/${p.img}.jpg`} alt="" loading="lazy" width={390} height={844} />
              <figcaption>{p.texto}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="landing__datos">
        <p><strong>Funciona sin cobertura.</strong> Lo que apuntas se guarda en el móvil y se sube cuando hay conexión.</p>
        <p><strong>Tus datos son tuyos.</strong> Nadie más puede verlos, y no se venden ni se usan para anuncios.</p>
        <p><strong>Entras con Google.</strong> Sin contraseñas nuevas que recordar.</p>
      </section>

      <section id="instalar" className="landing__instalar">
        <h2>Instálala en 30 segundos</h2>
        <p className="landing__nota">No está en la App Store ni en Google Play: se añade a la pantalla de inicio desde el navegador y funciona como una app más.</p>
        <div className="landing__sistemas" role="tablist">
          <button type="button" role="tab" aria-selected={sistema === 'ios'} onClick={() => setSistema('ios')}>iPhone</button>
          <button type="button" role="tab" aria-selected={sistema === 'android'} onClick={() => setSistema('android')}>Android</button>
        </div>
        {sistema === 'ios' ? (
          <ol className="landing__pasos">
            {esIosSinSafari ? <li className="landing__aviso">Estás dentro de otra app. Abre este enlace en <strong>Safari</strong> primero.</li> : null}
            <li>Abre este enlace en <strong>Safari</strong>.</li>
            <li>Toca el botón <strong>Compartir</strong>, el cuadrado con la flecha hacia arriba.</li>
            <li>Baja y elige <strong>Añadir a pantalla de inicio</strong>.</li>
            <li>Abre <strong>Carga</strong> desde el icono y entra con Google.</li>
          </ol>
        ) : (
          <ol className="landing__pasos">
            <li>Abre este enlace en <strong>Chrome</strong>.</li>
            <li>Toca el menú <strong>⋮</strong>, arriba a la derecha.</li>
            <li>Elige <strong>Instalar app</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
            <li>Abre <strong>Carga</strong> desde el icono y entra con Google.</li>
          </ol>
        )}
        <p className="landing__nota">Entra siempre desde el icono, no desde el navegador: así se queda tu sesión guardada en la app.</p>
      </section>

      <footer className="landing__pie">
        <button type="button" className="landing__enlace" onClick={alEntrar}>Entrar desde el navegador</button>
        <a href={`${BASE}privacidad.html`}>Privacidad</a>
      </footer>
    </div>
  );
}
