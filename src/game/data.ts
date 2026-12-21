import {
  CarTypeDef,
  DevConfig,
  GameConfig,
  OutfitDef,
  PropertyLot,
  WeaponDef,
  WeaponMod,
} from './types';

export const TW = 340;
export const TH = 316;
export const DX = 80;
export const DY = 90;
export const T = 16;
export const WW = TW * T;
export const WH = TH * T;

export const PT = 11;
export const RW = 4;
export const CX0 = 63;
export const CY0 = 27;
export const NCX = 11;
export const NCY = 8;
export const CXE = CX0 + PT * NCX + RW - 1;
export const CYE = CY0 + PT * NCY + RW - 1;

export const inCity = (x: number, y: number) =>
  x >= CX0 && x <= CXE && y >= CY0 && y <= CYE;

export const SOL_TILES = new Set([2, 4, 6, 7, 10, 11, 15]);
export const BLOCK_BULLET_TILES = new Set([2, 4, 7, 10, 11]);
export const TILE_HP_INIT: Record<number, number> = {
  2: 3,
  4: 10,
  10: 2,
  11: 5,
  15: 3,
};

export const MINIMAP_COLORS = [
  '#5f7f3c', // 0 grass
  '#3f5b2c', // 1 forest floor
  '#1f4d2a', // 2 pine tree
  '#383840', // 3 asphalt road
  '#c9ad85', // 4 wall
  '#9b9a92', // 5 sidewalk
  '#2d6fa8', // 6 water
  '#6b6358', // 7 rock/mountain
  '#8a9a3f', // 8 scrub/meadow
  '#5b3a1e', // 9 door
  '#a9783c', // 10 crate/furniture
  '#c2a878', // 11 adobe wall
  '#7d6a50', // 12 interior floor
  '#8a6d44', // 13 dirt road
  '#6a5f50', // 14 rubble
  '#8a5a2a', // 15 fence/wood
  '#947451', // 16 bridge plank/concrete
  '#434852', // 17 tarmac/runway
];

export const SH: Record<string, [string, string, string?]> = {
  '1,1': ['home', 'Casa', '#3f7d9a'],
  '2,1': ['arm', 'Armería', '#9a3f3f'],
  '3,1': ['farm', 'Farmacia', '#3f9a5a'],
  '2,2': ['car', 'Agencia de Autos'],
  '3,2': ['tal', 'Taller', '#8a8a3f'],
  '4,2': ['hosp', 'Hospital General', '#4a6ab0'],
  '4,3': ['ropa', 'Claudia', '#d86aa8'],
  '1,0': ['pan', 'Panadería La Espiga', '#d8a050'],
  '3,4': ['casino', 'El Casino', '#7a1f3a'],
  '2,4': ['disco', 'Fiesta Disco', '#3a1f7a'],
  '4,4': ['park', 'Plaza E. Zapata'],
  '2,5': ['est', 'Estadio E. Portillo'],
  '7,6': ['tienda', 'Mi Bodega Aurrerá', '#2f6fbd'],
  '6,2': ['cafe', 'Cafetería Los Lobos', '#a05a2a'],
  '7,4': ['hotel', 'Hotel Casa Grande', '#8a4a8a'],
  '5,5': ['mar', 'Mariscos Sinaloa', '#c0603a'],
  '8,5': ['igl', 'Catedral San Pedro', '#c9b99a'],
  '6,7': ['super', 'Súper San Lorenzo', '#3a8a8a'],
  '0,6': ['cafe', 'Lonchería La Plaza', '#b56c35'],
  '5,1': ['pan', 'Café El Pino', '#9e6234'],
  '9,1': ['cafe', 'Tacos El Norte', '#c95e2d'],
  '9,3': ['hotel', 'Motel Sierra Alta', '#6f4a8e'],
  '9,5': ['super', 'Mercado Madera Este', '#2f8a6e'],
  '10,2': ['park', 'Parque Los Álamos'],
  '10,4': ['tal', 'Llantas y Taller Sur', '#7d7a36'],
  '10,6': ['tienda', 'Súper Periférico', '#c6362c'],
};

