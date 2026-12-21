# GTM · Grand Theft Madera

Juego de mundo abierto en **2D y 3D** ambientado en Ciudad Madera, Chihuahua, preparado para web offline (PWA) y compilación automática a **APK de Android** desde GitHub.

## Cómo generar e instalar tu APK desde GitHub

1. Sube este proyecto a un repositorio en **GitHub**.
2. Entra a la pestaña **Actions** de tu repositorio en GitHub.
3. Selecciona el flujo **Build Android APK** (se ejecuta automático al subir cambios, o puedes darle a **Run workflow**).
4. Al terminar (~2–4 min), abre la ejecución y descarga el archivo **`GT-Madera-APK`** en la sección **Artifacts**.
5. Descomprime el `.zip` en tu teléfono e instala **`GT-Madera.apk`** (funciona sin conexión a internet).

## Scripts útiles

- `npm run dev` — Servidor local de desarrollo.
- `npm run build` — Compila la versión web/PWA en `dist/`.
- `npm run cap:sync` — Compila `dist/` y actualiza el proyecto nativo `android/`.
