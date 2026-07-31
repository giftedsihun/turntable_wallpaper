import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { TrackInfo } from "../../../shared/types";
import type { TurntableRenderer } from "../TurntableRenderer";

export class Turntable3D implements TurntableRenderer {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private record = new THREE.Group();
  private tonearm = new THREE.Group();
  private label?: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial>;
  private frame = 0;
  private playing = false;
  private speed = 0;
  private suspended = false;
  private resize?: ResizeObserver;
  private model?: THREE.Object3D;
  private reactiveRecord?: THREE.Group;
  private readonly modelFile: string;
  constructor(modelFile = "pastel-record-player.glb") { this.modelFile = modelFile; }
  mount(container: HTMLElement): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.domElement.className = "three-canvas";
    container.append(this.renderer.domElement);
    this.scene.background = null;
    // Keep the entire wide deck in frame even in the narrow window layout.
    this.camera.position.set(0, 8.8, 10.8);
    this.camera.lookAt(0, -0.1, 0);
    this.scene.add(new THREE.HemisphereLight(0xffe3b5, 0x1d1008, 2.4));
    const key = new THREE.DirectionalLight(0xffc978, 3.5); key.position.set(-4, 7, 4); key.castShadow = true; this.scene.add(key);
    this.loadModel();
    this.resize = new ResizeObserver(() => this.fit(container)); this.resize.observe(container); this.fit(container);
    this.animate();
  }
  private loadModel(): void {
    const loader = new GLTFLoader();
    const source = this.modelFile.startsWith("file:") ? this.modelFile : `./models/${this.modelFile}`;
    loader.load(source, gltf => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      if (size.lengthSq() < 0.000001) { this.makeDeck(); return; }
      model.position.sub(center);
      model.scale.setScalar(7 / Math.max(size.x, size.z, 0.1));
      model.rotation.y = -0.25;
      model.traverse(object => {
        if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; }
      });
       this.model = model;
       this.scene.add(model);
       this.addReactiveRecord(model);
       this.fitModelToView(model);
    }, undefined, error => {
      console.warn(`Could not load 3D turntable model: ${source}`, error);
      this.makeDeck();
    });
  }
  private fitModelToView(model: THREE.Object3D): void {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const distance = Math.max(size.x, size.z, size.y * 1.35) * 1.7;
    this.camera.position.set(center.x, center.y + distance * 0.62, center.z + distance);
    this.camera.lookAt(center.x, center.y, center.z);
  }
  private addReactiveRecord(model: THREE.Object3D): void {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    // Imported GLBs do not expose a common "platter" node name. Add a thin,
    // visibly animated vinyl layer at the deck's center instead of rotating the whole model.
    const radius = Math.max(0.55, Math.min(size.x, size.z) * 0.185);
    const group = new THREE.Group();
    const vinyl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, Math.max(0.025, radius * 0.035), 80),
      new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.3, metalness: 0.12 })
    );
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.3, radius * 0.3, Math.max(0.032, radius * 0.04), 48),
      new THREE.MeshStandardMaterial({ color: 0xc27b38, roughness: 0.5 })
    );
    vinyl.position.y = radius * 0.02;
    label.position.y = radius * 0.045;
    group.add(vinyl, label);
    group.position.set(center.x - size.x * 0.12, box.max.y + radius * 0.01, center.z);
    this.reactiveRecord = group;
    this.scene.add(group);
  }
  private makeDeck(): void {
    const wood = new THREE.MeshStandardMaterial({ color: 0x603921, roughness: 0.42, metalness: 0.05 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.72, 6.4), wood); deck.position.y = -0.35; deck.castShadow = true; deck.receiveShadow = true; this.scene.add(deck);
    const inset = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.08, 5.95), new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.7 })); inset.position.y = 0.05; this.scene.add(inset);
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 0.18, 80), new THREE.MeshStandardMaterial({ color: 0x252525, roughness: 0.33, metalness: 0.75 })); platter.position.set(-1.08, 0.22, 0); this.scene.add(platter);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.43, 2.43, 0.095, 96), new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 0.29, metalness: 0.16 })); disc.position.y = 0.37; this.record.add(disc);
    this.label = new THREE.Mesh(new THREE.CircleGeometry(0.72, 64), new THREE.MeshStandardMaterial({ color: 0xd59b4b, roughness: 0.55 })); this.label.rotation.x = -Math.PI / 2; this.label.position.y = 0.425; this.record.add(this.label);
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xd5c1a0, metalness: 1 })); spindle.position.y = 0.55; this.record.add(spindle);
    this.record.position.x = -1.08; this.scene.add(this.record);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.42, 32), new THREE.MeshStandardMaterial({ color: 0xc49a57, metalness: 0.82, roughness: 0.22 })); base.position.set(2.93, 0.32, 1.85); this.scene.add(base);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.1, 18), new THREE.MeshStandardMaterial({ color: 0xd8c49a, metalness: 0.85, roughness: 0.2 })); arm.rotation.z = Math.PI / 2; arm.position.x = -1.5; this.tonearm.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.28), new THREE.MeshStandardMaterial({ color: 0x181512, metalness: 0.4 })); head.position.set(-3.0, -0.05, 0); this.tonearm.add(head);
    this.tonearm.position.set(2.93, 0.55, 1.85); this.tonearm.rotation.y = -0.65; this.scene.add(this.tonearm);
    for (const [x, z] of [[-3.7, -2.55], [3.7, -2.55], [-3.7, 2.55], [3.7, 2.55]]) { const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.24, 24), new THREE.MeshStandardMaterial({ color: 0x14100d })); foot.position.set(x, -0.78, z); this.scene.add(foot); }
  }
  private fit(container: HTMLElement): void {
    const { width, height } = container.getBoundingClientRect();
    if (width < 2 || height < 2) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
  private animate = (): void => { this.frame = requestAnimationFrame(this.animate); if (this.suspended) return; const target = this.playing ? this.speed : 0; this.record.rotation.y += target * 0.09; if (this.reactiveRecord) this.reactiveRecord.rotation.y += target * 0.09; const armTarget = this.playing ? -1.26 : -0.65; this.tonearm.rotation.y += (armTarget - this.tonearm.rotation.y) * 0.035; this.renderer.render(this.scene, this.camera); };
  setPlaying(playing: boolean): void { this.playing = playing; }
  setSpeed(speed: number): void { this.speed += (Math.max(0, Math.min(1, speed)) - this.speed) * 0.25; }
  setTrackName(name: string | null): void { if (this.label) this.label.material.color.set(name ? 0xcb7937 : 0x6e5432); }
  swapRecord(track: TrackInfo): void { const record = this.reactiveRecord || this.record; record.scale.setScalar(0.82); window.setTimeout(() => record.scale.setScalar(1), 240); this.setTrackName(track.name); }
  setPausedBySystem(paused: boolean): void { this.suspended = paused; }
  destroy(): void { cancelAnimationFrame(this.frame); this.resize?.disconnect(); this.renderer.dispose(); this.renderer.domElement.remove(); this.scene.clear(); }
}
