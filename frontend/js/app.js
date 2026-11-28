'use strict';
// Docker: Nginx expone la API en el mismo origen.
const API_BASE = '/api';
const $ = s => document.querySelector(s), token = () => localStorage.getItem('gamezone_token');
const page = location.pathname.split('/').pop() || 'index.html';
const panelView = document.body.dataset.panelView;
const isPanel = Boolean(panelView);
let user = null, records = [], categories = [], labels = [], platforms = [], active = 'articulos', editId = null, busy = 0;

// ============================================================
// Mensajes de estado
// ============================================================
function notice(message, error = false) {
    const el = $('#notice');
    if (el) {
        el.textContent = message;
        el.className = error ? 'error' : 'success';
        if (isPanel) {
            const host = document.querySelector('dialog[open]') || document.body;
            const old = host.querySelector('.grid-toast'); if (old) old.remove();
            const toast = document.createElement('div'); toast.className = 'grid-toast ' + (error ? 'grid-error' : 'grid-success'); toast.setAttribute('role', error ? 'alert' : 'status'); toast.textContent = message; host.append(toast); setTimeout(() => toast.remove(), 6000);
        }
    }
    else if (error)
        console.error(message);
}

// ============================================================
// Cierre de sesión
// ============================================================
async function logout() {
    if (token())
        try {
            await fetch(API_BASE + '/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token() } });
        }
        catch {
        }
    localStorage.removeItem('gamezone_token');
    location.href = 'login.html';
}

// ============================================================
// Cliente REST y manejo de errores
// ============================================================
async function api(path, { method = 'GET', body, privateRoute = false } = {}) {
    if (privateRoute && !token()) {
        logout();
        throw new Error('Inicia sesión');
    }
    busy++;
    if ($('#loading'))
        $('#loading').hidden = false;
    try {
        const headers = { 'Content-Type': 'application/json' };
        if (token())
            headers.Authorization = 'Bearer ' + token();
        const res = await fetch(API_BASE + path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
        let data;
        try {
            data = await res.json();
        }
        catch {
            data = { message: 'Respuesta inválida del servidor' };
        }
        if (!res.ok) {
            const messages = { 400: 'Datos incorrectos', 401: 'Sesión no válida', 403: 'Permisos denegados', 404: 'Registro no encontrado', 409: 'Registro duplicado', 500: 'Error del servidor' };
            if (res.status === 401 && privateRoute)
                logout();
            throw new Error(`${messages[res.status] || 'Error HTTP'} (${res.status}): ${data.message || ''}`);
        }
        return data;
    }
    catch (e) {
        throw new Error(e.message === 'Failed to fetch' ? 'No se pudo conectar con la API' : e.message);
    }
    finally {
        busy--;
        if ($('#loading'))
            $('#loading').hidden = busy === 0;
    }
}

// ============================================================
// Utilidades DOM
// ============================================================
function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined)
        n.textContent = text;
    if (cls)
        n.className = cls;
    return n;
}
function button(text, fn) {
    const b = el('button', text, 'btn btn-outline');
    b.type = 'button';
    b.addEventListener('click', () => run(fn, b));
    return b;
}
async function run(fn, b) {
    if (b)
        b.disabled = true;
    try {
        await fn();
    }
    catch (e) {
        notice(e.message, true);
    }
    finally {
        if (b)
            b.disabled = false;
    }
}
const values = form => Object.fromEntries(new FormData(form));
const canCreate = () => user && ['admin', 'editor', 'autor'].includes(user.rol);
const canEdit = r => user && (['admin', 'editor'].includes(user.rol) || (user.rol === 'autor' && user.id === r.usuario_id));
const canDelete = r => user && (user.rol === 'admin' || (['editor', 'autor'].includes(user.rol) && user.id === r.usuario_id));
function formHandler(form, fn) {
    form.addEventListener('submit', e => {
        e.preventDefault();
        run(() => fn(form), form.querySelector('button[type=submit],button:not([type])'));
    });
}

