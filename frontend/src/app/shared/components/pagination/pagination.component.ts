import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Compact pager: "21–40 of 57" with previous/next. Hidden when everything fits on one page. */
@Component({
  selector: 'app-pagination',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav class="flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-3 text-sm dark:border-gray-700/60" aria-label="Pagination">
        <p class="tabular text-gray-500 dark:text-gray-400">{{ from() }}–{{ to() }} of {{ total() }}</p>
        <div class="flex gap-2">
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="page() === 0" (click)="pageChange.emit(page() - 1)">Previous</button>
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="page() >= totalPages() - 1" (click)="pageChange.emit(page() + 1)">Next</button>
        </div>
      </nav>
    }
  `
})
export class PaginationComponent {
  readonly page = input(0);
  readonly size = input(20);
  readonly total = input(0);
  readonly pageChange = output<number>();

  readonly totalPages = computed(() => Math.ceil(this.total() / Math.max(1, this.size())));
  readonly from = computed(() => (this.total() === 0 ? 0 : this.page() * this.size() + 1));
  readonly to = computed(() => Math.min(this.total(), (this.page() + 1) * this.size()));
}
