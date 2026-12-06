import * as THREE from 'three';
import {
  createFloorTileTexture,
  createRugTexture,
  createTiruchengodeNightSkyTexture,
  createWalnutWoodTexture,
  LaptopScreenCanvas,
} from './textures';

export interface LaptopRig {
  root: THREE.Group;
  lidPivot: THREE.Group;
  screenMaterial: THREE.MeshStandardMaterial;
  powerLedMaterial: THREE.MeshStandardMaterial;
  powerButtonRingMaterial: THREE.MeshStandardMaterial;
  screenCanvas: LaptopScreenCanvas;
  lidHitMeshes: THREE.Object3D[];
  powerHitMeshes: THREE.Object3D[];
}

export interface BedroomSceneRig {
  dispose: () => void;
  laptop: LaptopRig;
  deskLampLight: THREE.PointLight;
  routerLedMaterial: THREE.MeshStandardMaterial;
}

export function buildBedroomScene(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): BedroomSceneRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const walnutTex = track(createWalnutWoodTexture());
  const floorTex = track(createFloorTileTexture());
  const rugTex = track(createRugTexture());
  const skyTex = track(createTiruchengodeNightSkyTexture());

  const matWall = track(
    new THREE.MeshStandardMaterial({
      color: 0x251e38,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const matWallAccent = track(
    new THREE.MeshStandardMaterial({
      color: 0x1d172d,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const matTrim = track(
    new THREE.MeshStandardMaterial({
      color: 0x141020,
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  const matFloor = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const matRug = track(
    new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const matWood = track(
    new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const matDarkMetal = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b1d24,
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  const matBrass = track(
    new THREE.MeshStandardMaterial({
      color: 0xc48b47,
      roughness: 0.36,
      metalness: 0.78,
    })
  );

  // 1. Room Shell (5.2m x 5.4m x 3.0m)
  const roomGroup = new THREE.Group();
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, 5.4)), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = !isSoftwareGl;
  roomGroup.add(floor);

  const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, 5.4)), matWallAccent);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.0;
  roomGroup.add(ceiling);

  const rug = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 0.014, 2.2)), matRug);
  rug.position.set(0.1, 0.007, -0.35);
  rug.receiveShadow = !isSoftwareGl;
  roomGroup.add(rug);

  const addWall = (w: number, h: number, x: number, y: number, z: number, ry: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = !isSoftwareGl;
    roomGroup.add(m);
  };
  addWall(5.2, 3.0, 0, 1.5, -2.7, 0, matWall); // North (behind desk)
  addWall(5.2, 3.0, 0, 1.5, 2.7, Math.PI, matWallAccent); // South
  addWall(5.4, 3.0, -2.6, 1.5, 0, Math.PI / 2, matWall); // West
  addWall(5.4, 3.0, 2.6, 1.5, 0, -Math.PI / 2, matWall); // East

  // Baseboards
  const addBaseboard = (w: number, d: number, x: number, z: number) => {
    const b = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.1, d)), matTrim);
    b.position.set(x, 0.05, z);
    roomGroup.add(b);
  };
  addBaseboard(5.2, 0.04, 0, -2.68);
  addBaseboard(5.2, 0.04, 0, 2.68);
  addBaseboard(0.04, 5.4, -2.58, 0);
  addBaseboard(0.04, 5.4, 2.58, 0);

  // 2. Tiruchengode Night Window on North Wall (above desk)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(0.15, 1.72, -2.67);
  const skyPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.75, 1.18)),
    track(
      new THREE.MeshBasicMaterial({
        map: skyTex,
      })
    )
  );
  windowGroup.add(skyPlane);

  // Window frame bars
  const frameBars: Array<[number, number, number, number, number]> = [
    [1.86, 0.08, 0.08, 0, 0.61], // top
    [1.92, 0.07, 0.14, 0, -0.61], // sill
    [0.08, 1.24, 0.08, -0.9, 0], // left
    [0.08, 1.24, 0.08, 0.9, 0], // right
    [0.04, 1.18, 0.05, 0, 0], // center mullion
  ];
  for (const [bw, bh, bd, bx, by] of frameBars) {
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), matWood);
    bar.position.set(bx, by, 0.02);
    windowGroup.add(bar);
  }
  roomGroup.add(windowGroup);

  // Wall Poster ("ALL LEGAL · ALL ETHICAL") on West Wall
  const posterCanvas = document.createElement('canvas');
  posterCanvas.width = 256;
  posterCanvas.height = 320;
  const pctx = posterCanvas.getContext('2d')!;
  pctx.fillStyle = '#141024';
  pctx.fillRect(0, 0, 256, 320);
  pctx.strokeStyle = '#f08a4b';
  pctx.lineWidth = 6;
  pctx.strokeRect(14, 14, 228, 292);
  pctx.fillStyle = '#f4ead8';
  pctx.font = 'bold 26px "JetBrains Mono", monospace';
  pctx.textAlign = 'center';
  pctx.fillText('ALL LEGAL', 128, 130);
  pctx.fillStyle = '#6fd6d0';
  pctx.fillText('ALL ETHICAL', 128, 175);
  pctx.fillStyle = '#a89ec9';
  pctx.font = '14px "JetBrains Mono", monospace';
  pctx.fillText('TIRUCHENGODE · NODE 01', 128, 240);
  const posterTex = track(new THREE.CanvasTexture(posterCanvas));
  posterTex.colorSpace = THREE.SRGBColorSpace;
  const poster = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.02, 0.72, 0.56)),
    track(new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.7 }))
  );
  poster.position.set(-2.57, 1.65, -1.2);
  roomGroup.add(poster);

  scene.add(roomGroup);

  // 3. Computer Desk + Props
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, -1.86);

  const tabletop = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.05, 0.82)), matWood);
  tabletop.position.set(0, 0.73, 0);
  tabletop.castShadow = !isSoftwareGl;
  tabletop.receiveShadow = !isSoftwareGl;
  deskGroup.add(tabletop);

  const legOffsets: Array<[number, number]> = [
    [-0.82, -0.34],
    [0.82, -0.34],
    [-0.82, 0.34],
    [0.82, 0.34],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.71, 0.05)), matDarkMetal);
    leg.position.set(lx, 0.355, lz);
    leg.castShadow = !isSoftwareGl;
    deskGroup.add(leg);
  }
  const crossbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.64, 0.04, 0.04)), matDarkMetal);
  crossbar.position.set(0, 0.25, -0.34);
  deskGroup.add(crossbar);

  // Desk mat
  const deskMat = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.86, 0.006, 0.42)),
    track(new THREE.MeshStandardMaterial({ color: 0x161923, roughness: 0.9 }))
  );
  deskMat.position.set(0.04, 0.758, 0.1);
  deskMat.receiveShadow = !isSoftwareGl;
  deskGroup.add(deskMat);

  // Desk Lamp (warm brass/charcoal articulated lamp)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-0.64, 0.755, -0.18);
  const lampBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.09, 0.1, 0.025, 20)),
    matDarkMetal
  );
  lampBase.position.y = 0.0125;
  lampGroup.add(lampBase);

  const armLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 12)), matBrass);
  armLower.position.set(-0.02, 0.16, 0);
  armLower.rotation.z = 0.16;
  lampGroup.add(armLower);

  const armUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 12)), matBrass);
  armUpper.position.set(0.06, 0.35, 0.05);
  armUpper.rotation.z = -0.82;
  armUpper.rotation.x = 0.25;
  lampGroup.add(armUpper);

  const lampShade = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.095, 0.13, 20, 1, true)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x262934,
        roughness: 0.45,
        metalness: 0.5,
        side: THREE.DoubleSide,
      })
    )
  );
  lampShade.position.set(0.16, 0.39, 0.09);
  lampShade.rotation.z = 0.45;
  lampShade.rotation.x = 0.25;
  lampGroup.add(lampShade);

  const bulbMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.032, 16, 12)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xffd7a1,
        emissive: 0xf08a4b,
        emissiveIntensity: 2.2,
      })
    )
  );
  bulbMesh.position.set(0.17, 0.355, 0.095);
  lampGroup.add(bulbMesh);

  const deskLampLight = new THREE.PointLight(0xffb470, 1.9, 4.5, 1.7);
  deskLampLight.position.set(0.18, 0.33, 0.12);
  deskLampLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    deskLampLight.shadow.mapSize.set(1024, 1024);
    deskLampLight.shadow.bias = -0.003;
  }
  lampGroup.add(deskLampLight);
  deskGroup.add(lampGroup);

  // External Wireless Mouse
  const mouseBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.064, 0.028, 0.106)),
    track(new THREE.MeshStandardMaterial({ color: 0x232632, roughness: 0.4, metalness: 0.2 }))
  );
  mouseBody.position.set(0.32, 0.774, 0.14);
  deskGroup.add(mouseBody);

  // Investigation Notebook & Pen
  const notebook = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.018, 0.24)),
    track(new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.85 }))
  );
  notebook.position.set(-0.36, 0.768, 0.14);
  notebook.rotation.y = 0.14;
  deskGroup.add(notebook);

  const pen = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 10)),
    matBrass
  );
  pen.rotation.x = Math.PI / 2;
  pen.rotation.z = -0.35;
  pen.position.set(-0.32, 0.782, 0.15);
  deskGroup.add(pen);

  // Chai Mug
  const mug = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.04, 0.036, 0.085, 18)),
    track(new THREE.MeshStandardMaterial({ color: 0xc9693b, roughness: 0.35 }))
  );
  mug.position.set(0.5, 0.798, 0.18);
  deskGroup.add(mug);

  // Stack of reference books on desk right
  const bookSpecs: Array<[number, number, number, number, number]> = [
    [0.22, 0.032, 0.28, 0x273558, 0.08],
    [0.2, 0.028, 0.26, 0x73322c, -0.05],
    [0.19, 0.024, 0.25, 0x1d4a4c, 0.04],
  ];
  let bookY = 0.755;
  for (const [bw, bh, bd, bcol, rot] of bookSpecs) {
    const book = new THREE.Mesh(
      track(new THREE.BoxGeometry(bw, bh, bd)),
      track(new THREE.MeshStandardMaterial({ color: bcol, roughness: 0.78 }))
    );
    book.position.set(0.68, bookY + bh / 2, -0.1);
    book.rotation.y = rot;
    bookY += bh;
    deskGroup.add(book);
  }

  scene.add(deskGroup);

  // 4. Hinged Laptop centered on desk at world (0, 0.76, -1.78)
  const laptopRoot = new THREE.Group();
  laptopRoot.position.set(0, 0.76, -1.78);

  const matChassis = track(
    new THREE.MeshStandardMaterial({
      color: 0x222631,
      roughness: 0.38,
      metalness: 0.75,
    })
  );
  const matKeyDeck = track(
    new THREE.MeshStandardMaterial({
      color: 0x13151c,
      roughness: 0.65,
      metalness: 0.2,
    })
  );

  const baseMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.016, 0.24)), matChassis);
  baseMesh.position.set(0, 0.008, 0);
  baseMesh.castShadow = !isSoftwareGl;
  baseMesh.receiveShadow = !isSoftwareGl;
  laptopRoot.add(baseMesh);

  // Keyboard recess & trackpad
  const keyboardDeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.003, 0.115)), matKeyDeck);
  keyboardDeck.position.set(0, 0.017, -0.02);
  laptopRoot.add(keyboardDeck);

  const trackpad = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.002, 0.068)), matKeyDeck);
  trackpad.position.set(0, 0.017, 0.075);
  laptopRoot.add(trackpad);

  // Dedicated Physical Power Button + LED ring on upper-right corner of base
  const powerButtonRingMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xf08a4b,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    })
  );
  const powerButton = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.011, 0.005, 16)),
    powerButtonRingMaterial
  );
  powerButton.position.set(0.145, 0.018, -0.092);
  powerButton.userData.interactable = 'power';
  laptopRoot.add(powerButton);

  // Generous invisible hit box for reliable raycast clicking on power button
  const powerHitBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.06, 0.04, 0.06)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  powerHitBox.position.copy(powerButton.position);
  powerHitBox.userData.interactable = 'power';
  laptopRoot.add(powerHitBox);

  // Front edge status LED
  const powerLedMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
    })
  );
  const frontLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.004, 0.004)), powerLedMaterial);
  frontLed.position.set(0.12, 0.008, 0.121);
  laptopRoot.add(frontLed);

  // Hinged Lid Pivot at rear edge (z = -0.115, y = 0.018)
  // Rotation x = 0 means closed flat on top of base; rotating x -> -1.88 opens upright toward viewer!
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.018, -0.115);
  lidPivot.rotation.x = 0; // Starts CLOSED!

  const lidShell = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.01, 0.236)), matChassis);
  lidShell.position.set(0, 0.006, 0.118);
  lidShell.castShadow = !isSoftwareGl;
  lidShell.userData.interactable = 'lid';
  lidPivot.add(lidShell);

  const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.346, 0.004, 0.222)), matKeyDeck);
  bezel.position.set(0, -0.0005, 0.118);
  bezel.userData.interactable = 'lid';
  lidPivot.add(bezel);

  // Screen surface on underside (-Y) of closed lid so rotating -1.88 rad faces viewer (+Z) upright
  const screenCanvas = new LaptopScreenCanvas();
  disposables.push(screenCanvas);
  const screenMaterial = track(
    new THREE.MeshStandardMaterial({
      map: screenCanvas.texture,
      emissiveMap: screenCanvas.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.28,
      metalness: 0.05,
    })
  );
  const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.324, 0.202)), screenMaterial);
  screenMesh.position.set(0, -0.003, 0.118);
  screenMesh.rotation.x = Math.PI / 2;
  screenMesh.userData.interactable = 'lid';
  lidPivot.add(screenMesh);

  // Lid glow emblem on top shell
  const lidLogo = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.018, 0.002, 16)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x6fd6d0,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.35,
      })
    )
  );
  lidLogo.position.set(0, 0.012, 0.118);
  lidLogo.userData.interactable = 'lid';
  lidPivot.add(lidLogo);

  laptopRoot.add(lidPivot);
  scene.add(laptopRoot);

  // 5. Swivel Chair tucked slightly left of center
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-0.65, 0, -0.96);
  chairGroup.rotation.y = 0.42;
  const matFabric = track(
    new THREE.MeshStandardMaterial({ color: 0x202330, roughness: 0.88, metalness: 0.05 })
  );
  const chairSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.07, 0.44)), matFabric);
  chairSeat.position.y = 0.46;
  chairSeat.castShadow = !isSoftwareGl;
  chairGroup.add(chairSeat);

  const chairBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.52, 0.07)), matFabric);
  chairBack.position.set(0, 0.74, 0.2);
  chairBack.rotation.x = 0.08;
  chairBack.castShadow = !isSoftwareGl;
  chairGroup.add(chairBack);

  const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12)), matDarkMetal);
  stem.position.y = 0.22;
  chairGroup.add(stem);

  const baseStar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.28, 0.04, 5)), matDarkMetal);
  baseStar.position.y = 0.03;
  chairGroup.add(baseStar);
  scene.add(chairGroup);

  // 6. Bed & Nightstand
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-1.82, 0, 1.38);
  const bedFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 0.26, 2.02)), matWood);
  bedFrame.position.y = 0.13;
  bedFrame.castShadow = !isSoftwareGl;
  bedFrame.receiveShadow = !isSoftwareGl;
  bedGroup.add(bedFrame);

  const mattress = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.22, 0.18, 1.92)),
    track(new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.92 }))
  );
  mattress.position.y = 0.35;
  bedGroup.add(mattress);

  const blanket = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.25, 0.19, 1.25)),
    track(new THREE.MeshStandardMaterial({ color: 0x352954, roughness: 0.95 }))
  );
  blanket.position.set(0, 0.355, 0.34);
  bedGroup.add(blanket);

  const pillow = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.75, 0.12, 0.38)),
    track(new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.9 }))
  );
  pillow.position.set(0, 0.49, -0.68);
  bedGroup.add(pillow);
  scene.add(bedGroup);

  // Nightstand
  const nightstand = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.52, 0.48)), matWood);
  nightstand.position.set(-2.18, 0.26, -0.14);
  nightstand.castShadow = !isSoftwareGl;
  scene.add(nightstand);

  // 7. Bookshelf + Lab Router on East Wall
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(2.24, 0, -1.05);
  const shelfSideL = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 1.68, 0.04)), matWood);
  shelfSideL.position.set(0, 0.84, -0.68);
  shelfGroup.add(shelfSideL);
  const shelfSideR = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 1.68, 0.04)), matWood);
  shelfSideR.position.set(0, 0.84, 0.68);
  shelfGroup.add(shelfSideR);
  for (const sy of [0.06, 0.56, 1.06, 1.56]) {
    const plank = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.035, 1.38)), matWood);
    plank.position.set(0, sy, 0);
    shelfGroup.add(plank);
  }
  const routerBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.04, 0.24)), matDarkMetal);
  routerBox.position.set(0, 1.1, 0.22);
  shelfGroup.add(routerBox);

  const routerLedMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
    })
  );
  const routerLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.012, 0.04)), routerLedMaterial);
  routerLed.position.set(-0.092, 1.1, 0.22);
  shelfGroup.add(routerLed);
  scene.add(shelfGroup);

  const laptop: LaptopRig = {
    root: laptopRoot,
    lidPivot,
    screenMaterial,
    powerLedMaterial,
    powerButtonRingMaterial,
    screenCanvas,
    lidHitMeshes: [lidShell, bezel, screenMesh, lidLogo],
    powerHitMeshes: [powerButton, powerHitBox],
  };

  return {
    laptop,
    deskLampLight,
    routerLedMaterial,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
        }
      });
    },
  };
}