// ============================================================
// Tarjetas de artículos y videojuegos
// ============================================================
function card(r, kind, manage = false) {
    const galleryPreview = page === 'gallery.html' && kind === 'videojuegos' && !manage;
    const newsPreview = page === 'news.html' && kind === 'articulos' && !manage;
    const c = el('article', undefined, 'app-card' + (galleryPreview ? ' game-preview' : newsPreview ? ' news-preview' : page === 'noticia.html' ? ' news-detail' : ''));
    if (r.imagen || galleryPreview || newsPreview) {
        const img = el('img');
        img.src = imageURL(r.imagen || 'img/logo.svg');
        img.alt = r.titulo;
        img.loading = 'lazy';
        if (galleryPreview || newsPreview) img.onerror = () => { img.onerror = null; img.src = 'img/logo.svg'; };
        c.append(img);
    }
    c.append(el('h3', r.titulo), el('p', `Autor: ${r.autor} · Categoría: ${r.categoria}${r.editor ? ' · Editado por: ' + r.editor : ''}`, 'app-meta'), el('p', newsPreview ? String(r.contenido || '').replace(/\s+/g, ' ').trim() : kind === 'articulos' ? r.contenido : r.descripcion, galleryPreview ? 'game-excerpt' : newsPreview ? 'news-excerpt' : undefined));
    if (kind === 'videojuegos')
        c.append(el('p', `${r.genero} · ${r.plataforma}`, 'app-meta'));
    else if (!newsPreview) {
        c.append(el('p', (r.etiquetas || []).map(t => '#' + t.nombre).join(' '), 'app-meta'));
        const details = el('details'), summary = el('summary', 'Comentarios'), area = el('div');
        details.append(summary, area);
        details.addEventListener('toggle', () => {
            if (details.open)
                run(() => comments(r.id, area));
        });
        if (!r.estado || r.estado === 'publicado')
            c.append(details);
    }
    if (manage) {
        const a = el('div', undefined, 'app-actions');
        if (canEdit(r))
            a.append(button('Editar', () => showForm(r)));
        if (canDelete(r))
            a.append(button('Eliminar', async () => {
                if (!confirm('¿Eliminar este registro y sus relaciones dependientes?'))
                    return;
                await api('/' + kind + '/' + r.id, { method: 'DELETE', privateRoute: true });
                notice('Registro eliminado');
                await loadPanel();
            }));
        c.append(a);
    }
    if (kind === 'articulos' && typeof proArticle === 'function')
        proArticle(c, r);
    if (newsPreview) {
        const link = el('a', 'Leer más', 'btn btn-outline news-more');
        link.href = 'noticia.html?id=' + encodeURIComponent(r.id);
        link.setAttribute('aria-label', 'Leer más sobre ' + r.titulo);
        c.append(link);
    } else if (galleryPreview) {
        const link = el('a', 'Leer más', 'btn btn-outline game-more');
        link.href = 'videojuego.html?id=' + encodeURIComponent(r.id);
        link.setAttribute('aria-label', 'Leer más sobre ' + r.titulo);
        c.append(link);
    } else if (kind === 'videojuegos' && typeof proGame === 'function')
        proGame(c, r);
    return c;
}

