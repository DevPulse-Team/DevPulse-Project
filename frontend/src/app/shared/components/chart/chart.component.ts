import {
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
import { CommonModule } from '@angular/common';
import * as echarts from 'echarts';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div #chartContainer class="w-full" [style.height]="height"></div>
  `
})
export class ChartComponent implements OnInit, OnChanges, OnDestroy {
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef<HTMLDivElement>;
  @Input() options: echarts.EChartsOption = {};
  @Input() height: string = '300px';

  private chart: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private themeService = inject(ThemeService);

  constructor() {
    effect(() => {
      // Re-initialize chart when theme switches between light and dark
      const isDark = this.themeService.isDarkMode();
      if (this.chart) {
        this.reinitChart(isDark);
      }
    });
  }

  ngOnInit(): void {
    this.initChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options'] && this.chart && !changes['options'].firstChange) {
      this.chart.setOption(this.options, true);
    }
  }

  private initChart(): void {
    if (!this.chartContainer?.nativeElement) return;
    const isDark = this.themeService.isDarkMode();
    this.chart = echarts.init(this.chartContainer.nativeElement, isDark ? 'dark' : undefined, {
      renderer: 'canvas'
    });
    if (this.options) {
      this.chart.setOption(this.options);
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.chart?.resize();
      });
      this.resizeObserver.observe(this.chartContainer.nativeElement);
    }
  }

  private reinitChart(isDark: boolean): void {
    if (this.chart) {
      this.chart.dispose();
      this.chart = null;
    }
    this.initChart();
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.chart) {
      this.chart.dispose();
      this.chart = null;
    }
  }
}
