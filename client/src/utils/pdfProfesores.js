import { jsPDF } from 'jspdf';
import { asset } from '../config';

// Planilla de cada profe: sus chicos, casilleros de asistencia de una semana y los teléfonos.
// Es texto real (no una imagen): pesa poco, se lee nítida impresa y se puede buscar.

const MARGEN = 10;
const ANCHO = 277; // A4 apaisada (297) menos los márgenes
const PIE = 198;
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

// Las letras de jsPDF solo cubren el español: se sacan emojis y símbolos raros que saldrían rotos
const texto = (t) =>
  String(t ?? '')
    .normalize('NFC')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Días de colonia de la semana que contiene `fecha` ('YYYY-MM-DD'). Las Tejas funciona de martes a viernes. */
export function diasDeSemana(fecha, coloniaNombre) {
  const desde = /tejas/i.test(coloniaNombre || '') ? 2 : 1;
  const base = fecha ? new Date(`${fecha}T00:00:00`) : null;
  const dias = [];
  for (let d = desde; d <= 5; d++) {
    let numero = '';
    if (base && !Number.isNaN(base.getTime())) {
      const x = new Date(base);
      x.setDate(base.getDate() - ((base.getDay() + 6) % 7) + d - 1);
      numero = `${x.getDate()}/${x.getMonth() + 1}`;
    }
    dias.push({ nombre: DIAS[d], numero });
  }
  return dias;
}

async function cargarLogo(nombre, alto) {
  try {
    const img = new Image();
    img.src = asset(nombre);
    await img.decode();
    // Se achica antes de meterlo en el PDF: el original pesa mucho
    const c = document.createElement('canvas');
    c.height = 160;
    c.width = Math.round((img.naturalWidth / img.naturalHeight) * 160);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return { data: c.toDataURL('image/png'), alto, ancho: (c.width / c.height) * alto };
  } catch {
    return null; // sin logo la planilla sirve igual
  }
}

function dibujarProfe(pdf, { profe, ninos, coloniaNombre, gruposLabel, dias, logos }) {
  const anchoDia = 65 / dias.length;
  const cols = [
    { t: 'Nº', w: 9 },
    { t: 'Apellido y nombre', w: 72 },
    { t: 'Edad', w: 12 },
    ...dias.map((d) => ({ t: d.nombre, sub: d.numero, w: anchoDia, dia: true })),
    { t: 'Adulto responsable', w: 62 },
    { t: 'Contacto de urgencia', w: 57 }
  ];
  const primeraPagina = pdf.getNumberOfPages();
  let y;

  const encabezado = () => {
    pdf.setTextColor(15, 36, 48);
    pdf.setFont('helvetica', 'bold').setFontSize(16);
    pdf.text(texto(profe.nombre), MARGEN, 17);
    pdf.setFont('helvetica', 'normal').setFontSize(10.5);
    const detalle = [`Colonia ${coloniaNombre}`, gruposLabel, profe.nota, `${ninos.length} ${ninos.length === 1 ? 'chico' : 'chicos'}`];
    const lineas = pdf.splitTextToSize(texto(detalle.filter(Boolean).join('  ·  ')), 185);
    pdf.text(lineas, MARGEN, 23);
    let x = MARGEN + ANCHO;
    for (const l of logos) {
      x -= l.ancho;
      pdf.addImage(l.data, 'PNG', x, 10, l.ancho, l.alto, undefined, 'FAST');
      x -= 5;
    }
    y = Math.max(28, 23 + lineas.length * 4.5);

    pdf.setDrawColor(120, 145, 158).setLineWidth(0.2);
    x = MARGEN;
    pdf.setFont('helvetica', 'bold').setFontSize(9.5);
    for (const c of cols) {
      pdf.setFillColor(217, 238, 248); // en cada celda: al escribir texto jsPDF cambia el color de relleno
      pdf.rect(x, y, c.w, 10, 'FD');
      if (c.dia) {
        pdf.text(texto(c.t), x + c.w / 2, c.sub ? y + 4.3 : y + 6.2, { align: 'center' });
        if (c.sub) pdf.text(c.sub, x + c.w / 2, y + 8.3, { align: 'center' });
      } else pdf.text(texto(c.t), x + 1.8, y + 6.2);
      x += c.w;
    }
    y += 10;
  };

  encabezado();
  ninos.forEach((n, i) => {
    pdf.setFontSize(9.5);
    const adulto = [n.adulto && `${n.adulto}${n.parentesco ? ` (${n.parentesco})` : ''}`, n.telefono && `Tel. ${n.telefono}`];
    const celdas = cols.map((c, k) => {
      if (c.dia) return [];
      const valores =
        k === 0 ? [i + 1] : k === 1 ? [n.nombre] : k === 2 ? [n.edad] : k === cols.length - 2 ? adulto : [n.contacto_urgencia];
      pdf.setFont('helvetica', k === 1 ? 'bold' : 'normal');
      return valores.filter(Boolean).flatMap((v) => pdf.splitTextToSize(texto(v), c.w - 3.6));
    });
    const alto = Math.max(9, Math.max(...celdas.map((l) => l.length)) * 4 + 2.6);
    if (y + alto > PIE) {
      pdf.addPage();
      encabezado();
      pdf.setFontSize(9.5);
    }
    let x = MARGEN;
    celdas.forEach((lineas, k) => {
      pdf.rect(x, y, cols[k].w, alto);
      pdf.setFont('helvetica', k === 1 ? 'bold' : 'normal');
      if (lineas.length) pdf.text(lineas, x + 1.8, y + 4.6, { lineHeightFactor: 4 / (9.5 * 0.352778) });
      x += cols[k].w;
    });
    y += alto;
  });

  const ultima = pdf.getNumberOfPages();
  pdf.setFont('helvetica', 'normal').setFontSize(8.5);
  pdf.setTextColor(90, 112, 123);
  for (let p = primeraPagina; p <= ultima; p++) {
    pdf.setPage(p);
    pdf.text('Colonias de Verano - Municipalidad de Valle Viejo', MARGEN, 204);
    pdf.text(`${texto(profe.nombre)} - Hoja ${p - primeraPagina + 1} de ${ultima - primeraPagina + 1}`, MARGEN + ANCHO, 204, { align: 'right' });
  }
}

/** Un PDF con la planilla de cada profe de `planillas` ({ profe, ninos, gruposLabel }), cada una en hoja nueva. */
export async function pdfPlanillas(planillas, { coloniaNombre, semana }) {
  const logos = (await Promise.all([cargarLogo('logovalleviejociudad.png', 10), cargarLogo('logodeporte.png', 10)])).filter(Boolean);
  const dias = diasDeSemana(semana, coloniaNombre);
  const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4', compress: true });
  planillas.forEach((p, i) => {
    if (i > 0) pdf.addPage();
    dibujarProfe(pdf, { ...p, coloniaNombre, dias, logos });
  });
  return pdf;
}