// ============================================================
// Comentarios
// ============================================================
async function comments(id, area) {
    const list = await api(`/articulos/${id}/comentarios`);
    area.replaceChildren();
    for (const c of list) {
        const item = el('div', undefined, 'app-comment');
        item.append(el('strong', c.autor), el('p', c.contenido));
        if (user && (user.id === c.usuario_id || ['admin', 'editor'].includes(user.rol)))
            item.append(button('Eliminar comentario', async () => {
                await api('/comentarios/' + c.id, { method: 'DELETE', privateRoute: true });
                await comments(id, area);
            }));
        area.append(item);
    }
    if (!list.length)
        area.append(el('p', 'Sin comentarios'));
    if (user) {
        const f = el('form', undefined, 'app-form'), input = el('textarea');
        input.name = 'contenido';
        input.required = true;
        input.minLength = 2;
        input.maxLength = 1000;
        input.placeholder = 'Escribe un comentario';
        input.setAttribute('aria-label', 'Comentario');
        const b = el('button', 'Publicar', 'btn btn-primary');
        f.append(input, b);
        formHandler(f, async () => {
            await api(`/articulos/${id}/comentarios`, { method: 'POST', body: values(f), privateRoute: true });
            await comments(id, area);
        });
        area.append(f);
    }
    else {
        const a = el('a', 'Inicia sesión para comentar');
        a.href = 'login.html';
        area.append(a);
    }
}

// ============================================================
// Renderizado de registros
// ============================================================
function render(list = records) {
    if (isPanel && typeof contentGrid === 'function') {
        $('#records').replaceChildren(contentGrid(list, active));
        return;
    }
    $('#records').replaceChildren(...list.map(r => card(r, active, isPanel)));
    if (!list.length)
        $('#records').append(el('p', 'No hay registros.'));
}

// ============================================================
// Carga del panel
// ============================================================
async function loadPanel() {
    if (!['articulos', 'videojuegos'].includes(panelView)) return;
    active = panelView;
    [records, categories, labels, platforms] = await Promise.all([api(active === 'articulos' ? '/gestion/articulos' : '/' + active, { privateRoute: true }), api('/categorias'), api('/etiquetas'), api('/plataformas')]);
    render();

}

// ============================================================
// Formularios dinámicos
// ============================================================
function field(form, name, label, value = '', type = 'text') {
    const l = el('label', label), input = el(type === 'textarea' ? 'textarea' : 'input');
    input.name = name;
    if (type !== 'textarea')
        input.type = type;
    input.value = value;
    input.required = true;
    l.append(input);
    form.append(l);
    return input;
}
function imageURL(value) {
    return value.startsWith('/uploads/') ? API_BASE.replace(/\/api$/, '') + value : value;
}
function addImageField(form, current) {
    const label = el('label', 'Portada (JPG, PNG, WEBP · máximo 5 MB)');
    const file = el('input');
    file.type = 'file';
    file.name = 'portada';
    file.accept = 'image/jpeg,image/png,image/webp';
    const hidden = el('input');
    hidden.type = 'hidden';
    hidden.name = 'imagen';
    hidden.value = current;
    const preview = el('img');
    preview.className = 'cover-preview';
    preview.alt = 'Vista previa de portada';
    preview.hidden = !current;
    if (current) preview.src = imageURL(current);
    file.onchange = () => {
        const chosen = file.files[0];
        if (!chosen) { preview.hidden = !current; if (current) preview.src = imageURL(current); return; }
        if (!['image/jpeg','image/png','image/webp'].includes(chosen.type) || chosen.size > 5*1024*1024) {
            file.value = ''; preview.hidden = !current; if (current) preview.src = imageURL(current); notice('Formato inválido o imagen superior a 5 MB', true); return;
        }
        const reader = new FileReader();
        reader.onload = () => { preview.src = reader.result; preview.hidden = false; };
        reader.readAsDataURL(chosen);
    };
    label.append(file); form.append(label, hidden, preview);
}
async function uploadCover(file, endpoint = '/imagenes') {
    const res = await fetch(API_BASE + endpoint, {method:'POST', headers:{'Content-Type':file.type, Authorization:'Bearer '+token()}, body:file});
    const data = await res.json().catch(()=>({}));
    if (res.status === 401) { await logout(); throw new Error('Sesión vencida'); }
    if (!res.ok) throw new Error(data.message || 'No se pudo cargar la imagen ('+res.status+')');
    return data.imagen;
}

