export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Point2D {
  x: number;
  z: number;
}

export const ROOM_BOUNDS = {
  minX: -2.45,
  maxX: 2.45,
  minZ: -2.55,
  maxZ: 2.55,
  playerRadius: 0.3,
  eyeHeight: 1.56,
} as const;

export const LAPTOP_ANCHOR = {
  x: 0,
  y: 0.78,
  z: -1.78,
  interactRadius: 1.72,
} as const;

export const DESK_VIEW_CAMERA = {
  position: { x: 0.0, y: 1.24, z: -0.92 },
  lookAt: { x: 0.0, y: 0.85, z: -1.78 },
} as const;

export const SCREEN_ZOOM_CAMERA = {
  position: { x: 0.0, y: 0.96, z: -1.52 },
  lookAt: { x: 0.0, y: 0.90, z: -1.89 },
} as const;

export const BEDROOM_COLLIDERS: readonly BoxCollider[] = [
  // Study desk along the north wall
  { id: 'desk', minX: -0.98, maxX: 0.98, minZ: -2.35, maxZ: -1.36 },
  // Desk chair tucked slightly left so player can approach desk center
  { id: 'chair', minX: -0.96, maxX: -0.34, minZ: -1.24, maxZ: -0.68 },
  // Bed on the southwest side
  { id: 'bed', minX: -2.5, maxX: -1.12, minZ: 0.35, maxZ: 2.42 },
  // Nightstand next to the bed
  { id: 'nightstand', minX: -2.48, maxX: -1.88, minZ: -0.45, maxZ: 0.18 },
  // Bookshelf & equipment rack on the east wall
  { id: 'bookshelf', minX: 1.92, maxX: 2.52, minZ: -1.85, maxZ: -0.25 },
];

/**
 * Resolves a player's horizontal position against room walls and AABB furniture colliders.
 * Pushes along the axis of smallest penetration so movement slides smoothly along edges.
 */
export function clampPlayerPosition(
  pos: Point2D,
  colliders: readonly BoxCollider[] = BEDROOM_COLLIDERS
): Point2D {
  const r = ROOM_BOUNDS.playerRadius;
  let x = pos.x;
  let z = pos.z;

  for (let pass = 0; pass < 3; pass++) {
    for (const box of colliders) {
      const minX = box.minX - r;
      const maxX = box.maxX + r;
      const minZ = box.minZ - r;
      const maxZ = box.maxZ + r;

      if (x > minX && x < maxX && z > minZ && z < maxZ) {
        const pushLeft = x - minX;
        const pushRight = maxX - x;
        const pushBack = z - minZ;
        const pushFront = maxZ - z;
        const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);

        if (minPush === pushLeft) x = minX;
        else if (minPush === pushRight) x = maxX;
        else if (minPush === pushBack) z = minZ;
        else z = maxZ;
      }
    }
    x = Math.max(ROOM_BOUNDS.minX + r, Math.min(ROOM_BOUNDS.maxX - r, x));
    z = Math.max(ROOM_BOUNDS.minZ + r, Math.min(ROOM_BOUNDS.maxZ - r, z));
  }

  return { x, z };
}

export function isNearLaptop(pos: Point2D): boolean {
  const dx = pos.x - LAPTOP_ANCHOR.x;
  const dz = pos.z - LAPTOP_ANCHOR.z;
  return Math.hypot(dx, dz) <= LAPTOP_ANCHOR.interactRadius;
}

export function isSoftwareRendererString(rendererStr: string): boolean {
  return /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/i.test(
    rendererStr
  );
}

/**
 * Hinge angle in radians around the local +X axis.
 * 0 = closed flat over the keyboard; negative angle lifts the front edge upward to ~108 degrees.
 */
export function getLidTargetAngle(isOpen: boolean): number {
  return isOpen ? -1.88 : 0;
}

/**
 * Verifies the world-space normal of the laptop display surface points toward +Z (viewer)
 * when the lid is open, and -Y (down toward keyboard) when closed.
 */
export function getScreenNormalForLidAngle(angleRad: number): {
  x: number;
  y: number;
  z: number;
} {
  // Local screen face normal starts at (0, -1, 0) when lid is closed flat over keyboard.
  // Rotating (0, -1, 0) around +X by theta gives (0, -cos(theta), -sin(theta)).
  return {
    x: 0,
    y: -Math.cos(angleRad),
    z: -Math.sin(angleRad),
  };
}
