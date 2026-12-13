import { describe, expect, it } from 'vitest';
import {
  bloquesDe7Dias, lunesDe, sumarDias,
  cargaDeSerie, rmEstimado,
  contribucion, volumenPorMusculo, seriesPorSeccion, rmMedioPorMusculo, seriesTotales,
  objetivoDe, estadoObjetivo, porcentajeObjetivo,
  sugerirSerie, sugerirEjercicio,
  estaEstancado, racha, minimoRacha,
  diferencia,
  resumirEntreno, formatearDuracion, cambioPorcentual,
  type Biblioteca, type Ejercicio, type Entreno,
} from './index.ts';

// Músculos (mismos ids que la base de datos)
const PECTORAL = 1, DELT_ANT = 2, DORSAL = 5, REDONDO = 6, BICEPS = 10, BRAQUIAL = 11, TRICEPS = 13;
const PECTORAL_MEDIO = 2; // id de sección

const pressBanca: Ejercicio = {
  id: 'pb', nombre: 'Press banca', pesoCorporal: false, contarIndirectas: true, repsMin: 8, repsMax: 14,
  musculos: [
    { musculoId: PECTORAL, rol: 'principal', factor: 1, seccionId: PECTORAL_MEDIO },
    { musculoId: TRICEPS, rol: 'secundario', factor: 0.25 },
    { musculoId: DELT_ANT, rol: 'secundario', factor: 0.25 },
  ],
};
const dominadas: Ejercicio = {
  id: 'dom', nombre: 'Dominadas', pesoCorporal: true, contarIndirectas: true, repsMin: 8, repsMax: 14,
  musculos: [
    { musculoId: DORSAL, rol: 'principal', factor: 1 },
    { musculoId: REDONDO, rol: 'principal', factor: 1 },
    { musculoId: BICEPS, rol: 'secundario', factor: 0.25 },
    { musculoId: BRAQUIAL, rol: 'secundario', factor: 0.25 },
  ],
};
const biblioteca: Biblioteca = new Map([[pressBanca.id, pressBanca], [dominadas.id, dominadas]]);

const entreno: Entreno = {
  id: 'e1', fecha: '2026-11-30', tipo: 'completo',
  inicio: Date.UTC(2026, 10, 30, 17, 0), fin: Date.UTC(2026, 10, 30, 18, 8, 42),
  ejercicios: [
    { ejercicioId: 'pb', series: [{ kg: 80, reps: 9, rir: 1 }, { kg: 80, reps: 8, rir: 1 }, { kg: 80, reps: 7, rir: 1 }] },
    { ejercicioId: 'dom', series: [
      { kg: 10, reps: 9, rir: 1, pesoCorporalKg: 74.6 },
      { kg: 10, reps: 9, rir: 1, pesoCorporalKg: 74.6 },
      { kg: 0, reps: 6, rir: null, pesoCorporalKg: 74.6, esDropset: true },
    ] },
  ],
};

describe('fechas', () => {
  it('la semana empieza en lunes', () => {
    expect(lunesDe('2026-12-02')).toBe('2026-11-30'); // miércoles → lunes
    expect(lunesDe('2026-11-30')).toBe('2026-11-30');
    expect(lunesDe('2026-12-06')).toBe('2026-11-30'); // domingo
  });
  it('los bloques son de 7 días y el último incluye hoy', () => {
    const b = bloquesDe7Dias('2026-12-02', 2);
    expect(b).toEqual([{ desde: '2026-11-19', hasta: '2026-11-25' }, { desde: '2026-11-26', hasta: '2026-12-02' }]);
  });
  it('cruza el cambio de hora sin perder días', () => {
    expect(sumarDias('2026-10-24', 2)).toBe('2026-10-26');
  });
});

