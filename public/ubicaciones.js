const API = '/api/ubicaciones';
const tbody = document.getElementById('tbody');
const btnNueva = document.getElementById('btnNueva');
const modal = new bootstrap.Modal(document.getElementById('modal'));
const searchInput = document.getElementById('search');
const $ = (id)=>document.getElementById(id);

const isAdmin = window.CURRENT_USER_ROLE === 'admin';
const isAuxiliar = window.CURRENT_USER_ROLE === 'auxiliar';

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

async function fetchJSON(url, opts){ 
  try {
    const r = await fetch(url, opts);
    if (!r.ok) {
      const errorText = await r.text();
      console.error(`Error ${r.status}:`, errorText);
      throw new Error(`Error ${r.status}: ${errorText}`);
    }
    return await r.json();
  } catch (error) {
    console.error('Fetch error:', error);
    throw error;
  }
}

// Función para resaltar coincidencias
function highlightMatch(text, query) {
  if (!query) return text;
  const regex = new RegExp(`(${query})`, 'gi');
  return String(text).replace(regex, '<mark class="bg-warning">$1</mark>');
}

// Función para actualizar el contador de resultados
function updateCounter(count, query) {
  let counter = document.getElementById('resultsCounter');
  
  if (!counter) {
    counter = document.createElement('small');
    counter.id = 'resultsCounter';
    counter.className = 'text-muted ms-2 d-inline-block';
    
    const searchContainer = searchInput.closest('.row') || searchInput.parentElement;
    if (searchContainer) {
      searchContainer.appendChild(counter);
    } else {
      searchInput.parentElement.appendChild(counter);
    }
  }
  
  const qTrim = query ? query.trim() : '';
  
  if (qTrim) {
    counter.textContent = `${count} resultado${count !== 1 ? 's' : ''} encontrado${count !== 1 ? 's' : ''} para "${qTrim}"`;
  } else {
    counter.textContent = `${count} ubicación${count !== 1 ? 'es' : ''} en total`;
  }
}

// Función principal para listar y filtrar (MEJORADA)
async function listar(q = ''){
  try {
    const query = q.trim();
    const url = query ? `${API}?q=${encodeURIComponent(query)}` : API;
    console.log('Fetching:', url, 'Query:', query); // Debug mejorado
    
    const data = await fetchJSON(url);
    console.log('Resultados recibidos:', data.length); // Debug
    
    const count = data.length; 
    tbody.innerHTML = '';
  
    if (data.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center text-muted py-4">
            <i class="bi bi-search"></i> No se encontraron ubicaciones
            ${query ? `que coincidan con "<strong>${query}</strong>"` : ''}
          </td>
        </tr>
      `;
      updateCounter(count, query);
      return;
    }
  
    data.forEach(u=>{
      const tr=document.createElement('tr');
      const highlightedId = highlightMatch(u.identificacion, query);
      const highlightedSede = highlightMatch(u.sede, query);
      const highlightedEdificio = highlightMatch(u.edificio, query);
      const highlightedPiso = highlightMatch(u.piso, query);
      const highlightedSala = highlightMatch(u.sala, query);
      
      tr.innerHTML = `
        <td>${u.id}</td>
        <td>${highlightedId}</td>
        <td>${highlightedSede}</td>
        <td>${highlightedEdificio}</td>
        <td>${highlightedPiso}</td>
        <td>${highlightedSala}</td>
        <td>${u.createdAt||''}</td>
        <td>${u.updatedAt||''}</td>
        <td class="col-acciones">
          ${
            isAdmin
              ? `
                <button class="btn btn-sm btn-warning me-2"
                        data-act="edit" data-id="${u.id}">Editar</button>
                <button class="btn btn-sm btn-danger"
                        data-act="del" data-id="${u.id}">Eliminar</button>
              `
              : isAuxiliar ? `<button class="btn btn-sm btn-warning me-2"
                      data-act="edit" data-id="${u.id}">Editar</button>` : 'Solo lectura '  
          }
        </td>`;
      tbody.appendChild(tr);
    });
    
    updateCounter(count, query);
    
  } catch (error) {
    console.error('Error al listar ubicaciones:', error);
    showToast('Error al cargar ubicaciones', 'error');
    throw error;
  }
}

btnNueva.addEventListener('click', ()=>{
  $('title').textContent='Nueva ubicación';
  $('id').value=''; 
  $('identificacion').value=''; 
  $('sede').value=''; 
  $('edificio').value=''; 
  $('piso').value=''; 
  $('sala').value='';
  modal.show();
});

tbody.addEventListener('click', async (e)=>{
  const btn = e.target.closest('button'); 
  if(!btn) return;
  const {act,id} = btn.dataset;
  
  if (act==='edit'){
    const u = await fetchJSON(`${API}/${id}`);
    if(!u) return showToast('No encontrado','error');
    
    $('title').textContent = `Editar ubicación #${id}`;
    $('id').value=id; 
    $('identificacion').value=u.identificacion; 
    $('sede').value=u.sede; 
    $('edificio').value=u.edificio; 
    $('piso').value=u.piso; 
    $('sala').value=u.sala;
    modal.show();
  } else if (act==='del'){
    if(!confirm('¿Eliminar ubicación?')) return;
    try { 
      await fetchJSON(`${API}/${id}`, { method:'DELETE' }); 
      await listar(searchInput.value);
      showToast('Ubicación eliminada','info'); 
    }
    catch(e){ 
      showToast('No se pudo eliminar (quizá tiene equipos)','error'); 
    }
  }
});

document.getElementById('form').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const payload = {
    identificacion: $('identificacion').value.trim(),
    sede: $('sede').value.trim(),
    edificio: $('edificio').value.trim(),
    piso: $('piso').value.trim(),
    sala: $('sala').value.trim()
  };
  const id = $('id').value;
  try{
    if (id) {
      await fetchJSON(`${API}/${id}`, { 
        method:'PUT', 
        headers:{'Content-Type':'application/json'}, 
        body: JSON.stringify(payload) 
      });
    } else {
      await fetchJSON(API, { 
        method:'POST', 
        headers:{'Content-Type':'application/json'}, 
        body: JSON.stringify(payload) 
      });
    }
    modal.hide(); 
    await listar(searchInput.value);
    showToast(id?'Ubicación actualizada':'Ubicación creada');
  }catch(e){ 
    showToast('Error al guardar','error'); 
  }
});

// Búsqueda en tiempo real con debounce (MEJORADO)
let searchTimeout;
searchInput?.addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  
  const searchIcon = searchInput.parentElement.querySelector('.search-loading');
  if (searchIcon) searchIcon.style.display = 'inline-block';
  
  searchTimeout = setTimeout(async () => {
    try {
      const value = e.target.value; // Capturar el valor actual
      console.log('Buscando:', value); // Debug
      await listar(value);
    } catch(e) {
      console.error('Error en búsqueda:', e);
      showToast('Error al buscar','error');
    } finally {
      if (searchIcon) searchIcon.style.display = 'none';
    }
  }, 300);
});

// Limpiar filtro (CORREGIDO)
const limpiarBtn = document.querySelector('button[onclick*="limpiar"], button.btn-secondary');
if (limpiarBtn) {
  limpiarBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    searchInput.value = '';
    await listar('');
    showToast('Filtro limpiado', 'info');
  });
}

// Cargar lista inicial
listar().catch(()=>showToast('Error al listar','error'));