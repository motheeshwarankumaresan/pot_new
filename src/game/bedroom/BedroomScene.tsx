import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  LogOut,
  Monitor,
  Pause,
  Play,
  Power,
  RotateCcw,
} from 'lucide-react';
import { getBedroomCameraFov } from '../../utils/roomLogic';
import { buildBedroomScene, BedroomSceneRig } from './models';
import {
  BEDROOM_COLLIDERS,
  clampPlayerPosition,
  DESK_VIEW_CAMERA,
  getLidTargetAngle,
  isNearLaptop,
  isSoftwareRendererString,
  ROOM_BOUNDS,
  SCREEN_ZOOM_CAMERA,
} from './physics';
import { LaptopScreenPhase } from './textures';

type BedroomStage =
  | 'roaming'
  | 'desk-closed'
  | 'desk-open'
  | 'booting'
  | 'entering-screen';

interface BedroomSceneProps {
  onEnterDesktop: () => void;
  onExitGame: () => void;
}

export function BedroomScene({ onEnterDesktop, onExitGame }: BedroomSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<BedroomStage>('roaming');
  const [nearDesk, setNearDesk] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [bootMessage, setBootMessage] = useState('');
  const [hoverTarget, setHoverTarget] = useState<'lid' | 'power' | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stageRef = useRef<BedroomStage>('roaming');
  const isPausedRef = useRef(false);
  const bootStartRef = useRef<number>(0);
  const enterTriggeredRef = useRef(false);
  const touchMoveRef = useRef({ f: 0, r: 0 });
  const onEnterDesktopRef = useRef(onEnterDesktop);

  useEffect(() => {
    onEnterDesktopRef.current = onEnterDesktop;
  }, [onEnterDesktop]);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const handleOpenLid = useCallback(() => {
    if (stageRef.current === 'desk-closed') {
      stageRef.current = 'desk-open';
      setStage('desk-open');
    }
  }, []);

  const handlePowerOn = useCallback(() => {
    if (stageRef.current === 'desk-open') {
      bootStartRef.current = performance.now();
      stageRef.current = 'booting';
      setStage('booting');
      setBootMessage('Powering on workstation · BIOS POST...');
    }
  }, []);

  const handleInteractDesk = useCallback(() => {
    if (stageRef.current === 'roaming') {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
      stageRef.current = 'desk-closed';
      setStage('desk-closed');
    }
  }, []);

  const handleStepBack = useCallback(() => {
    if (stageRef.current === 'desk-closed' || stageRef.current === 'desk-open') {
      stageRef.current = 'roaming';
      setStage('roaming');
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    let gl: WebGLRenderingContext | WebGL2RenderingContext;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
      gl = renderer.getContext();
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL initialization failed'
      );
      return;
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererString = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const isSoftwareGl = isSoftwareRendererString(rendererString);

    if (isSoftwareGl) {
      renderer.dispose();
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'default',
      });
      gl = renderer.getContext();
      renderer.setPixelRatio(1);
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0a18);
    scene.fog = new THREE.Fog(0x0c0a18, 4.5, 11);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.25;

    const camera = new THREE.PerspectiveCamera(
      getBedroomCameraFov(width, height),
      width / height,
      0.05,
      30
    );

    // Night-time room lighting: cool moonlight hemisphere + warm desk lamp key + soft fill
    const hemiLight = new THREE.HemisphereLight(0x7c8ad8, 0x1a1329, 0.72);
    scene.add(hemiLight);

    const windowMoonLight = new THREE.DirectionalLight(0x9fb4ff, 0.68);
    windowMoonLight.position.set(0.3, 2.2, -2.5);
    windowMoonLight.target.position.set(0, 0.6, 0.2);
    scene.add(windowMoonLight);
    scene.add(windowMoonLight.target);

    const rig: BedroomSceneRig = buildBedroomScene(scene, isSoftwareGl);

    // Player state in roaming mode
    const playerPos = { x: 0.45, z: 0.65 };
    let yaw = 0.16; // looking slightly toward desk & window (-Z)
    let pitch = -0.1;

    const camPos = new THREE.Vector3(playerPos.x, ROOM_BOUNDS.eyeHeight, playerPos.z);
    const camTarget = new THREE.Vector3(0, 1.0, -1.78);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const keys = new Set<string>();
    let isDraggingLook = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lidAngle = 0;

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.fov = getBedroomCameraFov(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        setIsPaused((prev) => !prev);
        return;
      }

      if (isPausedRef.current) return;
      keys.add(e.code);

      if (e.code === 'KeyE') {
        if (stageRef.current === 'roaming' && isNearLaptop(playerPos)) {
          stageRef.current = 'desk-closed';
          setStage('desk-closed');
        } else if (stageRef.current === 'desk-closed') {
          stageRef.current = 'desk-open';
          setStage('desk-open');
        } else if (stageRef.current === 'desk-open') {
          bootStartRef.current = performance.now();
          stageRef.current = 'booting';
          setStage('booting');
          setBootMessage('Powering on workstation · BIOS POST...');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const updateRaycastHover = (clientX: number, clientY: number) => {
      if (stageRef.current !== 'desk-closed' && stageRef.current !== 'desk-open') {
        setHoverTarget(null);
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      if (stageRef.current === 'desk-closed') {
        const hits = raycaster.intersectObjects(rig.laptop.lidHitMeshes, false);
        setHoverTarget(hits.length > 0 ? 'lid' : null);
      } else {
        const hits = raycaster.intersectObjects(rig.laptop.powerHitMeshes, false);
        setHoverTarget(hits.length > 0 ? 'power' : null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isPausedRef.current) return;
      if (stageRef.current === 'roaming') {
        isDraggingLook = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      if (stageRef.current === 'desk-closed') {
        const hits = raycaster.intersectObjects(rig.laptop.lidHitMeshes, false);
        if (hits.length > 0) {
          stageRef.current = 'desk-open';
          setStage('desk-open');
        }
      } else if (stageRef.current === 'desk-open') {
        const hits = raycaster.intersectObjects(rig.laptop.powerHitMeshes, false);
        if (hits.length > 0) {
          bootStartRef.current = performance.now();
          stageRef.current = 'booting';
          setStage('booting');
          setBootMessage('Powering on workstation · BIOS POST...');
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPausedRef.current) return;
      if (stageRef.current === 'roaming') {
        if (document.pointerLockElement === renderer.domElement) {
          yaw -= e.movementX * 0.0024;
          pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -0.75, 0.75);
        } else if (isDraggingLook) {
          const dx = e.clientX - lastPointerX;
          const dy = e.clientY - lastPointerY;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
          yaw -= dx * 0.004;
          pitch = THREE.MathUtils.clamp(pitch - dy * 0.0035, -0.75, 0.75);
        }
      } else {
        updateRaycastHover(e.clientX, e.clientY);
      }
    };

    const onPointerUp = () => {
      isDraggingLook = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Pacing helper for SwiftShader / software WebGL
    const afterDraw = (nextTick: () => void) => {
      if (isSoftwareGl && typeof (gl as WebGL2RenderingContext).fenceSync === 'function') {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.TIMEOUT_EXPIRED) {
              setTimeout(poll, 4);
            } else {
              gl2.deleteSync(sync);
              setTimeout(() => {
                if (!disposed) rafId = requestAnimationFrame(nextTick);
              }, 80);
            }
          };
          setTimeout(poll, 4);
          return;
        }
      }
      rafId = requestAnimationFrame(nextTick);
    };

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let prevNear = false;
    let lastBootMsg = '';

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const curStage = stageRef.current;

      // Router blink & cozy desk lamp subtle life
      rig.routerLedMaterial.emissiveIntensity =
        0.9 + Math.sin(now * 0.006) * 0.65;
      rig.deskLampLight.intensity = 1.85 + Math.sin(now * 0.0023) * 0.06;

      if (!isPausedRef.current && curStage === 'roaming') {
        const speed = 2.05;
        let moveF = touchMoveRef.current.f;
        let moveR = touchMoveRef.current.r;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveF += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveF -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveR += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveR -= 1;

        if (moveF !== 0 || moveR !== 0) {
          forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
          rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
          const len = Math.hypot(moveF, moveR);
          const nf = moveF / len;
          const nr = moveR / len;
          const next = clampPlayerPosition(
            {
              x: playerPos.x + (forwardVec.x * nf + rightVec.x * nr) * speed * dt,
              z: playerPos.z + (forwardVec.z * nf + rightVec.z * nr) * speed * dt,
            },
            BEDROOM_COLLIDERS
          );
          playerPos.x = next.x;
          playerPos.z = next.z;
        }

        const near = isNearLaptop(playerPos);
        if (near !== prevNear) {
          prevNear = near;
          setNearDesk(near);
        }

        camPos.set(playerPos.x, ROOM_BOUNDS.eyeHeight, playerPos.z);
        camTarget.set(
          playerPos.x - Math.sin(yaw) * Math.cos(pitch) * 2.0,
          ROOM_BOUNDS.eyeHeight + Math.sin(pitch) * 2.0,
          playerPos.z - Math.cos(yaw) * Math.cos(pitch) * 2.0
        );
        camera.position.copy(camPos);
        camera.lookAt(camTarget);
      } else {
        // Seated desk camera & interactive states
        const targetLid = getLidTargetAngle(curStage !== 'desk-closed');
        lidAngle = THREE.MathUtils.damp(lidAngle, targetLid, 6.5, dt);
        rig.laptop.lidPivot.rotation.x = lidAngle;

        if (curStage === 'desk-open') {
          const pulse = 1.2 + Math.sin(now * 0.008) * 0.7;
          rig.laptop.powerButtonRingMaterial.emissiveIntensity = pulse;
        } else if (curStage === 'booting' || curStage === 'entering-screen') {
          rig.laptop.powerButtonRingMaterial.emissive.setHex(0x38bdf8);
          rig.laptop.powerButtonRingMaterial.emissiveIntensity = 1.8;
          rig.laptop.powerLedMaterial.emissive.setHex(0x38bdf8);
          rig.laptop.powerLedMaterial.emissiveIntensity = 1.6;
        }

        // Update laptop screen canvas during boot
        if (curStage === 'booting' || curStage === 'entering-screen') {
          const elapsed = (now - bootStartRef.current) / 1000;
          let phase: LaptopScreenPhase = 'bios';
          let nextMsg = 'POST Hardware Check...';
          if (elapsed >= 0.9 && elapsed < 1.6) {
            phase = 'bootloader';
            nextMsg = 'GRUB Bootloader · Kali GNU/Linux Rolling';
          } else if (elapsed >= 1.6 && elapsed < 2.8) {
            phase = 'kali-boot';
            nextMsg = 'Mounting Investigation Workspace & Bridge...';
          } else if (elapsed >= 2.8) {
            phase = 'desktop-ready';
            nextMsg = 'Entering Kali Investigation Desktop...';
          }
          if (nextMsg !== lastBootMsg) {
            lastBootMsg = nextMsg;
            setBootMessage(nextMsg);
          }
          rig.laptop.screenCanvas.render(phase, elapsed);
          rig.laptop.screenMaterial.emissiveIntensity = 0.92;

          if (elapsed >= 2.85 && curStage === 'booting') {
            stageRef.current = 'entering-screen';
            setStage('entering-screen');
          }

          if (elapsed >= 3.85 && !enterTriggeredRef.current) {
            enterTriggeredRef.current = true;
            onEnterDesktopRef.current();
          }
        }

        if (curStage === 'entering-screen') {
          desiredCamPos.set(
            SCREEN_ZOOM_CAMERA.position.x,
            SCREEN_ZOOM_CAMERA.position.y,
            SCREEN_ZOOM_CAMERA.position.z
          );
          desiredCamTarget.set(
            SCREEN_ZOOM_CAMERA.lookAt.x,
            SCREEN_ZOOM_CAMERA.lookAt.y,
            SCREEN_ZOOM_CAMERA.lookAt.z
          );
          camPos.lerp(desiredCamPos, 1 - Math.exp(-3.6 * dt));
          camTarget.lerp(desiredCamTarget, 1 - Math.exp(-4.0 * dt));
        } else {
          desiredCamPos.set(
            DESK_VIEW_CAMERA.position.x,
            DESK_VIEW_CAMERA.position.y,
            DESK_VIEW_CAMERA.position.z
          );
          desiredCamTarget.set(
            DESK_VIEW_CAMERA.lookAt.x,
            DESK_VIEW_CAMERA.lookAt.y,
            DESK_VIEW_CAMERA.lookAt.z
          );
          camPos.lerp(desiredCamPos, 1 - Math.exp(-5.0 * dt));
          camTarget.lerp(desiredCamTarget, 1 - Math.exp(-5.5 * dt));
        }

        camera.position.copy(camPos);
        camera.lookAt(camTarget);
      }

      renderer.render(scene, camera);
      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      rig.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0c0a18] p-6 text-center text-[#f4ead8]">
        <h1 className="font-serif text-3xl">THE MOTHEE FILES</h1>
        <p className="mt-3 max-w-md text-sm text-[#f4ead8]/75">
          3D bedroom renderer unavailable ({webglError}). You can boot directly into the
          workstation or exit back to the portfolio.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onEnterDesktop}
            className="cursor-pointer rounded-md bg-[#f08a4b] px-5 py-2.5 text-sm font-medium text-[#14100c]"
          >
            Boot Workstation
          </button>
          <button
            type="button"
            onClick={onExitGame}
            className="cursor-pointer rounded-md border border-[#f4ead8]/25 px-5 py-2.5 text-sm font-medium text-[#f4ead8]"
          >
            Exit Game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="bedroom-scene"
      className={`fixed inset-0 z-50 overflow-hidden bg-[#0c0a18] text-[#f4ead8] select-none transition-opacity duration-700 ${
        stage === 'entering-screen' ? 'opacity-10' : 'opacity-100'
      }`}
    >
      {/* Isolated WebGL canvas mount point */}
      <div
        ref={mountRef}
        className={`h-full w-full touch-none ${hoverTarget ? 'cursor-pointer' : 'cursor-grab'}`}
      />

      {/* Minimal top-left title & instructions */}
      <div className="pointer-events-none fixed top-3 left-3 z-10 flex flex-col gap-0.5 sm:top-4 sm:left-4 sm:gap-1">
        <div className="font-mono text-[11px] tracking-[0.2em] text-[#f08a4b] uppercase sm:text-xs sm:tracking-[0.22em]">
          THE MOTHEE FILES
        </div>
        <div className="hidden text-xs text-[#f4ead8]/75 sm:block">
          Tiruchengode Study · Night Session
        </div>
      </div>

      {/* Top-right Pause & Exit Game buttons (no backdrop-blur over WebGL) */}
      <div className="fixed top-3 right-3 z-20 flex items-center gap-1.5 sm:top-4 sm:right-4 sm:gap-2">
        <button
          type="button"
          onClick={() => setIsPaused((p) => !p)}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[#f4ead8]/20 bg-[#141022]/90 px-2.5 text-xs font-medium text-[#f4ead8] hover:border-[#f08a4b] sm:min-h-[38px] sm:px-3"
        >
          <Pause className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Controls</span>
        </button>
        <button
          type="button"
          data-testid="exit-game-btn"
          onClick={onExitGame}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[#f08a4b]/50 bg-[#141022]/90 px-2.5 text-xs font-medium text-[#f08a4b] hover:bg-[#f08a4b] hover:text-[#14100c] sm:min-h-[38px] sm:px-3"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Exit Game</span>
        </button>
      </div>

      {/* Roaming Prompt & Mobile/Tablet Touch Walk Controls */}
      {stage === 'roaming' && !isPaused && (
        <>
          {/* Mobile & Tablet Touch D-Pad (bottom-left) */}
          <div
            aria-label="Touch movement pad"
            className="fixed bottom-4 left-3 z-20 grid grid-cols-3 gap-1.5 lg:hidden"
          >
            <div />
            <button
              type="button"
              aria-label="Move forward"
              onPointerDown={() => {
                touchMoveRef.current.f = 1;
              }}
              onPointerUp={() => {
                touchMoveRef.current.f = 0;
              }}
              onPointerCancel={() => {
                touchMoveRef.current.f = 0;
              }}
              onPointerLeave={() => {
                touchMoveRef.current.f = 0;
              }}
              className="flex h-10 w-10 touch-none items-center justify-center rounded-md border border-[#f4ead8]/25 bg-[#141022]/85 text-[#f4ead8] active:bg-[#f08a4b] active:text-[#14100c]"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Move left"
              onPointerDown={() => {
                touchMoveRef.current.r = -1;
              }}
              onPointerUp={() => {
                touchMoveRef.current.r = 0;
              }}
              onPointerCancel={() => {
                touchMoveRef.current.r = 0;
              }}
              onPointerLeave={() => {
                touchMoveRef.current.r = 0;
              }}
              className="flex h-10 w-10 touch-none items-center justify-center rounded-md border border-[#f4ead8]/25 bg-[#141022]/85 text-[#f4ead8] active:bg-[#f08a4b] active:text-[#14100c]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Move backward"
              onPointerDown={() => {
                touchMoveRef.current.f = -1;
              }}
              onPointerUp={() => {
                touchMoveRef.current.f = 0;
              }}
              onPointerCancel={() => {
                touchMoveRef.current.f = 0;
              }}
              onPointerLeave={() => {
                touchMoveRef.current.f = 0;
              }}
              className="flex h-10 w-10 touch-none items-center justify-center rounded-md border border-[#f4ead8]/25 bg-[#141022]/85 text-[#f4ead8] active:bg-[#f08a4b] active:text-[#14100c]"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Move right"
              onPointerDown={() => {
                touchMoveRef.current.r = 1;
              }}
              onPointerUp={() => {
                touchMoveRef.current.r = 0;
              }}
              onPointerCancel={() => {
                touchMoveRef.current.r = 0;
              }}
              onPointerLeave={() => {
                touchMoveRef.current.r = 0;
              }}
              className="flex h-10 w-10 touch-none items-center justify-center rounded-md border border-[#f4ead8]/25 bg-[#141022]/85 text-[#f4ead8] active:bg-[#f08a4b] active:text-[#14100c]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="pointer-events-none fixed right-3 bottom-4 z-10 flex flex-col items-end gap-2 lg:inset-x-0 lg:bottom-6 lg:items-center lg:gap-3 lg:px-4">
            {nearDesk ? (
              <button
                type="button"
                data-testid="interact-laptop-btn"
                onClick={handleInteractDesk}
                className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#f08a4b] bg-[#141022]/95 px-4 py-2 font-mono text-xs font-medium text-[#f4ead8] shadow-lg hover:bg-[#f08a4b] hover:text-[#14100c] sm:px-5 sm:py-2.5 sm:text-sm"
              >
                <Monitor className="h-4 w-4 text-[#f08a4b]" />
                <span>Interact with laptop</span>
              </button>
            ) : (
              <div className="flex flex-col items-end gap-2 lg:items-center">
                <div className="hidden rounded-md border border-[#f4ead8]/15 bg-[#141022]/90 px-4 py-2 font-mono text-xs text-[#f4ead8]/85 lg:block">
                  Walk to the desk (<span className="text-[#f08a4b]">WASD</span> / Arrows) · Drag to look · <span className="text-[#f08a4b]">ESC</span> menu
                </div>
                <div className="rounded-md border border-[#f4ead8]/15 bg-[#141022]/90 px-2.5 py-1 font-mono text-[10px] text-[#f4ead8]/80 lg:hidden">
                  Drag to look · Tap pads to walk
                </div>
                <button
                  type="button"
                  data-testid="walk-to-desk-btn"
                  onClick={handleInteractDesk}
                  className="pointer-events-auto min-h-[40px] cursor-pointer rounded-md border border-[#f4ead8]/25 bg-[#141022]/95 px-3.5 py-1.5 font-mono text-xs text-[#6fd6d0] hover:border-[#6fd6d0]"
                >
                  Approach Desk
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Desk Interaction A: Open Lid */}
      {stage === 'desk-closed' && !isPaused && (
        <div className="fixed inset-x-0 bottom-6 z-10 flex flex-col items-center gap-3 px-4 pointer-events-none">
          <div className="rounded-md border border-[#f08a4b]/60 bg-[#141022]/95 px-4 py-2 font-mono text-xs text-[#f4ead8]">
            Click the closed laptop lid (or press <span className="text-[#f08a4b]">E</span>) to open it
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="open-lid-btn"
              onClick={handleOpenLid}
              className="cursor-pointer rounded-md bg-[#f08a4b] px-4 py-2 font-mono text-xs font-semibold text-[#14100c] hover:bg-[#f7a16d]"
            >
              Open Laptop Lid
            </button>
            <button
              type="button"
              onClick={handleStepBack}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#f4ead8]/20 bg-[#141022]/95 px-3 py-2 font-mono text-xs text-[#f4ead8]/80 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Stand Up</span>
            </button>
          </div>
        </div>
      )}

      {/* Desk Interaction B: Press Power Button */}
      {stage === 'desk-open' && !isPaused && (
        <div className="fixed inset-x-0 bottom-6 z-10 flex flex-col items-center gap-3 px-4 pointer-events-none">
          <div className="rounded-md border border-[#6fd6d0]/60 bg-[#141022]/95 px-4 py-2 font-mono text-xs text-[#f4ead8]">
            Click the glowing <span className="text-[#f08a4b]">Power Button</span> on the top-right deck (or press <span className="text-[#6fd6d0]">E</span>)
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="power-on-btn"
              onClick={handlePowerOn}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#6fd6d0] px-4 py-2 font-mono text-xs font-semibold text-[#0c0a18] hover:bg-[#93e6e1]"
            >
              <Power className="h-3.5 w-3.5" />
              <span>Press Power Button</span>
            </button>
            <button
              type="button"
              onClick={handleStepBack}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#f4ead8]/20 bg-[#141022]/95 px-3 py-2 font-mono text-xs text-[#f4ead8]/80 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Stand Up</span>
            </button>
          </div>
        </div>
      )}

      {/* Booting Telemetry Strip */}
      {(stage === 'booting' || stage === 'entering-screen') && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div className="rounded-md border border-[#38bdf8]/50 bg-[#070b14]/95 px-5 py-2.5 font-mono text-xs text-[#38bdf8]">
            {bootMessage}
          </div>
        </div>
      )}

      {/* ESC Pause / Controls Modal */}
      {isPaused && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090713]/85 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#f4ead8]/20 bg-[#141022] p-6 shadow-2xl">
            <h2 className="font-mono text-lg font-semibold text-[#f08a4b]">
              PAUSED · THE MOTHEE FILES
            </h2>
            <ul className="mt-4 space-y-2 font-mono text-xs text-[#f4ead8]/85">
              <li><span className="text-[#6fd6d0]">WASD / Arrows</span> — Walk around bedroom</li>
              <li><span className="text-[#6fd6d0]">Drag Mouse</span> — Look around the room</li>
              <li><span className="text-[#6fd6d0]">E / Click</span> — Approach desk, open lid, power on</li>
              <li><span className="text-[#6fd6d0]">ESC</span> — Toggle pause menu</li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setIsPaused(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#f08a4b] px-4 py-2 text-xs font-semibold text-[#14100c]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={onExitGame}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#f4ead8]/25 px-4 py-2 text-xs font-medium text-[#f4ead8]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Return to Portfolio</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
