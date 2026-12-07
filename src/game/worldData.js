export function buildWorldBlueprint() {
  const terrain = [];
  const bridges = [];
  const blocks = [];
  const stars = [];

  // 1. MEADOW VILLAGE (x: 0..17, z: 0..11, y: 0)
  for (let x = 0; x < 18; x++) {
    for (let z = 0; z < 12; z++) {
      const kind =
        x === 2
          ? 'water'
          : x >= 6 && x <= 8 && z === 3
            ? 'lava'
            : x >= 5 && x <= 9 && z >= 1 && z <= 5
              ? 'cobble'
              : 'grass';
      terrain.push({ x, y: 0, z, kind });
      terrain.push({ x, y: -1, z, kind: 'dirt' });
      if (x >= 1 && x <= 16 && z >= 1 && z <= 10) terrain.push({ x, y: -2, z, kind: 'dirt' });
    }
  }
  bridges.push({ x: 2, y: 0.5, z: 3, sx: 1, sy: 0.14, sz: 1, kind: 'plank' });
  bridges.push({ x: 2, y: 0.5, z: 4, sx: 1, sy: 0.14, sz: 1, kind: 'plank' });
  bridges.push({ x: 2, y: 0.5, z: 8, sx: 1, sy: 0.14, sz: 1, kind: 'plank' });

  // Lava Gate with Lightning blocks
  for (let y = 1; y <= 3; y++) {
    blocks.push({ x: 5, y, z: 3, kind: 'rock' });
    blocks.push({ x: 9, y, z: 3, kind: 'rock' });
  }
  for (let x = 5; x <= 9; x++) {
    blocks.push({ x, y: 4, z: 3, kind: x % 2 ? 'lava' : 'rock' });
  }
  blocks.push({ x: 6, y: 5, z: 3, kind: 'volt' });
  blocks.push({ x: 7, y: 5, z: 3, kind: 'volt' });
  blocks.push({ x: 8, y: 5, z: 3, kind: 'volt' });
  blocks.push({ x: 7, y: 6, z: 3, kind: 'volt' });

  // Stone-Brick Tower with easy climbable steps
  for (let y = 1; y <= 4; y++) {
    blocks.push({
      x: 12,
      y,
      z: 3,
      kind: 'brick',
      decor: y === 1 ? 'door' : y === 3 ? 'window' : undefined,
    });
  }
  blocks.push({ x: 11, y: 3, z: 3, kind: 'brick' });
  blocks.push({ x: 13, y: 3, z: 3, kind: 'brick' });
  blocks.push({ x: 12, y: 5, z: 3, kind: 'brick' });
  blocks.push({ x: 14, y: 1, z: 4, kind: 'cobble' });
  blocks.push({ x: 14, y: 2, z: 3, kind: 'cobble' });

  // Cherry Blossom Trees
  const addCherryTree = (x, z) => {
    for (let k = 1; k <= 3; k++) blocks.push({ x, y: k, z, kind: 'bark' });
    [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].forEach(([dx, dz]) => blocks.push({ x: x + dx, y: 4, z: z + dz, kind: 'cherry' }));
    blocks.push({ x, y: 5, z, kind: 'cherry' });
  };
  addCherryTree(1, 1);
  addCherryTree(1, 7);
  addCherryTree(4, 5);

  // Bouncy launch pad toward Sky Candy Deck
  blocks.push({ x: 10, y: 1, z: 1, kind: 'bounce' });
  blocks.push({ x: 11, y: 1, z: 1, kind: 'bounce' });

  // 2. BRIDGE FROM MEADOW TO FROSTY ISLAND (x: 18..20, z: 4..6, y: 0)
  for (let x = 18; x <= 20; x++) {
    for (let z = 4; z <= 6; z++) {
      terrain.push({ x, y: 0, z, kind: z === 5 ? 'plank' : 'cobble' });
    }
  }

  // 3. FROSTY HOLIDAY ISLAND (x: 21..33, z: 0..11, y: 0)
  for (let x = 21; x <= 33; x++) {
    for (let z = 0; z <= 11; z++) {
      const isPond = x >= 23 && x <= 25 && z >= 2 && z <= 4;
      const isPath = x >= 21 && x <= 27 && z === 5;
      terrain.push({ x, y: 0, z, kind: isPond ? 'ice' : isPath ? 'cobble' : 'snow' });
      terrain.push({ x, y: -1, z, kind: 'dirt' });
      if (x >= 22 && x <= 32 && z >= 1 && z <= 10) terrain.push({ x, y: -2, z, kind: 'dirt' });
    }
  }
  const tx = 28;
  const tz = 7;
  blocks.push({ x: tx, y: 1, z: tz, kind: 'bark' });
  const baubles = ['bauble-red', 'bauble-blue', 'bauble-gold', 'bauble-red'];
  let bk = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const corner = a !== 0 && b !== 0;
      blocks.push({
        x: tx + a,
        y: 2,
        z: tz + b,
        kind: 'pine',
        decor: corner ? baubles[bk++] : undefined,
      });
    }
  }
  [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].forEach(([a, b]) => blocks.push({ x: tx + a, y: 3, z: tz + b, kind: 'pine' }));
  blocks.push({ x: tx, y: 4, z: tz, kind: 'pine' });
  blocks.push({ x: tx, y: 5, z: tz, kind: 'star' });

  [
    [27, 1, 8],
    [29, 1, 8],
    [28, 1, 9],
    [27, 1, 9],
    [30, 1, 9],
  ].forEach(([x, y, z]) => blocks.push({ x, y, z, kind: 'gift' }));

  // Mini Ice Arch
  for (let y = 1; y <= 2; y++) {
    blocks.push({ x: 24, y, z: 8, kind: 'ice' });
    blocks.push({ x: 26, y, z: 8, kind: 'ice' });
  }
  blocks.push({ x: 24, y: 3, z: 8, kind: 'ice' });
  blocks.push({ x: 25, y: 3, z: 8, kind: 'ice' });
  blocks.push({ x: 26, y: 3, z: 8, kind: 'ice' });
  blocks.push({ x: 26, y: 1, z: 1, kind: 'bounce' });

  // 4. SKY CANDY DECK (x: 6..16, z: -13..-3, y: 4)
  for (let x = 6; x <= 16; x++) {
    for (let z = -13; z <= -3; z++) {
      const isEdge = x === 6 || x === 16 || z === -13 || z === -3;
      const isCenter = x >= 9 && x <= 13 && z >= -10 && z <= -6;
      terrain.push({
        x,
        y: 4,
        z,
        kind: isCenter ? 'candy' : isEdge ? 'cloud' : 'rainbow',
      });
      terrain.push({ x, y: 3, z, kind: 'cloud' });
    }
  }
  blocks.push({ x: 10, y: 1, z: -1, kind: 'cloud' });
  blocks.push({ x: 10, y: 2, z: -2, kind: 'cloud' });
  blocks.push({ x: 11, y: 3, z: -2, kind: 'bounce' });
  for (let y = 5; y <= 7; y++) {
    blocks.push({ x: 8, y, z: -9, kind: 'candy' });
    blocks.push({ x: 14, y, z: -9, kind: 'candy' });
  }
  for (let x = 8; x <= 14; x++) {
    blocks.push({ x, y: 8, z: -9, kind: 'rainbow' });
  }
  blocks.push({ x: 11, y: 5, z: -5, kind: 'bounce' });
  blocks.push({ x: 15, y: 5, z: -8, kind: 'bounce' });

  // Rainbow Bridge from Sky Candy Deck to Volcano Space Pad
  for (let x = 17; x <= 19; x++) {
    for (let z = -9; z <= -7; z++) {
      terrain.push({ x, y: x === 17 ? 3 : 2, z, kind: 'rainbow' });
    }
  }

  // 5. VOLCANO & SPACE PAD (x: 20..32, z: -14..-3, y: 2)
  for (let x = 20; x <= 32; x++) {
    for (let z = -14; z <= -3; z++) {
      const isLava = (x === 22 || x === 23) && z >= -11 && z <= -7;
      const isSpacePad = x >= 26 && x <= 30 && z >= -11 && z <= -7;
      terrain.push({
        x,
        y: 2,
        z,
        kind: isLava ? 'lava' : isSpacePad ? 'space' : 'basalt',
      });
      terrain.push({ x, y: 1, z, kind: 'rock' });
    }
  }
  for (let y = 3; y <= 5; y++) {
    blocks.push({ x: 21, y, z: -12, kind: 'rock' });
    blocks.push({ x: 24, y, z: -12, kind: 'rock' });
  }
  blocks.push({ x: 21, y: 6, z: -12, kind: 'volt' });
  blocks.push({ x: 24, y: 6, z: -12, kind: 'volt' });
  blocks.push({ x: 30, y: 3, z: -12, kind: 'space' });
  blocks.push({ x: 30, y: 4, z: -12, kind: 'space' });
  blocks.push({ x: 30, y: 5, z: -12, kind: 'volt' });
  blocks.push({ x: 26, y: 3, z: -4, kind: 'bounce' });

  // 6 Calm Golden Stars across the 4 themed platforms
  stars.push(
    { id: 's1', x: 7, y: 7.2, z: 3, platform: 'meadow' },
    { id: 's2', x: 12, y: 6.2, z: 3, platform: 'meadow' },
    { id: 's3', x: 25, y: 4.2, z: 8, platform: 'frosty' },
    { id: 's4', x: 30, y: 1.5, z: 4, platform: 'frosty' },
    { id: 's5', x: 11, y: 9.2, z: -9, platform: 'candy' },
    { id: 's6', x: 30, y: 6.2, z: -12, platform: 'volcano' },
  );

  const friends = [
    { id: 'knight', soundKind: 'knight', x: 7, y: 0.5, z: 5, rotY: 0.2 },
    { id: 'princess', soundKind: 'princess', x: 12, y: 0.5, z: 5, rotY: -0.2 },
    { id: 'unicorn', soundKind: 'unicorn', x: 0.5, y: 0.5, z: 3, rotY: 0.6 },
    { id: 'dragon', soundKind: 'dragon', x: 3.3, y: 0.5, z: 3.2, rotY: -0.4 },
    { id: 'cat', soundKind: 'cat', x: 7, y: 0.5, z: 4, rotY: 0.1 },
    { id: 'chest', soundKind: 'chest', x: 0.5, y: 0.5, z: 4.5, rotY: 0.4 },
    { id: 'fireTruck', soundKind: 'fireTruck', x: 6, y: 0.5, z: 9, rotY: 0.8 },
    { id: 'pupBlue', soundKind: 'pup', x: 9.8, y: 0.5, z: 7.2, rotY: 0 },
    { id: 'pupYellow', soundKind: 'pup', x: 5.2, y: 0.5, z: 7.2, rotY: 0.3 },
    { id: 'snowman', soundKind: 'snowman', x: 25, y: 0.5, z: 6.5, rotY: -0.35 },
    { id: 'cloudBuddy', soundKind: 'cloudBuddy', x: 11, y: 4.5, z: -7.5, rotY: 0 },
    { id: 'spaceRover', soundKind: 'spaceRover', x: 28, y: 2.5, z: -9, rotY: -0.5 },
  ];

  return { terrain, bridges, blocks, stars, friends };
}
