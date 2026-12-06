import * as THREE from 'three';

export type LaptopScreenPhase =
  | 'off'
  | 'bios'
  | 'bootloader'
  | 'kali-boot'
  | 'desktop-ready';

export function createWalnutWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2618';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.04) * 10 + Math.cos(y * 0.13) * 4;
    const tone = Math.floor(42 + ((y * 7 + wave) % 24));
    ctx.fillStyle = `rgb(${tone + 18}, ${Math.floor(tone * 0.72)}, ${Math.floor(
      tone * 0.45
    )})`;
    ctx.fillRect(0, y, 512, 2);
  }

  ctx.strokeStyle = 'rgba(20, 11, 5, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 36; i++) {
    const baseY = (i / 36) * 512;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.02 + i) * 5);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createFloorTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1d1828';
  ctx.fillRect(0, 0, 512, 512);

  const tileSize = 128;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const shade = 26 + ((r + c) % 2) * 5;
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade + 10})`;
      ctx.fillRect(c * tileSize + 2, r * tileSize + 2, tileSize - 4, tileSize - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2b2042';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#d98448';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = '#6fd6d0';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 416, 416);

  ctx.fillStyle = 'rgba(244, 234, 216, 0.08)';
  for (let y = 76; y < 440; y += 28) {
    for (let x = 76; x < 440; x += 28) {
      ctx.fillRect(x, y, 8, 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTiruchengodeNightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 384);
  skyGrad.addColorStop(0, '#09071a');
  skyGrad.addColorStop(0.55, '#191438');
  skyGrad.addColorStop(1, '#2d204d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 512, 384);

  // Stars (deterministic organic scatter)
  let seed = 133742;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 65; i++) {
    const sx = nextRand() * 492 + 10;
    const sy = nextRand() * 185 + 12;
    const radius = i % 5 === 0 ? 1.8 : 0.9 + nextRand() * 0.6;
    ctx.fillStyle = i % 4 === 0 ? '#ffe7b3' : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent Moon
  ctx.fillStyle = '#fff1c9';
  ctx.beginPath();
  ctx.arc(410, 78, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#110d28';
  ctx.beginPath();
  ctx.arc(420, 72, 22, 0, Math.PI * 2);
  ctx.fill();

  // Rocky hill silhouette (Tiruchengode Malai)
  ctx.fillStyle = '#131024';
  ctx.beginPath();
  ctx.moveTo(0, 384);
  ctx.lineTo(0, 295);
  ctx.lineTo(85, 255);
  ctx.lineTo(175, 208);
  ctx.lineTo(245, 192);
  ctx.lineTo(315, 218);
  ctx.lineTo(410, 276);
  ctx.lineTo(512, 290);
  ctx.lineTo(512, 384);
  ctx.closePath();
  ctx.fill();

  // Lit hill temple gopuram on top of the rocky hill
  ctx.fillStyle = '#f08a4b';
  ctx.fillRect(236, 178, 22, 16);
  ctx.fillRect(241, 169, 12, 9);
  ctx.fillRect(245, 163, 4, 6);
  ctx.fillStyle = '#ffdca8';
  ctx.fillRect(244, 183, 6, 6);

  // Soft warm aura around hill temple
  const glow = ctx.createRadialGradient(247, 180, 2, 247, 180, 34);
  glow.addColorStop(0, 'rgba(240, 138, 75, 0.55)');
  glow.addColorStop(1, 'rgba(240, 138, 75, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(205, 140, 84, 84);

  // Palm tree silhouettes
  ctx.fillStyle = '#090713';
  ctx.fillRect(72, 240, 6, 144);
  ctx.fillRect(435, 250, 7, 134);
  const drawFronds = (cx: number, cy: number) => {
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(ang) * 26,
        cy + Math.sin(ang) * 14 - 8,
        cx + Math.cos(ang) * 44,
        cy + Math.sin(ang) * 26 + 10
      );
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090713';
      ctx.stroke();
    }
  };
  drawFronds(75, 240);
  drawFronds(438, 250);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LaptopScreenCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastKey = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 640;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.render('off', 0);
  }

  public render(phase: LaptopScreenPhase, elapsedBootSec: number): void {
    const bucket = phase === 'off' ? 'off' : `${phase}:${Math.floor(elapsedBootSec * 8)}`;
    if (bucket === this.lastKey) return;
    this.lastKey = bucket;

    const { ctx } = this;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (phase === 'off') {
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, w, h);
      const sheen = ctx.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.03)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.01)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
      this.texture.needsUpdate = true;
      return;
    }

    if (phase === 'bios') {
      ctx.fillStyle = '#07090d';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillText('MOTHEE WORKSTATION BIOS v4.20', 48, 72);
      ctx.fillStyle = '#6fd6d0';
      ctx.font = '20px "JetBrains Mono", monospace';
      const lines = [
        'CPU: Ryzen 7 Lab-Grade Mobile @ 4.4GHz',
        'Memory Test: 16384 MB OK',
        'NVMe0: Kali-Investigative-Disk [ENCRYPTED]',
        'TPM 2.0 Module: Verified',
        'Hardware Check: PASS',
        'Handing off to UEFI Bootloader...',
      ];
      const count = Math.min(lines.length, Math.floor(elapsedBootSec * 6) + 1);
      for (let i = 0; i < count; i++) {
        ctx.fillText(lines[i], 48, 140 + i * 40);
      }
      this.texture.needsUpdate = true;
      return;
    }

    if (phase === 'bootloader') {
      ctx.fillStyle = '#08111c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(60, 70, w - 120, h - 160);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillText('GNU GRUB  version 2.12 — THE MOTHEE FILES', 90, 128);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(88, 178, w - 176, 52);
      ctx.fillStyle = '#071018';
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      ctx.fillText('* Kali GNU/Linux Rolling (6.11-amd64)', 108, 212);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '20px "JetBrains Mono", monospace';
      ctx.fillText('  Kali GNU/Linux (Recovery Console)', 108, 270);
      ctx.fillText('  UEFI Firmware Settings', 108, 315);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('Booting selected forensic environment...', 90, h - 120);
      this.texture.needsUpdate = true;
      return;
    }

    if (phase === 'kali-boot') {
      ctx.fillStyle = '#05080d';
      ctx.fillRect(0, 0, w, h);
      ctx.font = '19px "JetBrains Mono", monospace';
      const logs = [
        '[  OK  ] Started systemd-journald.service',
        '[  OK  ] Mounted /home/student/Desktop/Investigation',
        '[  OK  ] Started NetworkManager.service',
        '[  OK  ] Reached target Isolated-Lab-Bridge (172.28.0.0/24)',
        '[  OK  ] Initialized Evidence Integrity Ledger',
        '[  OK  ] Loaded Alex & Maya Mission Briefing Daemon',
        '[  OK  ] Starting XFCE4 Desktop Environment...',
      ];
      const count = Math.min(logs.length, Math.floor((elapsedBootSec - 1.5) * 5.5) + 1);
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = '#22c55e';
        ctx.fillText('[  OK  ]', 40, 72 + i * 44);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(logs[i].slice(8), 148, 72 + i * 44);
      }
      this.texture.needsUpdate = true;
      return;
    }

    // desktop-ready preview just as camera enters the screen
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#091526');
    bg.addColorStop(0.6, '#0d223a');
    bg.addColorStop(1, '#08101c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Top bar
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, w, 40);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText('Applications   Places   |   THE MOTHEE FILES', 20, 26);

    // Center dragon-inspired geometric emblem
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KALI INVESTIGATION WORKSPACE', w / 2, h / 2 + 10);
    ctx.textAlign = 'left';

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
