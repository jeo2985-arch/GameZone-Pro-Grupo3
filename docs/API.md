# API GameZone Pro
Base URL local http://localhost:3000/api; Docker http://localhost:3001/api (o /api a través del frontend). Swagger: http://localhost:3001/api-docs/. JSON. Token JWT en Authorization: Bearer TOKEN.

| Método | Ruta | Acceso / cuerpo |
|---|---|---|
| GET | /health | Público |
| POST | /auth/register | nombre, correo, password |
| POST | /auth/login | correo, password |
| GET | /auth/me | Autenticado |
| POST | /auth/logout | Autenticado |
| GET | /articulos, /noticias | Publicados |
| GET | /articulos/:id | Publicado |
| POST | /articulos | Admin/editor/autor: titulo, contenido, categoria_id, etiquetas[] |
| PUT | /articulos/:id | Permisos y propiedad, mismo cuerpo |
| DELETE | /articulos/:id | Admin o propietario autorizado |
| GET | /gestion/articulos | Autenticado; borradores según permisos |
| POST | /gestion/articulos/:id/estado | accion enviar/aprobar/rechazar; motivo para rechazar |
| GET | /gestion/articulos/:id/historial | Permiso edición |
| GET | /videojuegos, /videojuegos/:id | Público |
| POST/PUT | /videojuegos, /videojuegos/:id | Permiso edición; titulo,genero,plataforma,descripcion,imagen,categoria_id |
| DELETE | /videojuegos/:id | Admin o propietario autorizado |
| GET/POST | /articulos/:id/comentarios | GET público, POST autenticado: contenido |
| DELETE | /comentarios/:id | Propietario, editor o admin |
| GET/POST | /categorias, /etiquetas | GET público, POST editor/admin: nombre |
| GET | /plataformas, /ranking | Público |
| GET/PUT/DELETE | /videojuegos/:id/resenas | GET público; PUT autenticado estrellas,contenido; DELETE propia |
| GET | /favoritos | Autenticado |
| PUT/DELETE | /favoritos/:id | Autenticado |
| GET/PUT | /perfil | Autenticado; PUT biografia,avatar |
| GET | /notificaciones | Autenticado |
| PUT | /notificaciones/:id | Propietario |
| GET | /dashboard | Admin/editor |
| GET | /papelera | Admin |
| POST | /papelera/:tipo/:id | Admin, tipo articulos/videojuegos |
| GET | /usuarios, /roles, /auditoria | Admin |
| PATCH | /usuarios/:id/rol | Admin; rol_id |
| PUT | /usuarios/:id/activo | Admin; activo booleano |
| GET/POST | /contacto | GET admin; POST nombre,email,asunto,categoria,mensaje,condiciones:true |

HTTP 200/201 éxito; 400 validación; 401 sesión; 403 permisos; 404 no encontrado; 409 duplicado; 429 límite; 500 error interno.
