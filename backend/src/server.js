// 1. Dependencias
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
// ============================================================
// 2. Inicialización y configuración
// ============================================================
const app = express();
// cPanel/Passenger may forward the mounted URI with or without its prefix.
app.use((req, res, next) => {
    if (/^\/backend(?=\/|\?|$)/.test(req.url)) {
        req.url = req.url.slice('/backend'.length);
        if (!req.url.startsWith('/')) req.url = '/' + req.url;
    }
    next();
});
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const uploadDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir, { index: false, dotfiles: 'deny' }));
app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
    next();
});
// ============================================================
// 3. Conexión MySQL
// ============================================================
const pool = mysql.createPool({
    host: process.env.GAMEZONE_DB_HOST || 'db',
    port: Number(process.env.GAMEZONE_DB_PORT || 3306),
    user: process.env.GAMEZONE_DB_USER || 'gamezone',
    password: process.env.GAMEZONE_DB_PASSWORD,
    database: process.env.GAMEZONE_DB_NAME || 'gamezone_db',
    connectionLimit: 10,
    charset: 'utf8mb4'
});
// ============================================================
// 4. Seguridad JWT y CORS
// ============================================================
const secret = process.env.GAMEZONE_JWT_SECRET;
if (!secret || secret.length < 32)
    throw new Error('GAMEZONE_JWT_SECRET debe tener al menos 32 caracteres');
