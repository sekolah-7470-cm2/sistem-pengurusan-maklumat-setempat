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

export type FloorViewMode = FloorKey | 'all';
export type CameraPreset = 'iso' | 'top' | 'front';

const CATEGORY_COLORS: Record<RoomCategory, number> = {
  admin: 0x9f2329,
  classroom: 0x2563eb,
  facility: 0xd97706,
  outdoor: 0x059669,
};

const CATEGORY_HEX: Record<RoomCategory, string> = {
  admin: '#9f2329',
  classroom: '#2563eb',
  facility: '#d97706',
  outdoor: '#059669',
};

const COMPACT_FLOOR_Y: Record<FloorKey, number> = {
  bawah: 0.04,
  aras1: 0.24,
  aras2: 0.44,
};

const EXPLODED_FLOOR_Y: Record<FloorKey, number> = {
  bawah: 0.04,
  aras1: 0.32,
  aras2: 0.6,
};

const CAMERA_PRESETS: Record<
  CameraPreset,
  {pos: [number, number, number]; target: [number, number, number]}
> = {
  iso: {pos: [1.18, 1.06, 1.34], target: [0, 0.22, 0.02]},
  top: {pos: [0, 1.98, 0.34], target: [0, 0.16, 0.02]},
  front: {pos: [0, 0.68, 1.72], target: [0, 0.22, 0.0]},
};

const _targetVec = new THREE.Vector3();

interface RoomGroupEntry {
  room: RoomData;
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  outlineMat: THREE.LineBasicMaterial;
  hitMesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelNormalTex: THREE.CanvasTexture;
  labelSelectedTex: THREE.CanvasTexture;
  baseColor: number;
  isSelected: boolean;
  isHovered: boolean;
}

interface FloorLayerEntry {
  key: FloorKey;
  group: THREE.Group;
  slabMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  badgeSprite: THREE.Sprite;
  currentY: number;
  targetY: number;
}

/**
 * Interactive Architectural 3D Campus Model of SK Bahang, Penampang (XBA4128).
 * Features bright daylight studio readability, high-DPI canvas room labels,
 * floor elevation badges, staircase cores, Padang Gana Bontugan markings,
 * main road entrance, and animated emergency evacuation chevrons.
 */
export class CampusModel3D {
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private envTexture: THREE.Texture | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private isSoftwareGl = false;

  private floorLayers: Record<FloorKey, FloorLayerEntry> = {} as Record<
    FloorKey,
    FloorLayerEntry
  >;
  private roomEntries: RoomGroupEntry[] = [];
  private hitMeshes: THREE.Mesh[] = [];
  private emergencyGroup = new THREE.Group();
  private arrowTextures: THREE.CanvasTexture[] = [];
  private beaconCaps: THREE.Mesh[] = [];
  private assemblySprites: THREE.Sprite[] = [];
  private disposableTextures: THREE.Texture[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  private floorMode: FloorViewMode = 'all';
  private selectedRoomId = 'pentadbiran';
  private emergencyMode = false;
  private labelsVisible = true;
  private maxAnisotropy = 1;

  // Smooth camera transition state
  private cameraGoalPos: THREE.Vector3 | null = null;
  private cameraGoalTarget: THREE.Vector3 | null = null;

  private clock = new THREE.Clock();
  private flowTime = 0;
  private frameId = 0;
  private timerId = 0;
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

  private trackTex<T extends THREE.Texture>(tex: T): T {
    this.disposableTextures.push(tex);
    return tex;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.disposableMaterials.push(mat);
    return mat;
  }

  private initScene(container: HTMLElement): void {
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    this.scene.background = new THREE.Color(0xeef2f6);
    this.scene.fog = new THREE.Fog(0xeef2f6, 3.2, 6.2);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 20);
    this.camera.position.set(...CAMERA_PRESETS.iso.pos);

    this.renderer = createStudioRenderer(container, this.isSoftwareGl);
    this.renderer.toneMappingExposure = 1.04;
    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.envTexture = applyStudioEnvironment(this.renderer, this.scene);

    // Bright architectural daylight 3-point rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 1.35);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    keyLight.position.set(2.2, 3.6, 2.4);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -1.2;
      keyLight.shadow.camera.right = 1.2;
      keyLight.shadow.camera.top = 1.2;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 9;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-2.4, 2.0, -2.2);
    this.scene.add(rimLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.iso.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.72;
    this.controls.maxDistance = 3.4;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.addEventListener('start', () => {
      // Cancel preset glide when user manually drags/zooms
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
    });
    this.controls.update();

    this.buildBaseSite();
    this.buildFloorLayers();
    this.buildRoomStructures();
    this.buildStairCores();
    this.buildEmergencyOverlay();
    this.emergencyGroup.visible = false;
    this.scene.add(this.emergencyGroup);

    this.setFloorView('all', true);
    this.selectRoom('pentadbiran');

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);

