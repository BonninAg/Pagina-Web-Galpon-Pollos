import { ref, onValue, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { db } from "../firebase-config.js";



// Vértices interiores del piso del galpón en porcentaje (%)
const ESQUINAS = {
  supIzq: { x: 33, y: 25 }, // Fondo izquierda (silos)
  supDer: { x: 88, y: 52 }, // Fondo derecha
  infIzq: { x: 13, y: 44 }, // Frente izquierda
  infDer: { x: 66, y: 79 }  // Frente derecha (extractores)
};

/**
 * Calcula la coordenada (x, y) en perspectiva isométrica mediante interpolación bilineal.
 * u: progreso a lo largo del galpón (0.0 a 1.0)
 * v: progreso a lo ancho del galpón (0.0 a 1.0)
 */
function calcularPosicionIsometrica(u, v) {
  // Interpolación en borde superior e inferior
  const topX = ESQUINAS.supIzq.x + u * (ESQUINAS.supDer.x - ESQUINAS.supIzq.x);
  const topY = ESQUINAS.supIzq.y + u * (ESQUINAS.supDer.y - ESQUINAS.supIzq.y);

  const botX = ESQUINAS.infIzq.x + u * (ESQUINAS.infDer.x - ESQUINAS.infIzq.x);
  const botY = ESQUINAS.infIzq.y + u * (ESQUINAS.infDer.y - ESQUINAS.infIzq.y);

  // Interpolación final entre ambos bordes
  const x = topX + v * (botX - topX);
  const y = topY + v * (botY - topY);

  return { x, y };
}

/**
 * Renderiza los nodos sobre el plano del galpón.
 * @param {Array<Object>} nodosArray - Vector de objetos obtenido de RTDB /nodos
 * @param {number} filas - Cantidad de líneas de sensores a lo ancho
 * @param {number} sensoresPorFila - Cantidad de sensores a lo largo de cada línea
 * @param {HTMLElement} contenedor - Elemento #capa-nodos
 */
export function renderizarNodosEnGalpon(nodosArray, filas, sensoresPorFila, contenedor) {
  contenedor.innerHTML = '';
  const totalSlots = filas * sensoresPorFila;

  for (let i = 0; i < totalSlots; i++) {
    const filaActual = Math.floor(i / sensoresPorFila);
    const colActual = i % sensoresPorFila;

    // Margen interno (0.12 a 0.88) para que los sensores no queden pegados a las paredes/cortinas
    const v = filas === 1 ? 0.5 : 0.15 + (filaActual / (filas - 1)) * 0.70;
    const u = sensoresPorFila === 1 ? 0.5 : 0.10 + (colActual / (sensoresPorFila - 1)) * 0.80;

    const { x, y } = calcularPosicionIsometrica(u, v);
    const nodoData = nodosArray[i] || null;

    const pin = document.createElement('div');
    pin.className = `nodo-pin ${nodoData ? '' : 'offline'}`;
    pin.style.left = `${x}%`;
    pin.style.top = `${y}%`;

    // Ajustar nombres de propiedades según la estructura exacta de tu RTDB
    const temp = nodoData?.Temp ?? '--';
    const hum = nodoData?.Hum ?? '--';
    const luz = nodoData?.Luz ?? '--';
    const nombre = nodoData?.Nodo_id || `Nodo ${i + 1}`;

    pin.innerHTML = `
      <div class="nodo-punto"></div>
      <div class="nodo-tarjeta">
        <span class="nodo-titulo">${nombre} (F${filaActual + 1}-S${colActual + 1})</span>
        <div>🌡️ ${temp} °C &nbsp;|&nbsp; 💧 ${hum} %</div>
        <div>☀️ Luz: ${luz}</div>
      </div>
    `;

    contenedor.appendChild(pin);
  }
}

const capaNodos = document.getElementById('capa-nodos');
const inputFilas = document.getElementById('input-filas');
const inputCols = document.getElementById('input-cols');

let ultimoVectorNodos = [];

function actualizarVista() {
  const filas = parseInt(inputFilas.value, 10) || 1;
  const cols = parseInt(inputCols.value, 10) || 1;
  renderizarNodosEnGalpon(ultimoVectorNodos, filas, cols, capaNodos);
}

// Escuchar cambios en tiempo real de la carpeta /nodos
const nodosRef = ref(db, 'Nodos');
onValue(nodosRef, (snapshot) => {
  const data = snapshot.val();
  // Si RTDB devuelve un objeto con claves en lugar de array puro, Object.values lo normaliza a vector
  ultimoVectorNodos = Array.isArray(data) ? data : (data ? Object.values(data) : []);
  actualizarVista();
});

// Recalcular posiciones si el usuario cambia la cantidad de filas o sensores
inputFilas.addEventListener('input', actualizarVista);
inputCols.addEventListener('input', actualizarVista);

document.querySelectorAll('.btn-step').forEach((boton) => {
    boton.addEventListener('click', () => {
        const input = document.getElementById(boton.dataset.target);
        const step = Number(boton.dataset.step);

        if (step > 0) {
            input.stepUp();
        } else {
            input.stepDown();
        }

        // Dispara el evento 'input' para que se ejecute actualizarVista()
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
});

// ==========================================
// 1. CONFIGURACIÓN Y ESTADO INICIAL
// ==========================================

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

const configEtapa = {
    nombre: "Crecimiento (Semana 3)",
    dia: 18,
    tempObjetivo: 24.5,
    humObjetivo: 60,
    luzObjetivo: 20
};

// Coordenadas (x, y) en porcentaje (%) respecto a la imagen del galpón
let nodos = [
    { id: 1, nombre: "Nodo Norte", x: 25, y: 35, temp: 24.2, hum: 58, luz: 21, icono: "https://placehold.co/32x32/2563eb/ffffff?text=N1" },
    { id: 2, nombre: "Nodo Centro", x: 50, y: 55, temp: 24.8, hum: 61, luz: 19, icono: "https://placehold.co/32x32/2563eb/ffffff?text=N2" },
    { id: 3, nombre: "Nodo Sur", x: 78, y: 40, temp: 24.5, hum: 60, luz: 20, icono: "https://placehold.co/32x32/2563eb/ffffff?text=N3" }
];

// ==========================================
// 2. FUNCIONES DE RENDERIZADO (DOM)
// ==========================================
//Panel de Etapa Actual
function renderizarEtapa() {
    document.getElementById("etapa-nombre").textContent = configEtapa.nombre;
    document.getElementById("etapa-dia").textContent = configEtapa.dia;
    document.getElementById("etapa-temp").textContent = configEtapa.tempObjetivo;
    document.getElementById("etapa-hum").textContent = configEtapa.humObjetivo;
    document.getElementById("etapa-luz").textContent = configEtapa.luzObjetivo;
}

function renderizarNodos() {
    const contenedor = document.getElementById("mapa-galpon");
    
    // Limpiar nodos previos antes de redibujar
    document.querySelectorAll(".nodo-card").forEach(el => el.remove());

    nodos.forEach(nodo => {
        const div = document.createElement("div");
        div.className = "nodo-card";
        div.style.left = `${nodo.x}%`;
        div.style.top = `${nodo.y}%`;

        div.innerHTML = `
            <img src="${nodo.icono}" alt="${nodo.nombre}">
            <span class="nodo-titulo">${nodo.nombre}</span>
            <div>🌡️ ${nodo.temp.toFixed(1)} °C</div>
            <div>💧 ${nodo.hum.toFixed(0)} %</div>
            <div>☀️ ${nodo.luz.toFixed(0)} lx</div>
        `;
        contenedor.appendChild(div);
    });
}

function renderizarPromedios(horaStr) {
    const total = nodos.length;
    if (total === 0) return;

    const suma = nodos.reduce((acc, n) => ({
        temp: acc.temp + n.temp,
        hum: acc.hum + n.hum,
        luz: acc.luz + n.luz
    }), { temp: 0, hum: 0, luz: 0 });

    document.getElementById("tabla-hora").textContent = horaStr;
    document.getElementById("prom-temp").textContent = `${(suma.temp / total).toFixed(1)} °C`;
    document.getElementById("prom-hum").textContent = `${(suma.hum / total).toFixed(1)} %`;
    document.getElementById("prom-luz").textContent = `${(suma.luz / total).toFixed(0)} lx`;
}

// ==========================================
// 3. OBTENCIÓN DE DATOS Y RELOJ
// ==========================================
function actualizarReloj() {
    const ahora = new Date().toLocaleTimeString("es-AR");
    document.getElementById("reloj-actual").textContent = ahora;
    return ahora;
}

// Reemplaza el interior de esta función con tu fetch() a Firebase o tu API
async function obtenerDatosEnTiempoReal() {
    // Simulación de variación de sensores en tiempo real
    nodos = nodos.map(nodo => ({
        ...nodo,
        temp: +(nodo.temp + (Math.random() - 0.5) * 0.4).toFixed(1),
        hum: Math.min(100, Math.max(0, +(nodo.hum + (Math.random() - 0.5) * 2).toFixed(0))),
        luz: Math.max(0, +(nodo.luz + (Math.random() - 0.5) * 2).toFixed(0))
    }));

    const horaActual = actualizarReloj();
    //renderizarNodos();
    renderizarPromedios(horaActual);
}

// ==========================================
// 4. INICIALIZACIÓN
// ==========================================
function iniciarApp() {
    renderizarEtapa();
    obtenerDatosEnTiempoReal();

    // Actualiza el reloj cada 1 segundo
    setInterval(actualizarReloj, 1000);
    
    // Consulta nuevos datos de los sensores cada 3 segundos
    setInterval(obtenerDatosEnTiempoReal, 3000);
}

document.addEventListener("DOMContentLoaded", iniciarApp);