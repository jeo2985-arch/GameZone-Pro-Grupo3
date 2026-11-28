# GameZone Pro v3.2 — Docker local

Incluye frontend v3.2 completo, recuperación de contraseña asistida por administrador (sin SMTP), edición del nombre, ojos de contraseña, detalles de juegos y noticias, y navegación versionada. Conserva MySQL 8, Node 18 (requisito académico; fuera de soporte), Nginx y los puertos originales. No contiene credenciales de Namecheap ni datos de producción.

## Actualizar una instalación existente (PowerShell)

1. Iniciar Docker Desktop. En la carpeta anterior ejecutar `docker compose ps` y `docker volume ls`. Conservar el mismo proyecto `gamezone-pro` y las mismas variables `.env` (si existen).
2. Respaldar la base desde la carpeta anterior: `docker compose exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers gamezone_db > /tmp/gamezone_backup.sql'` y luego `docker compose cp db:/tmp/gamezone_backup.sql ./gamezone_backup.sql`. Verificar que el archivo no esté vacío. Respaldar también las imágenes: `docker compose cp backend:/app/uploads ./uploads_backup`. Guardar ambos fuera de la carpeta pública y de Git.
3. Ejecutar `docker compose down` (NUNCA `down -v`). Extraer el ZIP nuevo en otra carpeta. Si había un `.env` personalizado, copiarlo a la nueva raíz, sin cambiar contraseñas. Abrir PowerShell en la carpeta con docker-compose.yml.
4. `docker compose config --quiet`; `docker compose up -d --build`; `docker compose ps`. Esperar estados healthy. Consultar `docker compose logs --tail=80 backend` para confirmar la migración. Esta añade únicamente las columnas de recuperación faltantes; no borra registros. El volumen inicializado no vuelve a ejecutar init.sql.
5. Abrir http://localhost:8080/ y http://localhost:8080/api-docs/. API directa: http://localhost:3001/health. Ejecutar `docker compose exec backend node check-db.js` y, solo con datos de prueba, `docker compose exec backend npm run test:api` (crea registros y auditoría).

## Instalación limpia

Extraer, abrir la carpeta con docker-compose.yml, configurar `.env` si se desea, ejecutar `docker compose up -d --build`. La base inicial incluye cuentas de demostración; ver DOCKER_GUIA.md. Si ya existe el volumen con el nombre original se reutilizará. Para entorno aislado usar otro nombre de proyecto y puertos libres.

## Comprobación manual

Probar inicio, Acerca de, galería, noticias, Leer más, icono de contraseña, registro, perfil, recuperación con código administrativo, roles, cierre de sesión y persistencia. La recuperación no envía correo automáticamente: el administrador debe verificar la identidad antes de entregar el código. No utilizar credenciales de demostración en producción.

Validación de esta entrega: sintaxis JS y referencias locales; ejecución real de Docker pendiente en el equipo del usuario.