export const ROOF_COLORS = [
  '#a0522d',
  '#8b6f47',
  '#7d8c9a',
  '#b5835a',
  '#6b7a5a',
  '#9c6b6b',
];

export const VN = [
  'C. 21a',
  'C. 22a',
  'C. 23a',
  'C. 24a',
  'C. Primera',
  'C. Segunda',
  'C. Tercera',
  'C. Quinta',
  'C. Séptima',
  'C. Décima Séptima',
  'C. Novena',
  'C. Onceava',
  'Periférico Este',
];

export const HN = [
  'Independencia',
  'Hidalgo',
  'Juárez',
  'Mina',
  'Guerrero',
  'Aldama',
  'Allende',
  'Ahumada',
  '5 de Mayo',
  'José María Mari',
  'Carretera 16',
];

export const RANCH_HOUSE_X = 78;
export const RANCH_HOUSE_Y = -32;
export const RANCH_CORRAL = { x: 91, y: -32, w: 18, h: 11, gateX: 108, gateY: -27 };
export const FARM_PLOT = { x: 128, y: 6, w: 24, h: 20, gateX: 140, gateY: 25 };

export const RANCH_FURNITURE_TILES: Array<[number, number]> = [
  [1, 1], [2, 1], [1, 2], [2, 2], // cama doble
  [4, 1], [5, 1], [5, 2],         // ropero
  [3, 3], [4, 3],                 // mesa
  [1, 4], [1, 5],                 // estufa y refrigerador
  [3, 4], [4, 4], [5, 4],         // sofá
];

export const MIL_FACILITIES_DEF = [
  { id: 'barracks', name: 'Dormitorios', x: 94, y: 124, w: 7, h: 5, c: '#9a805e', dx: 3 },
  { id: 'hq', name: 'Comandancia', x: 104, y: 124, w: 7, h: 5, c: '#777f86', dx: 3 },
  { id: 'armory', name: 'Armería militar', x: 114, y: 124, w: 7, h: 5, c: '#8b5148', dx: 3 },
  { id: 'garage', name: 'Garaje militar', x: 94, y: 135, w: 7, h: 5, c: '#66734d', dx: 3 },
  { id: 'mess', name: 'Comedor', x: 104, y: 135, w: 7, h: 5, c: '#a17b4e', dx: 3 },
  { id: 'clinic', name: 'Enfermería', x: 114, y: 135, w: 7, h: 5, c: '#d0d0c0', dx: 3 },
  { id: 'fuel', name: 'Gasolinera militar', x: 123, y: 124, w: 5, h: 5, c: '#526b70', dx: 2 },
  { id: 'mil_cells', name: 'Prisión militar', x: 114, y: 141, w: 7, h: 5, c: '#59636d', dx: 3 },
];

export const POLICE_FACILITIES_DEF = [
  { id: 'pol_hq', name: 'Comandancia', x: 67, y: 125, w: 5, h: 5, c: '#315d91', dx: 2 },
  { id: 'pol_garage', name: 'Garaje policial', x: 74, y: 125, w: 6, h: 5, c: '#777f86', dx: 2 },
  { id: 'pol_armory', name: 'Armería', x: 67, y: 133, w: 5, h: 5, c: '#8b5148', dx: 2 },
  { id: 'pol_lockers', name: 'Armarios y vestidores', x: 74, y: 133, w: 5, h: 5, c: '#71869a', dx: 2 },
  { id: 'pol_cells', name: 'Celdas', x: 67, y: 143, w: 5, h: 5, c: '#777f86', dx: 2 },
];

export const POLICE_INTERIOR_FURNITURE: Array<[number, number]> = [
  [68, 126], [69, 126], [70, 127], [68, 128],
];

