/* =========================================================
   Enjambre de luciérnagas · lógica

   Dónde está cada requisito:
   - +20 objetos animados ......... CANTIDAD = 240 luciérnagas (clase Luciernaga)
   - Arreglos de objetos .......... luciernagas[], objetivos[]
   - Funciones / bucles / if ...... todo el archivo
   - requestAnimationFrame() ...... función animar()
   - Interacción .................. cursor (huyen), clic (se espantan), formar nombre
   - Canvas + HTML ................ canvas de fondo + panel, título y ondas en HTML
   - Control JS + CSS ............. "Energía": velocidad en JS y --energia en CSS
                                    "Color de luz": sprite en JS y --luz en CSS
   - Pausa ........................ botón y tecla Espacio (JS + animation-play-state)
   ========================================================= */

// ---------- Configuración y estado ----------
const canvas = document.getElementById('lienzo');
const ctx = canvas.getContext('2d');
const raiz = document.documentElement;

const CANTIDAD = 240;        // número de luciérnagas
const RADIO_MIEDO = 120;     // distancia a la que huyen del cursor

const estado = {
  pausado: false,
  formando: false,
  energia: 1,
  tono: 78,
  texto: 'MATÍAS',
  mouse: { x: 0, y: 0, activo: false }
};

let ancho = 0;
let alto = 0;
let luciernagas = [];
let sprite = null;           // imagen de brillo pre-dibujada (más rápido que un degradado por partícula)

// ---------- Sprite de brillo ----------
// Se dibuja UNA vez un degradado radial y luego se reutiliza con drawImage.
function crearSprite(tono) {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `hsla(${tono}, 100%, 90%, 1)`);
  grad.addColorStop(0.18, `hsla(${tono}, 100%, 62%, 0.9)`);
  grad.addColorStop(1, `hsla(${tono}, 100%, 50%, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

// ---------- Clase Luciernaga ----------
class Luciernaga {
  constructor() {
    this.x = Math.random() * ancho;
    this.y = Math.random() * alto;
    this.vx = 0;
    this.vy = 0;
    this.angulo = Math.random() * Math.PI * 2;  // dirección en la que "quiere" volar
    this.fase = Math.random() * Math.PI * 2;    // en qué punto de su parpadeo está
    this.ritmo = 0.02 + Math.random() * 0.03;   // cada una parpadea a su propio ritmo
    this.tam = 10 + Math.random() * 14;
    this.objetivo = null;                       // punto de la palabra (si le toca uno)
  }

  actualizar() {
    const e = estado.energia;

    if (estado.formando && this.objetivo) {
      // Modo "formar nombre": se acerca a su punto como un resorte amortiguado
      const dx = this.objetivo.x - this.x;
      const dy = this.objetivo.y - this.y;
      this.vx += dx * 0.004 * e;
      this.vy += dy * 0.004 * e;
      this.vx *= 0.88;
      this.vy *= 0.88;
    } else {
      // Vuelo libre: cambia un poco de rumbo en cada cuadro (paseo aleatorio)
      this.angulo += (Math.random() - 0.5) * 0.3;
      this.vx += Math.cos(this.angulo) * 0.05 * e;
      this.vy += Math.sin(this.angulo) * 0.05 * e;
      this.vx *= 0.96;
      this.vy *= 0.96;
    }

    // Interacción: huyen de la luz del cursor
    if (estado.mouse.activo) {
      const dx = this.x - estado.mouse.x;
      const dy = this.y - estado.mouse.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < RADIO_MIEDO) {
        const fuerza = (RADIO_MIEDO - d) / RADIO_MIEDO * 1.2;
        this.vx += (dx / d) * fuerza;
        this.vy += (dy / d) * fuerza;
      }
    }

    this.x += this.vx;
    this.y += this.vy;

    // Bordes: si salen por un lado, entran por el opuesto
    if (this.x < -20) this.x = ancho + 20;
    else if (this.x > ancho + 20) this.x = -20;
    if (this.y < -20) this.y = alto + 20;
    else if (this.y > alto + 20) this.y = -20;

    this.fase += this.ritmo * e;
  }

  dibujar() {
    // sin() da una onda; al elevarla al cubo el brillo es un destello corto, como una luciérnaga real
    let brillo = (Math.sin(this.fase) + 1) / 2;
    brillo = brillo ** 3;

    // Si forma parte de la palabra, brilla más para que se lea
    if (estado.formando && this.objetivo) {
      brillo = 0.55 + brillo * 0.45;
    }

    const t = this.tam * (0.6 + brillo * 0.7);
    ctx.globalAlpha = 0.12 + brillo * 0.88;
    ctx.drawImage(sprite, this.x - t / 2, this.y - t / 2, t, t);
  }
}

// ---------- Puntos de la palabra ----------
// Se escribe el texto en un canvas invisible, se leen sus píxeles
// y cada píxel "pintado" se convierte en un posible destino.
function calcularObjetivos() {
  const texto = (estado.texto || 'MATÍAS').toUpperCase();
  const off = document.createElement('canvas');
  off.width = ancho;
  off.height = alto;
  const g = off.getContext('2d');

  const tamFuente = Math.min(ancho / (texto.length * 0.72), alto * 0.32);
  g.font = `800 ${tamFuente}px "Syne", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(texto, ancho / 2, alto * 0.46);

  const datos = g.getImageData(0, 0, ancho, alto).data;
  const paso = 4;
  const puntos = [];
  for (let y = 0; y < alto; y += paso) {
    for (let x = 0; x < ancho; x += paso) {
      const alfa = datos[(y * ancho + x) * 4 + 3];
      if (alfa > 128) puntos.push({ x, y });
    }
  }

  // Se reparten los puntos de forma pareja entre las luciérnagas
  luciernagas.forEach((l, i) => {
    if (puntos.length === 0) {
      l.objetivo = null;
    } else {
      const idx = Math.floor(i * puntos.length / luciernagas.length);
      l.objetivo = puntos[idx];
    }
  });
}

