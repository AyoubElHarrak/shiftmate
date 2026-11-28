// src/data/convenios.js
//
// Convenios colectivos y referencias precargadas para crear un perfil en un
// minuto. Las cifras son APROXIMADAS: sirven de punto de partida y cada
// persona debe comprobarlas con su nómina o con el texto del convenio.
//
// Cómo añadir o actualizar uno:
//   - Copia una entrada, cambia `id`, `name`, `year`, `source` y `sourceUrl`.
//   - `status`:
//       'oficial'   → cifras comprobadas en la norma publicada (BOE…)
//       'revisar'   → cifras tomadas de una fuente secundaria; hay que
//                     confirmarlas en el BOE antes de darlas por buenas
//       'plantilla' → sin cifras: el sueldo depende de la provincia o de la
//                     empresa, y la persona las rellena con su nómina
//   - `values` usa los mismos campos que un perfil de trabajo (ver
//     ProfileScreen). Los importes por hora se calculan como
//     (sueldo mensual × 12) / horas al año, y `notes` explica de dónde salen.
//   - Revisa las cifras cada año (normalmente en enero o cuando se publica
//     la revisión salarial en el BOE).
//
// Los textos (name, notes…) están en español y se traducen con t() en la
// pantalla, así que cada texto nuevo necesita su traducción en en.js y ca.js.

export const REGCON_URL = 'https://expinterweb.mites.gob.es/regcon/'

export const CONVENIOS = [
  {
    id: 'smi-2026',
    name: 'Salario mínimo (SMI)',
    sector: 'Cualquier sector',
    scope: 'Estatal',
    year: 2026,
    status: 'oficial',
    source: 'Real Decreto 126/2026 (BOE): 1.221 € al mes en 14 pagas',
    sourceUrl: 'https://www.boe.es/eli/es/rd/2026/02/18/126/con',
    keywords: 'smi minimo minima general cualquiera',
    notes: 'Precio por hora calculado con 1.826 horas al año (40 h a la semana). El SMI no fija pluses: los de nocturnidad y festivos los pone tu convenio.',
    values: {
      hourlyRate: 8.02,
      contractHours: 40,
      extraPaysCount: 2,
      extraPayAmount: 1221,
      extraPaysMode: 'months'
    }
  },
  {
    id: 'seguridad-privada-2026',
    name: 'Seguridad privada · Vigilante',
    sector: 'Seguridad',
    scope: 'Estatal',
    year: 2026,
    status: 'revisar',
    source: 'Convenio colectivo estatal de empresas de seguridad 2026-2030 (cifras de un resumen publicado, pendientes de comprobar en el BOE)',
    sourceUrl: 'https://turnozo.com/es/blog/convenio-seguridad-privada',
    keywords: 'vigilante seguridad guarda escolta vigilancia',
    notes: 'Salario base 1.161,28 € + peligrosidad 24,08 € al mes, con 1.782 horas al año. Tres pagas extra (marzo, julio y Navidad). Transporte y vestuario como conceptos que no tributan.',
    values: {
      hourlyRate: 7.98,
      extraNightRate: 1.26,
      extraHolidayRate: 1.02,
      contractHours: 40,
      extraPaysCount: 3,
      extraPayAmount: 1185.36,
      extraPaysMode: 'months',
      otherConcepts: [
        { description: 'Plus transporte', amount: '137.81' },
        { description: 'Plus vestuario', amount: '112.28' }
      ]
    }
  },
  ...[
    ['hosteleria', 'Hostelería', 'Hostelería', 'camarero camarera cocinero cocina bar restaurante hotel cafeteria hospitality'],
    ['comercio', 'Comercio', 'Comercio', 'tienda dependiente dependienta cajero cajera supermercado retail'],
    ['limpieza', 'Limpieza de edificios y locales', 'Limpieza', 'limpiador limpiadora cleaning'],
    ['sanidad-privada', 'Sanidad privada', 'Sanidad', 'enfermero enfermera hospital clinica auxiliar tcae medico healthcare'],
    ['dependencia', 'Atención a la dependencia (residencias, ayuda a domicilio)', 'Dependencia', 'gerocultor gerocultora residencia mayores cuidador cuidadora sad'],
    ['contact-center', 'Contact center (teleoperación)', 'Contact center', 'teleoperador teleoperadora call center telemarketing atencion al cliente']
  ].map(([id, name, sector, keywords]) => ({
    id,
    name,
    sector,
    scope: 'Provincial o de empresa',
    year: null,
    status: 'plantilla',
    keywords,
    source: 'El sueldo y los pluses cambian según la provincia o la empresa: cópialos de tu nómina o búscalo en REGCON.',
    sourceUrl: REGCON_URL,
    notes: '',
    values: { contractHours: 40, extraPaysCount: 2, extraPaysMode: 'months' }
  }))
]

// Minúsculas y sin tildes, para buscar «hostelería» escribiendo «hosteleria»
export const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/**
 * Convenios que contienen todas las palabras buscadas en su nombre, sector o
 * palabras clave (en español y en el idioma de la app, con `translate`).
 */
export function searchConvenios(query, translate = s => s, list = CONVENIOS) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.filter(c => {
    const hay = normalize([c.name, c.sector, c.keywords, translate(c.name), translate(c.sector)].join(' '))
    return words.every(w => hay.includes(w))
  })
}

export const findConvenio = id => CONVENIOS.find(c => c.id === id)

/**
 * Perfil de trabajo listo para guardar a partir de un convenio.
 * Los campos que el convenio no trae se quedan a 0 / vacíos.
 */
export function jobFromConvenio(convenio, { id, name } = {}) {
  const v = convenio?.values || {}
  return {
    id: id || Date.now().toString(),
    name: name || convenio?.sector || '',
    hourlyRate: v.hourlyRate || 0,
    extraNightRate: v.extraNightRate || 0,
    extraHolidayRate: v.extraHolidayRate || 0,
    contractHours: v.contractHours || 0,
    weeklyHoursLimit: v.weeklyHoursLimit || 0,
    overtimeRate: v.overtimeRate || 0,
    irpfReduction: v.irpfReduction || 0,
    socialSecurityReduction: v.socialSecurityReduction || 0,
    earningsExtras: (v.earningsExtras || []).map(c => ({ ...c })),
    deductionExtras: (v.deductionExtras || []).map(c => ({ ...c })),
    otherConcepts: (v.otherConcepts || []).map(c => ({ ...c })),
    extraPaysCount: v.extraPaysCount || 0,
    extraPayAmount: v.extraPayAmount || 0,
    extraPaysMode: v.extraPaysMode === 'prorated' ? 'prorated' : 'months',
    convenioId: convenio?.id
  }
}
