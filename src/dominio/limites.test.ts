import { describe, expect, it } from 'vitest';
import { leerNumero, pesoCorporalValido, sePuedeEscribir, valorMedidaValido, valorSerieValido, type CampoSerie } from './index.ts';
type CampoEscritura = CampoSerie;

// Cada caso: [qué se escribe, ¿se acepta?, por qué]
type Caso = [string, boolean, string];
const comprobar = (casos: Caso[], valida: (t: string) => boolean) => {
  for (const [texto, esperado, motivo] of casos) {
    it(`${JSON.stringify(texto)} → ${esperado ? 'válido' : 'rechazado'} (${motivo})`, () => {
      expect(valida(texto)).toBe(esperado);
    });
  }
};

describe('leer números escritos a mano', () => {
  it('coma y punto dan lo mismo', () => { expect(leerNumero('82,5')).toBe(82.5); expect(leerNumero('82.5')).toBe(82.5); });
  it('negativos', () => { expect(leerNumero('-20')).toBe(-20); });
  it('decimal sin cero delante', () => { expect(leerNumero(',5')).toBe(0.5); });
  for (const t of ['abc', '8kg', '1,2,3', '8..5', '-', ',', '', ' ', '1e3', '--5', '8 5']) {
    it(`${JSON.stringify(t)} no es un número`, () => { expect(leerNumero(t)).toBeNull(); });
  }
});

describe('peso de una serie: clases de equivalencia', () => {
  comprobar([
    ['82,5', true, 'válido normal con coma'],
    ['82.5', true, 'válido normal con punto'],
    ['0', true, 'sin carga'],
    ['-20', true, 'asistido'],
    ['25000', false, 'demasiado alto'],
    ['-500', false, 'demasiado bajo'],
    ['abc', false, 'no es un número'],
    ['8kg', false, 'número con letras'],
    ['', true, 'vacío no es error (la serie no cuenta como hecha)'],
  ], (t) => valorSerieValido('kg', t));
});

describe('peso de una serie: valores límite', () => {
  comprobar([
    ['999,99', true, 'justo debajo del máximo'],
    ['1000', true, 'el máximo'],
    ['1000,01', false, 'justo encima del máximo'],
    ['-299,99', true, 'justo encima del mínimo'],
    ['-300', true, 'el mínimo'],
    ['-300,01', false, 'justo debajo del mínimo'],
  ], (t) => valorSerieValido('kg', t));
});

describe('repeticiones: clases de equivalencia', () => {
  comprobar([
    ['8', true, 'válido normal'],
    ['150', false, 'demasiadas'],
    ['-3', false, 'negativas'],
    ['8,5', false, 'con decimales'],
    ['ocho', false, 'no es un número'],
    ['', true, 'vacío'],
  ], (t) => valorSerieValido('reps', t));
});

describe('repeticiones: valores límite', () => {
  comprobar([
    ['-1', false, 'justo debajo del mínimo'],
    ['0', true, 'el mínimo (serie fallada)'],
    ['1', true, 'justo encima del mínimo'],
    ['99', true, 'justo debajo del máximo'],
    ['100', true, 'el máximo'],
    ['101', false, 'justo encima del máximo'],
  ], (t) => valorSerieValido('reps', t));
});

describe('RIR: clases de equivalencia y valores límite', () => {
  comprobar([
    ['2', true, 'válido normal'],
    ['1,5', false, 'con decimales'],
    ['x', false, 'no es un número'],
    ['-1', false, 'justo debajo del mínimo'],
    ['0', true, 'el mínimo (al fallo)'],
    ['1', true, 'justo encima del mínimo'],
    ['9', true, 'justo debajo del máximo'],
    ['10', true, 'el máximo'],
    ['11', false, 'justo encima del máximo'],
  ], (t) => valorSerieValido('rir', t));
});

describe('peso corporal: clases de equivalencia y valores límite', () => {
  comprobar([
    ['78,4', true, 'válido normal'],
    ['', false, 'vacío (no hay nada que guardar)'],
    ['setenta', false, 'no es un número'],
    ['19,9', false, 'justo debajo del mínimo'],
    ['20', true, 'el mínimo'],
    ['20,1', true, 'justo encima del mínimo'],
    ['399,9', true, 'justo debajo del máximo'],
    ['400', true, 'el máximo'],
    ['400,1', false, 'justo encima del máximo'],
  ], pesoCorporalValido);
});

describe('medidas en cm: clases de equivalencia y valores límite', () => {
  comprobar([
    ['38,5', true, 'válido normal'],
    ['', false, 'vacío'],
    ['-5', false, 'negativa'],
    ['0,9', false, 'justo debajo del mínimo'],
    ['1', true, 'el mínimo'],
    ['1,1', true, 'justo encima del mínimo'],
    ['299,9', true, 'justo debajo del máximo'],
    ['300', true, 'el máximo'],
    ['300,1', false, 'justo encima del máximo'],
  ], (t) => valorMedidaValido('cm', t));
});

describe('grasa corporal en %: valores límite', () => {
  comprobar([
    ['15', true, 'válido normal'],
    ['0,9', false, 'justo debajo del mínimo'],
    ['1', true, 'el mínimo'],
    ['69,9', true, 'justo debajo del máximo'],
    ['70', true, 'el máximo'],
    ['70,1', false, 'justo encima del máximo'],
  ], (t) => valorMedidaValido('%', t));
});

describe('al escribir: no deja meter más cifras de las permitidas', () => {
  const casos: [CampoEscritura, string, boolean, string][] = [
    ['kg', '1000', true, '4 cifras'],
    ['kg', '10000', false, '5 cifras: la quinta no se escribe'],
    ['kg', '102,5', true, 'decimal'],
    ['kg', '102,55', true, 'dos decimales'],
    ['kg', '102,555', false, 'tres decimales'],
    ['kg', '-20', true, 'asistido'],
    ['kg', '', true, 'borrar todo'],
    ['kg', '8a', false, 'letra'],
    ['kg', '1,2,3', false, 'dos comas'],
    ['reps', '100', true, '3 cifras'],
    ['reps', '1000', false, '4 cifras'],
    ['reps', '8,', false, 'sin decimales'],
    ['reps', '-1', false, 'sin negativos'],
    ['rir', '10', true, '2 cifras'],
    ['rir', '100', false, '3 cifras'],
    ['rir', '1,', false, 'sin decimales'],
  ];
  for (const [campo, texto, esperado, motivo] of casos) {
    it(`${campo} ${JSON.stringify(texto)} → ${esperado ? 'se escribe' : 'bloqueado'} (${motivo})`, () => {
      expect(sePuedeEscribir(campo, texto)).toBe(esperado);
    });
  }
});
