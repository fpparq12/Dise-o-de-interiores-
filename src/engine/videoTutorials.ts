import { ToolId, ViewMode } from '../types/cad';

export interface TutorialChapter {
  timeSec: number;
  title: string;
  subtitle: string;
  voiceScript: string;
}

export interface TutorialLesson {
  id: string;
  number: string;
  title: string;
  category: 'Fundamentos' | 'Modelado' | 'Aberturas' | 'Niveles y Vista' | 'Presentación';
  durationSec: number;
  summary: string;
  shortcuts: { keys: string; action: string }[];
  practiceAction?: {
    label: string;
    tool?: ToolId;
    viewMode?: ViewMode;
  };
  chapters: TutorialChapter[];
}

export const TUTORIAL_LESSONS: TutorialLesson[] = [
  {
    id: 'basics_navigation',
    number: '01',
    title: 'Primeros pasos y Navegación 2D / 3D',
    category: 'Fundamentos',
    durationSec: 26,
    summary:
      'Conoce la interfaz de FRANKSKETCH STUDIO 3D, cómo orbitar, encuadrar, cambiar entre vista 2D y 3D y usar las vistas estándar.',
    shortcuts: [
      { keys: 'Clic Der. / O', action: 'Orbitar cámara 3D' },
      { keys: 'Shift + Clic Der.', action: 'Mover encuadre (Pan)' },
      { keys: 'Rueda del Mouse', action: 'Zoom al cursor' },
      { keys: 'Espacio', action: 'Volver a Seleccionar' },
    ],
    practiceAction: {
      label: 'Probar modo 3D',
      tool: 'orbit',
      viewMode: '3d',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Conoce el espacio de trabajo',
        subtitle:
          'En la parte superior tienes archivos, vistas rápidas y Render; a la izquierda las herramientas y a la derecha las propiedades.',
        voiceScript:
          'Bienvenido a Franksketch Studio 3D. Arriba encuentras las vistas y el estudio de render; a la izquierda las herramientas de dibujo y a la derecha el inspector de entidad.',
      },
      {
        timeSec: 7,
        title: 'Orbitar, desplazar y hacer zoom',
        subtitle:
          'Mantén el botón derecho para orbitar en 3D, usa la rueda para acercarte y Shift más clic derecho para encuadrar.',
        voiceScript:
          'Para moverte alrededor del proyecto, arrastra con el botón derecho para orbitar, gira la rueda para acercar y combina Shift más clic derecho para desplazar.',
      },
      {
        timeSec: 16,
        title: 'Cambiar entre Planta 2D y Vista 3D',
        subtitle:
          'En la barra inferior derecha puedes alternar al instante entre plano técnico 2D y maqueta 3D con un solo clic.',
        voiceScript:
          'En la esquina inferior derecha alternas al instante entre vista en planta 2D ortogonal y perspectiva 3D.',
      },
    ],
  },
  {
    id: 'walls_dimensions',
    number: '02',
    title: 'Muros, Cuartos y Edición de Espesores',
    category: 'Modelado',
    durationSec: 30,
    summary:
      'Aprende a trazar muros con precisión usando la barra de medidas y a editar largo, ancho y espesor desde Información de la Entidad.',
    shortcuts: [
      { keys: 'W', action: 'Herramienta Muro' },
      { keys: 'K', action: 'Trazar Cuarto completo' },
      { keys: 'Flechas / X Y Z', action: 'Bloquear eje de dibujo' },
      { keys: 'Enter (VCB)', action: 'Ingresar medida exacta' },
    ],
    practiceAction: {
      label: 'Practicar con Muro (W)',
      tool: 'wall',
      viewMode: '3d',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Activar Muro y elegir punto de inicio',
        subtitle:
          'Pulsa W o haz clic en Muro en la paleta izquierda. El motor de inferencia se imanta a la cuadrícula y esquinas.',
        voiceScript:
          'Activa la herramienta Muro con la tecla W. El motor de inferencia detecta automáticamente esquinas, puntos medios y ejes.',
      },
      {
        timeSec: 10,
        title: 'Ingresar longitud exacta en metros',
        subtitle:
          'Mueve el cursor en la dirección deseada, escribe por ejemplo 4.50 en el teclado y pulsa Enter para fijar el muro exacto.',
        voiceScript:
          'Apunta en la dirección deseada, escribe la longitud exacta en metros como cuatro punto cincuenta y presiona Enter.',
      },
      {
        timeSec: 20,
        title: 'Editar largo, ancho y espesor del muro',
        subtitle:
          'Selecciona cualquier muro y ajusta Largo, Espesor y Altura directamente en Información de la Entidad en el panel derecho.',
        voiceScript:
          'Al seleccionar un muro, puedes ver y editar con precisión su largo, espesor y altura desde el panel derecho.',
      },
    ],
  },
  {
    id: 'doors_windows',
    number: '03',
    title: 'Insertar Puertas y Ventanas en Muros',
    category: 'Aberturas',
    durationSec: 28,
    summary:
      'Coloca puertas y ventanas del catálogo directamente dentro de los muros con perforación automática, alineación y ajuste de medidas.',
    shortcuts: [
      { keys: 'Clic en Catálogo', action: 'Elegir puerta o ventana' },
      { keys: 'R', action: 'Rotar 90° antes de colocar' },
      { keys: 'Clic en Muro', action: 'Insertar y perforar muro' },
      { keys: 'Esc', action: 'Finalizar inserción' },
    ],
    practiceAction: {
      label: 'Abrir Catálogo de Puertas',
      tool: 'select',
      viewMode: '3d',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Elegir una puerta o ventana del catálogo',
        subtitle:
          'Abre el Catálogo de Componentes a la izquierda, entra en Puertas o Ventanas y selecciona el modelo deseado.',
        voiceScript:
          'En el catálogo izquierdo abre la categoría Puertas o Ventanas y haz clic en el diseño que necesites.',
      },
      {
        timeSec: 9,
        title: 'Alineación automática dentro del muro',
        subtitle:
          'Al acercar el cursor a un muro, la puerta o ventana se orienta sola con el muro y muestra su silueta antes del clic.',
        voiceScript:
          'Al acercar el puntero a un muro, la puerta o ventana se alinea automáticamente con el eje y espesor de la pared.',
      },
      {
        timeSec: 18,
        title: 'Vano automático y edición de ancho',
        subtitle:
          'Haz clic para insertarla: el muro se perfora automáticamente y puedes ajustar su ancho o altura desde el Inspector.',
        voiceScript:
          'Con un clic se inserta dentro del muro creando el vano real. Luego puedes ajustar sus medidas desde las propiedades.',
      },
    ],
  },
  {
    id: 'pushpull_materials',
    number: '04',
    title: 'Empujar/Tirar, Materiales PBR y Catálogo 3D',
    category: 'Modelado',
    durationSec: 28,
    summary:
      'Extruir formas 2D a 3D, aplicar materiales fotorrealistas y ambientar tus escenas con muebles, personas y árboles 3D.',
    shortcuts: [
      { keys: 'P', action: 'Empujar / Tirar volumen' },
      { keys: 'B', action: 'Cubo de Pintura (Materiales)' },
      { keys: 'M / Q / S', action: 'Mover / Rotar / Escalar' },
      { keys: 'Del / Supr', action: 'Eliminar selección' },
    ],
    practiceAction: {
      label: 'Probar Empujar/Tirar (P)',
      tool: 'pushpull',
      viewMode: '3d',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Levantar volúmenes con Empujar / Tirar',
        subtitle:
          'Dibuja un rectángulo o círculo, activa P (Empujar/Tirar) y arrastra su cara superior hacia arriba para dar altura.',
        voiceScript:
          'Dibuja una base rectangular, activa Empujar y Tirar con la tecla P y arrastra hacia arriba para darle volumen tridimensional.',
      },
      {
        timeSec: 10,
        title: 'Aplicar materiales realistas PBR',
        subtitle:
          'Selecciona maderas, concreto, ladrillo, vidrio o césped en el panel y haz clic sobre cualquier volumen con el Cubo de Pintura.',
        voiceScript:
          'Elige un material PBR en el catálogo como madera o ladrillo y aplícalo directamente sobre muros, losas o muebles.',
      },
      {
        timeSec: 19,
        title: 'Ambientar con personas y vegetación 3D',
        subtitle:
          'Inserta personas de escala humana, árboles y arbustos para dar proporción real y vida a tus renders arquitectónicos.',
        voiceScript:
          'Agrega personas paradas o caminando junto con árboles y arbustos para lograr escala real y un entorno vivo.',
      },
    ],
  },
  {
    id: 'floor_levels',
    number: '05',
    title: 'Niveles de Piso (Nivel 1, Nivel 2 y más plantas)',
    category: 'Niveles y Vista',
    durationSec: 28,
    summary:
      'Organiza proyectos de varios pisos usando el gestor de Niveles de piso, agrega nuevas plantas y filtra qué niveles se muestran.',
    shortcuts: [
      { keys: 'Botón Niveles', action: 'Abrir selector de plantas' },
      { keys: '+ Agregar nivel', action: 'Crear Nivel 3, Nivel 4...' },
      { keys: 'Hasta nivel', action: 'Ver planta baja e inferior' },
      { keys: 'Solo activo', action: 'Aislar piso seleccionado' },
    ],
    practiceAction: {
      label: 'Ir al visor de Niveles',
      tool: 'wall',
      viewMode: '3d',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Control de Niveles junto a 2D / 3D',
        subtitle:
          'En la barra inferior derecha abre el botón Niveles para alternar entre Nivel 1 (+0.00 m) y Nivel 2 (+3.00 m).',
        voiceScript:
          'Junto al botón de 2D y 3D encontrarás el selector de Niveles para cambiar entre Nivel 1, Nivel 2 y los demás pisos.',
      },
      {
        timeSec: 9,
        title: 'Agregar niveles y ajustar altura',
        subtitle:
          'Pulsa + Agregar nivel para crear Nivel 3 o Nivel 4. Al cambiar la altura de un piso, las plantas superiores se recalculan solas.',
        voiceScript:
          'Con Agregar nivel puedes crear Nivel 3, Nivel 4 y editar la altura de cada entrepiso de forma automática.',
      },
      {
        timeSec: 19,
        title: 'Filtrar visibilidad por planta',
        subtitle:
          'Usa Hasta nivel, Solo activo o Todos para trabajar cómodamente en el plano de un piso sin que los superiores estorben.',
        voiceScript:
          'Cambia el filtro entre Hasta nivel, Solo activo o Todos para dibujar en un piso específico sin obstáculos visuales.',
      },
    ],
  },
  {
    id: 'walk_mode',
    number: '06',
    title: 'Modo Caminar en Primera Persona',
    category: 'Niveles y Vista',
    durationSec: 24,
    summary:
      'Recorre tu diseño por dentro a altura de ojos usando el botón Caminar, con movimiento suave por teclado o controles táctiles.',
    shortcuts: [
      { keys: 'Botón Caminar', action: 'Entrar a primera persona' },
      { keys: 'W A S D / Flechas', action: 'Caminar adelante / lados' },
      { keys: 'Shift', action: 'Caminar más rápido' },
      { keys: 'Q / E · Esc', action: 'Subir/bajar ojos · Salir' },
    ],
    practiceAction: {
      label: 'Activar Modo Caminar ahora',
      viewMode: 'walk',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Activar Caminar en el selector inferior',
        subtitle:
          'Haz clic en Caminar junto a 2D y 3D. La cámara baja automáticamente a altura humana (1.68 m) sobre el piso activo.',
        voiceScript:
          'Presiona el botón Caminar junto a 3D para situar la cámara a la altura de una persona dentro del proyecto.',
      },
      {
        timeSec: 8,
        title: 'Mirar alrededor y desplazarse',
        subtitle:
          'Arrastra con el mouse para girar la vista y muévete con W A S D, flechas o los botones direccionales en pantalla.',
        voiceScript:
          'Arrastra el mouse para mirar hacia cualquier dirección y camina usando W A S D, las flechas o el control en pantalla.',
      },
      {
        timeSec: 16,
        title: 'Subir losas y ajustar altura',
        subtitle:
          'Al caminar sobre plataformas o losas el visor ajusta tu nivel automáticamente; usa Q/E para cambiar altura y Esc para salir.',
        voiceScript:
          'Al pasar por plataformas el visor se adapta al suelo. Usa Q y E para elevar la vista y Escape para volver a 3D.',
      },
    ],
  },
  {
    id: 'renders_pdf',
    number: '07',
    title: 'Renders 4K, Panorama 360° y Planos en PDF',
    category: 'Presentación',
    durationSec: 30,
    summary:
      'Genera imágenes fotorrealistas hasta 4K, panoramas 360°, recorridos virtuales e imprime planos arquitectónicos acotados en PDF.',
    shortcuts: [
      { keys: 'Render', action: 'Día, Ocaso, Estudio o Noche' },
      { keys: 'Galería', action: 'Ver, explorar 360° y descargar' },
      { keys: 'Plano PDF', action: 'Generar plano a escala 1:50–1:200' },
      { keys: 'Sección', action: 'Corte arquitectónico en vivo' },
    ],
    practiceAction: {
      label: 'Volver al proyecto para Renderizar',
      tool: 'select',
      viewMode: '3d',
    },
    chapters: [
      {
        timeSec: 0,
        title: 'Render fotorrealista e iluminación',
        subtitle:
          'Abre el menú Render arriba, elige iluminación (Día, Ocaso, Estudio o Noche) y resolución hasta 4K UHD.',
        voiceScript:
          'En el botón Render selecciona la atmósfera deseada entre Día, Ocaso, Estudio o Noche y elige resolución hasta 4K.',
      },
      {
        timeSec: 10,
        title: 'Panorama 360° y Galería de resultados',
        subtitle:
          'Crea vistas esféricas 360° o recorridos de video y revísalos al instante dentro de la Galería para descargarlos en PNG.',
        voiceScript:
          'También puedes generar panoramas 360 grados interactivos y recorridos virtuales que quedan guardados en tu Galería.',
      },
      {
        timeSec: 20,
        title: 'Planos arquitectónicos y Detalles 1:20 en PDF',
        subtitle:
          'Usa Plano PDF para generar láminas acotadas con cajetín en A3/A4 o Exportar Detalles Constructivos 1:20 listos para obra.',
        voiceScript:
          'Finalmente, con Plano PDF generas láminas arquitectónicas acotadas a escala con cajetín listas para imprimir o enviar.',
      },
    ],
  },
];