app.disable('x-powered-by');
app.use(cors({ origin: (origin, cb) => cb(null, !origin || (process.env.GAMEZONE_CORS_ORIGIN || 'http://localhost:8080').split(',').includes(origin)) }));
app.use(express.json({ limit: '64kb' }));
// ============================================================
// 5. Funciones auxiliares y validación
// ============================================================
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => {
    throw Object.assign(new Error(message), { status });
};
const query = async (sql, p = [], db = pool) => (await db.execute(sql, p))[0];
const one = async (sql, p = [], db = pool) => (await query(sql, p, db))[0];
const id = v => {
    const n = Number(v);
    if (!Number.isSafeInteger(n) || n < 1 || n > 2147483647)
        fail(400, 'Identificador inválido');
    return n;
};
const str = (v, min, max) => {
    if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max)
        fail(400, `Texto requerido de ${min} a ${max} caracteres`);
    return v.trim();
};
const email = v => {
    const s = str(v, 5, 150).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
        fail(400, 'Correo inválido');
    return s;
};
// ============================================================
// 6. Autenticación y autorización
// ============================================================
const userSQL = 'SELECT u.id,u.nombre,u.correo,u.activo,r.nombre rol FROM usuarios u JOIN roles r ON r.id=u.rol_id';
const auth = wrap(async (req, res, next) => {
    const m = (req.headers.authorization || '').match(/^Bearer (.+)$/);
    if (!m)
        fail(401, 'Inicia sesión');
    let p;
    try {
        p = jwt.verify(m[1], secret, { algorithms: ['HS256'] });
    }
    catch {
        fail(401, 'Sesión inválida o vencida');
    }
    req.user = await one(userSQL + ' WHERE u.id=? AND u.activo=1', [p.sub]);
    if (!req.user || !p.sid || !await one('SELECT id FROM sesiones WHERE id=? AND usuario_id=? AND revocada_at IS NULL AND expira_at>NOW()', [p.sid, p.sub]))
        fail(401, 'Usuario inexistente');
    req.sid = p.sid;
    next();
});
const roles = (...allowed) => (req, res, next) => allowed.includes(req.user.rol) ? next() : next(Object.assign(new Error('Permisos insuficientes'), { status: 403 }));
const canEdit = (u, row) => ['admin', 'editor'].includes(u.rol) || (u.rol === 'autor' && u.id === row.usuario_id);
const canDelete = (u, row) => u.rol === 'admin' || (['editor', 'autor'].includes(u.rol) && u.id === row.usuario_id);
// ============================================================
// 7. Transacciones y auditoría
// ============================================================
const tx = async (fn) => {
    const db = await pool.getConnection();
    try {
        await db.beginTransaction();
        const result = await fn(db);
        await db.commit();
        return result;
    }
    catch (e) {
        await db.rollback();
        throw e;
    }
    finally {
        db.release();
    }
};
const audit = (db, u, action, resource, rid, detail = {}) => query('INSERT INTO auditoria_logs(usuario_id,accion,recurso,recurso_id,detalle) VALUES (?,?,?,?,?)', [u.id, action, resource, rid, JSON.stringify(detail)], db);
// ============================================================
// 8. Estado del servidor
// ============================================================
app.get('/health', wrap(async (req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ok' });
}));
app.get('/api/health', wrap(async (req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ok' });
}));
// ============================================================
// 9. Registro e inicio de sesión
// ============================================================
app.post('/api/auth/register', wrap(async (req, res) => {
    const nombre = str(req.body.nombre, 3, 100), correo = email(req.body.correo), password = str(req.body.password, 8, 72);
    if (Buffer.byteLength(password) > 72)
        fail(400, 'Contraseña demasiado larga');
    const hash = await bcrypt.hash(password, 12);
    const r = await query('INSERT INTO usuarios(nombre,correo,password_hash,rol_id) VALUES (?,?,?,(SELECT id FROM roles WHERE nombre=\'lector\'))', [nombre, correo, hash]);
    res.status(201).json(await one(userSQL + ' WHERE u.id=?', [r.insertId]));
}));
const loginAttempts = new Map();
const loginLimit = (req, res, next) => {
    const now = Date.now();
    for (const [k, v] of loginAttempts)
        if (v.until <= now)
            loginAttempts.delete(k);
    const key = req.ip;
    let entry = loginAttempts.get(key) || { count: 0, until: now + 60000 };
    entry.count++;
    loginAttempts.set(key, entry);
    if (entry.count > 20)
        return res.status(429).json({ message: 'Demasiados intentos. Espera un minuto.' });
    next();
};
app.post('/api/auth/login', loginLimit, wrap(async (req, res) => {
    const correo = email(req.body.correo);
    const password = str(req.body.password, 1, 72);
    const result = await tx(async db => {
        const row = await one('SELECT id,password_hash FROM usuarios WHERE correo=? AND activo=1 FOR UPDATE', [correo], db);
        if (!row || !await bcrypt.compare(password, row.password_hash))
            fail(401, 'Credenciales incorrectas');
        const usuario = await one(userSQL + ' WHERE u.id=?', [row.id], db);
        const sid = randomUUID();
        await query('INSERT INTO sesiones(id,usuario_id,expira_at) VALUES (?,?,DATE_ADD(NOW(),INTERVAL 2 HOUR))', [sid, row.id], db);
        return { token: jwt.sign({ sub: String(row.id), sid }, secret, { algorithm: 'HS256', expiresIn: '2h' }), usuario };
    });
    res.json(result);
}));
app.get('/api/auth/me', auth, (req, res) => res.json(req.user));