export const PROPERTY_LOTS_DEF: Array<Omit<PropertyLot, 'owned' | 'built' | 'progress' | 'furniture'>> = [
  { id: 'lote_a', x: 18, y: 52, name: 'Colonia Los Pinos', price: 2600 },
  { id: 'lote_b', x: 28, y: 52, name: 'Colonia Los Pinos II', price: 3200 },
  { id: 'lote_c', x: 38, y: 52, name: 'Camino del Valle', price: 3900 },
  { id: 'lote_d', x: 18, y: 66, name: 'Valle Verde', price: 4500 },
  { id: 'lote_e', x: 30, y: 66, name: 'Valle Verde II', price: 5200 },
  { id: 'lote_f', x: 42, y: 66, name: 'Carretera vieja', price: 6000 },
  { id: 'lote_g', x: 18, y: 80, name: 'Mirador de Madera', price: 7200 },
  { id: 'lote_h', x: 32, y: 80, name: 'Mirador del bosque', price: 8500 },
];

export const BUILD_COST = { wood: 12, cement: 10, steel: 5, glass: 4 };

export const WEAPONS: WeaponDef[] = [
  { id: 0, n: 'Puños', d: 6, rg: 20, rt: 0.45, m: 1, price: 0, desc: 'Defensa cuerpo a cuerpo' },
  { id: 1, n: 'Navaja', d: 15, rg: 22, rt: 0.35, m: 1, price: 0, desc: 'Corta distancia, silenciosa' },
  { id: 2, n: 'Glock 9mm', d: 14, mag: 15, rt: 0.22, sp: 340, sc: 0.07, a: 'a9', price: 0, desc: 'Pistola semiautomática confiable' },
  { id: 3, n: 'AK-47 7.62', d: 22, mag: 30, rt: 0.09, sp: 420, sc: 0.11, a: 'a76', price: 950, desc: 'Rifle automático de alto impacto' },
  { id: 4, n: 'Revólver Colt .357', d: 42, mag: 6, rt: 0.6, sp: 400, sc: 0.04, a: 'a357', price: 650, desc: 'Gran potencia y precisión' },
  { id: 5, n: 'Granada', d: 90, rt: 0.9, g: 1, price: 120, desc: 'Explosivo de fragmentación' },
  { id: 6, n: 'Bate de béisbol', d: 18, rg: 24, rt: 0.55, m: 1, price: 140, desc: 'Golpe contundente de alcance medio' },
  { id: 7, n: 'Machete', d: 22, rg: 24, rt: 0.4, m: 1, price: 210, desc: 'Herramienta de sierra muy afilada' },
  { id: 8, n: 'Subfusil UZI', d: 11, mag: 25, rt: 0.06, sp: 360, sc: 0.14, a: 'a9', price: 780, desc: 'Cadencia altísima a corta distancia' },
  { id: 9, n: 'Escopeta', d: 12, pel: 6, mag: 6, rt: 0.9, sp: 330, sc: 0.16, a: 'a12', price: 820, desc: '6 perdigones devastadores de cerca' },
  { id: 10, n: 'Rifle de caza', d: 80, mag: 5, rt: 1.1, sp: 700, sc: 0.01, a: 'a30', price: 1350, desc: 'Mira telescópica [V] y largo alcance' },
];

export const WEAPON_MODS: WeaponMod[] = [
  { id: 'mira', name: 'Mira táctica', price: 240, desc: 'Reduce la dispersión a la mitad' },
  { id: 'silenciador', name: 'Silenciador', price: 320, desc: 'Evita alertar a la policía cercana' },
  { id: 'cargador', name: 'Cargador extendido', price: 260, desc: '+50% capacidad del cargador' },
];

