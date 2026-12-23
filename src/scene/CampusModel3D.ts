import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {
  FloorKey,
  ROOMS_DATA,
  RoomCategory,
  RoomData,
} from '../data/schoolData.ts';
import {
  applyStudioEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
} from './threeUtils.ts';

const CATEGORY_COLORS: Record<RoomCategory, number> = {
  admin: 0x8b1e24,
  classroom: 0x2563eb,
  facility: 0xd97706,
  outdoor: 0x059669,
};

const FLOOR_Y_OFFSETS: Record<FloorKey, number> = {
  bawah: 0.04,
  aras1: 0.22,
  aras2: 0.4,
};

interface RoomBlockEntry {
  room: RoomData;
  mesh: THREE.Mesh;
  baseColor: number;
  isSelected: boolean;
  isHovered: boolean;
}

/**
 * Interactive 3D Campus Model of SK Bahang (3 Floors + Emergency Evacuation Routes)
 * running directly in a standard browser WebGL canvas (no WebXR).
 */
export class CampusModel3D {
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private envTexture: THREE.Texture | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private isSoftwareGl = false;

  private roomEntries: RoomBlockEntry[] = [];
  private clickableMeshes: THREE.Mesh[] = [];
  private floorSlabs: Record<FloorKey, THREE.Mesh> = {} as Record<
    FloorKey,
    THREE.Mesh
  >;
  private emergencyGroup = new THREE.Group();
  private assemblyBeacons: THREE.Mesh[] = [];

  private currentFloor: FloorKey = 'bawah';
  private selectedRoomId = 'pentadbiran';
  private emergencyMode = false;
  private clock = new THREE.Clock();
  private pulseTime = 0;
  private frameId = 0;
  private disposed = false;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = {x: 0, y: 0};
  private lastHoverCheck = 0;

  private onRoomSelected: (room: RoomData) => void;

  constructor(
    container: HTMLElement,
    onRoomSelected: (room: RoomData) => void
  ) {
    this.onRoomSelected = onRoomSelected;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.initScene(container);
  }

  private initScene(container: HTMLElement): void {
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 30);
    this.camera.position.set(1.15, 1.05, 1.38);

    this.renderer = createStudioRenderer(container, this.isSoftwareGl);
    this.envTexture = applyStudioEnvironment(this.renderer, this.scene);

