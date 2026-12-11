import { ref, onValue, get, set } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { db } from "../firebase-config.js";


const PAGINAS_MENU = [
  { titulo: "Inicio", href: "../PagInicio/indexInicio.html" },
  { titulo: "Configuración", href: "../configGalpon/index.html"},
  { titulo: "Actuadores", href: "../Actuadores/Actuadores.html" },
  { titulo: "Logout", href: "../index.html" }
];


const controlRef = ref(db, "/Control/Inicio_Crianza");
const btn = document.getElementById("btn-control");

let activo = false;

// Escucha cambios en RTDB y actualiza texto y color del botón
onValue(controlRef, (snap) => {
  activo = Boolean(snap.val());
  btn.textContent = activo ? "Detener Control" : "Iniciar Control";
  btn.classList.toggle("detener", activo);
  btn.classList.toggle("iniciar", !activo);
});

// Al hacer clic, invierte el estado y lo guarda en RTDB
btn.addEventListener("click", () => {
  set(controlRef, !activo);
});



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


// ====================================================================================
// Lectura en tiempo real de los promedios guardados en /EstadoGalpon.
const estadoGalponRef = ref(db, "/EstadoGalpon");

onValue(estadoGalponRef, (snapshot) => {
  const data = snapshot.val();

  renderizarPromedios(data);
}, (error) => {
  console.error("Error leyendo /EstadoGalpon en Realtime Database:", error);
});

function renderizarPromedios(promedios) {
  const horaActual = actualizarReloj();
  document.getElementById("tabla-hora").textContent = horaActual;

  const valores = [
    ["prom-temp", promedios?.Temperatura, (valor) => `${valor.toFixed(1)} °C`],
    ["prom-hum", promedios?.Humedad, (valor) => `${valor.toFixed(0)} %`],
    ["prom-luz", promedios?.Luz, (valor) => `${valor.toFixed(0)} %`]
  ];

  valores.forEach(([id, valor, formato]) => {
    const numero = Number(valor);
    document.getElementById(id).textContent =
      valor !== null && valor !== "" && Number.isFinite(numero)
        ? formato(numero)
        : "--";
  });
}
// ====================================================================================


// ====================================================================================
// Lee el índice de etapa en tiempo real y consulta su configuración solo al cambiar.
const etapaActualRef = ref(db, "/Control/Etapa_Actual");
let ultimoIndiceEtapa = null;
let solicitudEtapa = 0;

onValue(etapaActualRef, async (snapshot) => {
  
  const indice = Number(snapshot.val()); //n° de etapa (1+ que la real)

  try {
    const configSnapshot = await get(ref(db, "/Configuracion"));
    const configuraciones = configSnapshot.val();
    const etapa = configuraciones?.[indice - 1];

    renderizarEtapa(indice, etapa);

  } catch (error) {
    console.error("Error leyendo /Configuracion en Realtime Database:", error);
  }
}, (error) => {
  console.error("Error leyendo /Control/Etapa_Actual en Realtime Database:", error);
});



// ==========================================
// 2. FUNCIONES DE RENDERIZADO (DOM)
// ==========================================
// Panel de Etapa Actual
function renderizarEtapa(indice, etapa) {
    
    const mostrarRango = (minimo, maximo) => {
      const formatear = (valor) => (
        valor !== null && valor !== "" && Number.isFinite(Number(valor))
          ? Number(valor)
          : "--"
      );
      return `${formatear(minimo)} - ${formatear(maximo)}`;
    };

    document.getElementById("etapa-nombre").textContent = `Etapa ${indice}`;
    document.getElementById("etapa-dia").textContent = mostrarRango(etapa.Dia_Desde, etapa.Dia_Hasta);
    document.getElementById("etapa-temp").textContent = mostrarRango(etapa.Temp_Min, etapa.Temp_Max);
    document.getElementById("etapa-hum").textContent = mostrarRango(etapa.Hum_Min, etapa.Hum_Max);
    document.getElementById("etapa-luz").textContent = mostrarRango(etapa.Luz_Min, etapa.Luz_Max);
}


// ==========================================
// 3. OBTENCIÓN DE DATOS Y RELOJ
// ==========================================
function actualizarReloj() {
    const ahora = new Date().toLocaleTimeString("es-AR");
    document.getElementById("reloj-actual").textContent = ahora;
    return ahora;
}



// ==========================================
// 4. INICIALIZACIÓN
// ==========================================
function iniciarApp() {
    // Actualiza el reloj cada 1 segundo
    setInterval(actualizarReloj, 1000);
}

document.addEventListener("DOMContentLoaded", iniciarApp);


  // Inicializar los íconos SVG generados
  lucide.createIcons();
// ==========================================
// 5. MENÚ LATERAL
// ==========================================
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