describe('carga y 1RM', () => {
  it('en peso corporal suma tu peso y el lastre', () => {
    expect(cargaDeSerie(dominadas, { kg: 10, reps: 9, rir: 1, pesoCorporalKg: 74.6 })).toBeCloseTo(84.6);
    expect(cargaDeSerie(dominadas, { kg: -20, reps: 9, rir: 1, pesoCorporalKg: 74.6 })).toBeCloseTo(54.6); // asistida
  });
  it('Epley con RIR', () => {
    expect(rmEstimado(80, 9, 1)).toBe(106.7);
    expect(rmEstimado(80, 9, null)).toBeNull(); // dropset
  });
});

describe('volumen por músculo', () => {
  it('principal 1 y secundarios 0,25', () => {
    expect(contribucion(pressBanca)).toEqual(new Map([[PECTORAL, 1], [TRICEPS, 0.25], [DELT_ANT, 0.25]]));
  });
  it('con las indirectas apagadas solo suma al principal', () => {
    expect(contribucion({ ...pressBanca, contarIndirectas: false })).toEqual(new Map([[PECTORAL, 1]]));
  });
  it('el dropset suma reps y tonelaje pero no serie', () => {
    const v = volumenPorMusculo([entreno], biblioteca);
    expect(v.get(PECTORAL)).toEqual({ series: 3, reps: 24, tonelaje: 1920 });
    expect(v.get(TRICEPS)).toEqual({ series: 0.75, reps: 6, tonelaje: 480 });
    expect(v.get(DORSAL)?.series).toBe(2);
    expect(v.get(DORSAL)?.reps).toBe(24);
    expect(v.get(DORSAL)?.tonelaje).toBe(1970.4); // 84,6×9×2 + 74,6×6
    expect(v.get(BICEPS)?.series).toBe(0.5);
    expect(seriesTotales(v)).toBe(9.5);
  });
  it('los entrenos parciales y los de fuera del bloque no cuentan', () => {
    const parcial: Entreno = { ...entreno, id: 'e2', tipo: 'parcial' };
    expect(volumenPorMusculo([parcial], biblioteca).size).toBe(0);
    expect(volumenPorMusculo([entreno], biblioteca, { desde: '2026-12-01', hasta: '2026-12-07' }).size).toBe(0);
  });
  it('series por sección', () => {
    expect(seriesPorSeccion([entreno], biblioteca).get(PECTORAL_MEDIO)).toBe(3);
  });
  it('1RM medio ponderado por la contribución', () => {
    const rm = rmMedioPorMusculo([entreno], biblioteca);
    expect(rm.get(PECTORAL)).toBe(106.7);
    expect(rm.get(DORSAL)).toBe(112.8);
  });
});

describe('objetivos', () => {
  it('personalizado o general', () => {
    const personalizados = new Map([[3, 12]]);
    expect(objetivoDe(3, 8, personalizados)).toBe(12);
    expect(objetivoDe(1, 10, personalizados)).toBe(10);
  });
  it('estado y porcentaje', () => {
    expect(estadoObjetivo(9, 8)).toBe('cumplido');
    expect(estadoObjetivo(5.5, 8)).toBe('en-curso');
    expect(estadoObjetivo(0, 8)).toBe('sin-series');
    expect(estadoObjetivo(3, 0)).toBe('sin-objetivo');
    expect(porcentajeObjetivo(5.5, 8)).toBe(69);
    expect(porcentajeObjetivo(12, 8)).toBe(100);
  });
});

