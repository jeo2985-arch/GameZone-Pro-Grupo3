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