    this.resizeObserver = new ResizeObserver(() => this.handleResize(container));
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  // ---------------------------------------------------------------------------
  // PROCEDURAL TEXTURES
  // ---------------------------------------------------------------------------
  private createPillLabelTexture(
    text: string,
    accentHex: string,
    selected: boolean,
    subtitle?: string
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    const padX = 28;
    const width = subtitle ? 460 : Math.max(260, Math.min(440, text.length * 22 + 84));
    const height = subtitle ? 116 : 84;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);

      const r = 20;
      const bx = 8;
      const by = 6;
      const bw = width - 16;
      const bh = height - 18;

      // Soft drop shadow
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      // Card body
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.fillStyle = selected ? '#fef08a' : '#ffffff';
      ctx.fill();
      ctx.restore();

      // Border
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.lineWidth = selected ? 6 : 3;
      ctx.strokeStyle = selected ? '#92400e' : accentHex;
      ctx.stroke();

      // Left color stripe
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.clip();
      ctx.fillStyle = selected ? '#8b1e24' : accentHex;
      ctx.fillRect(bx, by, 16, bh);
      ctx.restore();

      // Main label text
      ctx.fillStyle = selected ? '#451a03' : '#0f172a';
      ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        text,
        bx + padX + 4,
        subtitle ? by + bh * 0.36 : by + bh * 0.52,
        bw - padX - 18
      );

      if (subtitle) {
        ctx.fillStyle = selected ? '#78350f' : '#475569';
        ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(subtitle, bx + padX + 4, by + bh * 0.72, bw - padX - 18);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createFloorBadgeTexture(
    code: string,
    label: string,
    active: boolean
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 290;
    canvas.height = 84;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.beginPath();
      ctx.roundRect(6, 6, 278, 72, 16);
      ctx.fillStyle = active ? '#8b1e24' : '#334155';
      ctx.fill();
      ctx.lineWidth = active ? 4 : 2;
      ctx.strokeStyle = active ? '#eab308' : '#cbd5e1';
      ctx.stroke();

      // Floor code circle/chip
      ctx.beginPath();
      ctx.roundRect(16, 16, 52, 52, 12);
      ctx.fillStyle = active ? '#eab308' : '#64748b';
      ctx.fill();

      ctx.fillStyle = active ? '#1c0809' : '#f8fafc';
      ctx.font = '800 30px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, 42, 43);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, 82, 43);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createFieldTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Alternating mown grass stripes
      const stripes = 10;
      const sw = canvas.width / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
        ctx.fillRect(i * sw, 0, sw + 1, canvas.height);
      }

      // White pitch lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

      // Halfway line & center circle
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 24);
      ctx.lineTo(canvas.width / 2, canvas.height - 24);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Penalty boxes
      ctx.strokeRect(24, canvas.height / 2 - 68, 66, 136);
      ctx.strokeRect(canvas.width - 90, canvas.height / 2 - 68, 66, 136);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createDropzoneTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 512, 128);

      // Paving grid
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 128);
        ctx.stroke();
      }

      // Yellow dropzone bay markings
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 5;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.moveTo(28, 96);
      ctx.lineTo(484, 96);
      ctx.stroke();
      ctx.setLineDash([]);

      // Text
      ctx.fillStyle = '#334155';
      ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DATARAN HADAPAN  •  DROPZONE', 256, 54);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createRoadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 1024, 128);

      // Shoulders
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 6, 1024, 6);
      ctx.fillRect(0, 116, 1024, 6);

      // Dashed center line
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.setLineDash([36, 28]);
      ctx.beginPath();
      ctx.moveTo(0, 64);
      ctx.lineTo(1024, 64);
      ctx.stroke();
      ctx.setLineDash([]);

      // Road label
      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('JLN PENAMPANG BARU', 44, 34);
      ctx.textAlign = 'right';
      ctx.fillText('PINTU UTAMA ▲', 980, 34);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createWindowFacadeTexture(tintHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = tintHex;
      ctx.fillRect(0, 0, 256, 96);

      // Base concrete plinth stripe
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 74, 256, 22);

      // Crisp horizontal upper trim
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(0, 0, 256, 10);

      // Repeating bright architectural window bays
      const bays = 6;
      const margin = 12;
      const gap = 10;
      const w = (256 - margin * 2 - gap * (bays - 1)) / bays;
      for (let i = 0; i < bays; i++) {
        const x = margin + i * (w + gap);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.86)';
        ctx.fillRect(x, 22, w, 34);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, 22, w, 34);
        // Subtle diagonal glass highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.moveTo(x + 2, 24);
        ctx.lineTo(x + w * 0.6, 24);
        ctx.lineTo(x + 2, 48);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createCompassTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 160, 160);
      ctx.beginPath();
      ctx.arc(80, 80, 68, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#334155';
      ctx.stroke();

      // North arrow pointing to -Z (up on texture)
      ctx.beginPath();
      ctx.moveTo(80, 26);
      ctx.lineTo(100, 86);
      ctx.lineTo(80, 74);
      ctx.lineTo(60, 86);
      ctx.closePath();
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('U', 80, 118);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  private createChevronArrowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, 128, 64);

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(30, 14);
      ctx.lineTo(74, 32);
      ctx.lineTo(30, 50);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(76, 14);
      ctx.lineTo(114, 32);
      ctx.lineTo(76, 50);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(6, 1);
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return this.trackTex(tex);
  }

  // ---------------------------------------------------------------------------
  // BASE SITE, ROAD, TREES & ORIENTATION
  // ---------------------------------------------------------------------------
  private buildBaseSite(): void {
    // Ground base plinth (architectural cream sandstone)
    const baseMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe7dfd5,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.36, 0.04, 1.18)),
      baseMat
    );
    plinth.position.set(0, 0.01, 0.04);
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    // Subtle dark slate pedestal frame & gold school trim
    const rimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.55,
        metalness: 0.2,
      })
    );
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.4, 0.024, 1.22)),
      rimMat
    );
    rim.position.set(0, -0.004, 0.04);
    this.scene.add(rim);

    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.28,
        metalness: 0.65,
      })
    );
    const trim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.41, 0.008, 1.23)),
      trimMat
    );
    trim.position.set(0, -0.016, 0.04);
    this.scene.add(trim);

    // Campus green lawn perimeter strip inside plinth
    const lawn = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.24, 0.94)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x86efac,
          roughness: 0.95,
          metalness: 0.0,
        })
      )
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.032, -0.02);
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Main road (Jalan Penampang Baru) in front
    const roadTex = this.createRoadTexture();
    const road = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.34, 0.14)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.88,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.033, 0.54);
    road.receiveShadow = true;
    this.scene.add(road);

    // Entrance gate posts + guardhouse (composite detail)
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.024, 0.068, 0.024));
    const pillarMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x8b1e24, roughness: 0.5})
    );
    const capGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.01, 0.032));
    const capMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0xeab308, roughness: 0.3, metalness: 0.5})
    );
    for (const gx of [-0.08, 0.08]) {
      const gatePost = new THREE.Group();
      const post = new THREE.Mesh(pillarGeo, pillarMat);
      post.position.y = 0.034;
      post.castShadow = true;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.072;
      gatePost.add(post, cap);
      gatePost.position.set(gx, 0.032, 0.44);
      this.scene.add(gatePost);
    }

    // Small guardhouse beside main gate
    const guardHouse = new THREE.Group();
    const ghBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.055, 0.044, 0.042)),
      this.trackMat(new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.65}))
    );
    ghBody.position.y = 0.022;
    ghBody.castShadow = true;
    const ghRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.068, 0.012, 0.054)),
      this.trackMat(new THREE.MeshStandardMaterial({color: 0x8b1e24, roughness: 0.45}))
    );
    ghRoof.position.y = 0.049;
    ghRoof.castShadow = true;
    guardHouse.add(ghBody, ghRoof);
    guardHouse.position.set(0.14, 0.032, 0.44);
    this.scene.add(guardHouse);

    // Compass North indicator on back-right plinth corner
    const compassTex = this.createCompassTexture();
    const compass = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.12, 0.12)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: compassTex,
          transparent: true,
        })
      )
    );
    compass.rotation.x = -Math.PI / 2;
    compass.position.set(-0.56, 0.036, -0.44);
    this.scene.add(compass);

    // Stylized tropical trees around the outer perimeter for scale
    const treePositions: Array<[number, number, number]> = [
      [-0.55, -0.28, 1.0],
      [-0.56, -0.08, 0.88],
      [-0.54, 0.24, 0.94],
      [0.54, -0.32, 1.05],
      [0.56, -0.14, 0.86],
      [0.54, 0.22, 0.96],
      [0.44, 0.36, 0.82],
      [-0.44, 0.36, 0.84],
    ];
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.008, 0.012, 0.046, 8));
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x78350f, roughness: 0.9})
    );
    const leafGeo1 = this.trackGeo(new THREE.DodecahedronGeometry(0.034, 0));
    const leafGeo2 = this.trackGeo(new THREE.DodecahedronGeometry(0.025, 0));
    const leafMatDark = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x15803d, roughness: 0.78})
    );
    const leafMatLight = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x22c55e, roughness: 0.72})
    );

    for (const [tx, tz, sc] of treePositions) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.023;
      trunk.castShadow = true;
      const crown1 = new THREE.Mesh(leafGeo1, leafMatDark);
      crown1.position.y = 0.058;
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(leafGeo2, leafMatLight);
      crown2.position.set(0.01, 0.076, -0.006);
      crown2.castShadow = true;
      tree.add(trunk, crown1, crown2);
      tree.position.set(tx, 0.032, tz);
      tree.scale.setScalar(sc);
      this.scene.add(tree);
    }
  }

  // ---------------------------------------------------------------------------
  // 3 STRUCTURAL FLOOR SLABS + SIDE ELEVATION BADGES
  // ---------------------------------------------------------------------------
  private buildFloorLayers(): void {
    const meta: Record<FloorKey, {code: string; label: string}> = {
      bawah: {code: 'G', label: 'ARAS BAWAH'},
      aras1: {code: '1', label: 'ARAS 1'},
      aras2: {code: '2', label: 'ARAS 2'},
    };

    const keys: FloorKey[] = ['bawah', 'aras1', 'aras2'];
    for (const key of keys) {
      const group = new THREE.Group();
      const startY = EXPLODED_FLOOR_Y[key];
      group.position.y = startY;

      // Ground floor covers full compound; upper floors cover main academic footprint
      const slabW = key === 'bawah' ? 1.04 : 0.88;
      const slabD = key === 'bawah' ? 0.92 : 0.56;
      const slabZ = key === 'bawah' ? 0.0 : 0.0;

      const slabGeo = this.trackGeo(new THREE.BoxGeometry(slabW, 0.012, slabD));
      const slabMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: key === 'bawah' ? 0xf8fafc : 0xe2e8f0,
          roughness: 0.72,
          metalness: 0.04,
          transparent: true,
          opacity: 0.96,
        })
      );
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.set(0, -0.006, slabZ);
      slab.receiveShadow = true;
      group.add(slab);

      const edgeGeo = new THREE.EdgesGeometry(slabGeo);
      const edgeMat = this.trackMat(
        new THREE.LineBasicMaterial({
          color: 0x64748b,
          transparent: true,
          opacity: 0.65,
        })
      );
      const outline = new THREE.LineSegments(edgeGeo, edgeMat);
      outline.position.copy(slab.position);
      group.add(outline);

      // Floor badge sprite on the left side edge
      const badgeTex = this.createFloorBadgeTexture(
        meta[key].code,
        meta[key].label,
        key === 'bawah'
      );
      const badgeMat = this.trackMat(
        new THREE.SpriteMaterial({
          map: badgeTex,
          transparent: true,
          depthTest: false,
        })
      );
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(0.24, 0.07, 1);
      badgeSprite.position.set(key === 'bawah' ? -0.62 : -0.54, 0.04, 0.02);
      badgeSprite.renderOrder = 15;
      group.add(badgeSprite);

      this.floorLayers[key] = {
        key,
        group,
        slabMat,
        edgeMat,
        badgeSprite,
        currentY: startY,
        targetY: startY,
      };
      this.scene.add(group);
    }
  }

  // ---------------------------------------------------------------------------
  // COMPOSITE ROOM STRUCTURES + HIGH-DPI LABELS
  // ---------------------------------------------------------------------------
  private buildRoomStructures(): void {
    const fieldTex = this.createFieldTexture();
    const dropzoneTex = this.createDropzoneTexture();

    const windowTexByCategory: Record<RoomCategory, THREE.CanvasTexture> = {
      admin: this.createWindowFacadeTexture(CATEGORY_HEX.admin),
      classroom: this.createWindowFacadeTexture(CATEGORY_HEX.classroom),
      facility: this.createWindowFacadeTexture(CATEGORY_HEX.facility),
      outdoor: this.createWindowFacadeTexture(CATEGORY_HEX.outdoor),
    };

    for (const room of ROOMS_DATA) {
      const layer = this.floorLayers[room.floor];
      const baseColor = CATEGORY_COLORS[room.category];
      const accentHex = CATEGORY_HEX[room.category];
      const group = new THREE.Group();
      group.position.set(room.x, 0, room.z);

      const isOutdoor = room.category === 'outdoor';

      const bodyGeo = this.trackGeo(
        new THREE.BoxGeometry(room.w, room.h, room.d)
      );
      const bodyMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: isOutdoor ? null : windowTexByCategory[room.category],
          roughness: isOutdoor ? 0.92 : 0.46,
          metalness: isOutdoor ? 0.0 : 0.08,
          transparent: true,
          opacity: 0.97,
        })
      );
      if (isOutdoor) {
        if (room.id === 'padang') {
          bodyMat.map = fieldTex;
          bodyMat.color.setHex(0xffffff);
        } else if (room.id === 'dropzone') {
          bodyMat.map = dropzoneTex;
          bodyMat.color.setHex(0xffffff);
        } else {
          bodyMat.color.setHex(baseColor);
        }
      }

      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = room.h / 2;
      bodyMesh.name = room.id;
      bodyMesh.castShadow = !isOutdoor;
      bodyMesh.receiveShadow = true;
      group.add(bodyMesh);

      // Subtle cap/roof parapet on buildings so silhouettes read sharply
      const capMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: baseColor,
          roughness: 0.36,
          metalness: 0.14,
          transparent: true,
          opacity: 0.98,
        })
      );

      if (!isOutdoor) {
        const cap = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(room.w + 0.014, 0.014, room.d + 0.014)),
          capMat
        );
        cap.position.y = room.h + 0.007;
        cap.castShadow = true;
        cap.receiveShadow = true;
        group.add(cap);

        // Special pitched hall roof crest for Dewan Tan Sri Bernard
        if (room.id === 'dewan') {
          const ridge = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(room.w + 0.004, 0.024, room.d * 0.56)),
            capMat
          );
          ridge.position.y = room.h + 0.025;
          ridge.castShadow = true;
          group.add(ridge);
        }
      }

      // Goal posts on Padang Gana Bontugan for instant visual recognition
      if (room.id === 'padang') {
        const goalMat = this.trackMat(
          new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.3, metalness: 0.2})
        );
        for (const side of [-1, 1]) {
          const frame = new THREE.Group();
          const barGeo = this.trackGeo(new THREE.BoxGeometry(0.005, 0.024, 0.005));
          const leftP = new THREE.Mesh(barGeo, goalMat);
          leftP.position.set(0, 0.012, -0.024);
          const rightP = new THREE.Mesh(barGeo, goalMat);
          rightP.position.set(0, 0.012, 0.024);
          const crossP = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.005, 0.005, 0.053)),
            goalMat
          );
          crossP.position.set(0, 0.024, 0);
          frame.add(leftP, rightP, crossP);
          frame.position.set(side * (room.w * 0.44), room.h, 0);
          group.add(frame);
        }
      }

      // Crisp architectural outline
      const outlineMat = this.trackMat(
        new THREE.LineBasicMaterial({
          color: isOutdoor ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: isOutdoor ? 0.5 : 0.38,
        })
      );
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), outlineMat);
      edges.position.copy(bodyMesh.position);
      group.add(edges);

      // Hover / Selection room label sprite hovering right above roof
      const labelNormalTex = this.createPillLabelTexture(room.shortName, accentHex, false);
      const labelSelectedTex = this.createPillLabelTexture(room.shortName, accentHex, true);
      const labelMat = this.trackMat(
        new THREE.SpriteMaterial({
          map: labelNormalTex,
          transparent: true,
          depthTest: false,
        })
      );
      const labelSprite = new THREE.Sprite(labelMat);
      const aspect = labelNormalTex.image.width / labelNormalTex.image.height;
      const spriteH = 0.054;
      labelSprite.scale.set(spriteH * aspect, spriteH, 1);
      labelSprite.position.y = room.h + (room.id === 'dewan' ? 0.095 : isOutdoor ? 0.058 : 0.072);
      labelSprite.renderOrder = 20;
      group.add(labelSprite);

      // Bind hit mesh reference back to room entry
      bodyMesh.userData.roomId = room.id;
      this.hitMeshes.push(bodyMesh);

      const entry: RoomGroupEntry = {
        room,
        group,
        bodyMat,
        capMat,
        outlineMat,
        hitMesh: bodyMesh,
        labelSprite,
        labelNormalTex,
        labelSelectedTex,
        baseColor,
        isSelected: false,
        isHovered: false,
      };
      this.roomEntries.push(entry);
      layer.group.add(group);
    }
  }

  // ---------------------------------------------------------------------------
  // VERTICAL STAIR CORES & STRUCTURAL COLUMNS
  // ---------------------------------------------------------------------------
  private buildStairCores(): void {
    // 3 connecting staircases positioned in clear corridors
    const stairCoords: Array<[number, number]> = [
      [-0.4, 0.0],
      [0.0, 0.0],
      [0.4, 0.0],
    ];
    const colMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.65,
        metalness: 0.15,
      })
    );
    const treadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        roughness: 0.6,
        metalness: 0.05,
      })
    );
    const railMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8b1e24,
        roughness: 0.4,
        metalness: 0.25,
      })
    );

    const floorKeys: FloorKey[] = ['bawah', 'aras1'];
    for (const fk of floorKeys) {
      const layer = this.floorLayers[fk];
      for (const [sx, sz] of stairCoords) {
        const stairGroup = new THREE.Group();
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          const step = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.052, 0.012, 0.016)),
            treadMat
          );
          step.position.set(0, 0.012 + i * 0.022, -0.04 + i * 0.016);
          step.castShadow = true;
          stairGroup.add(step);
        }
        // Subtle maroon handrail bars
        const railGeo = this.trackGeo(new THREE.BoxGeometry(0.006, 0.006, 0.11));
        for (const side of [-0.027, 0.027]) {
          const rail = new THREE.Mesh(railGeo, railMat);
          rail.position.set(side, 0.088, 0.0);
          rail.rotation.x = 0.72;
          stairGroup.add(rail);
        }
        stairGroup.position.set(sx, 0, sz);
        layer.group.add(stairGroup);
      }
    }

    // Subtle corner support columns on ground floor for clear architectural grounding
    const columnCoords: Array<[number, number]> = [
      [-0.42, -0.24],
      [0.42, -0.24],
      [-0.42, 0.24],
      [0.42, 0.24],
    ];
    for (const [cx, cz] of columnCoords) {
      const col = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.19, 10)),
        colMat
      );
      col.position.set(cx, 0.095, cz);
      this.floorLayers.bawah.group.add(col);
    }
  }

  // ---------------------------------------------------------------------------
  // ANIMATED EMERGENCY EVACUATION OVERLAY
  // ---------------------------------------------------------------------------
  private buildEmergencyOverlay(): void {
    const createRouteStrip = (
      x: number,
      y: number,
      z: number,
      length: number,
      width: number,
      rotationY: number
    ) => {
      const arrowTex = this.createChevronArrowTexture();
      arrowTex.repeat.set(Math.max(2, Math.round(length * 8)), 1);
      this.arrowTextures.push(arrowTex);
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: arrowTex,
          transparent: true,
          opacity: 0.96,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const strip = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(length, width)),
        mat
      );
      strip.rotation.x = -Math.PI / 2;
      strip.rotation.z = rotationY;
      strip.position.set(x, y, z);
      this.emergencyGroup.add(strip);
    };

    // Main central corridor leading left -> Padang AP1 and right -> center stairs
    createRouteStrip(-0.18, 0.068, 0.0, 0.42, 0.044, Math.PI);
    createRouteStrip(0.22, 0.068, 0.0, 0.36, 0.044, Math.PI);
    // North exit toward Padang Gana Bontugan (AP 1)
    createRouteStrip(-0.22, 0.068, -0.1, 0.24, 0.044, Math.PI / 2);
    // South exit toward Dataran Hadapan (AP 2)
    createRouteStrip(0.0, 0.068, 0.16, 0.28, 0.044, -Math.PI / 2);

    // Tall Assembly Point poles + crisp signage billboards
    const assemblyPoints: Array<{
      x: number;
      z: number;
      title: string;
      subtitle: string;
    }> = [
      {x: -0.22, z: -0.22, title: 'AP 1 · BERKUMPUL', subtitle: 'Padang Gana Bontugan'},
      {x: 0.0, z: 0.34, title: 'AP 2 · BERKUMPUL', subtitle: 'Dataran Hadapan'},
    ];

    for (const ap of assemblyPoints) {
      const pole = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.22, 12)),
        this.trackMat(new THREE.MeshStandardMaterial({color: 0xdc2626, roughness: 0.35}))
      );
      pole.position.set(ap.x, 0.15, ap.z);
      this.emergencyGroup.add(pole);

      const cap = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.022, 16, 16)),
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xdc2626,
            emissiveIntensity: 0.6,
            roughness: 0.25,
          })
        )
      );
      cap.position.set(ap.x, 0.27, ap.z);
      this.beaconCaps.push(cap);
      this.emergencyGroup.add(cap);

      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(0.045, 0.066, 32)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xef4444,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
          })
        )
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ap.x, 0.066, ap.z);
      this.emergencyGroup.add(ring);

      const apTex = this.createPillLabelTexture(
        ap.title,
        '#dc2626',
        false,
        ap.subtitle
      );
      const apSprite = new THREE.Sprite(
        this.trackMat(
          new THREE.SpriteMaterial({
            map: apTex,
            transparent: true,
            depthTest: false,
          })
        )
      );
      apSprite.scale.set(0.28, 0.072, 1);
      apSprite.position.set(ap.x, 0.34, ap.z);
      apSprite.renderOrder = 30;
      this.assemblySprites.push(apSprite);
      this.emergencyGroup.add(apSprite);
    }
  }

  // ---------------------------------------------------------------------------
  // STATE UPDATES & VISUAL REFRESH
  // ---------------------------------------------------------------------------
  private refreshEntryVisual(entry: RoomGroupEntry): void {
    const floorActive =
      this.floorMode === 'all' || entry.room.floor === this.floorMode;
    const isOutdoor = entry.room.category === 'outdoor';

    const labelMat = entry.labelSprite.material as THREE.SpriteMaterial;
    labelMat.map = entry.isSelected ? entry.labelSelectedTex : entry.labelNormalTex;
    labelMat.needsUpdate = true;
    entry.labelSprite.visible = this.labelsVisible && floorActive;

    if (!floorActive) {
      entry.bodyMat.opacity = 0.14;
      entry.capMat.opacity = 0.14;
      entry.outlineMat.opacity = 0.1;
      entry.bodyMat.emissive.setHex(0x000000);
      entry.bodyMat.emissiveIntensity = 0;
      entry.group.scale.set(1, 1, 1);
      return;
    }

    entry.bodyMat.opacity = 0.98;
    entry.capMat.opacity = 0.98;

    if (entry.isSelected) {
      entry.bodyMat.emissive.setHex(0x92400e);
      entry.bodyMat.emissiveIntensity = 0.4;
      entry.capMat.color.setHex(0xeab308);
      entry.capMat.emissive.setHex(0x78350f);
      entry.capMat.emissiveIntensity = 0.32;
      entry.outlineMat.color.setHex(0xeab308);
      entry.outlineMat.opacity = 0.98;
      entry.group.scale.set(1.03, isOutdoor ? 1.0 : 1.08, 1.03);
    } else if (entry.isHovered) {
      entry.bodyMat.emissive.setHex(0x451a03);
      entry.bodyMat.emissiveIntensity = 0.2;
      entry.capMat.color.setHex(0xfacc15);
      entry.capMat.emissive.setHex(0x000000);
      entry.capMat.emissiveIntensity = 0;
      entry.outlineMat.color.setHex(0xfacc15);
      entry.outlineMat.opacity = 0.9;
      entry.group.scale.set(1.015, isOutdoor ? 1.0 : 1.04, 1.015);
    } else {
      entry.bodyMat.emissive.setHex(0x000000);
      entry.bodyMat.emissiveIntensity = 0;
      entry.capMat.color.setHex(entry.baseColor);
      entry.capMat.emissive.setHex(0x000000);
      entry.capMat.emissiveIntensity = 0;
      entry.outlineMat.color.setHex(isOutdoor ? 0xffffff : 0x0f172a);
      entry.outlineMat.opacity = isOutdoor ? 0.55 : 0.36;
      entry.group.scale.set(1, 1, 1);
    }
  }

  public setFloorView(mode: FloorViewMode, instant = false): void {
    this.floorMode = mode;
    const keys: FloorKey[] = ['bawah', 'aras1', 'aras2'];
    const targetMap = mode === 'all' ? EXPLODED_FLOOR_Y : COMPACT_FLOOR_Y;

    for (const key of keys) {
      const layer = this.floorLayers[key];
      if (!layer) continue;
      layer.targetY = targetMap[key];
      if (instant) {
        layer.currentY = layer.targetY;
        layer.group.position.y = layer.targetY;
      }

      const active = mode === 'all' || mode === key;
      layer.slabMat.opacity = active ? 0.96 : 0.14;
      layer.edgeMat.opacity = active ? 0.65 : 0.14;
      layer.badgeSprite.material.opacity = active ? 1 : 0.35;

      // Refresh badge texture active highlight cleanly
      const oldTex = layer.badgeSprite.material.map;
      const metaLabel =
        key === 'bawah'
          ? {code: 'G', label: 'ARAS BAWAH'}
          : key === 'aras1'
            ? {code: '1', label: 'ARAS 1'}
            : {code: '2', label: 'ARAS 2'};
      const newTex = this.createFloorBadgeTexture(
        metaLabel.code,
        metaLabel.label,
        mode === key || (mode === 'all' && key === 'bawah')
      );
      layer.badgeSprite.material.map = newTex;
      layer.badgeSprite.material.needsUpdate = true;
      if (oldTex) {
        const idx = this.disposableTextures.indexOf(oldTex);
        if (idx >= 0) this.disposableTextures.splice(idx, 1);
        oldTex.dispose();
      }
    }

    for (const entry of this.roomEntries) {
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

  public setLabelsVisible(visible: boolean): void {
    this.labelsVisible = visible;
    for (const entry of this.roomEntries) {
      this.refreshEntryVisual(entry);
    }
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.cameraGoalPos = new THREE.Vector3(...cfg.pos);
    this.cameraGoalTarget = new THREE.Vector3(...cfg.target);
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.cameraGoalPos);
      this.controls.target.copy(this.cameraGoalTarget);
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
      this.controls.update();
    }
  }

  public resetCamera(): void {
    this.setCameraPreset('iso');
  }

  // ---------------------------------------------------------------------------
  // POINTER INTERACTION & RAYCASTING
  // ---------------------------------------------------------------------------
  private updatePointerCoords(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickRoomAtPointer(): RoomGroupEntry | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const activeMeshes = this.roomEntries
      .filter((e) => this.floorMode === 'all' || e.room.floor === this.floorMode)
      .map((e) => e.hitMesh);
    const hits = this.raycaster.intersectObjects(activeMeshes, false);
    if (hits.length === 0) return null;
    const hitMesh = hits[0].object;
    return this.roomEntries.find((e) => e.hitMesh === hitMesh) ?? null;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    this.pointerDownPos = {x: event.clientX, y: event.clientY};
  };

  private handlePointerUp = (event: PointerEvent): void => {
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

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

  // ---------------------------------------------------------------------------
  // RENDER LOOP (SOFTWARE-WEBGL PACED)
  // ---------------------------------------------------------------------------
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timerId = window.setTimeout(cb, 80);
      }
    };
    this.timerId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);

      // Smoothly damp floor elevation transitions
      const keys: FloorKey[] = ['bawah', 'aras1', 'aras2'];
      for (const k of keys) {
        const layer = this.floorLayers[k];
        if (!layer) continue;
        if (Math.abs(layer.currentY - layer.targetY) > 0.001) {
          layer.currentY = THREE.MathUtils.damp(
            layer.currentY,
            layer.targetY,
            7,
            dt
          );
          layer.group.position.y = layer.currentY;
        }
      }

      // Smooth camera preset glide
      if (this.cameraGoalPos && this.cameraGoalTarget) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.cameraGoalPos.x,
          6,
          dt
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.cameraGoalPos.y,
          6,
          dt
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.cameraGoalPos.z,
          6,
          dt
        );
        _targetVec.set(
          THREE.MathUtils.damp(
            this.controls.target.x,
            this.cameraGoalTarget.x,
            6,
            dt
          ),
          THREE.MathUtils.damp(
            this.controls.target.y,
            this.cameraGoalTarget.y,
            6,
            dt
          ),
          THREE.MathUtils.damp(
            this.controls.target.z,
            this.cameraGoalTarget.z,
            6,
            dt
          )
        );
        this.controls.target.copy(_targetVec);

        if (
          this.camera.position.distanceTo(this.cameraGoalPos) < 0.01 &&
          this.controls.target.distanceTo(this.cameraGoalTarget) < 0.01
        ) {
          this.camera.position.copy(this.cameraGoalPos);
          this.controls.target.copy(this.cameraGoalTarget);
          this.cameraGoalPos = null;
          this.cameraGoalTarget = null;
        }
      }

      // Animate evacuation chevron flow & beacons when emergency mode is active
      if (this.emergencyMode) {
        this.flowTime += dt;
        for (const tex of this.arrowTextures) {
          tex.offset.x = -(this.flowTime * 0.9) % 1;
        }
        const scale = 1 + Math.sin(this.flowTime * 5) * 0.14;
        for (const cap of this.beaconCaps) {
          cap.scale.setScalar(scale);
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.timerId);
    this.resizeObserver?.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.remove();

    this.controls.dispose();
    this.envTexture?.dispose();
    for (const tex of this.disposableTextures) tex.dispose();
    for (const geo of this.disposableGeometries) geo.dispose();
    for (const mat of this.disposableMaterials) mat.dispose();
    this.renderer.dispose();
  }
}
