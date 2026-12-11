# Formularios Escolares

Aplicación tipo Google Forms para docentes e instituciones educativas, construida con Next.js (App Router, TypeScript), Tailwind CSS, `next-intl` y Supabase (`@supabase/supabase-js`, `@supabase/ssr`).

## Características

- **Autenticación docente**: registro e inicio de sesión con correo electrónico y contraseña mediante Supabase Auth.
- **Dashboard**: listado de formularios del docente, creación de nuevos formularios, acceso rápido a edición/respuestas, copia del enlace público y eliminación.
- **Editor de formularios**:
  - Encabezado con nombre de la institución y subida de logo al bucket `logos` de Supabase Storage (en carpeta `{user_id}/`) con vista previa inmediata.
  - Título, descripción y gestión de preguntas (agregar, eliminar y reordenar).
  - Tipos de pregunta: texto corto, párrafo, opción múltiple, casillas y desplegable, con interruptor de pregunta obligatoria.
  - Botón **Copiar enlace** y acceso directo a la vista del alumno.
- **Formulario público (`/f/[id]`)**: accesible sin iniciar sesión; muestra logo y nombre de la institución, valida campos obligatorios y muestra mensaje de agradecimiento al enviar.
- **Respuestas y CSV (`/forms/[id]/responses`)**: tabla con todas las respuestas recibidas y exportación a archivo CSV compatible con Excel (UTF-8 BOM).
- **Multi-idioma (`next-intl`)**: español por defecto (`es`), más inglés (`en`), italiano (`it`), francés (`fr`) y alemán (`de`) mediante selector visible.

## Requisitos previos

- Node.js 20 o superior
- npm
- Un proyecto en Supabase con las tablas `forms`, `questions`, `responses`, `answers` y el bucket público `logos` en Storage.

## Variables de entorno

1. Copia `.env.example` a `.env.local` (si aún no existe) y completa las credenciales de tu proyecto Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=tu_clave_publicable
```

## Cómo ejecutarlo

1. Instala las dependencias:

```bash
npm install
```

2. Inicia el servidor de desarrollo:

```bash
npm run dev
```

3. Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## Scripts disponibles

- `npm run dev`: inicia el entorno de desarrollo.
- `npm run build`: compila la aplicación para producción.
- `npm run start`: inicia el servidor de producción tras compilar.
- `npm run lint`: ejecuta ESLint sobre el proyecto.