export const ITEM_NAMES: Record<string, string> = {
  a9: 'balas 9mm',
  a76: 'balas 7.62',
  a357: 'balas .357',
  a12: 'cartuchos cal. 12',
  a30: 'balas .30-06',
  band: 'venda',
  med: 'botiquín',
  money: 'pesos',
  g: 'granada',
  meat: 'carne',
  wood: 'madera',
  cement: 'cemento',
  steel: 'acero',
  glass: 'vidrio',
  seeds: 'semillas',
  key: 'llave',
};

export const CAR_TYPES: Record<string, CarTypeDef> = {
  pickup: { c: '#8a5a2a', mul: 0.98, hp: 140, len: 26, label: 'Pickup Sierra', price: 1800 },
  suv: { c: '#232a33', mul: 1.1, hp: 150, len: 25, label: 'SUV Ejecutiva', price: 2400 },
  moto: { c: '#c0392b', mul: 1.38, hp: 65, len: 15, label: 'Motocicleta', price: 1100 },
  truck: { c: '#b5651d', mul: 0.72, hp: 230, len: 34, label: 'Troca Maderera', price: 3200 },
  sport: { c: '#d92626', mul: 1.52, hp: 90, len: 23, label: 'Deportivo GT', price: 4200 },
  taxi: { c: '#e8b923', mul: 1.02, hp: 115, len: 24, label: 'Taxi Madera', price: 1600 },
  civil: { c: '#4c7aa8', mul: 0.95, hp: 100, len: 22, label: 'Sedán', price: 1300 },
  pol: { c: '#1f3f72', mul: 1.25, hp: 170, len: 25, label: 'Patrulla Municipal', price: 0 },
  mil: { c: '#4a5a3a', mul: 1.18, hp: 260, len: 28, label: 'Humvee Militar', price: 0 },
  amb: { c: '#e8eef2', mul: 1.15, hp: 150, len: 27, label: 'Ambulancia', price: 0 },
};

export const OUTFITS: OutfitDef[] = [
  { n: 'Básico', p: 0, sh: '#2f6fb5', pp: '#2b2b3a', ph: '' },
  { n: 'Guayabera y jeans', p: 180, sh: '#f4f0e0', pp: '#2c4a7a', ph: '' },
  { n: 'Atuendo vaquero', p: 320, sh: '#a0522d', pp: '#3a2a1a', ph: '#8a5a2a' },
  { n: 'Playera negra y gorra', p: 150, sh: '#222222', pp: '#1a1a1a', ph: '#2e86c1' },
  { n: 'Chamarra roja', p: 240, sh: '#c0392b', pp: '#1a1a1a', ph: '' },
  { n: 'Camisa verde y caqui', p: 200, sh: '#27ae60', pp: '#b09660', ph: '' },
  { n: 'Traje formal', p: 600, sh: '#1f3a6a', pp: '#1f3a6a', ph: '' },
  { n: 'Look Claudia (rosa)', p: 380, sh: '#d86aa8', pp: '#f4f0e0', ph: '#d86aa8' },
  { n: 'Ropa de monte', p: 260, sh: '#4a5a3a', pp: '#3a3a2a', ph: '#4a5a3a' },
];

export const POLICE_RANKS = [
  'Cadete',
  'Oficial',
  'Cabo',
  'Sargento',
  'Subinspector',
  'Comandante',
];

export const MIL_RANKS = [
  'Recluta',
  'Soldado',
  'Cabo',
  'Sargento',
  'Teniente',
  'Capitán',
  'Mayor',
];

