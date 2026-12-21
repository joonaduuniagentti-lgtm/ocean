/**
 * Drives the Phaser camera from the pure camera logic. The camera's origin is its top-left, so
 * scroll is the top-left world point and the zoom is the screen model's units-to-pixels factor
 * times a framing factor (the dock shows a little more of the scene).
 */
import type Phaser from 'phaser';
import { createCameraState, followCamera, snapCamera, type Bounds, type CameraState } from '../core/camera.ts';
import { clamp, lerp } from '../core/math.ts';
import { CAMERA, FRAMING } from '../config/tuning.ts';
import type { WorldDef } from '../core/world/types.ts';
import type { ScreenManager } from './ScreenManager.ts';
import type { View } from '../render/View.ts';

export class CameraRig {
  readonly state: CameraState = createCameraState();
  /** Framing zoom factor (1 when swimming). */
  framing = 1;
  readonly bounds: Bounds;
  /** Set while the sisters are in a place with its own bounds (the caves). */
  area: { x0: number; y0: number; x1: number; y1: number } | null = null;

  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly screen: ScreenManager,
    private readonly world: WorldDef,
  ) {
    camera.setOrigin(0, 0);
    this.bounds = { left: 0, right: world.width, top: FRAMING.swimTop, bottom: world.bottom + 160 };
  }

  /** The camera keeps inside a place of its own (the caves), or the sea again (null). */
  setArea(a: { x0: number; y0: number; x1: number; y1: number } | null): void {
    this.area = a;
    const b = this.bounds;
    b.left = a ? a.x0 : 0;
    b.right = a ? a.x1 : this.world.width;
    b.top = a ? a.y0 : FRAMING.swimTop;
    b.bottom = a ? a.y1 : this.world.bottom + 160;
  }

  get zoom(): number {
    return this.screen.model.zoom * this.framing;
  }

  viewWidth(framing = this.framing): number {
    return this.screen.model.backingWidth / (this.screen.model.zoom * framing);
  }

  viewHeight(framing = this.framing): number {
    return this.screen.model.backingHeight / (this.screen.model.zoom * framing);
  }

  /** Camera centre that frames the dock scene (sky above, the sea cut in side view below). */
  dockCentre(out: { x: number; y: number }): void {
    const w = this.viewWidth(FRAMING.dockZoom);
    const h = this.viewHeight(FRAMING.dockZoom);
    out.x = w / 2;
    out.y = -h * FRAMING.dockHorizon + h / 2;
  }

  /** Swim bounds (the sky strip above the surface stays small). */
  follow(x: number, y: number, vx: number, vy: number, dt: number): void {
    followCamera(this.state, x, y, vx, vy, this.viewWidth(), this.viewHeight(), this.bounds, CAMERA, dt);
  }

  snap(x: number, y: number): void {
    snapCamera(this.state, x, y, this.viewWidth(), this.viewHeight(), this.bounds);
  }

  /** Sets the centre directly (scripted moves), clamped to the world's sides only. */
  setCentre(x: number, y: number): void {
    const w = this.viewWidth();
    this.state.cx = clamp(x, w / 2, this.world.width - w / 2);
    this.state.cy = y;
  }

  /** Blends between two centres and framings (0 = a, 1 = b). */
  blend(ax: number, ay: number, af: number, bx: number, by: number, bf: number, t: number): void {
    this.framing = lerp(af, bf, t);
    this.setCentre(lerp(ax, bx, t), lerp(ay, by, t));
  }

  /** Applies the state to the Phaser camera and fills the shared view. */
  apply(view: View): void {
    const z = this.zoom;
    const w = this.viewWidth();
    const h = this.viewHeight();
    const left = this.state.cx - w / 2;
    const top = this.state.cy - h / 2;
    this.camera.setZoom(z);
    this.camera.setScroll(left, top);
    view.left = left;
    view.top = top;
    view.width = w;
    view.height = h;
    view.zoom = z;
  }
}
