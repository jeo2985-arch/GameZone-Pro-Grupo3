'use strict';
// Cuadrícula reutilizable: datos de la API, sin HTML interpolado.
function dataGrid(rows, columns, options = {}) {
    const root = el('section', undefined, 'data-grid');
    const toolbar = el('div', undefined, 'grid-toolbar');
    const search = el('input'); search.type = 'search'; search.placeholder = 'Buscar registros…'; search.setAttribute('aria-label','Buscar registros');
    toolbar.append(search);
    const filters = (options.filters || []).map(([key,label]) => {
        const select = el('select'); select.setAttribute('aria-label',label);
        const all = el('option',label + ': todos'); all.value=''; select.append(all);
        for(const value of [...new Set(rows.map(r=>String(r[key]??'')).filter(Boolean))].sort()) {const o=el('option',value);o.value=value;select.append(o);}
        toolbar.append(select); return [key,select];
    });
    const dateFrom=el('input'),dateTo=el('input');
    if(options.dateKey){for(const [input,label] of [[dateFrom,'Desde'],[dateTo,'Hasta']]){input.type='date';input.setAttribute('aria-label',label);const l=el('label',label);l.append(input);toolbar.append(l);}}
    const size = el('select');size.setAttribute('aria-label','Registros por página');
    for(const n of [10,25,50]){const o=el('option',n+' por página');o.value=n;size.append(o);}toolbar.append(size);
    const scroll=el('div',undefined,'grid-scroll'),table=el('table',undefined,'management-grid'),head=el('thead'),hr=el('tr'),body=el('tbody');
    let sortKey=null, direction=1, current=0;
    const sortButtons=[];
    for(const col of columns){const th=el('th');th.scope='col';if(col.key){const b=el('button',col.label+' ↕','grid-sort');b.type='button';b.onclick=()=>{direction=sortKey===col.key?-direction:1;sortKey=col.key;current=0;draw();};sortButtons.push([col,th,b]);th.append(b);}else th.textContent=col.label;hr.append(th);}
    head.append(hr);table.append(head,body);scroll.append(table);
    const footer=el('div',undefined,'grid-footer'),count=el('span'),prev=el('button','‹ Anterior','btn btn-outline'),next=el('button','Siguiente ›','btn btn-outline');prev.type=next.type='button';footer.append(count,prev,next);root.append(toolbar,scroll,footer);
    function draw(){
        const term=search.value.trim().toLocaleLowerCase();
        const filtered=rows.filter(r=>Object.values(r).some(v=>String(v??'').toLocaleLowerCase().includes(term))&&filters.every(([k,s])=>!s.value||String(r[k]??'')===s.value)&&(!options.dateKey||((!dateFrom.value||String(r[options.dateKey]??'').slice(0,10)>=dateFrom.value)&&(!dateTo.value||String(r[options.dateKey]??'').slice(0,10)<=dateTo.value))));
        if(sortKey)filtered.sort((a,b)=>direction*String(a[sortKey]??'').localeCompare(String(b[sortKey]??''),'es',{numeric:true,sensitivity:'base'}));
        for(const [col,th,b] of sortButtons){th.setAttribute('aria-sort',sortKey===col.key?(direction===1?'ascending':'descending'):'none');b.textContent=col.label+(sortKey===col.key?(direction===1?' ↑':' ↓'):' ↕');}
        const limit=Number(size.value),pages=Math.max(1,Math.ceil(filtered.length/limit));current=Math.min(current,pages-1);body.replaceChildren();
        for(const r of filtered.slice(current*limit,(current+1)*limit)){const tr=el('tr');for(const col of columns){const td=el('td');if(col.render){const content=col.render(r);if(content)td.append(content);}else td.textContent=String(r[col.key]??'—');tr.append(td);}body.append(tr);}
        if(!filtered.length){const tr=el('tr'),td=el('td','No se encontraron registros.');td.colSpan=columns.length;tr.append(td);body.append(tr);}
        count.textContent=`${filtered.length} de ${rows.length} registros · Página ${current+1} de ${pages}`;prev.disabled=current===0;next.disabled=current>=pages-1;
    }
    for(const input of [search,size,dateFrom,dateTo,...filters.map(x=>x[1])])input.addEventListener(input===search?'input':'change',()=>{current=0;draw();});
    prev.onclick=()=>{current--;draw();};next.onclick=()=>{current++;draw();};draw();return root;
}
function gridFields(fields){return fields.map(([key,label])=>({key,label}));}
function gridDialog(title,content){
    const d=el('dialog',undefined,'grid-dialog'),head=el('div',undefined,'grid-dialog-head'),close=el('button','Cerrar ×','btn btn-outline');close.type='button';close.onclick=()=>{if(!d.querySelector('button[type=submit]:disabled'))d.close();};d.addEventListener('cancel',e=>{if(d.querySelector('button[type=submit]:disabled'))e.preventDefault();});head.append(el('h2',title),close);d.append(head,content);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
}
function gridDetails(r){const content=el('dl',undefined,'grid-details');for(const [key,value] of Object.entries(r)){content.append(el('dt',key),el('dd',typeof value==='object'?JSON.stringify(value):String(value??'—')));}return content;}
function contentGrid(rows,kind){
    const article=kind==='articulos';
    const columns=[{label:'Portada',render:r=>{if(!r.imagen)return el('span','Sin portada');const img=el('img');img.src=imageURL(r.imagen);img.alt=r.titulo;img.loading='lazy';img.className='grid-cover';return img;}},...gridFields([['titulo','Título'],['categoria','Categoría'],...(article?[['estado','Estado'],['created_at','Fecha']]:[['genero','Género'],['plataforma','Plataforma']]),['autor','Autor']]),{label:'Acciones',render:r=>{const a=el('div',undefined,'grid-actions');a.append(button('Ver',()=>gridDialog(r.titulo,card(r,kind,false))));if(canEdit(r))a.append(button('Editar',()=>showForm(r)));if(canDelete(r))a.append(button('Eliminar',async()=>{if(!confirm('¿Mover a la papelera?'))return;await api('/'+kind+'/'+r.id,{method:'DELETE',privateRoute:true});await loadPanel();notice('Registro eliminado');}));return a;}}];
    return dataGrid(rows,columns,{filters:article?[['categoria','Categoría'],['estado','Estado']]:[['categoria','Categoría'],['plataforma','Plataforma']],dateKey:article?'created_at':null});
}
