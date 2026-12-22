import { useEffect, useRef, useState } from 'react';
import {
  Car,
  Compass,
  Crosshair,
  Dice5,
  Fish,
  Flag,
  MapPin,
  Package,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  FISH_SPECIES,
  FREE_ROAM_HANGOUTS,
  FREE_ROAM_MISSIONS,
  FreeRoamMissionDef,
  FreeRoamRecords,
  loadFreeRoamRecords,
  recordFishCatch,
  recordMiniGameWin,
  resetFreeRoamRecords,
} from '../game/freeRoam';

interface FreeRoamHubModalProps {
  mode: '2d' | '3d';
  money: number;
  activeMissionTitle?: string | null;
  activeMissionStep?: string | null;
  activeMissionTimer?: number | null;
  onStartMission: (def: FreeRoamMissionDef) => void;
  onCancelMission: () => void;
  onTeleport: (tx: number, ty: number, label: string) => void;
  onGrantMoney: (amount: number, reason: string) => void;
  onClose: () => void;
}

type HubTab = 'misiones' | 'libre' | 'records';
type MissionFilter = 'Todas' | 'Carreras' | 'Trabajos' | 'Acción' | 'Exploración';

const WHEEL_PRIZES = [
  { label: '$20', amount: 20, color: '#334155' },
  { label: '$80', amount: 80, color: '#0e7490' },
  { label: '$40', amount: 40, color: '#334155' },
  { label: '$180', amount: 180, color: '#b45309' },
  { label: '$0', amount: 0, color: '#7f1d1d' },
  { label: '$120', amount: 120, color: '#166534' },
  { label: '$350', amount: 350, color: '#9333ea' },
  { label: '$60', amount: 60, color: '#334155' },
];

function missionIcon(type: FreeRoamMissionDef['type']) {
  switch (type) {
    case 'race':
      return Flag;
    case 'taxi':
      return Car;
    case 'delivery':
      return Package;
    case 'combat':
      return Crosshair;
    case 'treasure':
      return Sparkles;
    case 'tour':
      return Compass;
  }
}

