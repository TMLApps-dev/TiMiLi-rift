export interface InputActions {
  jump: boolean;
  dash: boolean;
  pauseToggle: boolean;
  startAction: boolean;
}

export class InputManager {
  private jumpQueued = false;
  private dashQueued = false;
  private pauseQueued = false;
  private startQueued = false;

  private activePointerId: number | null = null;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private swipeTriggeredForPointer = false;
  private gameplayInputEnabled = false;
  private weavingModeSuspended = false;

  private attachedElement: HTMLElement | null = null;
  private onUnlockAudio: (() => void) | null = null;

  constructor(onUnlockAudio?: () => void) {
    this.onUnlockAudio = onUnlockAudio ?? null;
  }

  attach(element: HTMLElement): void {
    this.detach();
    this.attachedElement = element;

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('blur', this.handleWindowBlur);
    element.addEventListener('pointerdown', this.handlePointerDown);
    element.addEventListener('pointermove', this.handlePointerMove);
    element.addEventListener('pointerup', this.handlePointerUpOrCancel);
    element.addEventListener('pointercancel', this.handlePointerUpOrCancel);
    element.addEventListener('contextmenu', this.handleContextMenu);
  }

  detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('blur', this.handleWindowBlur);
    if (this.attachedElement) {
      this.attachedElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.attachedElement.removeEventListener('pointermove', this.handlePointerMove);
      this.attachedElement.removeEventListener('pointerup', this.handlePointerUpOrCancel);
      this.attachedElement.removeEventListener('pointercancel', this.handlePointerUpOrCancel);
      this.attachedElement.removeEventListener('contextmenu', this.handleContextMenu);
      this.attachedElement = null;
    }
    this.clearQueued();
  }

  setGameplayInputEnabled(enabled: boolean): void {
    if (this.gameplayInputEnabled === enabled) return;
    this.gameplayInputEnabled = enabled;
    if (!enabled) {
      this.jumpQueued = false;
      this.dashQueued = false;
      this.activePointerId = null;
      this.swipeTriggeredForPointer = false;
    }
  }

  setWeavingModeActive(active: boolean): void {
    if (this.weavingModeSuspended === active) return;
    this.weavingModeSuspended = active;
    if (active) {
      this.jumpQueued = false;
      this.dashQueued = false;
      this.activePointerId = null;
      this.swipeTriggeredForPointer = false;
    }
  }

  clearQueued(): void {
    this.jumpQueued = false;
    this.dashQueued = false;
    this.pauseQueued = false;
    this.startQueued = false;
    this.activePointerId = null;
    this.swipeTriggeredForPointer = false;
  }

  triggerDashFromButton(): void {
    if (!this.gameplayInputEnabled) return;
    this.onUnlockAudio?.();
    this.dashQueued = true;
  }

  triggerJumpFromAction(): void {
    if (!this.gameplayInputEnabled) return;
    this.onUnlockAudio?.();
    this.jumpQueued = true;
  }

  consumeActions(): InputActions {
    const actions: InputActions = {
      jump: this.jumpQueued,
      dash: this.dashQueued,
      pauseToggle: this.pauseQueued,
      startAction: this.startQueued,
    };
    this.jumpQueued = false;
    this.dashQueued = false;
    this.pauseQueued = false;
    this.startQueued = false;
    return actions;
  }

  private handleWindowBlur = (): void => {
    this.activePointerId = null;
    this.swipeTriggeredForPointer = false;
  };

  private handleContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private hasOpenModalOrInputFocus(): boolean {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
      return true;
    }
    return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"]'));
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (this.hasOpenModalOrInputFocus()) return;

    const code = e.code;
    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      this.onUnlockAudio?.();
      this.pauseQueued = true;
      return;
    }

    if (!this.gameplayInputEnabled || this.weavingModeSuspended) {
      return;
    }

    this.onUnlockAudio?.();

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      e.preventDefault();
      this.jumpQueued = true;
      this.startQueued = true;
      return;
    }

    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowRight') {
      e.preventDefault();
      this.dashQueued = true;
      return;
    }

    if (code === 'Enter') {
      this.startQueued = true;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.gameplayInputEnabled || this.weavingModeSuspended) return;
    if (this.hasOpenModalOrInputFocus()) return;
    // Ignore non-primary mouse buttons
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Only handle direct canvas / gameplay area touches (not UI buttons or modals)
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest('button, a, input, select, [role="dialog"], [role="alertdialog"], [data-ui-interactive="true"]')
    ) {
      return;
    }

    this.onUnlockAudio?.();

    // Prevent double-activation from multi-touch or pointer confusion on canvas surface
    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.swipeTriggeredForPointer = false;

    // Immediate responsive jump on tap/click down for zero-latency arcade feel
    this.jumpQueued = true;
    this.startQueued = true;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.gameplayInputEnabled || this.weavingModeSuspended) return;
    if (this.activePointerId !== e.pointerId || this.swipeTriggeredForPointer) return;
    const dx = e.clientX - this.pointerStartX;
    const dy = e.clientY - this.pointerStartY;
    if (dx > 38 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      this.swipeTriggeredForPointer = true;
      this.dashQueued = true;
    }
  };

  private handlePointerUpOrCancel = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
      this.swipeTriggeredForPointer = false;
    }
  };
}