// --- Animated HD Video Canvas Renderer (1280 x 720) ---

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clickPulse = 0
) {
  ctx.save();
  if (clickPulse > 0) {
    const r = 8 + (1 - clickPulse) * 26;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(37, 99, 235, ${clickPulse * 0.85})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 17);
  ctx.lineTo(11, 26);
  ctx.lineTo(14.5, 24.5);
  ctx.lineTo(9.5, 15.5);
  ctx.lineTo(16, 15.5);
  ctx.closePath();

  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#0F172A';
  ctx.stroke();
  ctx.restore();
}

function drawKeyPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  active = false
) {
  ctx.save();
  ctx.font = '600 14px "JetBrains Mono", monospace';
  const tw = ctx.measureText(label).width;
  const pw = tw + 22;
  const ph = 30;
  roundRect(ctx, x, y, pw, ph, 6);
  ctx.fillStyle = active ? '#2563EB' : '#1E293B';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = active ? '#93C5FD' : '#475569';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 11, y + ph / 2);
  ctx.restore();
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  d: number,
  h: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor = 'rgba(15, 23, 42, 0.35)'
) {
  const cos = 0.866;
  const sin = 0.48;

  const p0 = { x: cx, y: cy };
  const p1 = { x: cx + w * cos, y: cy - w * sin };
  const p2 = { x: cx + (w - d) * cos, y: cy - (w + d) * sin };
  const p3 = { x: cx - d * cos, y: cy - d * sin };

  const t0 = { x: p0.x, y: p0.y - h };
  const t1 = { x: p1.x, y: p1.y - h };
  const t2 = { x: p2.x, y: p2.y - h };
  const t3 = { x: p3.x, y: p3.y - h };

  // Left face (p0-p3-t3-t0)
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.lineTo(t3.x, t3.y);
  ctx.lineTo(t0.x, t0.y);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Right face (p0-p1-t1-t0)
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t0.x, t0.y);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  ctx.stroke();

  // Top face (t0-t1-t2-t3)
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t2.x, t2.y);
  ctx.lineTo(t3.x, t3.y);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.stroke();
}

