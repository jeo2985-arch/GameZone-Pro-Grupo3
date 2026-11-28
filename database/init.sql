CREATE DATABASE IF NOT EXISTS gamezone_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gamezone_db;
CREATE TABLE roles (id INT PRIMARY KEY AUTO_INCREMENT, nombre VARCHAR(30) NOT NULL UNIQUE) ENGINE=InnoDB;
CREATE TABLE usuarios (id INT PRIMARY KEY AUTO_INCREMENT, nombre VARCHAR(100) NOT NULL, correo VARCHAR(150) NOT NULL UNIQUE, password_hash VARCHAR(255) NOT NULL, rol_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(rol_id) REFERENCES roles(id) ON DELETE RESTRICT) ENGINE=InnoDB;
CREATE TABLE categorias (id INT PRIMARY KEY AUTO_INCREMENT, nombre VARCHAR(80) NOT NULL UNIQUE) ENGINE=InnoDB;
CREATE TABLE articulos (id INT PRIMARY KEY AUTO_INCREMENT, titulo VARCHAR(200) NOT NULL, contenido TEXT NOT NULL, usuario_id INT NOT NULL, categoria_id INT NOT NULL, editado_por INT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT, FOREIGN KEY(categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT, FOREIGN KEY(editado_por) REFERENCES usuarios(id) ON DELETE RESTRICT) ENGINE=InnoDB;
CREATE TABLE etiquetas (id INT PRIMARY KEY AUTO_INCREMENT, nombre VARCHAR(60) NOT NULL UNIQUE) ENGINE=InnoDB;
CREATE TABLE articulo_etiquetas (articulo_id INT NOT NULL, etiqueta_id INT NOT NULL, PRIMARY KEY(articulo_id,etiqueta_id), FOREIGN KEY(articulo_id) REFERENCES articulos(id) ON DELETE CASCADE, FOREIGN KEY(etiqueta_id) REFERENCES etiquetas(id) ON DELETE CASCADE) ENGINE=InnoDB;
CREATE TABLE comentarios (id INT PRIMARY KEY AUTO_INCREMENT, articulo_id INT NOT NULL, usuario_id INT NOT NULL, contenido VARCHAR(1000) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(articulo_id) REFERENCES articulos(id) ON DELETE CASCADE, FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT) ENGINE=InnoDB;
CREATE TABLE auditoria_logs (id BIGINT PRIMARY KEY AUTO_INCREMENT, usuario_id INT NOT NULL, accion VARCHAR(30) NOT NULL, recurso VARCHAR(40) NOT NULL, recurso_id INT NOT NULL, detalle JSON NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT) ENGINE=InnoDB;
CREATE TABLE videojuegos (id INT PRIMARY KEY AUTO_INCREMENT, titulo VARCHAR(150) NOT NULL, genero VARCHAR(60) NOT NULL, plataforma VARCHAR(100) NOT NULL, descripcion TEXT NOT NULL, imagen VARCHAR(500) NOT NULL, usuario_id INT NOT NULL, editado_por INT NULL, categoria_id INT NOT NULL, FOREIGN KEY(usuario_id) REFERENCES usuarios(id), FOREIGN KEY(editado_por) REFERENCES usuarios(id), FOREIGN KEY(categoria_id) REFERENCES categorias(id)) ENGINE=InnoDB;
INSERT INTO roles(nombre) VALUES ('admin'),('editor'),('autor'),('lector');
INSERT INTO categorias(nombre) VALUES ('Lanzamientos'),('PlayStation'),('Xbox'),('Nintendo'),('Videojuegos');
INSERT INTO etiquetas(nombre) VALUES ('Gaming'),('Consolas'),('PC');
INSERT INTO usuarios(nombre,correo,password_hash,rol_id) VALUES ('Admin GameZone','admin@gamezone.test','$2b$10$FCbR3VeXax4vY49nV9Phv.I6wp5XBxQuTQJJ3Uj/KT77UFUIFtI0G',1);
INSERT INTO usuarios(nombre,correo,password_hash,rol_id) VALUES ('Editor GameZone','editor@gamezone.test','$2b$10$FCbR3VeXax4vY49nV9Phv.I6wp5XBxQuTQJJ3Uj/KT77UFUIFtI0G',2);
INSERT INTO usuarios(nombre,correo,password_hash,rol_id) VALUES ('Autor GameZone','autor@gamezone.test','$2b$10$FCbR3VeXax4vY49nV9Phv.I6wp5XBxQuTQJJ3Uj/KT77UFUIFtI0G',3);
INSERT INTO usuarios(nombre,correo,password_hash,rol_id) VALUES ('Lector GameZone','lector@gamezone.test','$2b$10$FCbR3VeXax4vY49nV9Phv.I6wp5XBxQuTQJJ3Uj/KT77UFUIFtI0G',4);
INSERT INTO articulos(titulo,contenido,usuario_id,categoria_id,created_at) VALUES ('Call of Duty: Modern Warfare 4 llega a Nintendo Switch 2','La nueva entrega de la saga Modern Warfare confirma su llegada a Nintendo Switch 2 con modos multijugador y campaña. El equipo de GameZone resume las primeras impresiones y la fecha prevista de estreno.',3,1,'2026-10-23 09:00:00');
INSERT INTO articulo_etiquetas VALUES (1,1);
INSERT INTO articulos(titulo,contenido,usuario_id,categoria_id,created_at) VALUES ('PlayStation Plus incorpora Mafia y Horizon Forbidden West','El catálogo de PlayStation Plus se amplía con Mafia y Horizon Forbidden West. Los suscriptores de los planes Extra y Premium podrán acceder a ambos títulos durante el mes.',3,2,'2026-10-14 12:30:00');
INSERT INTO articulo_etiquetas VALUES (2,1);
INSERT INTO articulos(titulo,contenido,usuario_id,categoria_id,created_at) VALUES ('Xbox presenta los lanzamientos del 19 al 23 de octubre','Xbox detalla los estrenos de la semana del 19 al 23 de octubre, con títulos para consola y PC. La publicación incluye fechas, plataformas y disponibilidad en Game Pass.',3,3,'2026-10-16 10:15:00');
INSERT INTO articulo_etiquetas VALUES (3,1);
INSERT INTO articulos(titulo,contenido,usuario_id,categoria_id,created_at) VALUES ('Nintendo celebra Halloween con juegos y eventos especiales','Nintendo prepara actividades de Halloween en varios de sus títulos más populares. Los eventos incluyen recompensas temáticas, disfraces y promociones por tiempo limitado.',3,4,'2026-10-09 08:45:00');
INSERT INTO articulo_etiquetas VALUES (4,1);
INSERT INTO videojuegos(titulo,genero,plataforma,descripcion,imagen,usuario_id,categoria_id) VALUES ('EA SPORTS FC 26','Deportes','PlayStation · Xbox · PC','Simulador de fútbol con ligas, clubes y modos de carrera actualizados.','img/fc26.jpg',2,5);
INSERT INTO videojuegos(titulo,genero,plataforma,descripcion,imagen,usuario_id,categoria_id) VALUES ('Grand Theft Auto V','Acción','PlayStation · Xbox · PC','Aventura de mundo abierto en Los Santos con historia y modo en línea.','img/gta-v.jpg',2,5);
INSERT INTO videojuegos(titulo,genero,plataforma,descripcion,imagen,usuario_id,categoria_id) VALUES ('Red Dead Redemption 2','Aventura','PlayStation · Xbox · PC','Western de mundo abierto centrado en la banda de Van der Linde.','img/red-dead-redemption-2.jpg',2,5);
INSERT INTO videojuegos(titulo,genero,plataforma,descripcion,imagen,usuario_id,categoria_id) VALUES ('Elden Ring','RPG','PlayStation · Xbox · PC','RPG de acción en las Tierras Intermedias creado por FromSoftware.','img/elden-ring.jpg',2,5);
INSERT INTO videojuegos(titulo,genero,plataforma,descripcion,imagen,usuario_id,categoria_id) VALUES ('Resident Evil 4','Terror','PlayStation · Xbox · PC','Remake del clásico de supervivencia y terror protagonizado por Leon S. Kennedy.','img/resident-evil-4.jpg',2,5);
INSERT INTO videojuegos(titulo,genero,plataforma,descripcion,imagen,usuario_id,categoria_id) VALUES ('Minecraft','Aventura','PC · PlayStation · Xbox · Switch','Juego de construcción y exploración por bloques con modo creativo y supervivencia.','img/minecraft.jpg',2,5);
INSERT INTO comentarios(articulo_id,usuario_id,contenido) VALUES (1,4,'Excelente tema para la comunidad gamer.');
CREATE TABLE mensajes_contacto (id INT PRIMARY KEY AUTO_INCREMENT, usuario_id INT NULL, nombre VARCHAR(100) NOT NULL, correo VARCHAR(150) NOT NULL, asunto VARCHAR(150) NOT NULL, categoria VARCHAR(40) NOT NULL, mensaje TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL) ENGINE=InnoDB;

-- GameZone Pro: extensiones relacionales
ALTER TABLE usuarios ADD activo BOOLEAN NOT NULL DEFAULT TRUE,
 ADD COLUMN recovery_requested_at DATETIME NULL,
 ADD COLUMN recovery_token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD COLUMN recovery_expires_at DATETIME NULL;
ALTER TABLE articulos ADD estado ENUM('borrador','revision','publicado','rechazado') NOT NULL DEFAULT 'publicado', ADD aprobado_por INT NULL, ADD publicado_at DATETIME NULL, ADD eliminado_at DATETIME NULL, ADD FOREIGN KEY(aprobado_por) REFERENCES usuarios(id), ADD INDEX idx_art_estado(estado,eliminado_at);
ALTER TABLE videojuegos ADD eliminado_at DATETIME NULL;
CREATE TABLE perfiles (usuario_id INT PRIMARY KEY, biografia VARCHAR(500) NOT NULL DEFAULT '', avatar VARCHAR(500) NOT NULL DEFAULT 'img/logo.svg', FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE);
CREATE TABLE plataformas (id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(60) UNIQUE NOT NULL);
CREATE TABLE videojuego_plataformas (videojuego_id INT NOT NULL, plataforma_id INT NOT NULL, PRIMARY KEY(videojuego_id,plataforma_id), FOREIGN KEY(videojuego_id) REFERENCES videojuegos(id) ON DELETE CASCADE, FOREIGN KEY(plataforma_id) REFERENCES plataformas(id) ON DELETE RESTRICT);
CREATE TABLE resenas (id INT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, videojuego_id INT NOT NULL, estrellas TINYINT NOT NULL CHECK(estrellas BETWEEN 1 AND 5), contenido VARCHAR(1000) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, UNIQUE(usuario_id,videojuego_id), FOREIGN KEY(usuario_id) REFERENCES usuarios(id), FOREIGN KEY(videojuego_id) REFERENCES videojuegos(id) ON DELETE CASCADE);
CREATE TABLE favoritos (usuario_id INT NOT NULL, videojuego_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(usuario_id,videojuego_id), FOREIGN KEY(usuario_id) REFERENCES usuarios(id), FOREIGN KEY(videojuego_id) REFERENCES videojuegos(id) ON DELETE CASCADE);
CREATE TABLE notificaciones (id BIGINT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, mensaje VARCHAR(500) NOT NULL, leida BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id), INDEX(usuario_id,leida));
CREATE TABLE sesiones (id CHAR(36) PRIMARY KEY, usuario_id INT NOT NULL, expira_at DATETIME NOT NULL, revocada_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id), INDEX(usuario_id,expira_at));
CREATE TABLE historial_articulos (id BIGINT AUTO_INCREMENT PRIMARY KEY, articulo_id INT NOT NULL, usuario_id INT NOT NULL, accion VARCHAR(30) NOT NULL, datos JSON NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(articulo_id) REFERENCES articulos(id), FOREIGN KEY(usuario_id) REFERENCES usuarios(id));
INSERT INTO perfiles(usuario_id) SELECT id FROM usuarios;
INSERT INTO plataformas(nombre) VALUES ('PC'),('PlayStation'),('Xbox'),('Switch');
INSERT INTO videojuego_plataformas SELECT v.id,p.id FROM videojuegos v JOIN plataformas p ON LOCATE(p.nombre,v.plataforma)>0;
UPDATE articulos SET publicado_at=created_at, aprobado_por=2;
INSERT INTO resenas(usuario_id,videojuego_id,estrellas,contenido) VALUES (4,1,5,'Excelente juego de fútbol.'),(3,2,4,'Gran mundo abierto.');
INSERT INTO favoritos(usuario_id,videojuego_id) VALUES (4,1),(4,2);
INSERT INTO notificaciones(usuario_id,mensaje) SELECT id,'Bienvenido a GameZone Pro' FROM usuarios;
CREATE VIEW vw_ranking_videojuegos AS SELECT v.id,v.titulo,v.genero,COUNT(r.id) cantidad,COALESCE(ROUND(AVG(r.estrellas),2),0) promedio FROM videojuegos v LEFT JOIN resenas r ON r.videojuego_id=v.id WHERE v.eliminado_at IS NULL GROUP BY v.id,v.titulo,v.genero;
CREATE VIEW vw_publicaciones_autor AS SELECT u.id,u.nombre,COUNT(a.id) cantidad FROM usuarios u LEFT JOIN articulos a ON a.usuario_id=u.id AND a.estado='publicado' AND a.eliminado_at IS NULL GROUP BY u.id,u.nombre;
CREATE TRIGGER trg_usuario_perfil AFTER INSERT ON usuarios FOR EACH ROW INSERT INTO perfiles(usuario_id) VALUES (NEW.id);

USE gamezone_db;
SET @has_image = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='articulos' AND COLUMN_NAME='imagen');
SET @migration = IF(@has_image=0, 'ALTER TABLE articulos ADD COLUMN imagen VARCHAR(500) NULL', 'SELECT 1');
PREPARE gz_stmt FROM @migration;
EXECUTE gz_stmt;
DEALLOCATE PREPARE gz_stmt;