// Recuperación asistida: el administrador verifica la identidad por un canal privado.
// El código se entrega una sola vez y sólo se almacena su SHA-256.
const recoveryHash = code => createHash('sha256').update(code, 'utf8').digest('hex');
app.post('/api/auth/forgot-password', loginLimit, wrap(async (req, res) => {
    const correo = email(req.body.correo);
    await query(`UPDATE usuarios SET recovery_requested_at=NOW()
        WHERE correo=? AND activo=1 AND (recovery_requested_at IS NULL OR recovery_requested_at < DATE_SUB(NOW(),INTERVAL 10 MINUTE))`, [correo]);
    res.json({message:'Si la cuenta está disponible, se registró la solicitud. Contacta al administrador por un canal privado para verificar tu identidad.'});
}));
app.get('/api/usuarios/recuperaciones', auth, roles('admin'), wrap(async (req, res) => {
    res.json(await query(`SELECT id,recovery_requested_at FROM usuarios WHERE activo=1 AND recovery_requested_at IS NOT NULL`));
}));
app.post('/api/usuarios/:id/recuperacion', auth, roles('admin'), wrap(async (req, res) => {
    const uid=id(req.params.id);
    if(req.body.identidad_verificada !== true) fail(400,'Debes verificar la identidad antes de emitir un código');
    const code=randomBytes(32).toString('hex');
    await tx(async db=>{
        const u=await one('SELECT id,activo,recovery_requested_at FROM usuarios WHERE id=? FOR UPDATE',[uid],db);
        if(!u || !u.activo || !u.recovery_requested_at) fail(400,'No hay una solicitud activa');
        await query('UPDATE usuarios SET recovery_token_hash=?, recovery_expires_at=DATE_ADD(NOW(),INTERVAL 30 MINUTE), recovery_requested_at=NULL WHERE id=?',[recoveryHash(code),uid],db);
        await audit(db,req.user,'RECUPERACION','usuarios',uid);
    });
    res.set('Cache-Control','no-store').json({codigo:code, minutos:30});
}));
app.post('/api/auth/reset-password', loginLimit, wrap(async (req,res)=>{
    const correo=email(req.body.correo), code=str(req.body.codigo,64,64), password=str(req.body.password,12,72);
    if(!/^[a-f0-9]{64}$/.test(code) || Buffer.byteLength(password)>72 || password!==req.body.password) fail(400,'Código o contraseña inválidos');
    // Verificación preliminar antes de BCrypt; la verificación definitiva es transaccional.
    const digest=recoveryHash(code);
    const found=await one('SELECT id FROM usuarios WHERE correo=? AND activo=1 AND recovery_token_hash=? AND recovery_expires_at>NOW()',[correo,digest]);
    if(!found) fail(400,'Código inválido o vencido');
    const hash=await bcrypt.hash(password,12);
    await tx(async db=>{
        const u=await one('SELECT id FROM usuarios WHERE id=? AND activo=1 AND recovery_token_hash=? AND recovery_expires_at>NOW() FOR UPDATE',[found.id,digest],db);
        if(!u) fail(400,'Código inválido o vencido');
        await query('UPDATE usuarios SET password_hash=?,recovery_token_hash=NULL,recovery_expires_at=NULL,recovery_requested_at=NULL WHERE id=?',[hash,u.id],db);
        await query('UPDATE sesiones SET revocada_at=NOW() WHERE usuario_id=? AND revocada_at IS NULL',[u.id],db);
        await audit(db,u,'RESET_PASSWORD','usuarios',u.id);
    });
    res.set('Cache-Control','no-store').json({message:'Contraseña actualizada. Inicia sesión nuevamente.'});
}));
app.patch('/api/usuarios/:id/nombre', auth, roles('admin'), wrap(async (req,res)=>{
    const uid=id(req.params.id), nombre=str(req.body.nombre,3,100);
    await tx(async db=>{
        if(!await one('SELECT id FROM usuarios WHERE id=? FOR UPDATE',[uid],db)) fail(404,'Usuario no encontrado');
        await query('UPDATE usuarios SET nombre=? WHERE id=?',[nombre,uid],db);
        await audit(db,req.user,'NOMBRE','usuarios',uid,{nombre});
    });
    res.json({message:'Nombre actualizado'});
}));