describe('sugerencias (doble progresión con RIR)', () => {
  const reglas = { repsMin: 8, repsMax: 14, rirObjetivo: 1 };
  it('tope del rango con RIR objetivo → aumentar carga y volver a 8', () => {
    expect(sugerirSerie({ kg: 80, reps: 14, rir: 1 }, reglas)).toEqual({ accion: 'aumentar-carga', kg: null, kgAnterior: 80, reps: 8, rir: 1 });
  });
  it('sobra RIR → las reps que sobraron', () => {
    expect(sugerirSerie({ kg: 80, reps: 8, rir: 3 }, reglas)).toMatchObject({ accion: 'mas-reps', kg: 80, reps: 10 });
    expect(sugerirSerie({ kg: 80, reps: 13, rir: 4 }, reglas)).toMatchObject({ reps: 14 }); // sin pasar del tope
  });
  it('justo en el RIR objetivo → +1 rep', () => {
    expect(sugerirSerie({ kg: 80, reps: 10, rir: 1 }, reglas)).toMatchObject({ accion: 'mas-reps', kg: 80, reps: 11 });
  });
  it('por debajo del RIR objetivo → repetir', () => {
    expect(sugerirSerie({ kg: 80, reps: 10, rir: 0 }, reglas)).toMatchObject({ accion: 'repetir', kg: 80, reps: 10 });
  });
  it('título del recuadro e ignora dropsets', () => {
    const s = sugerirEjercicio([{ kg: 80, reps: 14, rir: 1 }, { kg: 80, reps: 12, rir: 1 }, { kg: 60, reps: 8, rir: null, esDropset: true }], reglas);
    expect(s?.titulo).toBe('Aumentar carga');
    expect(s?.series.length).toBe(2);
    expect(sugerirEjercicio([], reglas)).toBeNull();
  });
});

describe('estancamiento', () => {
  it('3 sesiones sin superar el máximo anterior', () => {
    expect(estaEstancado([100, 104, 103, 104, 102])).toBe(true);
    expect(estaEstancado([100, 104, 103, 105, 102])).toBe(false);
    expect(estaEstancado([100, 101, 102])).toBe(false); // pocas sesiones
  });
});

describe('diferencias bajo cada campo', () => {
  it('textos', () => {
    expect(diferencia('kg', 82.5, 80)).toEqual({ texto: '+2,5\u00a0KG', signo: 'sube' });
    expect(diferencia('reps', 10, 14)).toEqual({ texto: '−4', signo: 'baja' });
    expect(diferencia('rir', 0, 2)).toEqual({ texto: 'RIR −2', signo: 'baja' });
    expect(diferencia('reps', 8, 8)).toEqual({ texto: '=', signo: 'igual' });
    expect(diferencia('kg', 80, undefined)).toEqual({ texto: 'SERIE AÑADIDA', signo: 'nueva' });
  });
});

describe('resumen del entreno', () => {
  it('series sin dropsets, reps, tonelaje y duración', () => {
    expect(resumirEntreno(entreno, biblioteca)).toEqual({ ejercicios: 2, series: 5, reps: 48, tonelaje: 3890.4, duracion: 4122 });
    expect(formatearDuracion(4122)).toBe('1:08:42');
    expect(cambioPorcentual(12.6, 12.1)).toBe(4);
    expect(cambioPorcentual(5, 0)).toBeNull();
  });
});

import { ultimaVez, sesionesDeEjercicio, hoyLocal } from './index.ts';

describe('historial', () => {
  const segundo: Entreno = { ...entreno, id: 'e3', fecha: '2026-12-02', ejercicios: [{ ejercicioId: 'pb', series: [{ kg: 82.5, reps: 8, rir: 1 }] }] };
  it('última vez: el entreno completo más reciente con ese ejercicio', () => {
    expect(ultimaVez([entreno, segundo], 'pb')?.fecha).toBe('2026-12-02');
    expect(ultimaVez([entreno, segundo], 'pb', '2026-12-02')?.fecha).toBe('2026-11-30');
    expect(ultimaVez([entreno], 'nada')).toBeNull();
  });
  it('sesiones de un ejercicio con tonelaje, carga máxima y mejor 1RM', () => {
    const s = sesionesDeEjercicio([entreno, segundo], biblioteca, 'dom');
    expect(s.length).toBe(1);
    expect(s[0].numeroSeries).toBe(2);
    expect(s[0].tonelaje).toBe(1970.4);
    expect(s[0].cargaMaxima).toBeCloseTo(84.6);
    expect(s[0].mejorRm).toBe(112.8);
  });
  it('hoy en hora local', () => {
    expect(hoyLocal(new Date(2026, 11, 2, 23, 30))).toBe('2026-12-02');
  });
});

