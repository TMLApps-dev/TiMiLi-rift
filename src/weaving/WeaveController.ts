import type { Camera } from '../engine/Camera';
import type { WeavePoint } from './WeaveTypes';

export interface WeavePointerCallbacks {
  isWeavingActive: () => boolean;
  onUnlockAudio?: () => void;
  onStrokeStart: (worldPt: WeavePoint) => void;
  onStrokeMove: (worldPt: WeavePoint) => void;
  onStrokeEnd: (worldPt: WeavePoint | null, interrupted: boolean) => void;
}

/**
 * Handles Pointer Events (Android touch, iOS touch, desktop mouse) during Rift Weaving.
 * Prevents accidental page scrolling/selection, tracks a single primary pointer ID,
 * and maps CSS viewport coords accurately into world space via Camera.
 */
export class WeaveController {
  private element: HTMLElement | null = null;
  private camera: Camera;
  private callbacks: WeavePointerCallbacks;
  private activePointerId: number | null = null;
  private lastWorldPt: WeavePoint | null = null;

  constructor(camera: Camera, callbacks: WeavePointerCallbacks) {
    this.camera = camera;
    this.callbacks = callbacks;
  }

  attach(element: HTMLElement): void {
    this.detach();
    this.element = element;
    element.addEventListener('pointerdown', this.handlePointerDown);
    element.addEventListener('pointermove', this.handlePointerMove);
    element.addEventListener('pointerup', this.handlePointerUp);
    element.addEventListener('pointercancel', this.handlePointerCancel);
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', this.handleWindowBlur);
    }
  }

  detach(): void {
    if (this.element) {
      this.element.removeEventListener('pointerdown', this.handlePointerDown);
      this.element.removeEventListener('pointermove', this.handlePointerMove);
      this.element.removeEventListener('pointerup', this.handlePointerUp);
      this.element.removeEventListener('pointercancel', this.handlePointerCancel);
      this.element = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('blur', this.handleWindowBlur);
    }
    this.activePointerId = null;
    this.lastWorldPt = null;
  }

  clearPointer(): void {
    if (this.element && this.activePointerId !== null) {
      try {
        this.element.releasePointerCapture?.(this.activePointerId);
      } catch {
        // Ignore if capture already released
      }
    }
    this.activePointerId = null;
    this.lastWorldPt = null;
  }

  private toWorldPoint(clientX: number, clientY: number): WeavePoint {
    const rect = this.element?.getBoundingClientRect();
    const localX = rect ? clientX - rect.left : clientX;
    const localY = rect ? clientY - rect.top : clientY;
    return {
      x: this.camera.screenToWorldX(localX),
      y: this.camera.screenToWorldY(localY),
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.callbacks.isWeavingActive()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest('button, a, input, select, [role="dialog"], [role="alertdialog"], [data-ui-interactive="true"]')
    ) {
      return;
    }

    if (this.activePointerId !== null) return;

    e.preventDefault();
    this.callbacks.onUnlockAudio?.();
    this.activePointerId = e.pointerId;

    try {
      this.element?.setPointerCapture?.(e.pointerId);
    } catch {
      // Safe fallback for synthetic test pointers
    }

    const pt = this.toWorldPoint(e.clientX, e.clientY);
    this.lastWorldPt = pt;
    this.callbacks.onStrokeStart(pt);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    if (!this.callbacks.isWeavingActive()) {
      this.clearPointer();
      return;
    }

    e.preventDefault();
    const pt = this.toWorldPoint(e.clientX, e.clientY);
    this.lastWorldPt = pt;
    this.callbacks.onStrokeMove(pt);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    e.preventDefault();

    const pt = this.toWorldPoint(e.clientX, e.clientY);
    this.clearPointer();
    this.callbacks.onStrokeEnd(pt, false);
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    const pt = this.lastWorldPt;
    this.clearPointer();
    this.callbacks.onStrokeEnd(pt, true);
  };

  private handleWindowBlur = (): void => {
    if (this.activePointerId === null) return;
    const pt = this.lastWorldPt;
    this.clearPointer();
    this.callbacks.onStrokeEnd(pt, true);
  };
}