export const DIALOGUES: Record<string, string[]> = {
  gen: [
    '¡Qué onda!',
    'Hoy hace buen día, ¿verdad?',
    'Ya viste cómo anda el tráfico…',
    'Ay, qué cansancio.',
    '¿Sabes dónde queda la Armería?',
    'Dicen que hay lobos en la sierra.',
    'Madera es bien tranquilo… casi siempre.',
    'Me voy a echar unos tacos.',
    'Los pinos de la sierra están hermosos.',
    'Ya casi es hora de comer.',
    '¿Ya vio la piña del parque?',
    'Qué bonito el venado de la entrada.',
  ],
  noche: [
    'Ya es tarde, mejor me voy a casa.',
    'Qué oscuro está hoy…',
    'Dicen que hay fiesta en la disco.',
  ],
  miedo: ['¡Ayuda!', '¡No me hagan daño!', '¡Llamen a la policía!'],
  arma: ['¡Guarde esa arma, joven!', 'Oiga, ¿qué trae ahí?'],
  auto: ['¡Fíjate por dónde vas!', '¡Maneje con cuidado!'],
};

export const JOB_DIALOGUES: Record<string, string[]> = {
  Maderero: ['Hoy cortamos pino todo el día.'],
  Mecánico: ['Ese motor ya no da más.'],
  Taxista: ['Hoy hubo buen movimiento.'],
  Mesero: ['Hoy hay mucha gente en el centro.'],
  Maestra: ['Los niños están muy inquietos.'],
  Ganadero: ['Las vacas amanecieron inquietas.'],
  Cajero: ['Hoy cobré puro billete chico.'],
  Comerciante: ['Las ventas andan flojas.'],
  Obrero: ['A ver si hoy acabamos la obra.'],
  'Ama de casa': ['Tengo que hacer de comer.'],
  Estudiante: ['Tengo tarea de matemáticas.'],
  'Obrero de construcción': ['Hay mucho que reparar.'],
};

export const CRIME_LINES: Record<string, string[]> = {
  disparos: [
    'Se escucharon disparos por {c}. ¡Cuídense!',
    'Balacera cerca de {c}, no salgan.',
  ],
  muerte: ['Encontraron a una persona sin vida cerca de {c}.'],
  robo: ['Reportan robo de vehículo por {c}.'],
  arresto: ['La corporación realizó una detención por {c}.'],
};

export const NPC_FIRST_NAMES = [
  'Juan', 'Pedro', 'Luis', 'Carlos', 'Jorge', 'Miguel', 'José', 'Rafael',
  'Ramón', 'Sergio', 'Mateo', 'Andrés', 'María', 'Ana', 'Lupita', 'Sofía',
  'Valeria', 'Fernanda', 'Rosa', 'Elena', 'Carmen', 'Paola', 'Lucía', 'Brenda',
];

export const NPC_LAST_NAMES = [
  'García', 'López', 'Hernández', 'Martínez', 'Pérez', 'Gómez', 'Sánchez',
  'Ramírez', 'Flores', 'Rivera', 'Chávez', 'Morales', 'Mendoza', 'Vargas',
  'Aguirre', 'Reyes', 'Ortega', 'Salazar', 'Castillo', 'Herrera',
];

export const NPC_JOBS = [
  'Maderero', 'Mecánico', 'Taxista', 'Mesero', 'Maestra', 'Ganadero',
  'Cajero', 'Comerciante', 'Obrero', 'Ama de casa', 'Estudiante',
  'Obrero de construcción',
];

export const RADIO_STATIONS = [
  { n: 'Radio Madera FM', bpm: 112, t: 196, b: [0, 0, 7, 5], l: [7, 9, 12, 9, 7, 5, 4, 5], w: 'triangle' as OscillatorType },
  { n: 'Rancheras de la Sierra', bpm: 92, t: 220, b: [0, 7, 0, 5], l: [12, 12, 9, 7, 9, 7, 4, 2], w: 'square' as OscillatorType },
  { n: 'Rock Pinos 98.7', bpm: 128, t: 165, b: [0, 0, 3, 5], l: [12, 15, 12, 10, 12, 15, 17, 15], w: 'sawtooth' as OscillatorType },
];

