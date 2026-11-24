import { Component, ElementRef, HostListener, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dropdown',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative inline-block text-left">
      <div (click)="toggle()">
        <ng-content select="[trigger]"></ng-content>
      </div>

      @if (isOpen) {
        <div
          role="menu"
          aria-orientation="vertical"
          class="origin-top-right absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-700 ring-1 ring-black ring-opacity-5 z-50 focus:outline-none divide-y divide-gray-100 dark:divide-gray-600"
          (click)="onMenuClick()"
        >
          <ng-content select="[content]"></ng-content>
        </div>
      }
    </div>
  `
})
export class DropdownComponent {
  @Input() closeOnClick = true;
  isOpen = false;

  constructor(private elementRef: ElementRef) {}

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  close(): void {
    this.isOpen = false;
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
}