function showForm(r = {}) {
    editId = r.id || null;
    const f = $('#record-form');
    f.replaceChildren(el('h2', editId ? 'Editar registro' : 'Nuevo registro'));
    field(f, 'titulo', 'Título', r.titulo).maxLength = active === 'articulos' ? 200 : 150;
    const l = el('label', 'Categoría'), s = el('select');
    s.name = 'categoria_id';
    s.required = true;
    for (const c of categories) {
        const o = el('option', c.nombre);
        o.value = c.id;
        s.append(o);
    }
    if (r.categoria_id)
        s.value = r.categoria_id;
    l.append(s);
    f.append(l);
    if (active === 'articulos') {
        field(f, 'contenido', 'Contenido', r.contenido, 'textarea').minLength = 10;
        const tl = el('label', 'Etiquetas (selección múltiple)'), ts = el('select');
        ts.name = 'etiquetas';
        ts.multiple = true;
        for (const t of labels) {
            const o = el('option', t.nombre);
            o.value = t.id;
            o.selected = (r.etiquetas || []).some(x => x.id === t.id);
            ts.append(o);
        }
        tl.append(ts);
        f.append(tl);
    }
    else {
        const genre = field(f, 'genero', 'Género (selecciona o escribe uno nuevo)', r.genero);
        genre.maxLength = 60;
        const genres = el('datalist'); genres.id = 'game-genres';
        for (const name of [...new Set(records.map(g => g.genero).filter(Boolean))].sort()) { const opt=el('option'); opt.value=name; genres.append(opt); }
        genre.setAttribute('list', genres.id); f.append(genres);
        const pl = el('label', 'Plataformas (selección múltiple: Ctrl + clic)'), ps = el('select');
        ps.name = 'plataforma'; ps.multiple = true; ps.required = true;
        ps.size = Math.min(6, Math.max(2, platforms.length));
        const selected = new Set(String(r.plataforma || '').split(/[,·/]+/).map(x => x.trim().toLowerCase()));
        for (const p of platforms) { const opt=el('option', p.nombre); opt.value=p.nombre; opt.selected=selected.has(p.nombre.toLowerCase()); ps.append(opt); }
        pl.append(ps); f.append(pl);
        f.append(el('p', 'Selecciona las plataformas registradas. Las nuevas se agregan desde el catálogo Plataformas (administrador o editor).', 'app-meta'));
        field(f, 'descripcion', 'Descripción', r.descripcion, 'textarea');

    }
    addImageField(f, r.imagen || (active === 'videojuegos' ? 'img/minecraft.jpg' : ''));
    const b = el('button', 'Guardar', 'btn btn-primary');
    b.type = 'submit';
    f.append(b, button('Cancelar', () => {
        f.hidden = true;
        if (f.parentElement instanceof HTMLDialogElement) f.parentElement.close();
        editId = null;
    }));
    f.hidden = false;
    if (typeof gridDialog === 'function' && isPanel) {
        const parent = f.parentElement;
        const d = gridDialog(editId ? 'Editar registro' : 'Nuevo registro', f);
        d.addEventListener('close', () => { f.hidden = true; parent.append(f); editId = null; }, {once:true});
    } else f.scrollIntoView({ behavior: 'smooth' });
}

