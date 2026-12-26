'use strict';

const $ = id => document.getElementById(id);
const CLAVE = 'nunca-ocurrio-72h';
const ENTEROS = ['personas', 'dias', 'mascotas', 'comidas', 'racionesCasa'];
const campos = [...document.querySelectorAll('input[type=number]')];
const casillas = [...document.querySelectorAll('.lista input')];

const numero = n => Number(n.toFixed(2)).toLocaleString('es-ES');
const cuenta = (n, uno, varios) => `${numero(n)} ${n === 1 ? uno : varios}`;

// Valor dentro de los límites del campo; si está vacío, el inicial.
function valor(campo) {
  const escrito = Number.isFinite(campo.valueAsNumber) ? campo.valueAsNumber : Number(campo.defaultValue);
  const v = Math.min(Number(campo.max), Math.max(Number(campo.min), escrito));
  return ENTEROS.includes(campo.id) ? Math.round(v) : v;
}

function calcular(h) {
  const aguaPersonas = h.personas * h.dias * h.litros;
  const agua = aguaPersonas + h.dias * (h.extra + (h.mascotas > 0 ? h.aguaMascotas : 0));
  const aguaFalta = Math.max(0, agua - h.aguaCasa);
  const raciones = h.personas * h.dias * h.comidas;
  // El porcentaje se redondea hacia abajo: 100 % solo si no falta nada.
  const cubierto = (tengo, necesito) => Math.floor(Math.min(100, tengo / necesito * 100 + 1e-9));
  return {
    aguaPersonas,
    agua,
    aguaFalta,
    botellas: Math.ceil(aguaFalta / 1.5 - 1e-10),
    raciones,
    racionesFalta: Math.max(0, raciones - h.racionesCasa),
    aguaPorcentaje: cubierto(h.aguaCasa, agua),
    comidaPorcentaje: cubierto(h.racionesCasa, raciones),
  };
}

function barra(id, porcentaje) {
  $(id).style.width = porcentaje + '%';
  $(id).parentElement.setAttribute('aria-valuenow', porcentaje);
}

function actualizar() {
  const h = Object.fromEntries(campos.map(c => [c.id, valor(c)]));
  const r = calcular(h);
  const dias = cuenta(h.dias, 'día', 'días');

  $('rPersonas').textContent = numero(r.aguaPersonas) + ' L';
  $('rAgua').textContent = numero(r.agua) + ' L';
  $('rAguaFalta').textContent = numero(r.aguaFalta) + ' L';
  $('rBotellas').textContent = numero(r.botellas);
  $('rRaciones').textContent = numero(r.raciones);
  $('rRacionesFalta').textContent = numero(r.racionesFalta);
  $('textoAgua').textContent = `${r.aguaPorcentaje} % del agua planificada cubierta`;
  $('textoComida').textContent = `${r.comidaPorcentaje} % de las raciones cubiertas`;
  barra('barraAgua', r.aguaPorcentaje);
  barra('barraComida', r.comidaPorcentaje);

  let mascotas = '';
  if (h.mascotas > 0) {
    mascotas = h.aguaMascotas === 0
      ? 'Atención: has indicado mascotas, pero aún no has añadido su consumo de agua. Incluye también sus alimentos y medicación.'
      : `Incluye además alimento para tus mascotas durante ${dias}.`;
  }
  const extra = h.extra === 0 ? 'No has incluido agua adicional para cocina o higiene. Valora añadirla.' : '';
  $('avisoMascotas').textContent = mascotas;
  $('avisoExtra').textContent = extra;

  document.querySelectorAll('[data-dias]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.dias) === h.dias)));

  const faltan = casillas.filter(c => !c.checked).map(c => c.parentElement.textContent.trim());
  $('marcadas').textContent = faltan.length
    ? `${casillas.length - faltan.length} de ${casillas.length} categorías marcadas`
    : `Has marcado las ${casillas.length} categorías. Revisa caducidades, pilas y carga cada pocos meses.`;

  $('resumen').textContent = [
    `Plan para ${cuenta(h.personas, 'persona', 'personas')} y ${dias}.`,
    `Agua total: ${numero(r.agua)} L (${numero(r.aguaPersonas)} L para beber las personas); faltan ${numero(r.aguaFalta)} L.`,
    `Comida: ${cuenta(r.raciones, 'ración', 'raciones')}; faltan ${numero(r.racionesFalta)}.`,
    mascotas,
    extra,
    faltan.length ? `Por preparar o revisar: ${faltan.map(f => f[0].toLowerCase() + f.slice(1)).join('; ')}.` : '',
    'Revisa medicación y necesidades especiales.',
  ].filter(Boolean).join(' ');
  $('estado').textContent = '';
}

// El navegador puede tener bloqueado el almacenamiento: la página funciona igual.
function guardar() {
  try {
    const datos = Object.fromEntries([...campos.map(c => [c.id, c.value]), ...casillas.map(c => [c.id, c.checked])]);
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch { /* sin almacenamiento */ }
}

function recuperar() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE)) || {};
    campos.forEach(c => { if (typeof datos[c.id] === 'string') c.value = datos[c.id]; c.value = valor(c); });
    casillas.forEach(c => { c.checked = datos[c.id] === true; });
  } catch { /* sin almacenamiento o datos dañados */ }
}

function cambio() {
  actualizar();
  guardar();
}

campos.forEach(c => {
  c.addEventListener('input', cambio);
  c.addEventListener('change', () => { c.value = valor(c); cambio(); });
});
casillas.forEach(c => c.addEventListener('change', cambio));

document.querySelectorAll('[data-dias]').forEach(b => b.addEventListener('click', () => {
  $('dias').value = b.dataset.dias;
  cambio();
}));
document.querySelectorAll('[data-paso]').forEach(b => b.addEventListener('click', () => {
  $('personas').value = valor($('personas')) + Number(b.dataset.paso);
  $('personas').value = valor($('personas'));
  cambio();
}));

$('imprimir').addEventListener('click', () => window.print());
$('restablecer').addEventListener('click', () => {
  campos.forEach(c => { c.value = c.defaultValue; });
  casillas.forEach(c => { c.checked = false; });
  cambio();
});
$('copiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(`${$('resumen').textContent}\n${location.href}`);
    $('estado').textContent = 'Plan copiado.';
  } catch {
    getSelection().selectAllChildren($('resumen'));
    $('estado').textContent = 'No se ha podido copiar solo. El texto queda seleccionado para que lo copies.';
  }
});

recuperar();
actualizar();