// ============================================================
// 10. Administración de usuarios y roles
// ============================================================
app.get('/api/usuarios', auth, roles('admin'), wrap(async (req, res) => res.json(await query(userSQL + ' ORDER BY u.id'))));
app.get('/api/roles', auth, roles('admin'), wrap(async (req, res) => res.json(await query('SELECT * FROM roles'))));
app.patch('/api/usuarios/:id/rol', auth, roles('admin'), wrap(async (req, res) => {
    const uid = id(req.params.id), rid = id(req.body.rol_id);
    if (uid === req.user.id)
        fail(400, 'No puedes cambiar tu propio rol');
    await tx(async (db) => {
        if (!await one('SELECT id FROM usuarios WHERE id=? FOR UPDATE', [uid], db))
            fail(404, 'Usuario no encontrado');
        if (!await one('SELECT id FROM roles WHERE id=?', [rid], db))
            fail(400, 'Rol inexistente');
        await query('UPDATE usuarios SET rol_id=? WHERE id=?', [rid, uid], db);
        await audit(db, req.user, 'ROL', 'usuarios', uid, { rol_id: rid });
    });
    res.json({ message: 'Rol actualizado' });
}));
// ============================================================
// 11. Categorías y etiquetas
// ============================================================
for (const table of ['categorias', 'etiquetas', 'plataformas']) {
    app.get('/api/' + table, wrap(async (req, res) => res.json(await query(`SELECT * FROM ${table} ORDER BY nombre`))));
    app.post('/api/' + table, auth, roles('admin', 'editor'), wrap(async (req, res) => {
        const nombre = str(req.body.nombre, 2, table === 'categorias' ? 80 : 60);
        if (table === 'plataformas' && /[,·/]/.test(nombre)) fail(400, 'El nombre no puede contener comas, puntos medios ni barras');
        const result = await tx(async (db) => {
            const r = await query(`INSERT INTO ${table}(nombre) VALUES (?)`, [nombre], db);
            await audit(db, req.user, 'CREAR', table, r.insertId, { nombre });
            return r.insertId;
        });
        res.status(201).json({ id: result, nombre });
    }));
}
// ============================================================
// 12. Historial y relaciones de contenido
// ============================================================
const history = (db, aid, uid, action, data) => query('INSERT INTO historial_articulos(articulo_id,usuario_id,accion,datos) VALUES (?,?,?,?)', [aid, uid, action, JSON.stringify(data)], db);
async function syncPlatforms(db, gid, value) {
    await query('DELETE FROM videojuego_plataformas WHERE videojuego_id=?', [gid], db);
    for (const name of [...new Set(value.split(/[,·/]+/).map(x => x.trim()).filter(Boolean))]) {
        if (name.length > 60)
            fail(400, 'Plataforma demasiado larga');
        const platform = await one('SELECT id FROM plataformas WHERE nombre=?', [name], db);
        if (!platform) fail(400, 'Plataforma no registrada: ' + name);
        await query('INSERT INTO videojuego_plataformas(videojuego_id,plataforma_id) VALUES (?,?)', [gid, platform.id], db);
    }
}
const articleSQL = `SELECT a.*,u.nombre autor,c.nombre categoria,e.nombre editor FROM articulos a JOIN usuarios u ON u.id=a.usuario_id JOIN categorias c ON c.id=a.categoria_id LEFT JOIN usuarios e ON e.id=a.editado_por`;
const gameSQL = `SELECT a.*,u.nombre autor,c.nombre categoria,e.nombre editor FROM videojuegos a JOIN usuarios u ON u.id=a.usuario_id JOIN categorias c ON c.id=a.categoria_id LEFT JOIN usuarios e ON e.id=a.editado_por`;
async function tags(rows) {
    if (!rows.length)
        return rows;
    const links = await query('SELECT ae.articulo_id,e.id,e.nombre FROM articulo_etiquetas ae JOIN etiquetas e ON e.id=ae.etiqueta_id');
    return rows.map(a => ({ ...a, etiquetas: links.filter(l => l.articulo_id === a.id).map(({ id, nombre }) => ({ id, nombre })) }));
}
async function setTags(db, aid, values) {
    if (!Array.isArray(values) || values.length > 20)
        fail(400, 'Etiquetas inválidas');
    const ids = [...new Set(values.map(id))];
    await query('DELETE FROM articulo_etiquetas WHERE articulo_id=?', [aid], db);
    for (const tid of ids) {
        if (!await one('SELECT id FROM etiquetas WHERE id=?', [tid], db))
            fail(400, 'Etiqueta inexistente');
        await query('INSERT INTO articulo_etiquetas VALUES (?,?)', [aid, tid], db);
    }
}
// ============================================================
// 13. CRUD de artículos y videojuegos
// ============================================================
// Portadas: solo usuarios con permiso de creación, máximo 5 MiB.
const rawImage = express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' });
const saveImage = wrap(async (req, res) => {
        const data = req.body;
        if (!Buffer.isBuffer(data) || data.length < 16) fail(400, 'Imagen inválida');
        const mime = req.get('content-type');
        let ext;
        if (mime === 'image/jpeg' && data.subarray(0, 3).equals(Buffer.from([255,216,255])) && data.subarray(-2).equals(Buffer.from([255,217]))) ext = 'jpg';
        if (mime === 'image/png' && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && data.toString('ascii',12,16) === 'IHDR') ext = 'png';
        if (mime === 'image/webp' && data.toString('ascii',0,4) === 'RIFF' && data.toString('ascii',8,12) === 'WEBP') ext = 'webp';
        if (!ext) fail(400, 'Solo se permiten imágenes JPG, PNG o WEBP válidas');
        const filename = `${randomUUID()}.${ext}`;
        await fs.promises.writeFile(path.join(uploadDir, filename), data, { flag: 'wx' });
        res.status(201).json({ imagen: '/uploads/' + filename });
    });