// ---------- Tamaño del lienzo ----------
function ajustarTamano() {
  const dpr = window.devicePixelRatio || 1;
  ancho = window.innerWidth;
  alto = window.innerHeight;
  canvas.width = ancho * dpr;
  canvas.height = alto * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (luciernagas.length) calcularObjetivos();
}

// ---------- Pasto (SVG generado con un bucle) ----------
function crearPasto() {
  const svg = document.getElementById('pasto');
  const NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < 70; i++) {
    const x = (i / 70) * 1200 + Math.random() * 10;
    const h = 60 + Math.random() * 100;
    const w = 8 + Math.random() * 10;
    const curva = (Math.random() - 0.5) * 40;
    const hoja = document.createElementNS(NS, 'path');
    hoja.setAttribute('d', `M${x} 160 Q${x + curva} ${160 - h * 0.6} ${x + curva * 1.4} ${160 - h} L${x + w} 160 Z`);
    hoja.setAttribute('class', 'hoja');
    hoja.style.animationDelay = `${-Math.random() * 4}s`;  // para que no se muevan todas igual
    svg.appendChild(hoja);
  }
}

// ---------- Bucle principal ----------
function animar() {
  ctx.clearRect(0, 0, ancho, alto);
  ctx.globalCompositeOperation = 'lighter';   // los brillos se suman, como luz real

  for (const l of luciernagas) {
    if (!estado.pausado) l.actualizar();
    l.dibujar();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  requestAnimationFrame(animar);
}

// ---------- Acciones de los controles ----------
function alternarPausa() {
  estado.pausado = !estado.pausado;
  document.body.classList.toggle('pausado', estado.pausado);   // CSS congela luna y pasto
  const b = document.getElementById('btnPausa');
  b.textContent = estado.pausado ? 'Reanudar' : 'Pausar';
  b.classList.toggle('activo', estado.pausado);
}

function alternarFormar() {
  estado.formando = !estado.formando;
  if (estado.formando) {
    estado.texto = document.getElementById('nombre').value.trim() || 'MATÍAS';
    calcularObjetivos();
  }
  document.body.classList.toggle('formando', estado.formando);  // CSS mueve el título
  document.getElementById('btnFormar').textContent = estado.formando ? 'Dispersar' : 'Formar nombre';
}

function espantar(x, y) {
  // Impulso hacia afuera a las luciérnagas cercanas al clic
  for (const l of luciernagas) {
    const dx = l.x - x;
    const dy = l.y - y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < 220) {
      const fuerza = (220 - d) / 220 * 14;
      l.vx += (dx / d) * fuerza;
      l.vy += (dy / d) * fuerza;
    }
  }
  // Onda en HTML (animación CSS "expandir"); se borra al terminar
  const onda = document.createElement('div');
  onda.className = 'onda';
  onda.style.left = x + 'px';
  onda.style.top = y + 'px';
  document.body.appendChild(onda);
  onda.addEventListener('animationend', () => onda.remove());
}

// ---------- Eventos ----------
canvas.addEventListener('pointermove', (e) => {
  estado.mouse.x = e.clientX;
  estado.mouse.y = e.clientY;
  estado.mouse.activo = true;
});
canvas.addEventListener('pointerleave', () => { estado.mouse.activo = false; });
canvas.addEventListener('pointerdown', (e) => espantar(e.clientX, e.clientY));

document.getElementById('btnPausa').addEventListener('click', alternarPausa);
document.getElementById('btnFormar').addEventListener('click', alternarFormar);

document.getElementById('nombre').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    estado.texto = e.target.value.trim() || 'MATÍAS';
    if (estado.formando) calcularObjetivos();
    else alternarFormar();
  }
});

// Energía: un solo control cambia JS (velocidad) y CSS (--energia)
document.getElementById('energia').addEventListener('input', (e) => {
  estado.energia = parseFloat(e.target.value);
  raiz.style.setProperty('--energia', estado.energia);
  document.getElementById('valEnergia').textContent = estado.energia.toFixed(1);
});

// Color: cambia el sprite del canvas (JS) y el acento de la interfaz (CSS)
document.getElementById('tono').addEventListener('input', (e) => {
  estado.tono = parseInt(e.target.value, 10);
  sprite = crearSprite(estado.tono);
  raiz.style.setProperty('--luz', `hsl(${estado.tono}, 100%, 62%)`);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
    e.preventDefault();
    alternarPausa();
  }
});

window.addEventListener('resize', ajustarTamano);

// ---------- Inicio ----------
function iniciar() {
  ajustarTamano();
  sprite = crearSprite(estado.tono);
  for (let i = 0; i < CANTIDAD; i++) {
    luciernagas.push(new Luciernaga());
  }
  crearPasto();
  requestAnimationFrame(animar);
}

// Espera a que cargue la fuente para que la palabra se dibuje con ella
document.fonts.ready.then(iniciar);
