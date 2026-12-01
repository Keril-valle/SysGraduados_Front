# SysGraduados · Frontend

El frontend usa Tailwind CSS 4 con Vite. El tema, la tipografía y los colores compartidos están en `src/index.css`. Los componentes React usan utilidades para la distribución y sus hojas de estilo definen los degradados, los gráficos y las animaciones. Los controles conservan los estilos base del proyecto.

El anuario consulta la API pública de estadísticas. Para desarrollo local, inicia el perfil HTTP del backend en el puerto 5158 y ejecuta `npm run dev` en este repositorio. Vite reenvía las consultas bajo `/api/estadisticas`. Si el backend usa otro puerto, define `GRADUADOS_API_ORIGIN` antes de iniciar Vite.

En producción sirve esa ruta bajo el mismo origen que el frontend, o configura `VITE_ESTADISTICAS_API` con la URL pública completa de las estadísticas antes de compilar. Si usas orígenes distintos, la API debe admitir el origen del frontend mediante CORS.

Las pruebas de interfaz usan respuestas controladas. Para contrastar también las cifras en pantalla con una API local que contenga datos, ejecuta en PowerShell:

```powershell
$env:GRADUADOS_INTEGRACION = '1'
npx playwright test
```

La página `/buscar-graduado` consulta `POST /api/graduados/buscar` desde el mismo origen. En producción configura el servidor para servir el frontend también en `/buscar-graduado` y dirigir `/api/graduados` al backend.

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