it('racha: objetivo menos 2 días, mínimo 1; la semana en curso no la rompe', () => {
  // hoy jueves 2026-12-03; semanas: 30-nov (2 días), 23-nov (2), 16-nov (1) con objetivo 4 → mínimo 2
  const dias = ['2026-12-01', '2026-12-02', '2026-11-24', '2026-11-26', '2026-11-17'];
  expect(racha(dias, '2026-12-03', 4)).toBe(2);
  expect(racha(['2026-11-24', '2026-11-26'], '2026-12-03', 4)).toBe(1);
  expect(racha(['2026-11-17'], '2026-12-03', 2)).toBe(0);
  expect(minimoRacha(2)).toBe(1);
  expect(minimoRacha(5)).toBe(3);
});

it('sugerencias: bajar carga y subir solo cuando llegan todas', () => {
  const reglas = { repsMin: 8, repsMax: 12, rirObjetivo: 1 };
  const bajas = [{ kg: 80, reps: 6, rir: 0 }, { kg: 80, reps: 7, rir: 0 }];
  expect(sugerirEjercicio(bajas, { ...reglas, bajarSi: 0 })!.titulo).toBe('Bajar carga');
  const mixtas = [{ kg: 80, reps: 12, rir: 1 }, { kg: 80, reps: 10, rir: 1 }];
  expect(sugerirEjercicio(mixtas, { ...reglas, subirCon: 'primera' })!.titulo).toBe('Aumentar carga');
  expect(sugerirEjercicio(mixtas, { ...reglas, subirCon: 'todas' })!.titulo).toBe('Mantener carga · +reps');
});

it('estancamiento con mejora mínima', () => {
  expect(estaEstancado([100, 100.5, 100.4, 100.6], 3, 1)).toBe(true);
  expect(estaEstancado([100, 100.5, 100.4, 102], 3, 1)).toBe(false);
});

import { ejerciciosDelResumen, aKilos, aUnidad, pesoEn, pesoParaCasilla } from './index.ts';

describe('resumen: flecha y récord por ejercicio', () => {
  const sesion = (id: string, fecha: string, kg: number, reps: number): Entreno => ({
    id, fecha, tipo: 'completo', inicio: null, fin: null,
    ejercicios: [{ ejercicioId: 'pb', series: [{ kg, reps, rir: 1 }, { kg: kg - 10, reps, rir: 1 }] }],
  });
  const a = sesion('a', '2026-11-01', 80, 8);
  const b = sesion('b', '2026-11-08', 90, 8);
  it('primera vez: NUEVO y sin récord', () => {
    expect(ejerciciosDelResumen(a, [], biblioteca)[0]).toMatchObject({ flecha: 'nuevo', record: false, series: 2 });
  });
  it('mejor que la última y que nunca: sube y récord', () => {
    expect(ejerciciosDelResumen(b, [a], biblioteca)[0]).toMatchObject({ flecha: 'sube', record: true });
  });
  it('dentro del 1 % cuenta como igual', () => {
    const c = sesion('c', '2026-11-15', 90.5, 8);
    expect(ejerciciosDelResumen(c, [a, b], biblioteca)[0].flecha).toBe('igual');
  });
  it('baja frente a la última aunque supere sesiones más antiguas: sin récord', () => {
    const c = sesion('c', '2026-11-15', 85, 8);
    expect(ejerciciosDelResumen(c, [a, b], biblioteca)[0]).toMatchObject({ flecha: 'baja', record: false });
  });
  it('los dropsets no cuentan como serie', () => {
    expect(ejerciciosDelResumen(entreno, [], biblioteca)[1].series).toBe(2);
  });
});

