const API = {
  eqp: '/api/equipos',
  ubic: '/api/ubicaciones',
  resp: '/api/responsables-custodios' 
};

const tbody = document.getElementById('tbody');
const btnNuevo = document.getElementById('btnNuevo');
const searchInput = document.getElementById('q'); // ⭐ DEFINIR searchInput
const modal = new bootstrap.Modal(document.getElementById('modal'));
const $ = (id)=>document.getElementById(id);

const isAdmin = window.CURRENT_USER_ROLE === 'admin';
const isAuxiliar = window.CURRENT_USER_ROLE === 'auxiliar';

function prettyError(err) {
  let msg = (err && err.message) ? err.message : 'Error';
  // Si el mensaje "parece" JSON, lo parseamos y lo simplificamos
  if (typeof msg === 'string' && (msg.trim().startsWith('{') || msg.trim().startsWith('['))) {
    try {
      const obj = JSON.parse(msg);
      if (Array.isArray(obj?.errors)) return obj.errors.join('<br>');

      if (obj?.error) return String(obj.error);
      return JSON.stringify(obj); // fallback
    } catch { /* ignore */ }
  }
  return msg;
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const bg = type==='success'?'bg-success':type==='error'?'bg-danger':'bg-info';
  const el = document.createElement('div');
  el.className = `toast align-items-center text-white ${bg} border-0`;
  el.role='alert'; el.ariaLive='assertive'; el.ariaAtomic='true';
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${message}</div>
    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  container.appendChild(el); const t=new bootstrap.Toast(el,{delay:2800}); t.show();
  el.addEventListener('hidden.bs.toast', ()=>el.remove());
}
async function fetchJSON(url, opts) {
  const r = await fetch(url, opts);
  const text = await r.text();
  if (!r.ok) {
    try {
      const j = JSON.parse(text);
      const msg = j?.errors?.join(' | ') || j?.error || text || 'Error';
      throw new Error(msg);
    } catch {
      throw new Error(text || 'Error');
    }
  }
  return text ? JSON.parse(text) : {};
}

const TIPOS = ['laptop','desktop','impresora','switch','router','servidor','otro'];
const ESTADOS = ['operativo','en_mantenimiento','dado_de_baja'];

async function loadEnumsAndCatalogs(){
  // ⭐ Solo cargar los selectores que existen en el HTML
  const fTipo = $('fTipo');
  const fEstado = $('fEstado');
  const tipo = $('tipo');
  const estado = $('estado');
  const fUbic = $('fUbic');
  const ubicacionId = $('ubicacionId');
  const fResp = $('fResp');
  const responsableId = $('responsableId');
  
  if (fTipo) fTipo.innerHTML = '<option value="">Tipo...</option>' + TIPOS.map(t=>`<option value="${t}">${t}</option>`).join('');
  if (fEstado) fEstado.innerHTML = '<option value="">Estado...</option>' + ESTADOS.map(e=>`<option value="${e}">${e}</option>`).join('');
  if (tipo) tipo.innerHTML = TIPOS.map(t=>`<option value="${t}">${t}</option>`).join('');
  if (estado) estado.innerHTML = ESTADOS.map(e=>`<option value="${e}">${e}</option>`).join('');
  
  const ubic = await fetchJSON(API.ubic);
  if (fUbic) fUbic.innerHTML = '<option value="">Ubicación...</option>'+ ubic.map(u=>`<option value="${u.id}">${u.identificacion} — ${u.sede}/${u.edificio}/${u.piso}/${u.sala}</option>`).join('');
  if (ubicacionId) ubicacionId.innerHTML = ubic.map(u=>`<option value="${u.id}">${u.identificacion} — ${u.sede}/${u.edificio}/${u.piso}/${u.sala}</option>`).join('');
  
  const resp = await fetchJSON(API.resp);
  if (fResp) fResp.innerHTML = '<option value="">Responsable...</option>'+ resp.map(r=>`<option value="${r.id}">${r.id_area} — ${r.nombre_area}</option>`).join('');
  if (responsableId) responsableId.innerHTML = resp.map(r=>`<option value="${r.id}">${r.id_area} — ${r.nombre_area}</option>`).join('');
}

