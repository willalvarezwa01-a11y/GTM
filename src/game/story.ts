import { VehicleKind } from './types';

export type StoryProtagonistId = 'sebastian' | 'mateo' | 'damian';

export interface StoryProtagonist {
  id: StoryProtagonistId;
  name: string;
  alias: string;
  color: string;
  accentHex: number;
  homeZone: string;
  bio: string;
  shirt: string;
  pants: string;
  hat: string;
  skin: string;
  defaultWeaponId: number;
}

export interface StoryDialogueLine {
  speaker: string;
  color: string;
  text: string;
}

export interface StoryChapter {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  protagonistId: StoryProtagonistId;
  availableSwitchIds: StoryProtagonistId[];
  startTile: { tx: number; ty: number };
  startVehicle?: VehicleKind;
  timeOfDayMin: number;
  weaponId: number;
  objective: {
    kind: 'go' | 'clear';
    title: string;
    desc: string;
    targetTx: number;
    targetTy: number;
    enemyCount?: number;
    enemyLabel?: string;
  };
  cutscene: StoryDialogueLine[];
  outro: StoryDialogueLine;
}

export interface StorySaveData {
  completedIds: string[];
  activeChapterId: string;
  activeProtagonistId: StoryProtagonistId;
}

const STORY_STORAGE_KEY = 'gtm_story_v1';

export const STORY_PROTAGONISTS: Record<StoryProtagonistId, StoryProtagonist> = {
  sebastian: {
    id: 'sebastian',
    name: 'Sebastián Reyes',
    alias: 'Sebas',
    color: '#38d36e',
    accentHex: 0x38d36e,
    homeZone: 'Centro · Plaza E. Zapata',
    bio: 'Corredor tranquilo y mecánico del centro. Conoce cada atajo asfaltado de Ciudad Madera.',
    shirt: '#18181b',
    pants: '#1e293b',
    hat: '#16a34a',
    skin: '#d6a37c',
    defaultWeaponId: 2,
  },
  mateo: {
    id: 'mateo',
    name: 'Mateo Fierro',
    alias: 'El Viejo',
    color: '#f5b841',
    accentHex: 0xf5b841,
    homeZone: 'Rancho Los Pinos · Nahuerachi',
    bio: 'Piloto veterano de trocas madereras. Prefiere arreglar todo con calma y buen café.',
    shirt: '#92400e',
    pants: '#3b2f2f',
    hat: '#78350f',
    skin: '#c9946b',
    defaultWeaponId: 4,
  },
  damian: {
    id: 'damian',
    name: 'Damián Domínguez',
    alias: 'El Oso',
    color: '#ff595e',
    accentHex: 0xff595e,
    homeZone: 'Presón de Golondrinas · Sierra',
    bio: 'Ex-rastreador de la sierra alta. Silencioso, directo y leal cuando se complica la noche.',
    shirt: '#334155',
    pants: '#0f172a',
    hat: '',
    skin: '#cfa07a',
    defaultWeaponId: 3,
  },
};