    // Warm key + cool fill studio lighting
    this.scene.add(new THREE.HemisphereLight(0xfffbeb, 0x2a1417, 1.8));
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(2.5, 4.0, 2.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    this.scene.add(keyLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.16, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 3.2;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.update();

    this.buildCampusGeometry();
    this.setFloor('bawah');
    this.selectRoom('pentadbiran');

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);

    this.resizeObserver = new ResizeObserver(() => this.handleResize(container));
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  private buildCampusGeometry(): void {
    // Ground plinth & gold trim
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.036, 1.04),
      new THREE.MeshStandardMaterial({
        color: 0x1c1917,
        roughness: 0.6,
        metalness: 0.2,
      })
    );
    plinth.position.y = 0.018;
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.012, 1.08),
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        metalness: 0.65,
        roughness: 0.25,
      })
    );
    trim.position.y = 0.006;
    this.scene.add(trim);

    // Three structural floor plates
    const floorKeys: FloorKey[] = ['bawah', 'aras1', 'aras2'];
    for (const key of floorKeys) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 0.014, 0.92),
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          transparent: true,
          opacity: key === 'bawah' ? 0.88 : 0.14,
          roughness: 0.7,
        })
      );
      slab.position.y = FLOOR_Y_OFFSETS[key] - 0.007;
      slab.receiveShadow = true;
      this.floorSlabs[key] = slab;
      this.scene.add(slab);
    }

    // Room blocks
    for (const room of ROOMS_DATA) {
      const geo = new THREE.BoxGeometry(room.w, room.h, room.d);
      const baseColor = CATEGORY_COLORS[room.category];
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.42,
        metalness: 0.12,
        transparent: true,
        opacity: 0.94,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = room.id;
      mesh.position.set(
        room.x,
        FLOOR_Y_OFFSETS[room.floor] + room.h / 2,
        room.z
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const edges = new THREE.EdgesGeometry(geo);
      const outline = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.55,
        })
      );
      mesh.add(outline);

      const entry: RoomBlockEntry = {
        room,
        mesh,
        baseColor,
        isSelected: false,
        isHovered: false,
      };
      this.roomEntries.push(entry);
      this.clickableMeshes.push(mesh);
      this.scene.add(mesh);
    }

    this.buildEmergencyOverlay();
    this.emergencyGroup.visible = false;
    this.scene.add(this.emergencyGroup);
  }

  private buildEmergencyOverlay(): void {
    const routeMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.92,
    });

    const pathSegments: Array<[number, number, number, number, number]> = [
      [0.0, 0.06, 0.0, 0.78, 0.026],
      [-0.22, 0.06, -0.04, 0.026, 0.38],
      [0.24, 0.06, -0.02, 0.026, 0.34],
      [0.0, 0.06, 0.24, 0.026, 0.22],
    ];
    for (const [x, y, z, w, d] of pathSegments) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), routeMat);
      seg.position.set(x, y, z);
      this.emergencyGroup.add(seg);
    }

    const beaconGeo = new THREE.CylinderGeometry(0.032, 0.056, 0.28, 24);
    const beaconPositions: Array<[number, number]> = [
      [-0.22, -0.22],
      [0.0, 0.34],
    ];
    for (const [bx, bz] of beaconPositions) {
      const beacon = new THREE.Mesh(
        beaconGeo,
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.84,
        })
      );
      beacon.position.set(bx, 0.18, bz);
      this.assemblyBeacons.push(beacon);
      this.emergencyGroup.add(beacon);
    }
  }

  private refreshEntryVisual(entry: RoomBlockEntry): void {
    const mat = entry.mesh.material as THREE.MeshStandardMaterial;
    if (entry.isSelected) {
      mat.color.setHex(0xeab308);
      mat.emissive.setHex(0x92400e);
      mat.emissiveIntensity = 0.65;
      entry.mesh.scale.set(1.05, 1.14, 1.05);
    } else if (entry.isHovered) {
      mat.color.setHex(0xfacc15);
      mat.emissive.setHex(0x451a03);
      mat.emissiveIntensity = 0.35;
      entry.mesh.scale.set(1.02, 1.06, 1.02);
    } else {
      mat.color.setHex(entry.baseColor);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
      entry.mesh.scale.set(1, 1, 1);
    }
  }

  public setFloor(floor: FloorKey): void {
    this.currentFloor = floor;
    const floorKeys: FloorKey[] = ['bawah', 'aras1', 'aras2'];
    for (const key of floorKeys) {
      const slab = this.floorSlabs[key];
      if (slab) {
        const mat = slab.material as THREE.MeshStandardMaterial;
        mat.opacity = key === floor ? 0.85 : 0.12;
        mat.color.setHex(key === floor ? 0x334155 : 0x64748b);
      }
    }
    for (const entry of this.roomEntries) {
      const active = entry.room.floor === floor;
      const mat = entry.mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = active ? 0.96 : 0.2;
      this.refreshEntryVisual(entry);
    }
  }

  public selectRoom(roomId: string): void {
    this.selectedRoomId = roomId;
    for (const entry of this.roomEntries) {
      entry.isSelected = entry.room.id === roomId;
      this.refreshEntryVisual(entry);
    }
  }

  public setEmergencyMode(enabled: boolean): void {
    this.emergencyMode = enabled;
    this.emergencyGroup.visible = enabled;
  }

  public resetCamera(): void {
    this.camera.position.set(1.15, 1.05, 1.38);
    this.controls.target.set(0, 0.16, 0);
    this.controls.update();
  }

  private updatePointerCoords(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickRoomAtPointer(): RoomBlockEntry | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const activeMeshes = this.roomEntries
      .filter((e) => e.room.floor === this.currentFloor)
      .map((e) => e.mesh);
    const hits = this.raycaster.intersectObjects(activeMeshes, false);
    if (hits.length === 0) return null;
    const hitMesh = hits[0].object;
    return this.roomEntries.find((e) => e.mesh === hitMesh) ?? null;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    this.pointerDownPos = {x: event.clientX, y: event.clientY};
  };

  private handlePointerUp = (event: PointerEvent): void => {
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Ignore camera orbit drags

    this.updatePointerCoords(event);
    const picked = this.pickRoomAtPointer();
    if (picked) {
      this.selectRoom(picked.room.id);
      this.onRoomSelected(picked.room);
    }
  };

  private handlePointerMove = (event: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 40) return;
    this.lastHoverCheck = now;

    this.updatePointerCoords(event);
    const hovered = this.pickRoomAtPointer();
    this.renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab';
    for (const entry of this.roomEntries) {
      const nextHover = hovered === entry;
      if (entry.isHovered !== nextHover) {
        entry.isHovered = nextHover;
        this.refreshEntryVisual(entry);
      }
    }
  };

  private handleResize(container: HTMLElement): void {
    if (this.disposed) return;
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      if (this.emergencyMode) {
        this.pulseTime += dt * 4;
        const scale = 1 + Math.sin(this.pulseTime) * 0.14;
        for (const beacon of this.assemblyBeacons) {
          beacon.scale.set(scale, 1, scale);
        }
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.remove();

    this.controls.dispose();
    this.envTexture?.dispose();
    for (const entry of this.roomEntries) {
      entry.mesh.geometry.dispose();
      (entry.mesh.material as THREE.Material).dispose();
    }
    this.renderer.dispose();
  }
}
