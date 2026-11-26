# GameZone Pro — instalación y comprobación con Docker

## 1. Instalación desde cero (Windows)

1. Iniciar Docker Desktop en modo Linux containers. Confirmar `docker info` y `docker run hello-world`.
2. Extraer el ZIP en una carpeta nueva, por ejemplo `C:\GameZonePro_Docker\Grupo3_Final_Web2`. No sobrescribir la instalación local. Abrir la carpeta que contiene `docker-compose.yml`.
3. Comprobar que 8080, 3001 y 3307 no estén ocupados por otro proceso (`Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in 8080,3001,3307`).
4. Ejecutar `docker compose config --quiet` y `docker compose config --services` (db, backend, frontend).
5. Ejecutar `docker compose up --build -d`. No se requiere crear tablas ni instalar npm localmente; los valores por defecto son exclusivos de demostración. Para credenciales propias, copiar `.env.example` a `.env` en la raíz antes de inicializar el volumen por primera vez.
6. Ejecutar `docker compose ps`. Revisar que los tres servicios estén healthy. Si todavía están starting, volver a consultar; si alguno falla, consultar los logs.

## 2. Accesos de demostración

| Servicio | Dirección |
|---|---|
| Portal | http://localhost:8080/ |
| Panel | http://localhost:8080/panel.html |
| API | http://localhost:3001/api/videojuegos |
| Health | http://localhost:3001/health |
| Swagger | http://localhost:3001/api-docs/ |
| Swagger por Nginx | http://localhost:8080/api-docs/ |
| MySQL Docker | 127.0.0.1:3307 |

Base: `gamezone_db`, usuario: `gamezone`, contraseña de demostración: `GameZoneDB123!` (si no se cambió en Compose). Los cuatro usuarios de prueba son admin@gamezone.test, editor@gamezone.test, autor@gamezone.test y lector@gamezone.test, con contraseña `Demo1234!`. No utilizar estas credenciales en producción. Los servicios publicados solo escuchan en la interfaz de loopback del equipo.

## 3. Validación de base y API

```powershell
docker compose exec backend node check-db.js
docker compose exec backend npm run test:api
```

La primera prueba debe mostrar 18 tablas y dos vistas. La segunda ejecuta las pruebas de integración existentes; modifica registros de prueba y conserva auditoría, papelera y un usuario de prueba. El contenedor usa el puerto interno 3000 y la base `db:3306`. No ejecutar `npm run db:check` dentro del contenedor: ese script es para el archivo .env local, no para las variables inyectadas por Compose.

En MySQL Workbench, conectar a 127.0.0.1:3307 y ejecutar:

```sql
USE gamezone_db;
SELECT COUNT(*) AS tablas FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE';
SELECT COUNT(*) AS vistas FROM information_schema.VIEWS WHERE TABLE_SCHEMA=DATABASE();
SHOW TRIGGERS;
SHOW COLUMNS FROM articulos LIKE 'imagen';
```

## 4. Persistencia

1. Entrar al portal de Docker como administrador. Crear un videojuego de prueba con una portada y una noticia con portada; enviar y aprobar la noticia.
2. Guardar el título, la ruta de portada y una captura del catálogo. Verificar que las imágenes aparecen desde el puerto 8080.
3. Ejecutar `docker compose down` (sin `-v`). Luego `docker compose up -d`.
4. Comprobar los mismos registros y portadas. El volumen `gamezone-pro_mysql_data` conserva MySQL y `gamezone-pro_uploads_data` conserva las imágenes.
5. Ejecutar `docker compose exec backend ls -la /app/uploads` para comprobar los archivos.

No ejecutar `docker compose down -v` si se desea conservar información. Los volúmenes de Docker son independientes del MySQL instalado en Windows. Un volumen previo con el mismo nombre de proyecto se reutiliza; no se inicializa de nuevo automáticamente. Si se requiere una instancia independiente adicional, usar `docker compose -p gamezone-pro-prueba up --build -d` con puertos externos libres.

## 5. Si hay algún error

```powershell
docker compose ps -a
docker compose logs --tail=100 db
docker compose logs --tail=100 backend
docker compose logs --tail=100 frontend
```

- Error de puerto: comprobar los procesos que escuchan en 8080, 3001, 3307. Cambiar GAMEZONE_DOCKER_*_PORT en el .env raíz si es necesario; ajustar CORS si se modifica el puerto del frontend. No cambiar los puertos internos de la red ni el puerto de MySQL de Windows.
- MySQL unhealthy: revisar la inicialización y las credenciales. Si el volumen se creó con una versión anterior sin la columna `articulos.imagen`, hacer un respaldo y aplicar `database/02_portadas.sql` al MySQL de Docker mediante Workbench en el puerto 3307. El script init.sql solo se aplica a un volumen nuevo y ya contiene la migración de portadas.
- Error de permisos de uploads en un volumen previo: revisar propietario/permisos; el Dockerfile asigna el propietario node al directorio de la imagen antes del primer arranque. No borrar el volumen para resolverlo sin respaldo.
- Swagger: usar el puerto 3001 o el proxy 8080; ambos sirven el mismo documento. No publicar JWT de prueba en capturas.

## 6. Datos locales y despliegue

Este ZIP contiene código, SQL de inicialización y los archivos de portada incluidos por el usuario. No contiene un respaldo de la base local en ejecución ni su archivo .env privado. La base Docker empieza con datos semilla; para conservar registros creados en Windows hay que exportar gamezone_db (estructura y datos) y restaurarla en una instancia Docker independiente, junto con sus archivos uploads. No importar el init.sql encima de una base que ya tiene tablas.

Se conserva node:18-alpine por requisito académico. Node 18 está fuera de soporte; probar una rama LTS vigente antes de publicar en producción. La imagen instala las dependencias del lockfile sin scripts de instalación. No hay garantía de ejecución real hasta ejecutar las pruebas en Docker Desktop.