function drawStudioFrameChrome(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  activeToolLabel: string,
  viewMode: '2d' | '3d' | 'walk',
  activeLevelLabel: string,
  highlightTarget?: 'topbar_render' | 'bottom_mode' | 'bottom_levels' | 'inspector' | 'catalog'
) {
  // Background viewport canvas
  const skyGrad = ctx.createLinearGradient(0, 52, 0, h);
  skyGrad.addColorStop(0, '#E9EEF5');
  skyGrad.addColorStop(1, '#F6F8FB');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle floor grid in center viewport
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  const cx = w * 0.5;
  const cy = h * 0.54;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 38 - 220, cy + i * 21 + 120);
    ctx.lineTo(cx + i * 38 + 220, cy + i * 21 - 120);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - i * 38 - 220, cy + i * 21 - 120);
    ctx.lineTo(cx - i * 38 + 220, cy + i * 21 + 120);
    ctx.stroke();
  }
  // X (Red) & Y (Green) axes
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
  ctx.beginPath();
  ctx.moveTo(cx - 240, cy + 132);
  ctx.lineTo(cx + 260, cy - 144);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(22, 163, 74, 0.55)';
  ctx.beginPath();
  ctx.moveTo(cx + 240, cy + 132);
  ctx.lineTo(cx - 240, cy - 132);
  ctx.stroke();
  ctx.restore();

  // Top Header Bar
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, 50);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 49, w, 1);

  // Brand box
  roundRect(ctx, 16, 11, 28, 28, 5);
  ctx.fillStyle = '#2563EB';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(23, 18, 14, 14);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRANKSKETCH STUDIO 3D', 54, 25);

  // Topbar camera tabs
  const tabs = ['Iso', 'Planta', 'Frontal', 'Derecha'];
  let tx = 310;
  for (const t of tabs) {
    roundRect(ctx, tx, 13, 62, 24, 4);
    ctx.fillStyle = t === 'Iso' ? '#F1F5F9' : 'transparent';
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(t, tx + 13, 25);
    tx += 66;
  }

  // Topbar Render CTA
  roundRect(ctx, w - 255, 11, 92, 28, 5);
  ctx.fillStyle = '#2563EB';
  ctx.fill();
  if (highlightTarget === 'topbar_render') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Render 4K', w - 239, 25);

  // Topbar Tutorial / Tray pills
  roundRect(ctx, w - 152, 11, 136, 28, 5);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.fillText('Plano PDF · Bandeja', w - 140, 25);

  // Left Tool Palette (vertical strip)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 50, 56, h - 50);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(55, 50, 1, h - 50);

  const tools = ['Sel', 'Muro', 'Cuar', 'Rect', 'Emp', 'Mov', 'Pint', 'Cota'];
  tools.forEach((tool, idx) => {
    const ty = 64 + idx * 46;
    const isSel = tool === activeToolLabel;
    roundRect(ctx, 8, ty, 40, 38, 6);
    ctx.fillStyle = isSel ? '#DBEAFE' : '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = isSel ? '#2563EB' : '#E2E8F0';
    ctx.lineWidth = isSel ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = isSel ? '#1D4ED8' : '#475569';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tool, 28, ty + 20);
    ctx.textAlign = 'left';
  });

  // Right Inspector Tray
  const trayX = w - 248;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(trayX, 50, 248, h - 50);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(trayX, 50, 1, h - 50);

  if (highlightTarget === 'inspector') {
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 3;
    ctx.strokeRect(trayX + 2, 52, 244, 240);
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Información de Entidad', trayX + 16, 76);

  // Bottom-Right Floating Dock (Niveles + 2D | 3D | Caminar)
  const dockY = h - 128;
  const dockX = trayX - 384;

  // Niveles pill
  roundRect(ctx, dockX, dockY, 134, 34, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fill();
  ctx.strokeStyle = highlightTarget === 'bottom_levels' ? '#2563EB' : '#CBD5E1';
  ctx.lineWidth = highlightTarget === 'bottom_levels' ? 2.5 : 1;
  ctx.stroke();
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(activeLevelLabel, dockX + 14, dockY + 17);

  // 2D | 3D | Caminar switcher
  const swX = dockX + 144;
  roundRect(ctx, swX, dockY, 224, 34, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fill();
  ctx.strokeStyle = highlightTarget === 'bottom_mode' ? '#2563EB' : '#CBD5E1';
  ctx.lineWidth = highlightTarget === 'bottom_mode' ? 2.5 : 1;
  ctx.stroke();

  const modes: { id: '2d' | '3d' | 'walk'; label: string; w: number; x: number }[] = [
    { id: '2d', label: '2D', w: 54, x: swX + 4 },
    { id: '3d', label: '3D', w: 54, x: swX + 60 },
    { id: 'walk', label: 'Caminar', w: 102, x: swX + 116 },
  ];
  for (const m of modes) {
    const active = viewMode === m.id;
    roundRect(ctx, m.x, dockY + 4, m.w, 26, 5);
    ctx.fillStyle = active ? '#2563EB' : 'transparent';
    ctx.fill();
    ctx.fillStyle = active ? '#FFFFFF' : '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, m.x + m.w / 2, dockY + 17);
    ctx.textAlign = 'left';
  }
}

function drawLessonStage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lessonId: string,
  timeSec: number,
  durationSec: number
) {
  const cx = w * 0.42;
  const cy = h * 0.54;
  const trayX = w - 248;

  if (lessonId === 'basics_navigation') {
    const p = clamp01(timeSec / durationSec);
    const is2D = timeSec > 16.5;
    drawStudioFrameChrome(
      ctx,
      w,
      h,
      timeSec < 7 ? 'Sel' : 'Muro',
      is2D ? '2d' : '3d',
      'Nivel 1 (+0.00m)',
      is2D ? 'bottom_mode' : undefined
    );

    if (!is2D) {
      // Orbit rotation simulation
      const orbitOffset = Math.sin(timeSec * 0.65) * 24;
      const scaleZoom = timeSec > 7 && timeSec < 16 ? 1 + 0.14 * Math.sin((timeSec - 7) * 0.8) : 1;
      ctx.save();
      ctx.translate(cx + orbitOffset, cy);
      ctx.scale(scaleZoom, scaleZoom);
      drawIsoBox(ctx, -20, 60, 170, 120, 16, '#E2E8F0', '#CBD5E1', '#94A3B8');
      drawIsoBox(ctx, -20, 44, 150, 14, 92, '#F8FAFC', '#E2E8F0', '#CBD5E1');
      drawIsoBox(ctx, -20, 44, 14, 100, 92, '#F1F5F9', '#CBD5E1', '#94A3B8');
      drawIsoBox(ctx, -20, -48, 170, 120, 12, '#CBD5E1', '#94A3B8', '#64748B');
      ctx.restore();

      // Inspector text
      ctx.fillStyle = '#475569';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Proyecto: Casa Mirador', trayX + 16, 112);
      ctx.fillText('Vista: Perspectiva 3D', trayX + 16, 136);
      ctx.fillText('Unidades: Metros (m)', trayX + 16, 160);

      drawKeyPill(ctx, 84, 72, 'Clic Der. = Orbitar', timeSec > 7 && timeSec < 16);
      drawKeyPill(ctx, 272, 72, 'Rueda = Zoom', timeSec > 9 && timeSec < 15);
      drawCursor(ctx, cx + Math.sin(timeSec * 1.4) * 90, cy - 20 + Math.cos(timeSec) * 35);
    } else {
      // 2D Top Architectural Plan view
      const px = cx - 150;
      const py = cy - 110;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px, py, 300, 210);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 8;
      ctx.strokeRect(px, py, 300, 210);
      ctx.beginPath();
      ctx.moveTo(px + 170, py);
      ctx.lineTo(px + 170, py + 210);
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText('6.00 m', px + 115, py - 14);
      ctx.fillText('4.20 m', px - 64, py + 110);

      ctx.fillStyle = '#0F172A';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Vista: Planta Ortogonal 2D', trayX + 16, 112);
      drawCursor(
        ctx,
        trayX - 186,
        h - 110,
        clamp01(1 - Math.abs(timeSec - 17.2) * 2)
      );
    }
    void p;
  } else if (lessonId === 'walls_dimensions') {
    const phase = timeSec < 10 ? 1 : timeSec < 20 ? 2 : 3;
    drawStudioFrameChrome(
      ctx,
      w,
      h,
      'Muro',
      '3d',
      'Nivel 1 (+0.00m)',
      phase === 3 ? 'inspector' : undefined
    );

    const drawLen = phase === 1 ? easeInOut(timeSec / 7) * 165 : 165;
    const thickness = phase === 3 ? 18 + Math.sin((timeSec - 20) * 1.6) * 8 : 18;
    const thicknessMeters = (0.15 + (thickness - 10) * 0.01).toFixed(2);

    // Base slab
    drawIsoBox(ctx, cx - 20, cy + 70, 210, 150, 14, '#E2E8F0', '#CBD5E1', '#94A3B8');
    // Animated Wall 1
    drawIsoBox(
      ctx,
      cx - 10,
      cy + 56,
      Math.max(12, drawLen),
      thickness,
      86,
      '#FFFFFF',
      '#E2E8F0',
      '#CBD5E1',
      phase === 3 ? '#2563EB' : 'rgba(15,23,42,0.4)'
    );

    if (phase >= 2) {
      drawIsoBox(ctx, cx + 140, cy - 28, thickness, 110, 86, '#FFFFFF', '#E2E8F0', '#CBD5E1');
    }

    // Live dimension badge on canvas
    roundRect(ctx, cx + 26, cy - 68, 128, 30, 6);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(`L: ${phase === 1 ? (drawLen / 36.6).toFixed(2) : '4.50'} m`, cx + 42, cy - 49);

    // Inspector live editable values
    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Tipo: Muro Estructural', trayX + 16, 110);
    const fields = [
      { label: 'Largo (m)', val: '4.50' },
      { label: 'Espesor (m)', val: thicknessMeters },
      { label: 'Altura (m)', val: '2.80' },
    ];
    fields.forEach((f, i) => {
      const fy = 132 + i * 42;
      ctx.fillStyle = '#64748B';
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(f.label, trayX + 16, fy);
      roundRect(ctx, trayX + 16, fy + 8, 212, 24, 4);
      ctx.fillStyle = phase === 3 && i === 1 ? '#EFF6FF' : '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = phase === 3 && i === 1 ? '#2563EB' : '#CBD5E1';
      ctx.lineWidth = phase === 3 && i === 1 ? 2 : 1;
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(f.val, trayX + 26, fy + 21);
    });

    drawKeyPill(ctx, 84, 72, 'Tecla W = Muro', phase === 1);
    drawKeyPill(ctx, 224, 72, 'VCB: 4.50 + Enter', phase === 2);
    const cursorX = phase === 3 ? trayX + 170 : cx - 10 + drawLen * 0.86;
    const cursorY = phase === 3 ? 194 : cy + 56 - drawLen * 0.48;
    drawCursor(ctx, cursorX, cursorY, phase === 2 ? clamp01(1 - Math.abs(timeSec - 12) * 2) : 0);
  } else if (lessonId === 'doors_windows') {
    const phase = timeSec < 9 ? 1 : timeSec < 18 ? 2 : 3;
    drawStudioFrameChrome(ctx, w, h, 'Sel', '3d', 'Nivel 1 (+0.00m)');

    // Wall backdrop
    drawIsoBox(ctx, cx - 90, cy + 72, 240, 22, 108, '#F8FAFC', '#E2E8F0', '#CBD5E1');
    drawIsoBox(ctx, cx - 90, cy + 92, 260, 140, 12, '#E2E8F0', '#CBD5E1', '#94A3B8');

    // Catalog mini drawer simulation
    roundRect(ctx, 68, 66, 178, 210, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Catálogo · Aberturas', 82, 86);

    roundRect(ctx, 80, 102, 154, 42, 6);
    ctx.fillStyle = phase === 1 ? '#DBEAFE' : '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = phase === 1 ? '#2563EB' : '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Puerta Madera 0.90m', 92, 124);

    roundRect(ctx, 80, 154, 154, 42, 6);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.fillText('Ventana Aluminio 1.50m', 92, 176);

    // Door snapping inside the wall
    const snapProg = phase === 1 ? 0 : phase === 2 ? easeInOut((timeSec - 9) / 6) : 1;
    const doorX = cx - 40 + snapProg * 58;
    const doorY = cy + 80 - snapProg * 32;

    if (phase >= 2) {
      // Door frame + leaf inside wall
      ctx.save();
      if (phase === 2) ctx.globalAlpha = 0.72;
      drawIsoBox(
        ctx,
        doorX,
        doorY,
        44,
        24,
        74,
        '#92400E',
        '#B45309',
        '#78350F',
        phase === 2 ? '#2563EB' : '#451A03'
      );
      ctx.restore();

      // Window installed on right section in phase 3
      if (phase === 3) {
        drawIsoBox(ctx, cx + 62, cy - 30, 56, 24, 42, '#BAE6FD', '#7DD3FC', '#38BDF8', '#0F172A');
      }
    }

    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(phase === 3 ? 'Puerta insertada en muro' : 'Alineación al muro activa', trayX + 16, 110);
    ctx.fillText('Ancho: 0.90 m · Alto: 2.10 m', trayX + 16, 134);

    drawCursor(
      ctx,
      phase === 1 ? 155 : doorX + 20,
      phase === 1 ? 124 : doorY - 26,
      phase === 3 ? clamp01(1 - Math.abs(timeSec - 18.5) * 2) : 0
    );
  } else if (lessonId === 'pushpull_materials') {
    const phase = timeSec < 10 ? 1 : timeSec < 19 ? 2 : 3;
    drawStudioFrameChrome(ctx, w, h, phase === 1 ? 'Emp' : phase === 2 ? 'Pint' : 'Sel', '3d', 'Nivel 1 (+0.00m)');

    const extrudeH = phase === 1 ? 14 + easeInOut(timeSec / 8) * 86 : 100;
    const wallTop = phase >= 2 ? '#FEF3C7' : '#F8FAFC';
    const wallLeft = phase >= 2 ? '#D97706' : '#CBD5E1';
    const wallRight = phase >= 2 ? '#B45309' : '#94A3B8';

    drawIsoBox(ctx, cx - 30, cy + 72, 175, 130, 12, '#86EFAC', '#4ADE80', '#22C55E');
    drawIsoBox(ctx, cx - 10, cy + 56, 118, 92, extrudeH, wallTop, wallLeft, wallRight);

    if (phase === 3) {
      // Tree & scale person silhouette next to house
      drawIsoBox(ctx, cx + 135, cy + 28, 12, 12, 34, '#78350F', '#92400E', '#78350F');
      ctx.beginPath();
      ctx.arc(cx + 140, cy - 28, 34, 0, Math.PI * 2);
      ctx.fillStyle = '#15803D';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 132, cy - 38, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#22C55E';
      ctx.fill();

      // Human scale figure
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - 56, cy + 16, 10, 34);
      ctx.beginPath();
      ctx.arc(cx - 51, cy + 8, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    drawKeyPill(ctx, 84, 72, 'P = Empujar/Tirar', phase === 1);
    drawKeyPill(ctx, 260, 72, 'B = Pintar Material', phase === 2);

    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      phase === 1 ? `Extrusión: ${(extrudeH / 33).toFixed(2)} m` : 'Material: Madera Roble PBR',
      trayX + 16,
      112
    );

    drawCursor(ctx, cx + 22, cy + 52 - extrudeH, phase === 2 ? clamp01(1 - Math.abs(timeSec - 11.5) * 2) : 0);
  } else if (lessonId === 'floor_levels') {
    const phase = timeSec < 9 ? 1 : timeSec < 19 ? 2 : 3;
    const activeLvlText = phase === 1 ? 'Nivel 1 (+0.00m)' : phase === 2 ? 'Nivel 2 (+3.00m)' : 'Nivel 3 (+6.00m)';
    drawStudioFrameChrome(ctx, w, h, 'Muro', '3d', activeLvlText, 'bottom_levels');

    // Level 1 floor + walls
    drawIsoBox(ctx, cx - 20, cy + 88, 170, 125, 10, '#E2E8F0', '#CBD5E1', '#94A3B8');
    drawIsoBox(ctx, cx - 20, cy + 78, 170, 14, 58, '#F8FAFC', '#E2E8F0', '#CBD5E1');
    drawIsoBox(ctx, cx - 20, cy + 78, 14, 125, 58, '#F1F5F9', '#CBD5E1', '#94A3B8');

    // Level 2 floor + walls
    if (phase >= 2 || timeSec > 3) {
      ctx.save();
      if (phase === 3) ctx.globalAlpha = 0.85;
      drawIsoBox(ctx, cx - 20, cy + 20, 170, 125, 10, '#DBEAFE', '#93C5FD', '#60A5FA');
      drawIsoBox(ctx, cx - 20, cy + 10, 170, 14, 58, '#EFF6FF', '#DBEAFE', '#BFDBFE');
      ctx.restore();
    }

    // Level 3 added
    if (phase === 2 && timeSec > 13) {
      drawIsoBox(ctx, cx - 20, cy - 48, 170, 125, 10, '#DCFCE7', '#86EFAC', '#4ADE80');
      drawIsoBox(ctx, cx - 20, cy - 58, 14, 125, 54, '#F0FDF4', '#DCFCE7', '#BBF7D0');
    } else if (phase === 3) {
      drawIsoBox(ctx, cx - 20, cy - 48, 170, 125, 10, '#DCFCE7', '#86EFAC', '#4ADE80');
      drawIsoBox(ctx, cx - 20, cy - 58, 170, 14, 54, '#F0FDF4', '#DCFCE7', '#BBF7D0');
    }

    // Floating Levels Popover preview above bottom-right dock
    const popX = trayX - 384;
    const popY = h - 306;
    roundRect(ctx, popX, popY, 224, 168, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Niveles de Piso', popX + 14, popY + 22);

    const lvlItems =
      phase >= 2 && timeSec > 12
        ? ['Nivel 1 · +0.00 m', 'Nivel 2 · +3.00 m', 'Nivel 3 · +6.00 m']
        : ['Nivel 1 · +0.00 m', 'Nivel 2 · +3.00 m'];
    lvlItems.forEach((lbl, idx) => {
      const activeIdx = phase === 1 ? 0 : phase === 2 ? 1 : lvlItems.length - 1;
      const iy = popY + 38 + idx * 32;
      roundRect(ctx, popX + 10, iy, 204, 26, 5);
      ctx.fillStyle = idx === activeIdx ? '#DBEAFE' : '#F8FAFC';
      ctx.fill();
      ctx.fillStyle = idx === activeIdx ? '#1D4ED8' : '#334155';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(lbl, popX + 18, iy + 14);
    });

    roundRect(ctx, popX + 10, popY + 134, 204, 24, 5);
    ctx.fillStyle = '#2563EB';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('+ Agregar nivel', popX + 64, popY + 146);

    drawCursor(ctx, popX + 112, popY + 146, phase === 2 ? clamp01(1 - Math.abs(timeSec - 12) * 2) : 0);
  } else if (lessonId === 'walk_mode') {
    drawStudioFrameChrome(ctx, w, h, 'Sel', 'walk', 'Nivel 1 (+0.00m)', 'bottom_mode');

    // First-person interior architectural corridor perspective
    const vx = w * 0.42;
    const vy = h * 0.45;
    const step = (timeSec * 36) % 90;
    const swayX = Math.sin(timeSec * 1.1) * 18;
    const bobY = Math.sin(timeSec * 4.5) * 4;

    ctx.save();
    // Clip to viewport center
    ctx.beginPath();
    ctx.rect(56, 50, trayX - 56, h - 50);
    ctx.clip();

    // Ceiling
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(56, 50, trayX - 56, vy - 50);
    // Floor
    ctx.fillStyle = '#D6D3D1';
    ctx.fillRect(56, vy, trayX - 56, h - vy);

    // Perspective walls converging to vanishing point
    const vpX = vx + swayX;
    const vpY = vy + bobY;

    // Left wall
    ctx.beginPath();
    ctx.moveTo(56, 50);
    ctx.lineTo(vpX - 80, vpY - 60);
    ctx.lineTo(vpX - 80, vpY + 80);
    ctx.lineTo(56, h);
    ctx.closePath();
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.stroke();

    // Right wall with warm accent & window
    ctx.beginPath();
    ctx.moveTo(trayX, 50);
    ctx.lineTo(vpX + 80, vpY - 60);
    ctx.lineTo(vpX + 80, vpY + 80);
    ctx.lineTo(trayX, h);
    ctx.closePath();
    ctx.fillStyle = '#E7E5E4';
    ctx.fill();
    ctx.stroke();

    // Moving floor joints for motion feel
    for (let k = 0; k < 5; k++) {
      const z = ((k * 90 + step) % 450) / 450;
      const yLine = vpY + 80 + z * z * (h - vpY - 80);
      ctx.beginPath();
      ctx.moveTo(56, yLine);
      ctx.lineTo(trayX, yLine);
      ctx.strokeStyle = 'rgba(100,116,139,0.28)';
      ctx.stroke();
    }

    // Far glass doorway
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(vpX - 42, vpY - 40, 84, 120);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.strokeRect(vpX - 42, vpY - 40, 84, 120);
    ctx.restore();

    drawKeyPill(ctx, 84, 72, 'W A S D · Caminar', true);
    drawKeyPill(ctx, 256, 72, 'Shift · Rápido', timeSec > 8);
    drawKeyPill(ctx, 404, 72, 'Q / E · Altura Ojos', timeSec > 16);
  } else {
    // renders_pdf
    const phase = timeSec < 10 ? 1 : timeSec < 20 ? 2 : 3;
    drawStudioFrameChrome(ctx, w, h, 'Sel', '3d', 'Nivel 1 (+0.00m)', phase === 1 ? 'topbar_render' : undefined);

    if (phase <= 2) {
      // High-quality sunset render preview card
      const rx = 120;
      const ry = 92;
      const rw = trayX - 180;
      const rh = 380;
      roundRect(ctx, rx, ry, rw, rh, 12);
      const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
      grad.addColorStop(0, phase === 1 ? '#1E3A8A' : '#0EA5E9');
      grad.addColorStop(0.55, phase === 1 ? '#F97316' : '#E0F2FE');
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Architectural pavilion silhouette in render
      drawIsoBox(ctx, rx + rw * 0.45, ry + 280, 175, 110, 12, '#CBD5E1', '#94A3B8', '#64748B');
      drawIsoBox(ctx, rx + rw * 0.45, ry + 266, 150, 95, 76, '#FEF3C7', '#E2E8F0', '#CBD5E1');
      drawIsoBox(ctx, rx + rw * 0.45, ry + 188, 185, 122, 12, '#F8FAFC', '#CBD5E1', '#94A3B8');

      // Warm window glow
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(rx + rw * 0.48, ry + 216, 46, 34);

      roundRect(ctx, rx + 18, ry + 18, 178, 28, 6);
      ctx.fillStyle = 'rgba(15,23,42,0.78)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(phase === 1 ? 'RENDER 4K · OCASO' : 'PANORAMA 360° HD', rx + 30, ry + 33);
    } else {
      // Architectural PDF Blueprint Sheet preview
      const bx = 136;
      const by = 92;
      const bw = trayX - 210;
      const bh = 380;
      roundRect(ctx, bx, by, bw, bh, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeRect(bx + 18, by + 18, bw - 36, bh - 36);

      // Floorplan lines
      ctx.lineWidth = 5;
      ctx.strokeRect(bx + 80, by + 68, bw - 220, 180);
      ctx.beginPath();
      ctx.moveTo(bx + 230, by + 68);
      ctx.lineTo(bx + 230, by + 248);
      ctx.stroke();

      // Title block
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + bw - 210, by + bh - 86, 192, 68);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('FRANKSKETCH STUDIO 3D', bx + bw - 198, by + bh - 64);
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillText('PLANO A-01 · ESC 1:100', bx + bw - 198, by + bh - 44);
    }
  }
}

export function renderTutorialVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  lesson: TutorialLesson,
  timeSec: number
) {
  ctx.clearRect(0, 0, width, height);

  drawLessonStage(ctx, width, height, lesson.id, timeSec, lesson.durationSec);

  // Active chapter calculation
  let activeChapter = lesson.chapters[0];
  for (const ch of lesson.chapters) {
    if (timeSec >= ch.timeSec) {
      activeChapter = ch;
    }
  }

  // Lower-third Video Caption Scrim (WCAG AA high contrast)
  const scrimH = 82;
  const grad = ctx.createLinearGradient(0, height - scrimH - 24, 0, height);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  grad.addColorStop(0.28, 'rgba(15, 23, 42, 0.84)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, height - scrimH - 24, width, scrimH + 24);

  // Step title & subtitle
  ctx.fillStyle = '#93C5FD';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(`Capítulo · ${activeChapter.title}`, 28, height - 70);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(activeChapter.subtitle, 28, height - 46, width - 56);
}
