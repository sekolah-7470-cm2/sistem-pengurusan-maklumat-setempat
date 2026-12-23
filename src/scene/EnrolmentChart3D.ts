import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {EnrolmentRow} from '../data/schoolData.ts';
import {
  applyStudioEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
} from './threeUtils.ts';

const BAR_COLORS = [0x8b1e24, 0x2563eb, 0xeab308, 0x059669];

/**
 * Interactive 3D Enrolment Bar Chart rendered directly in a standard WebGL canvas (no WebXR).
 */
export class EnrolmentChart3D {
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private envTexture: THREE.Texture | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private isSoftwareGl = false;

  private bars: THREE.Mesh[] = [];
  private targetHeights: number[] = [0.28, 0.14, 0.06, 0.05];
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, initialRows: EnrolmentRow[]) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.initScene(container);
    this.setYearData(initialRows);
  }

  private initScene(container: HTMLElement): void {
    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 240);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 20);
    this.camera.position.set(0.42, 0.48, 0.92);

    this.renderer = createStudioRenderer(container, this.isSoftwareGl);
    this.envTexture = applyStudioEnvironment(this.renderer, this.scene);

    this.scene.add(new THREE.HemisphereLight(0xfffbeb, 0x2a1417, 1.8));
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(1.5, 2.5, 1.8);
    this.scene.add(key);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.16, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 1.8;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.update();

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.026, 0.34),
      new THREE.MeshStandardMaterial({
        color: 0x1c1917,
        roughness: 0.5,
        metalness: 0.25,
      })
    );
    base.position.y = 0.013;
    this.scene.add(base);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.79, 0.009, 0.37),
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        metalness: 0.65,
        roughness: 0.25,
      })
    );
    trim.position.y = 0.0045;
    this.scene.add(trim);

    const xs = [-0.24, -0.08, 0.08, 0.24];
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.BoxGeometry(0.105, 1, 0.12);
      geo.translate(0, 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: BAR_COLORS[i],
        roughness: 0.35,
        metalness: 0.15,
      });
      const bar = new THREE.Mesh(geo, mat);
      bar.position.set(xs[i], 0.026, 0);
      bar.scale.y = 0.05;
      this.bars.push(bar);
      this.scene.add(bar);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize(container));
    this.resizeObserver.observe(container);
    this.startLoop();
  }

  public setYearData(rows: EnrolmentRow[]): void {
    const maxVal = 550;
    this.targetHeights = rows.slice(0, 4).map((row) => {
      const total = row.boys + row.girls;
      return Math.max(0.04, (total / maxVal) * 0.38);
    });
  }

  private handleResize(container: HTMLElement): void {
    if (this.disposed) return;
    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      for (let i = 0; i < this.bars.length; i++) {
        const bar = this.bars[i];
        const target = this.targetHeights[i] ?? 0.05;
        bar.scale.y = THREE.MathUtils.damp(bar.scale.y, target, 7, dt);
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
    this.renderer.domElement.remove();
    this.controls.dispose();
    this.envTexture?.dispose();
    for (const bar of this.bars) {
      bar.geometry.dispose();
      (bar.material as THREE.Material).dispose();
    }
    this.bars = [];
    this.renderer.dispose();
  }
}
