import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RANGES, RangeKey } from '../../utils/format';

/** Segmented control for the analytics range (1h / 24h / 7d / 30d). */
@Component({
  selector: 'app-range-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inline-flex rounded-lg bg-gray-200/70 p-0.5 dark:bg-gray-800" role="radiogroup" [attr.aria-label]="label()">
      @for (r of ranges; track r.key) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="value() === r.key"
          (click)="valueChange.emit(r.key)"
          class="tabular h-8 min-w-11 rounded-md px-2.5 text-[0.8125rem] font-medium"
          [class]="value() === r.key
            ? 'bg-white text-gray-900 shadow-[0_1px_2px_rgb(16_19_23/0.12)] dark:bg-gray-700 dark:text-white'
            : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'"
        >{{ r.label }}</button>
      }
    </div>
  `
})
export class RangePickerComponent {
  readonly value = input<string>('24h');
  readonly label = input('Time range');
  readonly valueChange = output<RangeKey>();
  readonly ranges = RANGES;
}