// ============================================================
// Administración de usuarios y auditoría
// ============================================================
async function loadAdmin() {
    const [users, roles, requests] = await Promise.all([
        api('/usuarios', { privateRoute: true }),
        api('/roles', { privateRoute: true }),
        api('/usuarios/recuperaciones', { privateRoute: true })
    ]);
    const target = $('#users');
    const rows = users.map(u => ({...u, recuperacion: requests.some(r=>String(r.id)===String(u.id))?'Solicitada':'—', estado: Number(u.activo) === 1 ? 'Activo' : 'Inactivo'}));
    const columns = [...gridFields([['nombre','Nombre'],['correo','Correo'],['rol','Rol actual'],['estado','Estado'],['recuperacion','Recuperación']]), {
        label: 'Acciones', render: u => {
            const own = String(u.id) === String(user.id);
            const actions = el('div', undefined, 'grid-actions');
            actions.append(button('Editar nombre',()=>{
                const f=el('form',undefined,'app-form');const n=field(f,'nombre','Nombre',u.nombre);n.minLength=3;n.maxLength=100;
                const save=el('button','Guardar nombre','btn btn-primary');save.type='submit';f.append(save);
                const d=gridDialog('Editar nombre',f);formHandler(f,async()=>{await api('/usuarios/'+u.id+'/nombre',{method:'PATCH',body:values(f),privateRoute:true});d.close();if(own){user.nombre=n.value.trim();if($('#session-link'))$('#session-link').textContent=user.nombre;}await loadAdmin();notice('Nombre actualizado');});
            }));
            if(u.recuperacion==='Solicitada') actions.append(button('Emitir código',async()=>{
                if(!confirm('¿Verificaste la identidad de '+u.correo+' por un canal privado? El código permite cambiar su contraseña.'))return;
                const result=await api('/usuarios/'+u.id+'/recuperacion',{method:'POST',body:{identidad_verificada:true},privateRoute:true});
                const content=el('div',undefined,'app-form');content.append(el('p','Entrega este código únicamente al titular verificado. Vence en 30 minutos y sólo se puede utilizar una vez.'));
                const code=el('input');code.readOnly=true;code.value=result.codigo;code.setAttribute('aria-label','Código de recuperación');content.append(code,button('Seleccionar código',()=>{code.focus();code.select();}));
                gridDialog('Código de recuperación',content);await loadAdmin();
            }));
            if (own) { actions.append(el('span','Tu cuenta','app-meta')); return actions; }
            const select = el('select'); select.setAttribute('aria-label','Nuevo rol de '+u.nombre);
            for (const r of roles) { const o = el('option',r.nombre); o.value=r.id; o.selected=r.nombre===u.rol; select.append(o); }
            const initial=select.value;
            actions.append(select,button('Guardar rol',async()=>{
                if(select.value===initial)return;
                if(!confirm('¿Cambiar el rol de '+u.nombre+'?'))return;
                await api('/usuarios/'+u.id+'/rol',{method:'PATCH',body:{rol_id:Number(select.value)},privateRoute:true});
                await loadAdmin();notice('Rol actualizado correctamente');
            }),button(u.estado==='Activo'?'Desactivar':'Activar',async()=>{
                if(!confirm('¿Cambiar el estado de '+u.nombre+'?'))return;
                await api('/usuarios/'+u.id+'/activo',{method:'PUT',body:{activo:u.estado!=='Activo'},privateRoute:true});
                await loadAdmin();notice('Estado actualizado correctamente');
            }));return actions;
        }
    }];
    target.replaceChildren(dataGrid(rows,columns,{filters:[['rol','Rol'],['estado','Estado']]}));
}

