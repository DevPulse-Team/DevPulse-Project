import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { AuthService } from './core/services/auth.service';
import { MonitorService } from './core/services/monitor.service';
import { CheckService } from './core/services/check.service';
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

  describe('Phase 3 - Monitor Management', () => {
    let monitorService: MonitorService;
    let httpTesting: HttpTestingController;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          MonitorService
        ]
      }).compileComponents();

      monitorService = TestBed.inject(MonitorService);
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('should query monitors with search and status params', () => {
      monitorService.getMonitors({ status: 'UP', search: 'API' }).subscribe(res => {
        expect(res.content.length).toBe(1);
        expect(res.content[0].name).toBe('Test API');
        expect(res.content[0].status).toBe('UP');
      });

      const req = httpTesting.expectOne(r => r.url === '/api/v1/monitors' && r.params.get('status') === 'UP' && r.params.get('search') === 'API');
      expect(req.request.method).toBe('GET');
      req.flush({
        content: [
          {
            id: 'm-1',
            ownerId: 'u-1',
            name: 'Test API',
            url: 'https://api.example.com',
            status: 'UP',
            enabled: true,
            intervalSeconds: 60,
            lastCheckedAt: null,
            lastLatencyMs: 120,
            lastHttpStatus: 200,
            uptime24hPct: 99.9
          }
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1
      });
    });

    it('should create monitor with safe parameters', () => {
      monitorService.createMonitor({
        name: 'New Auth Service',
        url: 'https://auth.example.com/health',
        httpMethod: 'GET',
        expectedStatusCodes: '200-299',
        intervalSeconds: 60,
        timeoutMs: 5000,
        failureThreshold: 3,
        latencyThresholdMs: 1000
      }).subscribe(res => {
        expect(res.id).toBe('m-2');
        expect(res.name).toBe('New Auth Service');
      });

      const req = httpTesting.expectOne('/api/v1/monitors');
      expect(req.request.method).toBe('POST');
      expect(req.request.body.url).toBe('https://auth.example.com/health');
      req.flush({
        id: 'm-2',
        ownerId: 'u-1',
        name: 'New Auth Service',
        url: 'https://auth.example.com/health',
        httpMethod: 'GET',
        expectedStatusCodes: '200-299',
        followRedirects: true,
        intervalSeconds: 60,
        timeoutMs: 5000,
        failureThreshold: 3,
        latencyThresholdMs: 1000,
        enabled: true,
        status: 'UNKNOWN',
        consecutiveFailures: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    it('should pause and resume monitor', () => {
      monitorService.pauseMonitor('m-1').subscribe(res => {
        expect(res.enabled).toBe(false);
      });

      const pauseReq = httpTesting.expectOne('/api/v1/monitors/m-1/pause');
      expect(pauseReq.request.method).toBe('POST');
      pauseReq.flush({ id: 'm-1', enabled: false, name: 'Test API' });

      monitorService.resumeMonitor('m-1').subscribe(res => {
        expect(res.enabled).toBe(true);
      });

      const resumeReq = httpTesting.expectOne('/api/v1/monitors/m-1/resume');
      expect(resumeReq.request.method).toBe('POST');
      resumeReq.flush({ id: 'm-1', enabled: true, name: 'Test API' });
    });
  });

  describe('Phase 5 - History & Metrics', () => {
    let checkService: CheckService;
    let httpTesting: HttpTestingController;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          CheckService
        ]
      }).compileComponents();

      checkService = TestBed.inject(CheckService);
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('should query check history for a monitor with status filter and pagination', () => {
      checkService.getChecks('m-1', { status: 'UP', page: 0, size: 20 }).subscribe(res => {
        expect(res.content.length).toBe(1);
        expect(res.content[0].id).toBe(101);
        expect(res.content[0].status).toBe('UP');
        expect(res.content[0].latencyMs).toBe(135);
      });

      const req = httpTesting.expectOne(r =>
        r.url === '/api/v1/monitors/m-1/checks' &&
        r.params.get('status') === 'UP' &&
        r.params.get('page') === '0'
      );
      expect(req.request.method).toBe('GET');
      req.flush({
        content: [
          {
            id: 101,
            checkedAt: new Date().toISOString(),
            status: 'UP',
            httpStatus: 200,
            latencyMs: 135,
            errorType: null,
            errorMessage: null,
            redirectCount: 0
          }
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1
      });
    });
  });
});
