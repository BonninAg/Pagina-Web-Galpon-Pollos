import { ref, onValue, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { db } from "../firebase-config.js";



const PAGINAS_MENU = [
  { titulo: "Inicio", href: "../PagInicio/indexInicio.html" },
  { titulo: "Configuración", href: "../configGalpon/index.html"},
  { titulo: "Actuadores", href: "../Actuadores/Actuadores.html" },
  { titulo: "Logout", href: "../index.html" }
];

// 2. Configuración modular de paneles e íconos (Fácil de escalar)
const CONFIG_GRUPOS = [
  {
    titulo: "Ventilación",
    tipo: "ventilador",
    icono: "fan",
    filtro: (item) => item.nombre.startsWith("Vent")
  },
  {
    titulo: "Climatización y Entradas",
    tipo: "clima",
    icono: "thermometer",
    filtro: (item) => ["CLF", "ENF", "Inlet 1"].includes(item.nombre),
    iconoEspecifico: {
      "CLF": "flame",
      "ENF": "snowflake",
      "Inlet 1": "door-open"
    }
  },
  {
    titulo: "Iluminación",
    tipo: "luz",
    icono: "lightbulb",
    filtro: (item) => item.nombre === "Luz"
  },
  {
    titulo: "Indicadores LED",
    tipo: "led",
    icono: "circle-dot",
    filtro: (item) => item.nombre.startsWith("LED_")
  }
];

const contenedorPaneles = document.getElementById("contenedor-paneles");
const badgeConexion = document.getElementById("estado-conexion");

// 3. Función para renderizar el vector recibido desde Firebase
function renderizarActuadores(listaActuadores) {
  // Filtrar posibles elementos nulos si Firebase devuelve un array con índices vacíos
  const actuadoresValidos = listaActuadores.filter(Boolean);
  contenedorPaneles.innerHTML = "";

  CONFIG_GRUPOS.forEach((grupo) => {
    const itemsDelGrupo = actuadoresValidos.filter(grupo.filtro);
    if (itemsDelGrupo.length === 0) return;

    const panel = document.createElement("section");
    panel.className = "panel";
    panel.innerHTML = `<h2>${grupo.titulo}</h2>`;

    const grid = document.createElement("div");
    grid.className = "grid-actuadores";

    itemsDelGrupo.forEach((act) => {
      const estaEncendido = act.estado_actual === true;
      const hayCambioPendiente = act.estado_actual !== act.estado_solicitado;
      const nombreIcono = grupo.iconoEspecifico?.[act.nombre] || grupo.icono;

      const card = document.createElement("div");
      card.className = `actuador-card ${estaEncendido ? "encendido" : "apagado"}`;
      card.dataset.tipo = grupo.tipo;
      card.dataset.nombre = act.nombre;

      card.innerHTML = `
        <div class="icono-wrapper">
          <i data-lucide="${nombreIcono}" width="36" height="36"></i>
        </div>
        <div class="actuador-nombre">${act.nombre.replace("_", " ")}</div>
        <div class="actuador-estado">${estaEncendido ? "ENCENDIDO" : "APAGADO"}</div>
        ${hayCambioPendiente 
          ? `<div class="estado-solicitado">Solicitado: ${act.estado_solicitado ? "ON" : "OFF"}</div>` 
          : ""}
      `;

      grid.appendChild(card);
    });

    panel.appendChild(grid);
    contenedorPaneles.appendChild(panel);
  });

  // Inicializar los íconos SVG generados
  lucide.createIcons();
}

// 4. Suscripción en tiempo real a /actuadores
const actuadoresRef = ref(db, "/actuadores");

onValue(actuadoresRef, (snapshot) => {
  badgeConexion.textContent = "En línea";
  badgeConexion.className = "badge conectado";

  const data = snapshot.val();
  if (Array.isArray(data)) {
    renderizarActuadores(data);
  } else if (data && typeof data === "object") {
    // Por si Firebase convierte el array en objeto con claves numéricas
    renderizarActuadores(Object.values(data));
  }
}, (error) => {
  console.error("Error leyendo Realtime Database:", error);
  badgeConexion.textContent = "Error de conexión";
  badgeConexion.className = "badge desconectado";
});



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