export function FreeRoamHubModal({
  mode,
  money,
  activeMissionTitle,
  activeMissionStep,
  activeMissionTimer,
  onStartMission,
  onCancelMission,
  onTeleport,
  onGrantMoney,
  onClose,
}: FreeRoamHubModalProps) {
  const [tab, setTab] = useState<HubTab>('misiones');
  const [filter, setFilter] = useState<MissionFilter>('Todas');
  const [records, setRecords] = useState<FreeRoamRecords>(() => loadFreeRoamRecords());

  // Fishing mini-game state
  const [fishState, setFishState] = useState<'idle' | 'waiting' | 'reel' | 'result'>('idle');
  const [fishCursor, setFishCursor] = useState(10);
  const [fishZone, setFishZone] = useState<[number, number]>([42, 68]);
  const [fishResult, setFishResult] = useState<{ text: string; color: string } | null>(null);
  const fishDirRef = useRef(1);
  const fishTimerRef = useRef<number | null>(null);

  // Street Dice mini-game state
  const [diceBet, setDiceBet] = useState(50);
  const [dicePick, setDicePick] = useState<'low' | 'seven' | 'high'>('high');
  const [diceValues, setDiceValues] = useState<[number, number]>([3, 4]);
  const [diceMsg, setDiceMsg] = useState<string | null>(null);

  // Lucky Wheel mini-game state
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelMsg, setWheelMsg] = useState<string | null>(null);
  const [wheelCostCd, setWheelCostCd] = useState(0);

  useEffect(() => {
    if (fishState !== 'reel') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setFishCursor((prev) => {
        let next = prev + fishDirRef.current * dt * 115;
        if (next >= 96) {
          next = 96;
          fishDirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          fishDirRef.current = 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fishState]);

  useEffect(() => {
    if (wheelCostCd <= 0) return;
    const t = window.setInterval(() => {
      setWheelCostCd((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [wheelCostCd]);

  useEffect(() => {
    return () => {
      if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
    };
  }, []);

  const startFishing = () => {
    setFishResult(null);
    setFishState('waiting');
    const delay = 1100 + Math.random() * 1400;
    if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
    fishTimerRef.current = window.setTimeout(() => {
      const start = 24 + Math.random() * 44;
      setFishZone([start, start + 22]);
      setFishCursor(8);
      fishDirRef.current = 1;
      setFishState('reel');
    }, delay);
  };

  const reelFish = () => {
    if (fishState !== 'reel') return;
    const hit = fishCursor >= fishZone[0] && fishCursor <= fishZone[1];
    if (!hit) {
      setFishResult({ text: '¡Se escapó! Intenta jalar dentro de la zona verde.', color: '#fca5a5' });
      setFishState('result');
      return;
    }
    const r = Math.random();
    const pool =
      r > 0.94
        ? FISH_SPECIES[5]
        : r > 0.82
          ? FISH_SPECIES[4]
          : r > 0.62
            ? FISH_SPECIES[3]
            : r > 0.4
              ? FISH_SPECIES[2]
              : r > 0.2
                ? FISH_SPECIES[1]
                : FISH_SPECIES[0];
    const kg = Math.round((pool.minKg + Math.random() * (pool.maxKg - pool.minKg)) * 10) / 10;
    onGrantMoney(pool.reward, `Pescado: ${pool.name} (${kg}kg)`);
    setRecords(recordFishCatch(pool.name, kg, pool.reward));
    setFishResult({
      text: `¡Atrapaste ${pool.name} (${pool.rarity}) · ${kg} kg · +$${pool.reward}!`,
      color: pool.color,
    });
    setFishState('result');
  };

  const rollDice = () => {
    if (money < diceBet) {
      setDiceMsg(`Necesitas $${diceBet} para apostar.`);
      return;
    }
    const d1 = 1 + ((Math.random() * 6) | 0);
    const d2 = 1 + ((Math.random() * 6) | 0);
    const sum = d1 + d2;
    setDiceValues([d1, d2]);
    const won =
      (dicePick === 'low' && sum <= 6) ||
      (dicePick === 'seven' && sum === 7) ||
      (dicePick === 'high' && sum >= 8);
    if (won) {
      const gain = dicePick === 'seven' ? diceBet * 3 : diceBet;
      onGrantMoney(gain, `Dados (${d1}+${d2}=${sum})`);
      setRecords(recordMiniGameWin(gain));
      setDiceMsg(`¡Ganaste +$${gain}! Salió ${d1} + ${d2} = ${sum}.`);
    } else {
      onGrantMoney(-diceBet, `Dados (${d1}+${d2}=${sum})`);
      setDiceMsg(`Perdiste -$${diceBet}. Salió ${d1} + ${d2} = ${sum}.`);
    }
  };

  const spinWheel = () => {
    if (wheelSpinning || wheelCostCd > 0) return;
    const cost = 30;
    if (money < cost) {
      setWheelMsg('Necesitas $30 para girar la rueda.');
      return;
    }
    setWheelSpinning(true);
    setWheelMsg('Girando...');
    onGrantMoney(-cost, 'Giro Rueda de Madera');
    window.setTimeout(() => {
      const prize = WHEEL_PRIZES[(Math.random() * WHEEL_PRIZES.length) | 0];
      if (prize.amount > 0) {
        onGrantMoney(prize.amount, `Rueda de Madera (${prize.label})`);
        setRecords(recordMiniGameWin(prize.amount));
        setWheelMsg(`¡Te llevaste ${prize.label}!`);
      } else {
        setWheelMsg('Suerte a la próxima ($0).');
      }
      setWheelSpinning(false);
      setWheelCostCd(4);
    }, 650);
  };

  const filteredMissions = FREE_ROAM_MISSIONS.filter(
    (m) => filter === 'Todas' || m.category === filter
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2 sm:p-4">
      <div className="w-full max-w-2xl max-h-[94dvh] flex flex-col hud-surface border border-white/15 bg-[#0c131a]/96 text-[#eef2f5] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-white/10 bg-[#121c25] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-4 h-4 gtm-accent-text shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold leading-tight truncate">
                Misiones y Tiempo Libre ({mode.toUpperCase()})
              </h2>
              <p className="text-[10px] text-[#eef2f5]/60 font-mono">
                Cartera: <span className="text-[#38d36e] font-bold">${money.toLocaleString('es-MX')}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-white/10 text-[#eef2f5]/75 hover:text-white cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Mission Banner */}
        {activeMissionTitle && (
          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-[#1a2414] border-b border-[#f5b841]/35 text-[11px] shrink-0">
            <div className="min-w-0 truncate">
              <span className="font-bold gtm-accent-text">Activa: {activeMissionTitle}</span>
              {activeMissionStep && (
                <span className="ml-2 font-mono text-[#eef2f5]/85">Punto {activeMissionStep}</span>
              )}
              {typeof activeMissionTimer === 'number' && (
                <span className="ml-2 font-mono text-[#fca5a5]">{activeMissionTimer}s</span>
              )}
            </div>
            <button
              type="button"
              onClick={onCancelMission}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#3a1f22] hover:bg-[#52292d] border border-[#ff595e]/45 text-[#fca5a5] font-semibold cursor-pointer shrink-0"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancelar
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-white/10 bg-[#0f171f] text-xs font-bold shrink-0">
          {(
            [
              ['misiones', 'Misiones'],
              ['libre', 'Tiempo Libre'],
              ['records', 'Récords'],
            ] as [HubTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 cursor-pointer transition-colors border-b-2 ${
                tab === id
                  ? 'border-[#f5b841] text-white bg-white/5'
                  : 'border-transparent text-[#eef2f5]/60 hover:text-white'
              }`}
              style={tab === id ? { borderBottomColor: 'var(--gtm-accent)' } : undefined}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable body */}
        <div className="gtm-scroll flex-1 overflow-y-auto p-3 sm:p-4 text-xs flex flex-col gap-3">
          {tab === 'misiones' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {(['Todas', 'Carreras', 'Trabajos', 'Acción', 'Exploración'] as MissionFilter[]).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                        filter === f
                          ? 'gtm-accent-bg text-[#0b1014] border-transparent'
                          : 'bg-[#15202b] border-white/12 text-[#eef2f5]/75 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  )
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredMissions.map((m) => {
                  const Icon = missionIcon(m.type);
                  return (
                    <div
                      key={m.id}
                      className="rounded-lg bg-[#111a23] border border-white/12 p-3 flex flex-col gap-2 hover:border-white/25 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 bg-black/35 border"
                            style={{ borderColor: m.color, color: m.color }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[#eef2f5] truncate">{m.title}</div>
                            <div className="text-[10px] font-mono text-[#eef2f5]/55">
                              {m.category} · {m.checkpoints.length}{' '}
                              {m.checkpoints.length === 1 ? 'zona' : 'puntos'}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#38d36e] shrink-0">
                          +${m.reward}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#eef2f5]/72 leading-snug">{m.desc}</p>

                      <div className="mt-auto flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                        <div className="flex items-center gap-2 text-[10px] font-mono text-[#eef2f5]/60">
                          {m.timerSec ? (
                            <span className="flex items-center gap-1">
                              <Timer className="w-3 h-3 text-[#f5b841]" />
                              {m.timerSec}s
                            </span>
                          ) : (
                            <span>Sin tiempo</span>
                          )}
                          {m.spawnVehicle && (
                            <span className="text-[#48c6ff]">Incluye auto</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onStartMission(m);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded font-bold text-[11px] text-[#0b1014] cursor-pointer hover:brightness-110 transition"
                          style={{ backgroundColor: m.color }}
                        >
                          Jugar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'libre' && (
            <>
              {/* Mini-game 1: Fishing */}
              <div className="rounded-lg bg-[#101c26] border border-[#38bdf8]/35 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#7dd3fc]">
                    <Fish className="w-4 h-4" />
                    Pesca Rápida (Presa y Ríos)
                  </div>
                  <span className="text-[10px] font-mono text-[#eef2f5]/60">Gratis · $35–$480</span>
                </div>

                {fishState === 'reel' ? (
                  <>
                    <div className="relative h-6 rounded-full bg-[#091118] border border-white/15 overflow-hidden">
                      <div
                        className="absolute inset-y-0 bg-[#38d36e]/55 border-x border-[#4ade80]"
                        style={{
                          left: `${fishZone[0]}%`,
                          width: `${fishZone[1] - fishZone[0]}%`,
                        }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-2 -ml-1 rounded-full bg-[#f5b841] shadow-[0_0_8px_#f5b841]"
                        style={{ left: `${fishCursor}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={reelFish}
                      className="py-2 rounded-md bg-[#38d36e] hover:bg-[#4ade80] text-[#0b1014] font-black cursor-pointer"
                    >
                      ¡JALAR AHORA!
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={startFishing}
                    disabled={fishState === 'waiting'}
                    className="py-2 rounded-md bg-[#183850] hover:bg-[#214c6b] disabled:opacity-60 border border-[#38bdf8]/45 text-[#e0f2fe] font-bold cursor-pointer"
                  >
                    {fishState === 'waiting' ? 'Esperando a que pique...' : 'Lanzar anzuelo'}
                  </button>
                )}

                {fishResult && (
                  <div className="text-[11px] font-semibold" style={{ color: fishResult.color }}>
                    {fishResult.text}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Mini-game 2: Street Dice */}
                <div className="rounded-lg bg-[#141a22] border border-white/12 p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between font-bold text-[#f5b841]">
                    <span className="flex items-center gap-1.5">
                      <Dice5 className="w-4 h-4" />
                      Dados Callejeros
                    </span>
                    <span className="font-mono text-[11px] text-white">
                      [{diceValues[0]}] [{diceValues[1]}]
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[10px] font-bold">
                    {(
                      [
                        ['low', 'Baja 2–6 (x2)'],
                        ['seven', 'Siete (x4)'],
                        ['high', 'Alta 8–12 (x2)'],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDicePick(id)}
                        className={`py-1.5 rounded border cursor-pointer ${
                          dicePick === id
                            ? 'bg-[#f5b841] text-[#0b1014] border-transparent'
                            : 'bg-[#1a2430] border-white/12 text-[#eef2f5]/75'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 text-[10px]">
                    {[25, 50, 100, 250].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setDiceBet(amt)}
                        className={`flex-1 py-1 rounded font-mono font-bold cursor-pointer border ${
                          diceBet === amt
                            ? 'bg-[#38d36e]/25 border-[#38d36e] text-[#4ade80]'
                            : 'bg-[#1a2430] border-white/10 text-[#eef2f5]/70'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={rollDice}
                    className="py-1.5 rounded bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-black cursor-pointer"
                  >
                    Tirar dados (${diceBet})
                  </button>
                  {diceMsg && <div className="text-[11px] text-[#eef2f5]/85">{diceMsg}</div>}
                </div>

                {/* Mini-game 3: Lucky Wheel */}
                <div className="rounded-lg bg-[#141a22] border border-white/12 p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between font-bold text-[#c084fc]">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Rueda de Madera
                    </span>
                    <span className="text-[10px] font-mono text-[#eef2f5]/60">Giro $30</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[10px] font-mono font-bold">
                    {WHEEL_PRIZES.map((p, idx) => (
                      <div
                        key={idx}
                        className="py-1.5 rounded text-center text-white border border-white/10"
                        style={{ backgroundColor: p.color }}
                      >
                        {p.label}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={spinWheel}
                    disabled={wheelSpinning || wheelCostCd > 0}
                    className="mt-auto py-1.5 rounded bg-[#a855f7] hover:bg-[#c084fc] disabled:opacity-55 text-white font-black cursor-pointer"
                  >
                    {wheelSpinning
                      ? 'Girando...'
                      : wheelCostCd > 0
                        ? `Espera ${wheelCostCd}s`
                        : 'Girar ($30)'}
                  </button>
                  {wheelMsg && <div className="text-[11px] text-[#eef2f5]/85">{wheelMsg}</div>}
                </div>
              </div>

              {/* Quick Travel Hangouts */}
              <div className="pt-1">
                <div className="text-[11px] font-bold text-[#eef2f5]/85 mb-2 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 gtm-accent-text" />
                  Paseo rápido a lugares entretenidos
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {FREE_ROAM_HANGOUTS.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => {
                        onTeleport(spot.tx, spot.ty, spot.label);
                        onClose();
                      }}
                      className="rounded-md bg-[#121c25] hover:bg-[#1a2835] border border-white/12 p-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="font-bold text-[11px] truncate" style={{ color: spot.accent }}>
                        {spot.label}
                      </div>
                      <div className="text-[10px] text-[#eef2f5]/60 truncate">{spot.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'records' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  ['Misiones completadas', String(records.missionsCompleted), '#f5b841'],
                  ['Carreras ganadas', String(records.racesWon), '#48c6ff'],
                  [
                    'Mejor carrera',
                    records.bestRaceSec != null ? `${records.bestRaceSec}s` : '—',
                    '#38d36e',
                  ],
                  ['Peces capturados', String(records.fishCaught), '#38bdf8'],
                  [
                    'Pez más pesado',
                    records.heaviestFishKg > 0
                      ? `${records.heaviestFishKg}kg (${records.heaviestFishName})`
                      : '—',
                    '#c084fc',
                  ],
                  ['Alijos encontrados', String(records.treasuresFound), '#fb923c'],
                  ['Mini-juegos ganados', String(records.miniGamesWon), '#38d36e'],
                  ['Racha actual', String(records.streak), '#f5b841'],
                  [
                    'Total ganado',
                    `$${records.totalEarned.toLocaleString('es-MX')}`,
                    '#4ade80',
                  ],
                ].map(([label, val, col]) => (
                  <div
                    key={label}
                    className="rounded-lg bg-[#111a23] border border-white/12 p-2.5 flex flex-col gap-0.5"
                  >
                    <span className="text-[10px] text-[#eef2f5]/60">{label}</span>
                    <span className="font-mono font-bold text-sm truncate" style={{ color: col }}>
                      {val}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRecords(resetFreeRoamRecords())}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1b2430] hover:bg-[#2a1719] border border-white/15 text-[#fca5a5] text-[11px] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reiniciar récords
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
