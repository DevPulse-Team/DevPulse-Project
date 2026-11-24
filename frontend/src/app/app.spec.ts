import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { AuthService } from './core/services/auth.service';
import { StatusBadgeComponent } from './shared/components/status-badge/status-badge.component';

describe('DevPulse Frontend Tests', () => {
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

  describe('Phase 2 - Authentication & Session', () => {
    let authService: AuthService;
    let httpTesting: HttpTestingController;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          provideRouter([
            { path: 'login', children: [] },
            { path: 'dashboard', children: [] }
          ]),
          provideHttpClient(),
          provideHttpClientTesting(),
          AuthService
        ]
      }).compileComponents();

      authService = TestBed.inject(AuthService);
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('should store access token in-memory upon successful login', () => {
      expect(authService.isAuthenticated()).toBe(false);
      expect(authService.getAccessToken()).toBeNull();

      authService.login({ email: 'admin@devpulse.io', password: 'Password123!' }).subscribe(res => {
        expect(res.accessToken).toBe('mock-access-token');
        expect(res.user.email).toBe('admin@devpulse.io');
      });

      const req = httpTesting.expectOne('/api/v1/auth/login');
      expect(req.request.method).toBe('POST');
      req.flush({
        accessToken: 'mock-access-token',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: {
          id: 'u-1',
          email: 'admin@devpulse.io',
          displayName: 'Admin User',
          role: 'ADMIN',
          enabled: true,
          createdAt: new Date().toISOString()
        }
      });

      expect(authService.isAuthenticated()).toBe(true);
      expect(authService.getAccessToken()).toBe('mock-access-token');
      expect(authService.isAdmin()).toBe(true);
    });

    it('should clear in-memory token on logout', () => {
      authService.setAccessToken('some-token');
      authService.currentUser.set({
        id: 'u-1',
        email: 'user@devpulse.io',
        displayName: 'Regular User',
        role: 'USER',
        enabled: true,
        createdAt: new Date().toISOString()
      });

      expect(authService.isAuthenticated()).toBe(true);

      authService.logout().subscribe();

      const req = httpTesting.expectOne('/api/v1/auth/logout');
      expect(req.request.method).toBe('POST');
      req.flush(null);

      expect(authService.isAuthenticated()).toBe(false);
      expect(authService.getAccessToken()).toBeNull();
      expect(authService.currentUser()).toBeNull();
    });
  });
});