export const RADIO_CALLS = {
  pol: [
    { type: 'accidente', name: 'Accidente de tránsito', desc: 'Central: reporte de choque con posibles lesionados. Acude y asegura el área.', kind: 'inspect' as const },
    { type: 'choque', name: 'Choque en carretera', desc: 'Central: dos vehículos colisionaron. Revisa el punto y auxilia a los ocupantes.', kind: 'inspect' as const },
    { type: 'secuestro', name: 'Posible secuestro', desc: 'Central: testigos reportan a una persona privada de su libertad. Detén al sospechoso.', kind: 'arrest' as const },
    { type: 'busqueda', name: 'Persona desaparecida', desc: 'Central: se reportó una persona desaparecida. Inspecciona la zona señalada.', kind: 'inspect' as const },
    { type: 'rescate', name: 'Rescate ciudadano', desc: 'Central: ciudadano necesita apoyo en un sector aislado. Llega al punto.', kind: 'inspect' as const },
    { type: 'fuga', name: 'Sospechoso en fuga', desc: 'Central: unidad solicita apoyo para interceptar a un sospechoso armado.', kind: 'arrest' as const },
    { type: 'apoyo', name: 'Apoyo a patrulla', desc: 'Central: una unidad pide respaldo. Acude y asegura el perímetro.', kind: 'inspect' as const },
  ],
  mil: [
    { type: 'accidente', name: 'Accidente de convoy', desc: 'Mando: reporte de incidente de convoy. Inspecciona el sitio.', kind: 'inspect' as const },
    { type: 'choque', name: 'Vehículo siniestrado', desc: 'Mando: unidad fuera de ruta tras colisión. Acude y asegura la zona.', kind: 'inspect' as const },
    { type: 'secuestro', name: 'Personal retenido', desc: 'Mando: posible retención ilegal. Neutraliza o detén al responsable.', kind: 'arrest' as const },
    { type: 'incursion', name: 'Incursión en la sierra', desc: 'Mando: actividad armada detectada en los pinos. Despeja el área.', kind: 'clear' as const },
    { type: 'apoyo', name: 'Refuerzo táctico', desc: 'Mando: solicita presencia inmediata en punto de control.', kind: 'inspect' as const },
  ],
};

export const DEFAULT_CONFIG: GameConfig = {
  zm: 1,
  sfx: 1,
  music: 1,
  vol: 0.75,
  rv: 0.38,
  bs: 1,
  bo: 0.9,
  lay: 'der',
  showTouch: 'auto',
  weather: 'despejado',
  autoTime: 1,
  keys: {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    use: 'KeyE',
    car: 'KeyF',
    reload: 'KeyR',
    heal: 'KeyQ',
    crouch: 'KeyC',
    sprint: 'ShiftLeft',
    horn: 'KeyH',
    lights: 'KeyL',
    siren: 'KeyJ',
    map: 'KeyM',
    phone: 'KeyP',
    inv: 'KeyI',
    radio: 'KeyN',
    lock: 'KeyU',
    sniper: 'KeyV',
    trans: 'KeyT',
  },
};

export const DEFAULT_DEV_CONFIG: DevConfig = {
  god: false,
  infAmmo: false,
  noWanted: false,
  speedMul: 1,
  showCoords: false,
  unlockedStage: 3,
};

export const KEY_LABELS: Record<string, string> = {
  up: 'Arriba / Acelerar',
  down: 'Abajo / Freno / Reversa',
  left: 'Izquierda',
  right: 'Derecha',
  use: 'Interactuar',
  car: 'Entrar / Salir del auto',
  reload: 'Recargar',
  heal: 'Curarse (venda / botiquín)',
  crouch: 'Agacharse / Cobertura',
  sprint: 'Correr / Nitro',
  horn: 'Claxon',
  lights: 'Luces',
  siren: 'Sirena',
  map: 'Mapa completo',
  phone: 'Celular',
  inv: 'Mochila',
  radio: 'Cambiar estación de radio',
  lock: 'Fijar objetivo',
  sniper: 'Mira de francotirador',
  trans: 'Cambiar auto / manual',
};
