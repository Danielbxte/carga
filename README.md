# Carga

Registro de entrenos para el iPhone. Web app (PWA) que se instala desde Safari, funciona sin conexión y guarda los datos en tu propia base de datos de Supabase.

## Estructura

```
src/
  dominio/     Cálculos puros: carga, volumen, 1RM, sugerencias, estancamiento… (con tests)
  datos/       Base local (Dexie), Supabase, sesión, sincronización y consultas
  ui/          Componentes del sistema de diseño y estilos
  secciones/   Una carpeta por apartado: inicio, entreno, calendario, progreso, mas, acceso
  app/         Rutas y barra de pestañas
supabase/      SQL para crear la base de datos
```

## Puesta en marcha (una sola vez)

1. **Supabase**: crea un proyecto gratuito → *SQL Editor* → pega `supabase/carga_supabase.sql` y ejecútalo.
   En *Authentication → Providers → Email* deja activado el correo y contraseña.
2. **GitHub**: crea el repositorio `carga` y sube esta carpeta.
3. En el repositorio, *Settings → Secrets and variables → Actions*, añade:
   - `VITE_SUPABASE_URL` → la *Project URL* de Supabase
   - `VITE_SUPABASE_ANON_KEY` → la clave *anon public* (es pública por diseño; la seguridad la ponen las reglas RLS)
4. *Settings → Pages → Source*: **GitHub Actions**. Cada `push` a `main` publica en `https://<usuario>.github.io/carga/`.
5. Abre esa dirección en Safari → Compartir → **Añadir a pantalla de inicio**. Crea tu cuenta.
6. Cuando tengas tu cuenta, en Supabase desactiva *Allow new users to sign up* para que nadie más pueda registrarse.

## Desarrollo en el ordenador

```
cp .env.example .env   # y rellena las dos variables
npm install
npm run dev            # http://localhost:5173/carga/
npm test               # tests del dominio
npm run build
```

Sin `.env` la app funciona igual, pero solo guarda en el navegador (sin cuenta ni sincronización).
