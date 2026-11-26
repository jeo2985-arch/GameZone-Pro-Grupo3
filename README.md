# GameZone Pro — Grupo 3 | Programación Web II

Portal gamer Full-Stack basado en la entrega anterior. Frontend HTML5/CSS3/JS Vanilla, Express, mysql2, MySQL 8.0 y JWT. Incluye 18 tablas, dos vistas SQL y un trigger de perfiles.

## Puesta en marcha (Windows / Docker Desktop)
1. Instale Docker Desktop, inícielo en modo Linux containers y extraiga el ZIP en una carpeta nueva.
2. Si tiene la entrega anterior ejecutándose, abra su carpeta y ejecute `docker compose down` (sin `-v`). Esto libera los puertos y conserva los datos anteriores.
3. Abra una terminal en la carpeta que contiene `docker-compose.yml` de GameZone Pro. Opcionalmente copie `.env.example` a `.env` y cambie las contraseñas y GAMEZONE_DOCKER_JWT_SECRET antes del primer arranque. Las cuentas académicas de prueba no deben usarse en producción.
4. Ejecute `docker compose up --build -d` (o `docker-compose up --build -d` con Compose v2 compatible).
5. `docker compose ps` debe mostrar db, backend y frontend healthy. Si falla: `docker compose logs db backend frontend`.
6. Abra http://localhost:8080 y entre al panel. No abra el HTML con file:// ni Live Server: Nginx actúa como proxy /api.

MySQL ejecuta `database/init.sql` automáticamente al inicializar el volumen nuevo `gamezone-pro_mysql_data`. El SQL contiene CREATE DATABASE, USE, tablas, PK/FK, datos, vistas y trigger. No hay que crear nada manualmente. El nombre de proyecto Compose es gamezone-pro, diferente de la entrega previa. No migra datos históricos de la versión anterior; conserva el volumen anterior por separado. Si se requiere una base limpia de esta versión, `docker compose down -v` **elimina todos los datos de esta versión**; úselo solo si acepta perderlos. `docker compose down` conserva los datos.

| Servicio | Acceso |
|---|---|
| Frontend | http://localhost:8080 |
| Panel | http://localhost:8080/panel.html |
| API | http://localhost:3001/api/articulos |
| Health | http://localhost:3001/health |
| Swagger | http://localhost:3001/api-docs/ (también http://localhost:8080/api-docs/) |
| MySQL Docker | 127.0.0.1:3307 |

DB: gamezone_db; usuario gamezone; password GameZoneDB123!; root GameZoneRoot123! (valores locales por defecto).

| Rol | Correo | Contraseña |
|---|---|---|
| Admin | admin@gamezone.test | Demo1234! |
| Editor | editor@gamezone.test | Demo1234! |
| Autor | autor@gamezone.test | Demo1234! |
| Lector | lector@gamezone.test | Demo1234! |

## Modelo relacional
```mermaid
erDiagram
 roles ||--o{ usuarios : asigna
 usuarios ||--|| perfiles : tiene
 usuarios ||--o{ articulos : crea
 usuarios ||--o{ articulos : edita
 usuarios ||--o{ articulos : aprueba
 categorias ||--o{ articulos : clasifica
 articulos ||--o{ articulo_etiquetas : vincula
 etiquetas ||--o{ articulo_etiquetas : vincula
 usuarios ||--o{ comentarios : escribe
 articulos ||--o{ comentarios : recibe
 usuarios ||--o{ auditoria_logs : registra
 usuarios ||--o{ videojuegos : crea
 usuarios ||--o{ videojuegos : edita
 categorias ||--o{ videojuegos : clasifica
 usuarios |o--o{ mensajes_contacto : envia
 videojuegos ||--o{ videojuego_plataformas : disponible
 plataformas ||--o{ videojuego_plataformas : vincula
 videojuegos ||--o{ resenas : recibe
 usuarios ||--o{ resenas : escribe
 usuarios ||--o{ favoritos : guarda
 videojuegos ||--o{ favoritos : integra
 usuarios ||--o{ notificaciones : recibe
 usuarios ||--o{ sesiones : inicia
 articulos ||--o{ historial_articulos : conserva
 usuarios ||--o{ historial_articulos : modifica
```

## Funciones y demostración
- Autor: crear artículo (borrador), enviar a revisión, modificar propios, eliminar propios. Una modificación por autor vuelve a borrador. Editor: editar artículos, aprobar/rechazar revisión y eliminar propios. Admin: gestión global, roles, cuentas, auditoría y restauración. Lector: consulta pública, comentarios, reseñas y favoritos.
- Editor/admin: iniciar sesión, abrir Dashboard para indicadores, barras por categoría, ranking, autores, registros mensuales y actividad. Exportar CSV (Excel compatible) o imprimir/guardar PDF desde el navegador.
- Galería: buscar título, género, plataforma o categoría; abrir valoraciones, guardar favorito, publicar/editar/eliminar una reseña propia (una por juego y usuario).
- Panel: Mi perfil permite biografía y avatar local; Comunidad muestra favoritos y notificaciones; Papelera permite al admin recuperar artículos/juegos. Los registros eliminados no aparecen públicamente.
- Las sesiones JWT duran dos horas y se revocan al cerrar sesión o desactivar cuenta. Registro asigna lector. Contraseñas bcrypt, consultas parametrizadas, CORS, cabeceras básicas y límite de intentos de login en memoria. JWT en localStorage por exigencia académica; no es una configuración de producción. No se implementa refresh token.
- Las portadas de videojuegos y noticias admiten carga de archivos JPG, PNG y WEBP de hasta 5 MB y conservan rutas locales existentes. Las plataformas se sincronizan con el campo de texto del catálogo (se conserva por compatibilidad), separadas por coma, barra o punto medio.

