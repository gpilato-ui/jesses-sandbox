// Powers, Hero Archetypes, Forge Catalog, and Props Definitions

export const POWERS = {
  web: {
    id: 'web',
    name: 'Web-Sling & Yank',
    short: 'WEB',
    icon: '🕸️',
    color: '#e2e8f0',
    accent: '#ef4444',
    cooldown: 0.28,
    desc: 'Swing from girders/sky, yank enemies, or web-stick them to walls!'
  },
  repulsor: {
    id: 'repulsor',
    name: 'Repulsor Blast & Hover',
    short: 'REPULSOR',
    icon: '⚡',
    color: '#38bdf8',
    accent: '#f59e0b',
    cooldown: 0.24,
    desc: 'Hover with jet boots and fire high-knockback plasma palm blasts!'
  },
  unibeam: {
    id: 'unibeam',
    name: 'Mega Unibeam',
    short: 'UNIBEAM',
    icon: '☄️',
    color: '#22d3ee',
    accent: '#fde047',
    cooldown: 1.4,
    desc: 'Fire a massive chest energy beam that blasts heroes & shatters concrete!'
  },
  hammer: {
    id: 'hammer',
    name: 'Lightning Hammer',
    short: 'HAMMER',
    icon: '🔨',
    color: '#60a5fa',
    accent: '#facc15',
    cooldown: 0.35,
    desc: 'Hurl a heavy Uru hammer with chain lightning, then tap again to recall it!'
  },
  gamma: {
    id: 'gamma',
    name: 'Gamma Smash',
    short: 'SMASH',
    icon: '💥',
    color: '#4ade80',
    accent: '#bef264',
    cooldown: 0.85,
    desc: 'Earth-shaking ground slam & super-throw that launches cars and villains sky-high!'
  },
  shield: {
    id: 'shield',
    name: 'Vibranium Shield',
    short: 'SHIELD',
    icon: '🛡️',
    color: '#ef4444',
    accent: '#3b82f6',
    cooldown: 0.45,
    desc: 'Throw a ricocheting shield that CLANGS off walls & villains and returns!'
  },
  laser: {
    id: 'laser',
    name: 'Laser Vision',
    short: 'LASER',
    icon: '👁️',
    color: '#ff2e4c',
    accent: '#fb923c',
    cooldown: 0.16,
    desc: 'Twin scorching eye-beams that blast props and ignite explosive barrels!'
  },
  frost: {
    id: 'frost',
    name: 'Freeze Ray',
    short: 'FREEZE',
    icon: '❄️',
    color: '#67e8f9',
    accent: '#e0f2fe',
    cooldown: 0.5,
    desc: 'Encase villains and props in slippery breakable comic ice blocks!'
  },
  portal: {
    id: 'portal',
    name: 'Physics Portals',
    short: 'PORTALS',
    icon: '🌀',
    color: '#38bdf8',
    accent: '#fb923c',
    cooldown: 0.4,
    desc: 'Open linked Blue & Orange portals that rocket heroes & cars through with full speed!'
  },
  telekinesis: {
    id: 'telekinesis',
    name: 'Telekinesis Toss',
    short: 'PSYCHIC',
    icon: '✨',
    color: '#f472b6',
    accent: '#38bdf8',
    cooldown: 0.75,
    desc: 'Lift nearby ragdolls & cars in a glowing psychic vortex and fling them together!'
  },
  symbiote: {
    id: 'symbiote',
    name: 'Symbiote Tendrils',
    short: 'TENDRILS',
    icon: '🕷️',
    color: '#1e293b',
    accent: '#f8fafc',
    cooldown: 0.55,
    desc: 'Shoot stretchy black tendrils that snatch & slam multiple enemies at once!'
  },
  flight: {
    id: 'flight',
    name: 'Supersonic Dash',
    short: 'DASH',
    icon: '💨',
    color: '#facc15',
    accent: '#f97316',
    cooldown: 0.5,
    desc: 'Rocket through the air with a sonic boom, smashing straight through walls!'
  }
};

export const POWER_LIST = Object.values(POWERS);

export const MASK_STYLES = [
  { id: 'spider', label: 'Spider Lenses' },
  { id: 'iron', label: 'Armored Helm' },
  { id: 'winged', label: 'Thunder Helm' },
  { id: 'brute', label: 'Gamma Hair' },
  { id: 'cowl', label: 'Star Cowl' },
  { id: 'visor', label: 'Laser Visor' },
  { id: 'frost', label: 'Cryo Spikes' },
  { id: 'mystic', label: 'Hero Classic' },
  { id: 'symbiote', label: 'Symbiote Fangs' },
  { id: 'bot', label: 'Drone Visor' },
  { id: 'dummy', label: 'Crash Dummy' }
];

