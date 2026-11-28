import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, HostListener, Input, Output, inject, signal } from '@angular/core';

/** Menu/popover that scales out of its trigger (top-right origin) and closes on outside click or Esc. */
@Component({
  selector: 'app-dropdown',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative inline-block text-left">
      <div (click)="toggle()">
        <ng-content select="[trigger]"></ng-content>
      </div>
      @if (isOpen()) {
        <div
          class="dp-pop absolute right-0 z-50 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800"
          [style.width]="width"
          (click)="onMenuClick()"
        >
          <ng-content select="[content]"></ng-content>
        </div>
      }
    </div>
  `,
  styles: [`
    .dp-pop { transform-origin: top right; animation: dp-pop 180ms var(--ease-out-soft) both; }
    @keyframes dp-pop { from { opacity: 0; transform: scale(0.96) translateY(-4px); } to { opacity: 1; transform: none; } }
  `]
})
export class DropdownComponent {
  @Input() closeOnClick = true;
  @Input() width = '14rem';
  @Output() opened = new EventEmitter<void>();

  readonly isOpen = signal(false);
  private readonly elementRef = inject(ElementRef);

  toggle(): void {
    this.isOpen.update(open => !open);
    if (this.isOpen()) {
      this.opened.emit();
    }
  }

  close(): void {
    this.isOpen.set(false);
  }

  onMenuClick(): void {
    if (this.closeOnClick) {
      this.close();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