## API (JSON, Authorization: Bearer TOKEN en rutas privadas)
Consulte `docs/API.md` para endpoints. Ejecute `docker compose exec backend npm run test:api` para pruebas de integración. Estas crean registros temporales, dejan auditoría, papelera y un usuario de prueba. La aprobación editorial se comprueba antes de la publicación pública.

## Alcance y verificación
La entrega conserva el frontend y la API base, agrega un módulo de rutas `backend/src/routes/pro.js` y un módulo de interfaz `frontend/js/pro.js`. No es aún una separación integral controllers/services/repositories. Gráficas con DOM/CSS (sin Chart.js), CSV y PDF mediante impresión, no XLSX/PDF nativos. Incluye Swagger ejecutable, subida de imágenes y panel modular con cuadrículas. No incluye recuperación por email, refresh tokens, logros, despliegue remoto ni Playwright/Jest. Docker/MySQL no estaban disponibles en el entorno de generación: sintaxis JS y estructura YAML verificadas, ejecución real pendiente. Use las pruebas antes de entregar.

## Ejecución local del backend (Node 20.6 o superior)
En `backend`, copie `.env.example` a `.env`, configure las credenciales reales de MySQL y conserve una clave JWT privada de al menos 32 caracteres. Todas las variables usan el prefijo GAMEZONE_ para evitar conflictos con otros proyectos. En PowerShell: `Copy-Item .env.example .env` (solo si aún no existe `.env`). Luego `npm install`, `npm run db:check` y `npm run start:local`. Docker sigue utilizando `npm start` sin archivo local. MySQL local conserva el puerto 3306; Docker publica 3307. El backend local usa 3000; Docker publica 3001. La prueba API acepta GAMEZONE_API_URL como variable opcional.


# Actualización GameZone Pro — portadas y panel modular

1. Detenga el backend (Ctrl+C). Respalde el proyecto y la base de datos.
2. Extraiga el ZIP de actualización en la raíz del proyecto y reemplace archivos. No contiene .env ni node_modules.
3. En su conexión MySQL actual ejecute solamente database/02_portadas.sql. Es repetible y añade imagen VARCHAR(500) NULL a articulos si no existe. No borra registros. No vuelva a ejecutar init.sql sobre una base existente.
4. En backend ejecute npm run start:local. No requiere instalar Multer: el endpoint recibe bytes de imagen mediante express.raw y conserva JSON para CRUD. Mantenga sus variables GAMEZONE_ y credenciales actuales.
5. Abra frontend/panel.html usando Live Server (puerto 5500), recargue con Ctrl+F5. Inicie sesión como admin. Para autor/lector se muestran solo módulos autorizados; el backend conserva RBAC.
6. En Videojuegos o Noticias, pulse Nuevo registro o Editar, seleccione JPG/PNG/WEBP (máximo 5 MiB), revise la vista previa y guarde. Las noticias deben pasar por revisión y aprobación para aparecer públicamente. No seleccionar archivo conserva portada existente. Las imágenes originales img/ siguen funcionando.
7. Verifique SELECT id,titulo,imagen FROM articulos; y SELECT id,titulo,imagen FROM videojuegos; las rutas nuevas son /uploads/UUID.ext.

Docker: si ya existe el volumen MySQL, aplique 02_portadas.sql manualmente a esa base antes de reconstruir. docker compose up --build -d. El volumen uploads_data guarda archivos subidos. En una instalación nueva init.sql incluye la migración. No use down -v si desea conservar datos. Si cambia de ejecución local a Docker, copie los archivos subidos al volumen correspondiente; los archivos locales no se migran automáticamente.

Limitaciones: la comprobación de imagen valida tamaño, MIME y firma básica, no decodifica el archivo completo. La subida y el guardado JSON son dos solicitudes; una subida sin registro puede dejar archivos huérfanos. Las portadas tienen URL pública, incluso si la noticia está en borrador; no suba contenido confidencial. Las reseñas se consultan por videojuego, la moderación de reseñas ajenas no se añadió. Las plataformas se sincronizan al guardar videojuegos. Reportes CSV e impresión PDF conservados. Pruebas de sintaxis JS y estructura YAML realizadas; pruebas reales de navegador, MySQL y Docker pendientes.

## Versión consolidada para Docker — 26/11/2026
- Puertos publicados solo en 127.0.0.1: frontend 8080, backend 3001, MySQL 3307. Dentro de la red Compose se usan frontend:80, backend:3000 y db:3306. No se modifica MySQL local.
- Compose usa variables GAMEZONE_DOCKER_* en la raíz, separadas de las variables GAMEZONE_* del backend local. Los valores de demostración permiten ejecutar un único comando; no publicar esta configuración en Internet. Cambiar la contraseña de un volumen MySQL ya inicializado requiere actualizar la cuenta en MySQL, no solo el archivo de entorno.
- Node 18 se conserva por la consigna original; ya no tiene soporte de seguridad. Para producción se recomienda probar una versión LTS vigente. Se usa npm ci --omit=dev --ignore-scripts: las dependencias actuales son JavaScript y no requieren scripts de instalación para funcionar.
- Se conserva el código de la última entrega del usuario, incluido Swagger, las cuadrículas y los archivos de portada adjuntos. El ZIP no contiene el .env privado ni node_modules.
- La base inicial de Docker contiene los datos semilla del SQL, no una copia de la base local que está en ejecución. Las imágenes adjuntas se copian al volumen nuevo; sus asociaciones locales no se migran sin un respaldo SQL. Consulte DOCKER_GUIA.md para pruebas, persistencia y diagnóstico.
- Validación de esta consolidación: estática, sin ejecución de Docker/MySQL en el entorno de revisión. Las pruebas de instalación y persistencia deben ejecutarse en el equipo del usuario.