export const EMBLEM_STYLES = [
  { id: 'spider', label: 'Spider' },
  { id: 'arc', label: 'Arc Core' },
  { id: 'bolt', label: 'Lightning' },
  { id: 'gamma', label: 'Gamma Core' },
  { id: 'star', label: 'Star' },
  { id: 'optic', label: 'Solar Crest' },
  { id: 'frost', label: 'Snowflake' },
  { id: 'portal', label: 'Mystic Eye' },
  { id: 'fang', label: 'Symbiote' },
  { id: 'bot', label: 'Drone Core' },
  { id: 'none', label: 'None' }
];

export const BACK_GEAR = [
  { id: 'none', label: 'None' },
  { id: 'cape', label: 'Flowing Cape' },
  { id: 'jetpack', label: 'Jet Thrusters' },
  { id: 'wings', label: 'Tech Wings' },
  { id: 'spikes', label: 'Symbiote Spikes' }
];

export const COMIC_SWATCHES = [
  '#e11d48', '#dc2626', '#f97316', '#facc15', '#22c55e', '#10b981',
  '#06b6d4', '#2563eb', '#1d4ed8', '#1e293b', '#f8fafc', '#94a3b8',
  '#7c3aed', '#ec4899', '#84cc16', '#0f172a'
];

export const STARTER_HEROES = [
  {
    id: 'web-striker',
    name: 'WEB-STRIKER',
    team: 'hero',
    mask: 'spider',
    emblem: 'spider',
    backGear: 'none',
    primaryColor: '#e11d48',
    secondaryColor: '#1d4ed8',
    accentColor: '#ffffff',
    scale: 0.96,
    strength: 1.05,
    canFly: false,
    power1: 'web',
    power2: 'flight',
    gear: null,
    starter: true
  },
  {
    id: 'iron-nova',
    name: 'IRON NOVA',
    team: 'hero',
    mask: 'iron',
    emblem: 'arc',
    backGear: 'jetpack',
    primaryColor: '#dc2626',
    secondaryColor: '#facc15',
    accentColor: '#38bdf8',
    scale: 1.02,
    strength: 1.2,
    canFly: true,
    power1: 'repulsor',
    power2: 'unibeam',
    gear: null,
    starter: true
  },
  {
    id: 'thunderlord',
    name: 'THUNDERLORD',
    team: 'hero',
    mask: 'winged',
    emblem: 'bolt',
    backGear: 'cape',
    primaryColor: '#1e293b',
    secondaryColor: '#dc2626',
    accentColor: '#38bdf8',
    scale: 1.08,
    strength: 1.35,
    canFly: true,
    power1: 'hammer',
    power2: 'flight',
    gear: 'hammer',
    starter: true
  },
  {
    id: 'gamma-titan',
    name: 'GAMMA TITAN',
    team: 'hero',
    mask: 'brute',
    emblem: 'gamma',
    backGear: 'none',
    primaryColor: '#22c55e',
    secondaryColor: '#4c1d95',
    accentColor: '#bef264',
    scale: 1.42,
    strength: 2.1,
    canFly: false,
    power1: 'gamma',
    power2: 'flight',
    gear: null,
    starter: true
  },
  {
    id: 'star-sentinel',
    name: 'STAR SENTINEL',
    team: 'hero',
    mask: 'cowl',
    emblem: 'star',
    backGear: 'none',
    primaryColor: '#1d4ed8',
    secondaryColor: '#dc2626',
    accentColor: '#f8fafc',
    scale: 1.02,
    strength: 1.25,
    canFly: false,
    power1: 'shield',
    power2: 'gamma',
    gear: 'shield',
    starter: true
  },
  {
    id: 'solar-optic',
    name: 'SOLAR OPTIC',
    team: 'hero',
    mask: 'visor',
    emblem: 'optic',
    backGear: 'cape',
    primaryColor: '#0f172a',
    secondaryColor: '#facc15',
    accentColor: '#ff2e4c',
    scale: 1.0,
    strength: 1.15,
    canFly: true,
    power1: 'laser',
    power2: 'flight',
    gear: null,
    starter: true
  },
  {
    id: 'cryo-zero',
    name: 'CRYO ZERO',
    team: 'hero',
    mask: 'frost',
    emblem: 'frost',
    backGear: 'wings',
    primaryColor: '#06b6d4',
    secondaryColor: '#e0f2fe',
    accentColor: '#ffffff',
    scale: 1.0,
    strength: 1.05,
    canFly: true,
    power1: 'frost',
    power2: 'telekinesis',
    gear: null,
    starter: true
  },
  {
    id: 'portal-mage',
    name: 'PORTAL MAGE',
    team: 'hero',
    mask: 'mystic',
    emblem: 'portal',
    backGear: 'cape',
    primaryColor: '#1e3a8a',
    secondaryColor: '#dc2626',
    accentColor: '#fb923c',
    scale: 1.0,
    strength: 1.0,
    canFly: true,
    power1: 'portal',
    power2: 'telekinesis',
    gear: null,
    starter: true
  },
  {
    id: 'venom-fang',
    name: 'VENOM FANG',
    team: 'villain',
    mask: 'symbiote',
    emblem: 'fang',
    backGear: 'spikes',
    primaryColor: '#0f172a',
    secondaryColor: '#1e293b',
    accentColor: '#ffffff',
    scale: 1.16,
    strength: 1.5,
    canFly: false,
    power1: 'symbiote',
    power2: 'web',
    gear: null,
    starter: true
  },
  {
    id: 'drone-bot',
    name: 'DRONE BOT',
    team: 'villain',
    mask: 'bot',
    emblem: 'bot',
    backGear: 'jetpack',
    primaryColor: '#64748b',
    secondaryColor: '#334155',
    accentColor: '#ef4444',
    scale: 1.0,
    strength: 0.95,
    canFly: true,
    power1: 'laser',
    power2: 'repulsor',
    gear: null,
    starter: true
  },
  {
    id: 'mega-mech',
    name: 'MEGA MECH',
    team: 'villain',
    mask: 'bot',
    emblem: 'arc',
    backGear: 'jetpack',
    primaryColor: '#334155',
    secondaryColor: '#b91c1c',
    accentColor: '#f97316',
    scale: 1.65,
    strength: 2.3,
    maxHp: 320,
    canFly: true,
    power1: 'unibeam',
    power2: 'gamma',
    gear: null,
    isBoss: true,
    starter: true
  },
  {
    id: 'crash-dummy',
    name: 'CRASH DUMMY',
    team: 'neutral',
    mask: 'dummy',
    emblem: 'none',
    backGear: 'none',
    primaryColor: '#facc15',
    secondaryColor: '#0f172a',
    accentColor: '#f8fafc',
    scale: 0.98,
    strength: 0.8,
    canFly: false,
    power1: 'gamma',
    power2: 'web',
    gear: null,
    starter: true
  }
];