// ============================================================
// Inicialización por página
// ============================================================
function passwordVisibility(input) {
    if (!input || input.dataset.visibilityAdded) return;
    input.dataset.visibilityAdded = '1';
    const wrap = el('span', undefined, 'password-field');
    const control = el('button', undefined, 'password-eye');
    control.type = 'button';
    input.before(wrap); wrap.append(input, control);
    const update = visible => {
        input.type = visible ? 'text' : 'password';
        const label = visible ? 'Ocultar contraseña' : 'Mostrar contraseña';
        control.setAttribute('aria-label', label);
        control.title = label;
        control.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>' + (visible ? '<path d="M3 3l18 18"/>' : '') + '</svg>';
    };
    control.onclick = () => update(input.type === 'password');
    input.form?.addEventListener('reset', () => update(false));
    update(false);
}
async function initGameDetail() {
    const id = new URLSearchParams(location.search).get('id');
    if (!id || !/^[1-9][0-9]*$/.test(id)) throw new Error('Videojuego no válido. Regresa a la galería.');
    const g = await api('/videojuegos/' + encodeURIComponent(id));
    document.title = g.titulo + ' | GameZone';
    $('#game-title').textContent = g.titulo;
    const c = el('article', undefined, 'app-card game-detail');
    const img = el('img'); img.src = imageURL(g.imagen || 'img/logo.svg'); img.alt = g.titulo;
    img.onerror = () => { img.onerror = null; img.src = 'img/logo.svg'; };
    c.append(img, el('p', `Género: ${g.genero || '—'} · Plataformas: ${g.plataforma || '—'} · Categoría: ${g.categoria || '—'}`, 'app-meta'), el('h2', 'Descripción'), el('p', g.descripcion || 'Sin descripción.'));
    if (typeof proGame === 'function') proGame(c, g);
    $('#game-detail').replaceChildren(c);
}
async function initNewsDetail() {
    const id = new URLSearchParams(location.search).get('id');
    if (!id || !/^[1-9][0-9]*$/.test(id)) throw new Error('Noticia no válida. Regresa a Noticias.');
    const r = await api('/articulos/' + encodeURIComponent(id));
    document.title = r.titulo + ' | GameZone';
    $('#news-title').textContent = r.titulo;
    const c = card(r, 'articulos');
    c.querySelector('h3')?.remove();
    $('#news-detail').replaceChildren(c);
}
function initRecovery(){
    const request=$('#forgot-form'), reset=$('#reset-form');
    if(!request || !reset)return;
    formHandler(request,async()=>{const data=await api('/auth/forgot-password',{method:'POST',body:values(request)});notice(data.message);reset.elements.correo.value=request.elements.correo.value;});
    formHandler(reset,async()=>{const data=values(reset);if(data.password!==data.confirmacion)throw new Error('Las contraseñas no coinciden');delete data.confirmacion;const result=await api('/auth/reset-password',{method:'POST',body:data});localStorage.removeItem('gamezone_token');reset.reset();notice(result.message);});
}
async function init() {
    document.querySelectorAll('input[type=password]').forEach(passwordVisibility);
    if(page==='recuperar.html'){initRecovery();return;}
    if (token()) {
        try {
            user = await api('/auth/me', { privateRoute: isPanel });
        }
        catch (e) {
            localStorage.removeItem('gamezone_token');
            if (isPanel)
                throw e;
        }
    }
    if (user && $('#session-link')) {
        $('#session-link').textContent = user.nombre;
        $('#session-link').href = 'panel.html';
    }
    if (page === 'login.html' || page === 'register.html') {
        const f = $('#login') || $('#register');
        formHandler(f, async () => {
            const data = await api('/auth/' + (page === 'login.html' ? 'login' : 'register'), { method: 'POST', body: values(f) });
            if (page === 'login.html') {
                localStorage.setItem('gamezone_token', data.token);
                location.href = 'panel.html';
            }
            else {
                notice('Cuenta creada. Inicia sesión.');
                f.reset();
            }
        });
        return;
    }
    if (isPanel) {
        if (!user) { await logout(); return; }
        await initManagement();
    }
    else if (page === 'noticia.html') {
        await initNewsDetail();
    }
    else if (page === 'videojuego.html') {
        await initGameDetail();
    }
    else if (page === 'news.html' || page === 'gallery.html') {
        active = page === 'news.html' ? 'articulos' : 'videojuegos';
        records = await api('/' + active);
        render();
        if ($('#search'))
            $('#search').oninput = e => render(records.filter(r => (r.titulo + ' ' + r.genero + ' ' + r.plataforma + ' ' + r.categoria).toLowerCase().includes(e.target.value.toLowerCase())));
    }
    else if ($('#home-games')) {
        const games = await api('/videojuegos');
        $('#game-count').textContent = games.length;
        for (const g of games.slice(0, 4)) {
            $('#home-games').append(card(g, 'videojuegos'));
        }
    }
}
document.addEventListener('DOMContentLoaded', () => run(init));
