/**
 * Rutinas predefinidas: plantillas con ejercicios de la biblioteca base (por su id de catálogo)
 * y las series de cada uno. No se guardan en la base de datos: se pueden empezar tal cual
 * o copiar a tus rutinas para editarlas.
 */
export interface Predefinida {
  id: string;
  nombre: string;
  descripcion: string;
  ejercicios: { catalogoId: number; series: number }[];
}

const e = (catalogoId: number, series: number) => ({ catalogoId, series });

export const PREDEFINIDAS: Predefinida[] = [
  { id: 'empuje', nombre: 'Empuje', descripcion: 'PECHO · HOMBRO · TRÍCEPS',
    ejercicios: [e(9, 3), e(18, 3), e(51, 3), e(48, 3), e(2, 2), e(69, 3)] },
  { id: 'traccion', nombre: 'Tracción', descripcion: 'ESPALDA · DELTOIDES POSTERIOR · BÍCEPS',
    ejercicios: [e(24, 3), e(39, 3), e(29, 3), e(44, 3), e(56, 3), e(60, 2)] },
  { id: 'pierna', nombre: 'Pierna', descripcion: 'CUÁDRICEPS · ISQUIOS · GLÚTEO · GEMELO',
    ejercicios: [e(83, 3), e(95, 3), e(81, 3), e(79, 3), e(91, 3), e(104, 3)] },
  { id: 'anterior', nombre: 'Anterior', descripcion: 'CADENA ANTERIOR · CUÁDRICEPS · PECHO · HOMBRO · BÍCEPS',
    ejercicios: [e(87, 3), e(79, 2), e(9, 3), e(53, 3), e(46, 3), e(55, 3), e(108, 2)] },
  { id: 'posterior', nombre: 'Posterior', descripcion: 'CADENA POSTERIOR · ISQUIOS · GLÚTEO · ESPALDA · TRÍCEPS',
    ejercicios: [e(95, 3), e(92, 3), e(98, 3), e(25, 3), e(30, 3), e(43, 3), e(69, 2)] },
  { id: 'full-body', nombre: 'Full body', descripcion: 'CUERPO COMPLETO',
    ejercicios: [e(83, 3), e(9, 3), e(39, 3), e(51, 2), e(95, 2), e(60, 2), e(69, 2)] },
];