app.post('/api/imagenes', auth, roles('admin', 'editor', 'autor'), rawImage, saveImage);
// Los lectores pueden subir su avatar, sin obtener permisos para subir portadas.
app.post('/api/perfil/avatar', auth, rawImage, saveImage);

function imagePath(value, optional = false) {
    if (optional && (value === null || value === '')) return null;
    const v = str(value, 5, 500);
    if (/^img\/[a-zA-Z0-9_./-]+$/.test(v) && !v.includes('..')) return v;
    if (/^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(v) && fs.existsSync(path.join(uploadDir, path.basename(v)))) return v;
    fail(400, 'Ruta de imagen inválida');
}

for (const table of ['articulos', 'videojuegos']) {
    const article = table === 'articulos', base = article ? articleSQL : gameSQL;
    const visible = article ? "a.eliminado_at IS NULL AND a.estado='publicado'" : 'a.eliminado_at IS NULL';
    const routes = article ? ['/api/articulos', '/api/noticias'] : ['/api/videojuegos'];
    const parse = (body, previous = {}) => {
        const titulo = str(body.titulo, 3, article ? 200 : 150), categoria_id = id(body.categoria_id);
        if (article) {
            const imagen = imagePath(body.imagen ?? previous.imagen ?? '', true);
            return { titulo, contenido: str(body.contenido, 10, 20000), categoria_id, imagen };
        }
        const imagen = imagePath(body.imagen ?? previous.imagen ?? 'img/minecraft.jpg');
        return { titulo, genero: str(body.genero, 2, 60), plataforma: str(body.plataforma, 2, 100), descripcion: str(body.descripcion, 3, 5000), imagen, categoria_id };
    };
    for (const route of routes) {
        app.get(route, wrap(async (req, res) => {
            let rows = await query(base + ' WHERE ' + visible + ' ORDER BY a.id DESC');
            res.json(article ? await tags(rows) : rows);
        }));
        app.get(route + '/:id', wrap(async (req, res) => {
            const row = await one(base + ' WHERE ' + visible + ' AND a.id=?', [id(req.params.id)]);
            if (!row)
                fail(404, 'Registro no encontrado');
            res.json(article ? (await tags([row]))[0] : row);
        }));
        app.post(route, auth, roles('admin', 'editor', 'autor'), wrap(async (req, res) => {
            const data = parse(req.body);
            const rid = await tx(async (db) => {
                if (!await one('SELECT id FROM categorias WHERE id=?', [data.categoria_id], db))
                    fail(400, 'Categoría inexistente');
                const fields = { ...data, usuario_id: req.user.id, ...(article ? { estado: 'borrador' } : {}) };
                const r = await query(`INSERT INTO ${table} (${Object.keys(fields).join(',')}) VALUES (${Object.keys(fields).map(() => '?').join(',')})`, Object.values(fields), db);
                if (article) {
                    await setTags(db, r.insertId, req.body.etiquetas || []);
                    await history(db, r.insertId, req.user.id, 'CREAR', fields);
                }
                else
                    await syncPlatforms(db, r.insertId, data.plataforma);
                await audit(db, req.user, 'CREAR', table, r.insertId, { titulo: data.titulo });
                return r.insertId;
            });
            res.status(201).json({ id: rid, message: 'Registro creado' });
        }));
        app.put(route + '/:id', auth, wrap(async (req, res) => {
            const rid = id(req.params.id);
            await tx(async (db) => {
                const row = await one(`SELECT * FROM ${table} WHERE id=? AND eliminado_at IS NULL FOR UPDATE`, [rid], db);
                if (!row)
                    fail(404, 'Registro no encontrado');
                if (!canEdit(req.user, row))
                    fail(403, 'No puedes editar este registro');
                const data = parse(req.body, row);
                if (!await one('SELECT id FROM categorias WHERE id=?', [data.categoria_id], db))
                    fail(400, 'Categoría inexistente');
                const fields = { ...data, editado_por: req.user.id, ...(article && req.user.rol === 'autor' ? { estado: 'borrador', aprobado_por: null, publicado_at: null } : {}) };
                await query(`UPDATE ${table} SET ${Object.keys(fields).map(k => k + '=?').join(',')} WHERE id=?`, [...Object.values(fields), rid], db);
                if (article) {
                    await setTags(db, rid, req.body.etiquetas || []);
                    await history(db, rid, req.user.id, 'EDITAR', { anterior: row, nuevo: fields });
                }
                else
                    await syncPlatforms(db, rid, data.plataforma);
                await audit(db, req.user, 'EDITAR', table, rid, { anterior: row, nuevo: data });
            });
            res.json({ message: 'Registro actualizado' });
        }));
        app.delete(route + '/:id', auth, wrap(async (req, res) => {
            const rid = id(req.params.id);
            await tx(async (db) => {
                const row = await one(`SELECT * FROM ${table} WHERE id=? AND eliminado_at IS NULL FOR UPDATE`, [rid], db);
                if (!row)
                    fail(404, 'Registro no encontrado');
                if (!canDelete(req.user, row))
                    fail(403, 'No puedes eliminar este registro');
                await audit(db, req.user, 'ELIMINAR', table, rid, row);
                await query(`UPDATE ${table} SET eliminado_at=NOW() WHERE id=?`, [rid], db);
                if (article)
                    await history(db, rid, req.user.id, 'ELIMINAR', row);
            });
            res.json({ message: 'Registro eliminado' });
        }));
    }
}
// ============================================================
// 14. Comentarios
// ============================================================
app.get('/api/articulos/:id/comentarios', wrap(async (req, res) => res.json(await query('SELECT c.*,u.nombre autor FROM comentarios c JOIN usuarios u ON u.id=c.usuario_id JOIN articulos a ON a.id=c.articulo_id AND a.estado=\'publicado\' AND a.eliminado_at IS NULL WHERE c.articulo_id=? ORDER BY c.id', [id(req.params.id)]))));
app.post('/api/articulos/:id/comentarios', auth, wrap(async (req, res) => {
    const aid = id(req.params.id), contenido = str(req.body.contenido, 2, 1000);
    const rid = await tx(async (db) => {
        if (!await one('SELECT id FROM articulos WHERE id=? AND estado=\'publicado\' AND eliminado_at IS NULL FOR UPDATE', [aid], db))
            fail(404, 'Artículo inexistente');
        const r = await query('INSERT INTO comentarios(articulo_id,usuario_id,contenido) VALUES (?,?,?)', [aid, req.user.id, contenido], db);
        await audit(db, req.user, 'CREAR', 'comentarios', r.insertId, { articulo_id: aid });
        return r.insertId;
    });
    res.status(201).json({ id: rid });
}));
app.delete('/api/comentarios/:id', auth, wrap(async (req, res) => {
    const rid = id(req.params.id);
    await tx(async (db) => {
        const row = await one('SELECT * FROM comentarios WHERE id=? FOR UPDATE', [rid], db);
        if (!row)
            fail(404, 'Comentario inexistente');
        if (req.user.id !== row.usuario_id && !['admin', 'editor'].includes(req.user.rol))
            fail(403, 'No puedes eliminar este comentario');
        await audit(db, req.user, 'ELIMINAR', 'comentarios', rid, row);
        await query('DELETE FROM comentarios WHERE id=?', [rid], db);
    });
    res.json({ message: 'Comentario eliminado' });
}));
// ============================================================
// 15. Consulta de auditoría
// ============================================================
app.get('/api/auditoria', auth, roles('admin'), wrap(async (req, res) => res.json(await query('SELECT a.*,u.nombre usuario FROM auditoria_logs a JOIN usuarios u ON u.id=a.usuario_id ORDER BY a.id DESC LIMIT 200'))));
// ============================================================
// 16. Contacto
// ============================================================
app.post('/api/contacto', wrap(async (req, res) => {
    const b = req.body;
    if (b.condiciones !== true)
        fail(400, 'Debes aceptar las condiciones');
    let uid = null;
    if (req.headers.authorization) {
        try {
            const p = jwt.verify(req.headers.authorization.replace(/^Bearer /, ''), secret, { algorithms: ['HS256'] });
            const u = await one('SELECT id FROM usuarios WHERE id=?', [p.sub]);
            uid = u ? u.id : null;
        }
        catch {
            fail(401, 'Sesión inválida');
        }
    }
    const r = await query('INSERT INTO mensajes_contacto(usuario_id,nombre,correo,asunto,categoria,mensaje) VALUES (?,?,?,?,?,?)', [uid, str(b.nombre, 3, 100), email(b.email), str(b.asunto, 3, 150), str(b.categoria || 'general', 2, 40), str(b.mensaje, 10, 5000)]);
    res.status(201).json({ id: r.insertId, message: 'Mensaje recibido' });
}));
app.get('/api/contacto', auth, roles('admin'), wrap(async (req, res) => res.json(await query('SELECT * FROM mensajes_contacto ORDER BY id DESC LIMIT 200'))));
// ============================================================
// 17. Módulos adicionales GameZone Pro
// ============================================================
require('./routes/pro')({ app, query, one, id, str, auth, roles, wrap, fail, tx, audit, articleSQL, gameSQL, tags, canEdit, canDelete, history, imagePath });
// ============================================================
// 18. Manejo de errores
// ============================================================
// Documentación interactiva OpenAPI (antes de la ruta 404).
require('./docs/swagger')(app);

app.use((req, res) => res.status(404).json({ message: 'Ruta no encontrada' }));
app.use((err, req, res, next) => {
    if (err.code === 'ER_DUP_ENTRY')
        return res.status(409).json({ message: 'El registro ya existe' });
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2')
        return res.status(400).json({ message: 'Relación no válida' });
    const status = err.status || 500;
    if (status === 500)
        console.error(err);
    res.status(status).json({ message: status === 500 ? 'Error interno del servidor' : err.message });
});
// ============================================================
// 19. Arranque del servidor
// ============================================================
const port = Number(process.env.PORT || process.env.GAMEZONE_PORT || 3000);
app.listen(port, '0.0.0.0', () => console.log(`GameZone API :${port}`));
