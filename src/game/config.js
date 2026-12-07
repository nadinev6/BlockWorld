export const GRAVITY_PRESETS = [
  { id: 'feather', label: 'Feather', multiplier: 0.15 },
  { id: 'moon', label: 'Moon Hop', multiplier: 0.35 },
  { id: 'earth', label: 'Bouncy Earth', multiplier: 1.0 },
  { id: 'heavy', label: 'Heavy Planet', multiplier: 1.8 },
];

export const PLATFORMS = [
  {
    id: 'meadow',
    name: 'Meadow Village',
    spawn: { x: 8.5, y: 0.5, z: 10.6, yaw: 0 },
  },
  {
    id: 'frosty',
    name: 'Frosty Island',
    spawn: { x: 25.5, y: 0.5, z: 10.2, yaw: 0.15 },
  },
  {
    id: 'candy',
    name: 'Sky Candy Deck',
    spawn: { x: 11.0, y: 4.5, z: -4.2, yaw: 0 },
  },
  {
    id: 'volcano',
    name: 'Volcano Space Pad',
    spawn: { x: 26.0, y: 2.5, z: -4.2, yaw: 0 },
  },
];

export const BASE_GRAVITY = 22;
export const JUMP_SPEED = 9.4;
export const PLAYER_RADIUS = 0.28;
export const PLAYER_HEIGHT = 1.68;
export const PLAYER_EYE = 1.65;
export const WALK_SPEED = 6.2;
export const REACH_DIST_CLOSE = 22.0;
export const REACH_DIST_SKY = 95.0;
export const OCEAN_Y = -5.5;
export const WORLD_MIN_X = -220;
export const WORLD_MAX_X = 250;
export const WORLD_MIN_Z = -240;
export const WORLD_MAX_Z = 240;