describe('kilos y libras', () => {
  it('se guarda en kilos y se enseña en libras', () => {
    expect(aUnidad(100, 'lb')).toBeCloseTo(220.462, 3);
    expect(aKilos(220.462, 'lb')).toBe(100);
    expect(aKilos(82.5, 'kg')).toBe(82.5);
    expect(pesoEn(100, 'lb')).toBe('220,5');
    expect(pesoEn(82.5, 'kg')).toBe('82,5');
    expect(pesoParaCasilla(100, 'lb')).toBe('220,5');
  });
  it('ida y vuelta sin perder más de 0,03 kg', () => {
    for (const kg of [2.5, 20, 61.25, 142.5, 300]) expect(Math.abs(aKilos(Number(pesoParaCasilla(kg, 'lb').replace(',', '.')), 'lb') - kg)).toBeLessThan(0.03);
  });
});

import { buscarTiposCardio, cardioSePuedeEscribir, distanciaDeTramo, tiposCardio, totalCardio, valorCardioValido } from './index.ts';

describe('cardio', () => {
  it('distancia automática con velocidad × tiempo', () => {
    expect(distanciaDeTramo({ duracion: 15 * 60, velocidad: 6 })).toBe(1.5);
    expect(distanciaDeTramo({ duracion: 600, distancia: 2.2, velocidad: 6 })).toBe(2.2);
    expect(distanciaDeTramo({ duracion: 600, nivel: 8 })).toBeNull();
    expect(totalCardio([{ duracion: 300, velocidad: 5 }, { duracion: 900, velocidad: 6 }, { duracion: 300, velocidad: 4.5 }])).toEqual({ minutos: 25, km: 2.3 });
    expect(totalCardio([{ duracion: 1200, nivel: 10 }])).toEqual({ minutos: 20, km: null });
  });
  it('topes de cada dato (valores límite)', () => {
    const casos: [Parameters<typeof valorCardioValido>[0], string, boolean][] = [
      ['duracion', '1', true], ['duracion', '0', false], ['duracion', '300', true], ['duracion', '301', false], ['duracion', '2,5', false],
      ['velocidad', '0', true], ['velocidad', '30', true], ['velocidad', '30,1', false], ['velocidad', '-1', false],
      ['inclinacion', '-5', true], ['inclinacion', '-5,1', false], ['inclinacion', '25', true], ['inclinacion', '25,5', false],
      ['nivel', '1', true], ['nivel', '0', false], ['nivel', '30', true], ['nivel', '31', false], ['nivel', '2,5', false],
      ['ritmo', '250', true], ['ritmo', '251', false], ['distancia', '100', true], ['distancia', '100,01', false],
      ['velocidad', '', true], ['velocidad', 'abc', false],
    ];
    for (const [campo, texto, ok] of casos) expect([campo, texto, valorCardioValido(campo, texto)]).toEqual([campo, texto, ok]);
  });
  it('al escribir no deja meter cifras de más', () => {
    expect(cardioSePuedeEscribir('duracion', '120')).toBe(true);
    expect(cardioSePuedeEscribir('duracion', '1200')).toBe(false);
    expect(cardioSePuedeEscribir('velocidad', '12,5')).toBe(true);
    expect(cardioSePuedeEscribir('velocidad', '12,55')).toBe(false);
    expect(cardioSePuedeEscribir('inclinacion', '-3')).toBe(true);
    expect(cardioSePuedeEscribir('nivel', '123')).toBe(false);
  });
  it('el buscador encuentra tipos en español, inglés y propios', () => {
    const tipos = tiposCardio([{ id: 'p1', nombre: 'Bici de aire', campos: ['nivel'] }]);
    expect(buscarTiposCardio('eliptica', tipos).map((t) => t.id)).toEqual(['eliptica']);
    expect(buscarTiposCardio('treadmill', tipos).map((t) => t.id)).toEqual(['cinta-andar', 'cinta-correr']);
    expect(buscarTiposCardio('aire', tipos).map((t) => t.id)).toEqual(['p1']);
    expect(buscarTiposCardio('el', tipos)).toEqual([]);
  });
});
