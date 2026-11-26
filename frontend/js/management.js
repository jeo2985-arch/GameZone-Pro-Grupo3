 'use strict';
const sections = [
 ['panel.html','Dashboard','dashboard',['admin','editor']],
 ['panel-videojuegos.html','Videojuegos','videojuegos',['admin','editor','autor']],
 ['panel-noticias.html','Noticias','articulos',['admin','editor','autor']],
 ['panel-categorias.html','Categorías','categorias',['admin','editor']],
 ['panel-etiquetas.html','Etiquetas','etiquetas',['admin','editor']],
 ['panel-plataformas.html','Plataformas','plataformas',['admin','editor']],
 ['panel-usuarios.html','Usuarios','usuarios',['admin']],
 ['panel-comentarios.html','Comentarios','comentarios',['admin','editor']],
 ['panel-resenas.html','Reseñas','resenas',['admin','editor']],
 ['panel-papelera.html','Papelera','papelera',['admin']],
 ['panel-reportes.html','Reportes','reportes',['admin','editor']],
 ['panel-mensajes.html','Mensajes','mensajes',['admin']],
 ['panel-auditoria.html','Auditoría','auditoria',['admin']],
 ['panel-perfil.html','Mi perfil','perfil',null],
 ['panel-comunidad.html','Favoritos y notificaciones','comunidad',null]
];
async function initManagement() {
 const allowed=sections.filter(s=>!s[3]||s[3].includes(user.rol));
 if(!allowed.some(s=>s[2]===panelView)){location.replace(allowed[0][0]);return;}
 $('#identity').textContent=user.nombre+' · '+user.rol;
 $('#logout').onclick=logout;
 const nav=$('#management-nav');
 for(const [url,title,key] of allowed){const link=el('a',title);link.href=url;if(key===panelView)link.setAttribute('aria-current','page');nav.append(link);}
 const root=$('#management-content');
 const priv={privateRoute:true};
 switch(panelView){
 case 'dashboard': await proDashboard(root); break;
 case 'videojuegos': case 'articulos': {
   active=panelView;
   const create=el('button','Nuevo registro','btn btn-primary');create.id='new';create.onclick=()=>showForm();root.append(create);
   const f=el('form',undefined,'app-form');f.id='record-form';f.hidden=true;root.append(f);
   const list=el('div',undefined,'grid-records');list.id='records';root.append(list);
   formHandler(f,async()=>{
     const body=values(f),file=f.querySelector('[name=portada]').files[0];delete body.portada;
     body.categoria_id=Number(body.categoria_id);
     if(active==='articulos')body.etiquetas=new FormData(f).getAll('etiquetas').map(Number);
     else { body.plataforma = new FormData(f).getAll('plataforma').join(' · '); if(body.plataforma.length > 100) throw new Error('Las plataformas seleccionadas superan 100 caracteres'); }
     if(file){body.imagen=await uploadCover(file);f.querySelector('[name=imagen]').value=body.imagen;f.querySelector('[name=portada]').value='';}
     await api('/'+active+(editId?'/'+editId:''),{method:editId?'PUT':'POST',body,privateRoute:true});
     f.hidden=true; if(f.parentElement instanceof HTMLDialogElement)f.parentElement.close();editId=null;await loadPanel();notice('Registro guardado');
   });
   await loadPanel();break;
 }
 case 'categorias': case 'etiquetas': case 'plataformas': {
   const table=el('div');root.append(table);
   async function refresh(){table.replaceChildren(dataGrid(await api('/gestion/clasificaciones/'+panelView,priv),gridFields([['id','ID'],['nombre','Nombre'],['cantidad','Registros asociados']])));}
   {
     const f=el('form',undefined,'app-form');field(f,'nombre','Nombre').maxLength=panelView==='categorias'?80:60;f.append(el('button','Agregar','btn btn-primary'));const add=button('Nueva clasificación',()=>{f.hidden=false;const d=gridDialog('Nueva clasificación',f);d.addEventListener('close',()=>{f.hidden=true;root.append(f);},{once:true});}); f.hidden=true;root.prepend(add);root.append(f);
     formHandler(f,async()=>{await api('/'+panelView,{method:'POST',body:values(f),privateRoute:true});f.reset();if(f.parentElement instanceof HTMLDialogElement)f.parentElement.close();await refresh();notice('Clasificación agregada');});
   }
   await refresh();break;
 }
 case 'usuarios': {const d=el('div');d.id='users';root.append(d);await loadAdmin();break;}
 case 'auditoria': root.append(dataGrid(await api('/auditoria',priv),[...gridFields([['usuario','Usuario'],['accion','Acción'],['recurso','Recurso'],['recurso_id','ID'],['created_at','Fecha']]),{label:'Acciones',render:r=>button('Ver detalles',()=>gridDialog('Auditoría',gridDetails(r)))}],{filters:[['accion','Acción'],['recurso','Recurso']],dateKey:'created_at'}));break;
 case 'mensajes': root.append(dataGrid(await api('/contacto',priv),[...gridFields([['nombre','Nombre'],['correo','Correo'],['asunto','Asunto'],['created_at','Fecha']]),{label:'Acciones',render:r=>button('Leer',()=>gridDialog(r.asunto,gridDetails(r)))}],{dateKey:'created_at'}));break;
 case 'perfil': await proProfile(root);break;
 case 'comunidad': await proCommunity(root);break;
 case 'papelera': await proTrash(root);break;
 case 'reportes': {const d=await api('/dashboard',priv);for(const [title,rows,fields] of [['Ranking',d.ranking,[['titulo','Videojuego'],['promedio','Valoración'],['cantidad','Reseñas']]],['Autores',d.autores,[['nombre','Autor'],['cantidad','Publicaciones']]],['Registros mensuales',d.meses,[['mes','Mes'],['cantidad','Usuarios']]]]){const s=proSection(root,title);s.append(dataGrid(rows,gridFields(fields)),button('Exportar CSV',()=>downloadCSV(rows,fields)));}root.append(button('Imprimir / guardar PDF',()=>window.print()));break;}
 case 'comentarios': case 'resenas': {
   const articles=panelView==='comentarios';
   async function refresh(){
     const rows=await api('/gestion/'+panelView,priv);
     root.replaceChildren(dataGrid(rows,[...gridFields([['autor','Usuario'],['titulo',articles?'Noticia':'Videojuego'],...(!articles?[['estrellas','Calificación']]:[]),['contenido',articles?'Comentario':'Reseña'],['created_at','Fecha']]),{label:'Acciones',render:r=>{const a=el('div',undefined,'grid-actions');a.append(button('Ver',()=>gridDialog('Detalle',gridDetails(r))));if(articles)a.append(button('Eliminar',async()=>{if(!confirm('¿Eliminar comentario?'))return;await api('/comentarios/'+r.id,{method:'DELETE',privateRoute:true});await refresh();notice('Comentario eliminado');}));return a;}}],{filters:[['titulo',articles?'Noticia':'Videojuego'],...(!articles?[['estrellas','Calificación']]:[])],dateKey:'created_at'}));
   } await refresh();break;
 }
 }
}
