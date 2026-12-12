import { ref, set, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { db } from "../firebase-config.js";


const PAGINAS_MENU = [
  { titulo: "Inicio", href: "../PagInicio/indexInicio.html" },
  { titulo: "Configuración", href: "../configGalpon/index.html"},
  { titulo: "Actuadores", href: "../Actuadores/Actuadores.html" },
  { titulo: "Logout", href: "../index.html" }
];

async function cargarValores (){
    const configRef = ref(db, "Configuracion");
    
    try {
        const listaConfiguracion = await get(configRef);

        if (!listaConfiguracion.exists()) {
            console.log("No data available");
        }
        return listaConfiguracion.val();

    } catch (error) {
    console.error(error);
    }
}


// Copia las configuraciones de control del galpon
let configRows = await cargarValores ();

// REFERENCIAS AL DOM
const tableBody = document.getElementById('tableBody');
const btnAddRow = document.getElementById('btnAddRow');
const btnReset = document.getElementById('btnReset');
const btnSave = document.getElementById('btnSave');
const statusMessage = document.getElementById('statusMessage');

// Esto crea una celda para ingresar datos
function createInputCell(rowIndex, field, value, unit = '', min, max, step) {
    return `
        <td>
            <div class="input-group">
                <input 
                    type="number"
                    id="Fila${rowIndex}-${field}" 
                    value="${value}" 
                    min="${min}" 
                    max="${max}" 
                    step="${step}"
                    data-row="${rowIndex}" 
                    data-field="${field}"
                    required
                >
                ${unit ? `<span class="unit">${unit}</span>` : ''}
            </div>
        </td>
    `;
}


// Dibuja todas las filas en el tbody basándose en el arreglo `configRows`

function renderTable() {
    console.log('configRows tipo:', typeof configRows, 'Value:', configRows);

    tableBody.innerHTML = Object.entries(configRows).map(([rowIndex, row ]) => `
        <tr>   
            <td> ${parseInt(rowIndex) + 1} </td>

            <!-- Edad (Días) -->
            ${createInputCell(rowIndex, 'Dia_Desde', row.Dia_Desde,   'd', 0, 365, 1)}
            ${createInputCell(rowIndex, 'Dia_Hasta', row.Dia_Hasta,   'd', 0, 365, 1)}
             
            <!-- SP Temp (°C) -->
            ${createInputCell(rowIndex, 'Temp_Min',  row.Temp_Min,  '°C',  10, 45, 0.1)}
            ${createInputCell(rowIndex, 'Temp_Max',  row.Temp_Max,  '°C',  10, 45, 0.1)}
            
            <!-- SP Hum (%) -->
            ${createInputCell(rowIndex, 'Hum_Min',    row.Hum_Min,    '%', 0, 100, 1)}
            ${createInputCell(rowIndex, 'Hum_Max',    row.Hum_Max,    '%', 0, 100, 1)}
            
            <!-- SP Luz (%) -->
            ${createInputCell(rowIndex, 'Luz_Min', row.Luz_Min, '%', 0, 100, 1)}
            ${createInputCell(rowIndex, 'Luz_Max', row.Luz_Max, '%', 0, 100, 1)}
            
            <!-- Horarios de iluminación: Inicio (hs / m) -->
            ${createInputCell(rowIndex, 'Hora_Desde',      row.Hora_Desde,      'hs', 0, 23, 1)}
            ${createInputCell(rowIndex, 'Minuto_Desde',    row.Minuto_Desde,    'm',  0, 59, 1)}
            
            <!-- Horarios de iluminación: Fin (hs / m) -->
            ${createInputCell(rowIndex, 'Hora_Hasta',     row.Hora_Hasta,     'hs', 0, 23, 1)}
            ${createInputCell(rowIndex, 'Minuto_Hasta',   row.Minuto_Hasta,   'm',  0, 59, 1)}
            
            <!-- Eliminar fila -->
            <td>
                <button type="button" class="btn-delete" data-delete="${rowIndex}" title="Eliminar etapa">✕</button>
            </td>
        </tr>
    `).join('');
}

// Escucha cuando se ingresa un numero en una celda
tableBody.addEventListener('change', (Input_Box) => {
    if (Input_Box.target.tagName !== 'INPUT') {
        return;
    }

    if (validarCampos() == false) {
    return;
    }

    const rowIndex = Number(Input_Box.target.dataset.row);
    const field = Input_Box.target.dataset.field;
    const val = parseFloat(Input_Box.target.value) || 0;
  
    configRows[rowIndex][field] = val;
});

//valida el valor del numero de la celda
function validarCampos() {
    const Lista_De_Campos = tableBody.querySelectorAll('input[type="number"]');

    for (const Campo of Lista_De_Campos) {
        // Si no cumple con algo
        if (Campo.checkValidity() === false) {
            
            const estado = Campo.validity;
            const min = Campo.min;
            const max = Campo.max;

            const fila = Number(Campo.dataset.row);
            const columna = Campo.dataset.field;

            console.log('max tipo:', typeof max, 'Value:', max);
            console.log('fila tipo:', typeof fila, 'Value:', fila);
            console.log('columna tipo:', typeof columna, 'Value:', columna);

            if (estado.badInput) {
                showStatus(`No se permiten caracteres o decimales en la fila '${fila}' columna '${columna}'.`, true);
                return false;
            } 
            if (estado.valueMissing) {
                showStatus("El campo no puede estar vacío.", true);
                return false;
            }
            if (estado.rangeUnderflow) {
                showStatus(`El número debe ser mayor o igual a '${min}'.`, true);
                return false;
            } 
            if (estado.rangeOverflow) {
                showStatus(`El número debe ser menor o igual a '${max}'.`, true);
                return false;
            } 
            if (estado.stepMismatch) {
                showStatus("No se permiten decimales. Ingresa un número entero.", true);
                return false;
            }
        }
    }
return true;
}

//Escucha el boton de borrar fila
tableBody.addEventListener('click', (Input_Box) => {
    const deleteBtn = Input_Box.target.closest('[data-delete]');
    if (deleteBtn) {
        if (configRows.length <= 1) {
            showStatus('Debe existir al menos una etapa en la tabla.', true);
            return;
        }
        const index = Number(deleteBtn.dataset.delete);
        configRows.splice(index, 1);
        renderTable();
    }
});

//escucha el boton de agregar fila
btnAddRow.addEventListener('click', () => {
    const lastRow = configRows[configRows.length - 1];
    const nextStart = lastRow ? lastRow.Dia_Hasta + 1 : 0;

    configRows.push({
        Dia_Desde: configRows[configRows.length - 1].Dia_Hasta + 1,
        Dia_Hasta: configRows[configRows.length - 1].Dia_Hasta + 7,
        Temp_Min: 20,
        Temp_Max: 22,
        Hum_Min: 50,
        Hum_Max: 70,
        Luz_Min: 10,
        Luz_Max: 20,
        Hora_Desde: 5,
        Minuto_Desde: 30,
        Hora_Hasta: 22,
        Minuto_Hasta: 30
    });

    renderTable();
});

//Escucha el boton de restablecer la configuracion
btnReset.addEventListener('click', async () => {
    configRows = await cargarValores ();
    renderTable();
    showStatus('Valores restablecidos a la tabla original.');
});

//Escucha el boton de guardar
btnSave.addEventListener('click', async () => {
  
    if (validarCampos() == false) {
        return;
    }
    if (validarConfiguracion() == false) {
        return;
    }
    await saveConfigToFirebase();
});


// Mostar mensajes por pantalla
function showStatus(text, isError = false) {
    statusMessage.textContent = text;
    statusMessage.style.borderColor = isError ? 'var(--danger)' : 'var(--success)';
    statusMessage.style.color = isError ? 'var(--danger)' : 'var(--success)';
    statusMessage.classList.remove('hidden');

    setTimeout(() => {
        statusMessage.classList.add('hidden');
    }, 3000);
}

//Mandar a la base de datos
async function saveConfigToFirebase() {
    try {
        // Generar objeto a partir de las filas actuales de la tabla
        const payload = {};

        configRows.forEach((row, index) => {
            payload[`${index}`] = row;
        });

        // Referencia al nodo donde se guardará la configuración
        const configRef = ref(db, "Configuracion");

        // Guardar / reemplazar todo el nodo
        await set(configRef, payload);

        console.log('Configuración enviada a Firebase:', payload);
        showStatus('Configuración guardada correctamente en Firebase.');

    } catch (error) {
        console.error('Error al guardar la configuración:', error);
        showStatus('Error al guardar la configuración en Firebase.', true);
    }
}

//valida si las filas estan bien configuradas.
function validarConfiguracion() {
    for (let i = 0; i < configRows.length; i++) {
        // Validaciones de consistencia para cada fila
        const row = configRows[i];
        if (row.Dia_Desde > row.Dia_Hasta) {
            showStatus(`Etapa ${i + 1}: La fecha de inicio debe ser anterior a la fecha de finalización.`, true);
            return false;
        }
        if (row.Temp_Min > row.Temp_Max) {
            showStatus(`Etapa ${i + 1}: La temperatura mínima debe ser menor que la máxima.`, true);
            return false;
        }
        if (row.Hum_Min > row.Hum_Max) {
            showStatus(`Etapa ${i + 1}: La humedad mínima debe ser menor que la máxima.`, true);
            return false;
        }
        if (row.Luz_Min > row.Luz_Max) {
            showStatus(`Etapa ${i + 1}: La luz mínima debe ser menor que la máxima.`, true);
            return false;
        }
        if (row.Hora_Desde > row.Hora_Hasta) {
            showStatus(`Etapa ${i + 1}: La hora de inicio debe ser anterior a la hora de finalización.`, true);
            return false;
        }
        if ((row.Dia_Desde === row.Dia_Hasta)&&(row.Hora_Desde >= row.Hora_Hasta)&&(row.Minuto_Desde > row.Minuto_Hasta)) {
            showStatus(`Etapa ${i + 1}: El minuto de inicio debe ser anterior al minuto de finalización.`, true);
            return false;
        }
        // Validación de solapamiento entre etapas
        if (i < configRows.length - 1 && row.Dia_Hasta >= configRows[i + 1].Dia_Desde ) {
            showStatus(`Se solapan los días de la Etapa ${i + 1} con la Etapa ${i + 2}.`, true);
            return false;
        } 
        if (i < configRows.length - 1 && (row.Dia_Hasta + 1) !== configRows[i + 1].Dia_Desde ) {
            showStatus(`Hay un hueco de días entre la Etapa ${i + 1} y la Etapa ${i + 2}.`, true);
            return false;
        }         
    }
return true;
}

//INICIALIZACIÓN
renderTable();

// Inicializar los íconos SVG generados
lucide.createIcons();

//menu desplegable
const menuLateral = document.getElementById("menu-lateral");
const overlayMenu = document.getElementById("overlay-menu");
const btnMenu = document.getElementById("btn-menu");
const btnCerrarMenu = document.getElementById("btn-cerrar-menu");
const listaPaginas = document.getElementById("lista-paginas");

function abrirMenu(mostrar) {
  menuLateral.classList.toggle("abierto", mostrar);
  overlayMenu.classList.toggle("visible", mostrar);
}

PAGINAS_MENU.forEach((pag) => {
  const link = document.createElement("a");
  link.href = pag.href;
  link.textContent = pag.titulo;
  listaPaginas.appendChild(link);
});

btnMenu.addEventListener("click", () => abrirMenu(true));
btnCerrarMenu.addEventListener("click", () => abrirMenu(false));
overlayMenu.addEventListener("click", () => abrirMenu(false));