export const STORY_PROTAGONIST_LIST: StoryProtagonist[] = [
  STORY_PROTAGONISTS.sebastian,
  STORY_PROTAGONISTS.mateo,
  STORY_PROTAGONISTS.damian,
];

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'cap_1',
    number: 1,
    title: 'Mañana en el Valle',
    subtitle: 'Prólogo tranquilo · Presa Peñitas',
    protagonistId: 'sebastian',
    availableSwitchIds: ['sebastian'],
    startTile: { tx: 109, ty: 73 },
    startVehicle: 'sport',
    timeOfDayMin: 8 * 60 + 30,
    weaponId: 2,
    objective: {
      kind: 'go',
      title: 'Conduce al mirador de Presa Peñitas',
      desc: 'Maneja sin prisas desde la Plaza E. Zapata hasta la orilla de Presa Peñitas.',
      targetTx: 41,
      targetTy: 132,
    },
    cutscene: [
      {
        speaker: 'Sebastián Reyes',
        color: '#38d36e',
        text: 'Amaneció despejado en Madera. Mateo me dejó encargado un recado tranquilo allá en Presa Peñitas.',
      },
      {
        speaker: 'Mateo Fierro (Radio)',
        color: '#f5b841',
        text: 'Tómate tu tiempo, chavo. Prueba ese Deportivo GT por la carretera y nos vemos junto al agua.',
      },
    ],
    outro: {
      speaker: 'Sebastián Reyes',
      color: '#38d36e',
      text: 'Qué vista tiene la presa a esta hora. El coche responde al cien, vamos por el siguiente encargo.',
    },
  },
  {
    id: 'cap_2',
    number: 2,
    title: 'Ruta del Aserradero',
    subtitle: 'Entrega serena · Aeródromo Sierra Madre',
    protagonistId: 'mateo',
    availableSwitchIds: ['sebastian', 'mateo'],
    startTile: { tx: 80, ty: -24 },
    startVehicle: 'pickup',
    timeOfDayMin: 11 * 60 + 15,
    weaponId: 4,
    objective: {
      kind: 'go',
      title: 'Lleva la pickup al Aeródromo Sierra Madre',
      desc: 'Cruza del Rancho Los Pinos hacia el hangar este sin dañar la carga.',
      targetTx: 184,
      targetTy: 142,
    },
    cutscene: [
      {
        speaker: 'Mateo Fierro',
        color: '#f5b841',
        text: 'Llevo veinte años manejando por estas brechas. Hoy toca entregar refacciones ligeras en la pista.',
      },
      {
        speaker: 'Sebastián Reyes',
        color: '#38d36e',
        text: 'Si ves tráfico por la Juárez, baja por el periférico este; está libre y parejo.',
      },
    ],
    outro: {
      speaker: 'Mateo Fierro',
      color: '#f5b841',
      text: 'Entrega limpia y sin un rasguño. Así se trabaja en la sierra.',
    },
  },
  {
    id: 'cap_3',
    number: 3,
    title: 'Caza en la Neblina',
    subtitle: 'Encuentro suave · Río Huápoca',
    protagonistId: 'damian',
    availableSwitchIds: ['sebastian', 'mateo', 'damian'],
    startTile: { tx: -28, ty: 24 },
    startVehicle: 'suv',
    timeOfDayMin: 17 * 60 + 40,
    weaponId: 3,
    objective: {
      kind: 'clear',
      title: 'Despeja el campamento en Río Huápoca',
      desc: 'Neutraliza a los 2 vigías que bloquean el paso junto al río.',
      targetTx: -42,
      targetTy: 42,
      enemyCount: 2,
      enemyLabel: 'Vigía del Huápoca',
    },
    cutscene: [
      {
        speaker: 'Damián Domínguez',
        color: '#ff595e',
        text: 'Unos tipos cerraron el paso viejo del Huápoca. Solo son un par de vigías; vamos con calma.',
      },
      {
        speaker: 'Mateo Fierro',
        color: '#f5b841',
        text: 'No hagas ruido innecesario, Oso. Despeja el sendero y salimos de ahí.',
      },
    ],
    outro: {
      speaker: 'Damián Domínguez',
      color: '#ff595e',
      text: 'Camino libre. Ya pueden cruzar los rancheros sin broncas.',
    },
  },
  {
    id: 'cap_4',
    number: 4,
    title: 'Relevo en Tres Ojitos',
    subtitle: 'Trabajo en equipo · Plaza a Tres Ojitos',
    protagonistId: 'sebastian',
    availableSwitchIds: ['sebastian', 'mateo', 'damian'],
    startTile: { tx: 108, ty: 72 },
    startVehicle: 'suv',
    timeOfDayMin: 14 * 60 + 20,
    weaponId: 2,
    objective: {
      kind: 'go',
      title: 'Reúnete con el equipo en Tres Ojitos',
      desc: 'Conduce hacia el norte por el camino de terracería hasta los manantiales de Tres Ojitos.',
      targetTx: 52,
      targetTy: -42,
    },
    cutscene: [
      {
        speaker: 'Sebastián Reyes',
        color: '#38d36e',
        text: 'Los tres acordamos vernos en Tres Ojitos antes de que caiga la tarde.',
      },
      {
        speaker: 'Damián Domínguez',
        color: '#ff595e',
        text: 'Aquí te esperamos junto a los pinos. Puedes cambiar de perspectiva cuando quieras.',
      },
    ],
    outro: {
      speaker: 'Sebastián Reyes',
      color: '#38d36e',
      text: 'Ya estamos los tres juntos. Nada como el aire fresco del norte.',
    },
  },
  {
    id: 'cap_5',
    number: 5,
    title: 'Pista Nocturna',
    subtitle: 'Infiltración moderada · Sierra Madre',
    protagonistId: 'damian',
    availableSwitchIds: ['sebastian', 'mateo', 'damian'],
    startTile: { tx: 155, ty: 150 },
    startVehicle: 'civil',
    timeOfDayMin: 21 * 60 + 30,
    weaponId: 3,
    objective: {
      kind: 'clear',
      title: 'Asegura el hangar sur del Aeródromo',
      desc: 'Reduce a 3 guardias privados en la zona de carga del Aeródromo.',
      targetTx: 186,
      targetTy: 138,
      enemyCount: 3,
      enemyLabel: 'Guardia de pista',
    },
    cutscene: [
      {
        speaker: 'Damián Domínguez',
        color: '#ff595e',
        text: 'Es de noche y solo quedan tres guardias cuidando una caja con escrituras falsas.',
      },
      {
        speaker: 'Mateo Fierro',
        color: '#f5b841',
        text: 'Con eso recuperamos las escrituras del rancho. Cubre bien tus ángulos.',
      },
    ],
    outro: {
      speaker: 'Damián Domínguez',
      color: '#ff595e',
      text: 'Escrituras en mano. Nadie se mete con la gente del valle.',
    },
  },
  {
    id: 'cap_6',
    number: 6,
    title: 'Atardecer en Río Sirupa',
    subtitle: 'Final de historia · Los tres unidos',
    protagonistId: 'mateo',
    availableSwitchIds: ['sebastian', 'mateo', 'damian'],
    startTile: { tx: 88, ty: 158 },
    startVehicle: 'pickup',
    timeOfDayMin: 18 * 60 + 20,
    weaponId: 4,
    objective: {
      kind: 'clear',
      title: 'Último encuentro en Río Sirupa',
      desc: 'Enfrenta con calma al último grupo (4 rivales) junto al puente del Río Sirupa.',
      targetTx: 78,
      targetTy: 178,
      enemyCount: 4,
      enemyLabel: 'Rival de la sierra',
    },
    cutscene: [
      {
        speaker: 'Mateo Fierro',
        color: '#f5b841',
        text: 'Última parada, muchachos. Cerramos este asunto en el Sirupa y volvemos a descansar.',
      },
      {
        speaker: 'Sebastián Reyes',
        color: '#38d36e',
        text: 'Estamos contigo, Viejo. Vamos por el cierre tranquilo de Ciudad Madera.',
      },
    ],
    outro: {
      speaker: 'Los Tres Protagonistas',
      color: '#f5b841',
      text: 'Ciudad Madera vuelve a estar en paz. Historia completada: siempre puedes rejugar cualquier capítulo o alternar entre Sebastián, Mateo y Damián.',
    },
  },
];

export function loadStorySave(): StorySaveData {
  try {
    const raw = localStorage.getItem(STORY_STORAGE_KEY);
    if (!raw) {
      return {
        completedIds: [],
        activeChapterId: STORY_CHAPTERS[0].id,
        activeProtagonistId: STORY_CHAPTERS[0].protagonistId,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StorySaveData>;
    return {
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      activeChapterId:
        typeof parsed.activeChapterId === 'string' &&
        STORY_CHAPTERS.some((c) => c.id === parsed.activeChapterId)
          ? parsed.activeChapterId
          : STORY_CHAPTERS[0].id,
      activeProtagonistId:
        parsed.activeProtagonistId === 'sebastian' ||
        parsed.activeProtagonistId === 'mateo' ||
        parsed.activeProtagonistId === 'damian'
          ? parsed.activeProtagonistId
          : STORY_CHAPTERS[0].protagonistId,
    };
  } catch {
    return {
      completedIds: [],
      activeChapterId: STORY_CHAPTERS[0].id,
      activeProtagonistId: STORY_CHAPTERS[0].protagonistId,
    };
  }
}

export function saveStoryProgress(data: StorySaveData): void {
  try {
    localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}