async function listar(){
  const params = new URLSearchParams();
  
  // ⭐ Búsqueda de texto
  const qEl = $('q');
  if (qEl) {
    const q = qEl.value.trim();
    if (q) params.set('q', q);
  }
  
  // ⭐ Filtros opcionales (solo si existen en el HTML)
  const estEl = $('fEstado');
  if (estEl) {
    const est = estEl.value;
    if (est) params.set('estado', est);
  }
  
  const tipEl = $('fTipo');
  if (tipEl) {
    const tip = tipEl.value;
    if (tip) params.set('tipo', tip);
  }
  
  const ubEl = $('fUbic');
  if (ubEl) {
    const ub = ubEl.value;
    if (ub) params.set('ubicacionId', ub);
  }
  
  const rpEl = $('fResp');
  if (rpEl) {
    const rp = rpEl.value;
    if (rp) params.set('responsableId', rp);
  }

  const data = await fetchJSON(`${API.eqp}${params.toString()?`?${params}`:''}`);
  tbody.innerHTML = '';

  if (!Array.isArray(data) || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" class="text-center text-muted py-4">Sin resultados</td></tr>';
    return;
  }

  data.forEach(e=>{
    const tr=document.createElement('tr');
    tr.innerHTML = `
      <td>${e.id}</td><td>${e.codigo_inventario}</td><td>${e.serial||''}</td>
      <td>${e.marca||''}</td><td>${e.modelo||''}</td>
      <td>${e.tipo_equipo}</td><td>${e.estado}</td>
      <td>${e.Ubicacion ? `${e.Ubicacion.identificacion}` : ''}</td>
      <td>${
        e.ResponsableCustodio
          ? `${e.ResponsableCustodio.id_area} — ${e.ResponsableCustodio.nombre_area}`
          : ''
      }</td>
      <td>${e.createdAt||''}</td><td>${e.updatedAt||''}</td>
      
    <td class="col-acciones">
      ${
        isAdmin
          ? `
            <button class="btn btn-sm btn-warning me-2"
                    data-act="edit" data-id="${e.id}">Editar</button>
            <button class="btn btn-sm btn-danger"
                    data-act="del" data-id="${e.id}">Eliminar</button>
          `
          : isAuxiliar
            ? `<button class="btn btn-sm btn-warning me-2"
                    data-act="edit" data-id="${e.id}">Editar</button>`
            : `<span class="text-muted small">Solo lectura</span>`
      }
    </td>`;
    tbody.appendChild(tr);
  });
}

// ⭐ Búsqueda predictiva con debounce en el campo de texto
let searchTimeout;
if (searchInput) {
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      listar().catch(err => {
        console.error('Error en búsqueda:', err);
        showToast('Error al buscar', 'error');
      });
    }, 400);
  });
} else {
  console.error('Campo de búsqueda #q no encontrado');
}

// ⭐ Botones de filtros (solo si existen)
const btnFiltrar = document.getElementById('btnFiltrar');
const btnLimpiar = document.getElementById('btnLimpiar');

if (btnFiltrar) {
  btnFiltrar.addEventListener('click', () => listar().catch(() => showToast('Error al filtrar', 'error')));
}

if (btnLimpiar) {
  btnLimpiar.addEventListener('click', () => {
    const q = $('q');
    const fEstado = $('fEstado');
    const fTipo = $('fTipo');
    const fUbic = $('fUbic');
    const fResp = $('fResp');
    
    if (q) q.value = '';
    if (fEstado) fEstado.value = '';
    if (fTipo) fTipo.value = '';
    if (fUbic) fUbic.value = '';
    if (fResp) fResp.value = '';
    
    listar().catch(() => showToast('Error', 'error'));
  });
}

btnNuevo.addEventListener('click', ()=>{
  $('title').textContent='Nuevo equipo';
  $('id').value=''; $('codigo').value=''; $('serial').value=''; $('marca').value=''; $('modelo').value='';
  $('tipo').selectedIndex=0; $('estado').selectedIndex=0;
  if($('ubicacionId').options.length) $('ubicacionId').selectedIndex=0;
  if($('responsableId').options.length) $('responsableId').selectedIndex=0;
  modal.show();
});

tbody.addEventListener('click', async (e)=>{
  const btn = e.target.closest('button'); if(!btn) return;
  const {act,id} = btn.dataset;
  if (act==='edit'){
    const it = await fetchJSON(`${API.eqp}/${id}`);
    $('title').textContent = `Editar equipo #${id}`;
    $('id').value = id;
    $('codigo').value = it.codigo_inventario || '';
    $('serial').value = it.serial || '';
    $('marca').value = it.marca || '';
    $('modelo').value = it.modelo || '';
    $('tipo').value = it.tipo_equipo;
    $('estado').value = it.estado;
    $('ubicacionId').value = it.ubicacionId;
    $('responsableId').value = it.responsableId;
    modal.show();
  } else if (act==='del'){
    if(!confirm('¿Eliminar equipo?')) return;
    try { 
      await fetchJSON(`${API.eqp}/${id}`, { method:'DELETE' }); 
      await listar(); 
      showToast('Equipo eliminado','info'); 
    } catch(e){ 
      showToast(prettyError(e) || 'No se pudo eliminar','error'); 
    }
  }
});

// submit
document.getElementById('form').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const payload = {
    codigo_inventario: $('codigo').value.trim(),
    serial: $('serial').value.trim(),
    marca: $('marca').value.trim(),
    modelo: $('modelo').value.trim(),
    tipo_equipo: $('tipo').value,
    estado: $('estado').value,
    ubicacionId: Number($('ubicacionId').value),
    responsableId: Number($('responsableId').value)
  };

  const id = $('id').value;
  try {
    if (id) {
      await fetchJSON(`${API.eqp}/${id}`, {
        method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)
      });
    } else {
      await fetchJSON(API.eqp, {
        method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)
      });
    }
    modal.hide();
    await listar(); // ⭐ MANTENER FILTROS DESPUÉS DE GUARDAR
    showToast(id ? 'Equipo actualizado' : 'Equipo creado');
  } catch (e) {
    showToast(prettyError(e) || 'No se pudo guardar', 'error');
  }
});

(async function init(){
  try{ await loadEnumsAndCatalogs(); await listar(); }
  catch(e){ console.error(e); showToast('Error de carga','error'); }
})();