export const PROP_CATALOG = [
  { id: 'glass', name: 'Glass Pane', icon: '🪟', w: 22, h: 96, material: 'glass', mass: 1.2, hp: 22 },
  { id: 'concrete', name: 'Concrete', icon: '🧱', w: 86, h: 34, material: 'concrete', mass: 5.5, hp: 75 },
  { id: 'pillar', name: 'Steel Beam', icon: '🏗️', w: 28, h: 112, material: 'metal', mass: 6.5, hp: 160 },
  { id: 'crate', name: 'Wood Crate', icon: '📦', w: 54, h: 54, material: 'wood', mass: 2.4, hp: 42 },
  { id: 'barrel', name: 'TNT Barrel', icon: '🛢️', w: 40, h: 56, material: 'explosive', mass: 2.6, hp: 26 },
  { id: 'car', name: 'City Car', icon: '🚕', w: 138, h: 56, material: 'car', mass: 11, hp: 150 },
  { id: 'bounce', name: 'Bounce Pad', icon: '🟢', w: 96, h: 24, material: 'bounce', mass: 999, hp: 9999, isStaticLike: true },
  { id: 'thruster', name: 'Rocket Jet', icon: '🚀', w: 44, h: 22, material: 'thruster', mass: 1.8, hp: 120 },
  { id: 'hammer_gear', name: 'Uru Hammer', icon: '🔨', w: 46, h: 26, material: 'hammer', mass: 7.5, hp: 9999 },
  { id: 'shield_gear', name: 'Star Shield', icon: '🛡️', w: 46, h: 46, material: 'shield', mass: 2.8, hp: 9999, isCircle: true, radius: 24 },
  { id: 'wrecking', name: 'Steel Orb', icon: '⚫', w: 56, h: 56, material: 'metal', mass: 10, hp: 400, isCircle: true, radius: 28 }
];

const ADJ = ['TURBO', 'COSMIC', 'HYPER', 'MEGA', 'CYBER', 'ATOMIC', 'NITRO', 'ULTRA', 'SHADOW', 'SOLAR', 'APEX', 'STAR'];
const NOUN = ['SPIDER', 'TITAN', 'BOLT', 'FURY', 'BLADE', 'NOVA', 'VIPER', 'HAWK', 'STORM', 'KNIGHT', 'CLAW', 'STRIKER'];

export function randomHeroName() {
  return `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUN[Math.floor(Math.random() * NOUN.length)]}`;
}

const STORAGE_KEY = 'jesses_sandbox_custom_heroes_v1';

export function loadCustomHeroes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomHeroes(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors in private browsing
  }
}
