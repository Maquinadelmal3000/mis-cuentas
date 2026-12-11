import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const css = fs.readFileSync(path.join(root, 'src/styles/main.css'), 'utf8');
const analysis = fs.readFileSync(path.join(root, 'src/ui/views/analysis.js'), 'utf8');

test('Análisis muestra datos registrados y separa efectivo, tarjetas y cuotas futuras', () => {
  assert.match(analysis, /Ingresos registrados/);
  assert.match(analysis, /Gastos en efectivo/);
  assert.match(analysis, /Consumos con tarjeta/);
  assert.match(analysis, /Cuotas futuras/);
  assert.match(analysis, /Balance de movimientos en efectivo/);
  assert.match(analysis, /no representa el saldo bancario/i);
  assert.doesNotMatch(analysis, /Disponible estimado/);
});

test('gráficos de evolución y contenido se limitan al ancho móvil', () => {
  assert.match(css, /html, body\s*\{[^}]*overflow-x:\s*clip/s);
  assert.match(css, /\.analysis-trend\s*\{[^}]*grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(css, /\.analysis-trend \.m\s*\{[^}]*min-width:\s*0/s);
  assert.match(css, /\.floating-add\s*\{[^}]*position:\s*fixed/s);
});

test('importes de las tarjetas no se parten carácter por carácter', () => {
  assert.match(css, /\.stats3 \.v\s*\{[^}]*white-space:\s*nowrap/s);
  assert.match(css, /\.stats3 \.v\s*\{[^}]*word-break:\s*normal/s);
});
