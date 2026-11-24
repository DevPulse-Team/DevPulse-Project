import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { StatusBadgeComponent } from './shared/components/status-badge/status-badge.component';

describe('Phase 1 - App Shell & Foundation', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, StatusBadgeComponent],
      providers: [
        provideRouter([]),
        ThemeService,
        ToastService
      ]
    }).compileComponents();
  });

  it('should create the App root component', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
    expect(app.title).toBe('DevPulse');
  });

  it('should toggle theme between light and dark', () => {
    const themeService = TestBed.inject(ThemeService);
    themeService.setTheme('light');
    expect(themeService.isDarkMode()).toBe(false);

    themeService.toggleTheme();
    expect(themeService.isDarkMode()).toBe(true);

    themeService.toggleTheme();
    expect(themeService.isDarkMode()).toBe(false);
  });

  it('should add and dismiss toasts via ToastService', () => {
    const toastService = TestBed.inject(ToastService);
    expect(toastService.toasts().length).toBe(0);

    const id = toastService.success('Connection established', 'Success');
    expect(toastService.toasts().length).toBe(1);
    expect(toastService.toasts()[0].message).toBe('Connection established');

    toastService.dismiss(id);
    expect(toastService.toasts().length).toBe(0);
  });

  it('should render correct badge colors for each status', () => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', 'UP');
    fixture.detectChanges();
    expect(fixture.componentInstance.badgeClass).toContain('bg-green-100');

    fixture.componentRef.setInput('status', 'DOWN');
    fixture.detectChanges();
    expect(fixture.componentInstance.badgeClass).toContain('bg-red-100');

    fixture.componentRef.setInput('status', 'DEGRADED');
    fixture.detectChanges();
    expect(fixture.componentInstance.badgeClass).toContain('bg-yellow-100');
  });
});
