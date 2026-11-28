import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  ViewChild,
  effect,
  inject
} from '@angular/core';
import { ThemeService } from '../../../core/services/theme.service';
import { DEVPULSE_DARK, DEVPULSE_LIGHT, EChartsOption, echarts } from '../../utils/echarts-theme';

/** The single ECharts wrapper: themed, resize-aware, disposed on destroy, with an accessible summary. */
@Component({
  selector: 'app-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full" [style.height]="height">
      <div #chartContainer class="absolute inset-0" role="img" [attr.aria-label]="ariaLabel"></div>
      @if (loading) {
        <div class="absolute inset-0 flex items-end gap-1.5 px-2 pb-6" aria-hidden="true">
          @for (bar of skeletonBars; track $index) {
            <div class="skeleton flex-1" [style.height.%]="bar"></div>
          }
        </div>
      } @else if (empty) {
        <div class="absolute inset-0 flex items-center justify-center text-center text-sm text-gray-500 dark:text-gray-400">
          {{ emptyText }}
        </div>
      }
    </div>
  `
})
export class ChartComponent implements OnInit, OnChanges, OnDestroy {
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef<HTMLDivElement>;
  @Input() options: EChartsOption = {};
  @Input() height = '300px';
  @Input() ariaLabel = 'Chart';
  @Input() loading = false;
  @Input() empty = false;
  @Input() emptyText = 'No checks recorded in this range yet.';

  readonly skeletonBars = [38, 52, 44, 61, 48, 70, 57, 66, 50, 73, 62, 55];

  private chart: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly themeService = inject(ThemeService);

  constructor() {
    effect(() => {
      const isDark = this.themeService.isDarkMode();
      if (this.chart) {
        this.render(isDark);
      }
    });
  }

  ngOnInit(): void {
    this.render(this.themeService.isDarkMode());
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
      this.resizeObserver.observe(this.chartContainer.nativeElement);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options'] && this.chart && !changes['options'].firstChange) {
      this.chart.setOption(this.options, true);
    }
  }

  private render(isDark: boolean): void {
    this.chart?.dispose();
    this.chart = echarts.init(this.chartContainer.nativeElement, isDark ? DEVPULSE_DARK : DEVPULSE_LIGHT, { renderer: 'canvas' });
    this.chart.setOption(this.options ?? {});
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.chart?.dispose();
    this.chart = null;
  }
}
