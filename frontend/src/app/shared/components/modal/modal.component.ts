import { AfterViewChecked, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';

/** Dialog with a dimming scrim, focus trap, Esc to close, and focus returned to the trigger on close. */
@Component({
  selector: 'app-modal',
  standalone: true,
  template: `
    @if (isOpen) {
      <div class="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
        <div class="dp-scrim absolute inset-0 bg-gray-950/45 dark:bg-black/60" (click)="onBackdropClick()" aria-hidden="true"></div>
        <div
          #dialog
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          tabindex="-1"
          class="dp-rise relative w-full max-w-lg rounded-2xl border border-gray-200 bg-white shadow-xl outline-none dark:border-gray-700 dark:bg-gray-800"
        >
          <div class="flex items-start justify-between gap-4 px-6 pt-5">
            <h2 [id]="titleId" class="text-lg font-semibold text-gray-900 dark:text-white">{{ title }}</h2>
            <button type="button" (click)="close()" class="icon-btn -mr-2 -mt-1 h-9 w-9" aria-label="Close dialog">
              <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                <path d="m4 4 8 8M12 4l-8 8"/>
              </svg>
            </button>
          </div>
          <div class="space-y-4 px-6 pb-6 pt-3 text-sm text-gray-700 dark:text-gray-300">
            <ng-content></ng-content>
          </div>
          @if (showFooter) {
            <div class="flex items-center justify-end gap-2 rounded-b-2xl border-t border-gray-100 bg-gray-50/70 px-6 py-3.5 dark:border-gray-700 dark:bg-gray-900/30">
              <ng-content select="[footer]"></ng-content>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .dp-scrim { animation: dp-fade 200ms ease-out both; }
    @keyframes dp-fade { from { opacity: 0; } to { opacity: 1; } }
  `]
})
export class ModalComponent implements AfterViewChecked {
  private static nextId = 0;
  readonly titleId = `dp-modal-title-${ModalComponent.nextId++}`;

  @Input() title = '';
  @Input() showFooter = false;
  @Input() closeOnBackdrop = true;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dialog') dialog?: ElementRef<HTMLElement>;

  private open = false;
  private returnFocusTo: HTMLElement | null = null;
  private needsInitialFocus = false;

  @Input()
  set isOpen(value: boolean) {
    if (value && !this.open) {
      this.returnFocusTo = document.activeElement as HTMLElement | null;
      this.needsInitialFocus = true;
    } else if (!value && this.open) {
      this.restoreFocus();
    }
    this.open = value;
  }
  get isOpen(): boolean {
    return this.open;
  }

  ngAfterViewChecked(): void {
    if (this.needsInitialFocus && this.dialog) {
      this.needsInitialFocus = false;
      const first = this.focusable()[0];
      (first ?? this.dialog.nativeElement).focus();
    }
  }

  close(): void {
    this.isOpen = false;
    this.closed.emit();
  }

  onBackdropClick(): void {
    if (this.closeOnBackdrop) {
      this.close();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'Tab') {
      const items = this.focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  private focusable(): HTMLElement[] {
    const root = this.dialog?.nativeElement;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ));
  }

  private restoreFocus(): void {
    const target = this.returnFocusTo;
    this.returnFocusTo = null;
    queueMicrotask(() => target?.focus?.());
  }
}
