import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { AuthService } from './core/services/auth.service';
import { MonitorService } from './core/services/monitor.service';
import { CheckService } from './core/services/check.service';
import { AnalyticsService } from './core/services/analytics.service';
import { AlertService } from './core/services/alert.service';
import { IncidentService } from './core/services/incident.service';
import { NotificationService } from './core/services/notification.service';
import { RealtimeService } from './core/services/realtime.service';
import { AnalyticsComponent } from './features/analytics/analytics.component';
import { StatusBadgeComponent } from './shared/components/status-badge/status-badge.component';
import { ModalComponent } from './shared/components/modal/modal.component';
import { DropdownComponent } from './shared/components/dropdown/dropdown.component';

describe('DevPulse Frontend Tests', () => {
  describe('Phase 1 - App Shell & Foundation', () => {
    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [App, StatusBadgeComponent],
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          ThemeService,
          ToastService
        ]
      }).compileComponents();
    });

    it('should create the App root component with the toast region', () => {
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      expect(fixture.componentInstance).toBeTruthy();
      expect(fixture.nativeElement.querySelector('app-toast-container')).toBeTruthy();
    });

    it('should toggle theme, apply the dark class and persist the choice to the user settings', () => {
      const themeService = TestBed.inject(ThemeService);
      const http = TestBed.inject(HttpTestingController);
      themeService.setTheme('light');
      expect(themeService.isDarkMode()).toBe(false);

      themeService.toggleTheme();
      expect(themeService.isDarkMode()).toBe(true);
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem(ThemeService.STORAGE_KEY)).toBe('DARK');

      http.expectOne('/api/v1/settings/me').flush({ general: { theme: 'LIGHT', timezone: 'Europe/Paris' } });
      const put = http.expectOne('/api/v1/settings/me/general');
      expect(put.request.method).toBe('PUT');
      expect(put.request.body).toEqual({ theme: 'DARK', timezone: 'Europe/Paris' });
      put.flush({ theme: 'DARK', timezone: 'Europe/Paris' });

      themeService.setTheme('light');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      http.verify();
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

    it('should render a text label, a glyph and the signal tone for each status', () => {
      const fixture = TestBed.createComponent(StatusBadgeComponent);
      const cases: [string, string, string][] = [['UP', 'Up', 'text-green-700'], ['DOWN', 'Down', 'text-red-700'], ['DEGRADED', 'Degraded', 'text-amber-700']];
      for (const [status, label, tone] of cases) {
        fixture.componentRef.setInput('status', status);
        fixture.detectChanges();
        const badge: HTMLElement = fixture.nativeElement.querySelector('span');
        expect(badge.textContent?.trim()).toBe(label);
        expect(badge.className).toContain(tone);
        expect(badge.querySelector('svg')).toBeTruthy();
      }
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

  describe('Phase 6 - Analytics & Dashboard', () => {
    let analyticsService: AnalyticsService;
    let httpTesting: HttpTestingController;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          AnalyticsService
        ]
      }).compileComponents();

      analyticsService = TestBed.inject(AnalyticsService);
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('should query analytics summary with range parameter', () => {
      analyticsService.getSummary('24h').subscribe(summary => {
        expect(summary.totalMonitors).toBe(4);
        expect(summary.up).toBe(3);
        expect(summary.down).toBe(1);
        expect(summary.globalUptimePct).toBe(98.5);
      });

      const req = httpTesting.expectOne(r =>
        r.url === '/api/v1/analytics/summary' &&
        r.params.get('range') === '24h'
      );
      expect(req.request.method).toBe('GET');
      req.flush({
        totalMonitors: 4,
        up: 3,
        down: 1,
        degraded: 0,
        unknown: 0,
        globalUptimePct: 98.5,
        activeIncidents: 0,
        checksCount: 1440,
        avgLatencyMs: 145.2,
        p50LatencyMs: 120.0,
        p95LatencyMs: 250.0,
        p99LatencyMs: 400.0,
        errorRatePct: 1.5
      });
    });

    it('should query availability and latency time series', () => {
      analyticsService.getAvailability('24h').subscribe(points => {
        expect(points.length).toBe(1);
        expect(points[0].availabilityPct).toBe(100);
      });

      const availReq = httpTesting.expectOne(r =>
        r.url === '/api/v1/analytics/availability' &&
        r.params.get('range') === '24h'
      );
      expect(availReq.request.method).toBe('GET');
      availReq.flush([
        { bucketStart: new Date().toISOString(), availabilityPct: 100, totalChecks: 60 }
      ]);

      analyticsService.getLatency('24h').subscribe(points => {
        expect(points.length).toBe(1);
        expect(points[0].avgMs).toBe(112.5);
      });

      const latReq = httpTesting.expectOne(r =>
        r.url === '/api/v1/analytics/latency' &&
        r.params.get('range') === '24h'
      );
      expect(latReq.request.method).toBe('GET');
      latReq.flush([
        { bucketStart: new Date().toISOString(), avgMs: 112.5, p50Ms: 100, p95Ms: 180, p99Ms: 220, maxMs: 310 }
      ]);
    });
  });

  describe('Phase 7 - Alerts, Incidents & Notifications', () => {
    let alertService: AlertService;
    let incidentService: IncidentService;
    let notificationService: NotificationService;
    let httpTesting: HttpTestingController;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          AlertService,
          IncidentService,
          NotificationService
        ]
      }).compileComponents();

      alertService = TestBed.inject(AlertService);
      incidentService = TestBed.inject(IncidentService);
      notificationService = TestBed.inject(NotificationService);
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('should list alerts with filter parameters', () => {
      alertService.listAlerts({ status: ['OPEN', 'ACKNOWLEDGED'], severity: 'CRITICAL' }).subscribe(res => {
        expect(res.content.length).toBe(1);
        expect(res.content[0].title).toBe('Breach on API');
        expect(res.content[0].severity).toBe('CRITICAL');
      });

      const req = httpTesting.expectOne(r =>
        r.url === '/api/v1/alerts' &&
        Boolean(r.params.getAll('status')?.includes('OPEN')) &&
        r.params.get('severity') === 'CRITICAL'
      );
      expect(req.request.method).toBe('GET');
      req.flush({
        content: [
          {
            id: 'alt-1',
            monitorId: 'm-1',
            monitorName: 'API',
            ruleType: 'CONSECUTIVE_FAILURES',
            severity: 'CRITICAL',
            status: 'OPEN',
            title: 'Breach on API',
            occurrences: 3,
            firstTriggeredAt: new Date().toISOString(),
            lastTriggeredAt: new Date().toISOString()
          }
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1
      });
    });

    it('should acknowledge and resolve alerts', () => {
      alertService.acknowledgeAlert('alt-1').subscribe(res => {
        expect(res.status).toBe('ACKNOWLEDGED');
      });

      const ackReq = httpTesting.expectOne('/api/v1/alerts/alt-1/acknowledge');
      expect(ackReq.request.method).toBe('POST');
      ackReq.flush({ id: 'alt-1', status: 'ACKNOWLEDGED' });

      alertService.resolveAlert('alt-1').subscribe(res => {
        expect(res.status).toBe('RESOLVED');
      });

      const resReq = httpTesting.expectOne('/api/v1/alerts/alt-1/resolve');
      expect(resReq.request.method).toBe('POST');
      resReq.flush({ id: 'alt-1', status: 'RESOLVED' });
    });

    it('should query incident details with timeline and recommendations', () => {
      incidentService.getIncident('inc-1').subscribe(detail => {
        expect(detail.id).toBe('inc-1');
        expect(detail.cause).toBe('HTTP_500');
        expect(detail.timeline.length).toBe(1);
        expect(detail.recommendations.length).toBe(1);
      });

      const req = httpTesting.expectOne('/api/v1/incidents/inc-1');
      expect(req.request.method).toBe('GET');
      req.flush({
        id: 'inc-1',
        monitorId: 'm-1',
        monitorName: 'API',
        title: 'Service Outage',
        severity: 'CRITICAL',
        status: 'OPEN',
        cause: 'HTTP_500',
        startedAt: new Date().toISOString(),
        alerts: [],
        recommendations: [
          {
            id: 'rec-1',
            code: 'REC_HTTP_500',
            cause: 'HTTP_500',
            category: 'SERVER_ERROR',
            title: 'Check server logs',
            body: 'Investigate 500 status',
            enabled: true
          }
        ],
        timeline: [
          { id: 1, eventType: 'CREATED', message: 'Incident created', createdAt: new Date().toISOString() }
        ]
      });
    });

    it('should track unread notification count and mark notifications read', () => {
      expect(notificationService.unreadCount()).toBe(0);

      notificationService.getUnreadCount().subscribe(res => {
        expect(res.count).toBe(3);
      });

      const countReq = httpTesting.expectOne('/api/v1/notifications/unread-count');
      expect(countReq.request.method).toBe('GET');
      countReq.flush({ count: 3 });

      expect(notificationService.unreadCount()).toBe(3);

      notificationService.markAsRead('notif-1').subscribe();
      const readReq = httpTesting.expectOne('/api/v1/notifications/notif-1/read');
      expect(readReq.request.method).toBe('POST');
      readReq.flush(null);

      expect(notificationService.unreadCount()).toBe(2);

      notificationService.markAllAsRead().subscribe();
      const readAllReq = httpTesting.expectOne('/api/v1/notifications/read-all');
      expect(readAllReq.request.method).toBe('POST');
      readAllReq.flush({ updated: 2 });

      expect(notificationService.unreadCount()).toBe(0);
    });
  });

  describe('Phase 8 - Real Time with WebSocket / STOMP', () => {
    let realtimeService: RealtimeService;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          AuthService,
          RealtimeService
        ]
      }).compileComponents();

      realtimeService = TestBed.inject(RealtimeService);
    });

    it('should initialize in DISCONNECTED state and expose typed streams', () => {
      expect(realtimeService.connectionState()).toBe('DISCONNECTED');
      expect(realtimeService.monitors$).toBeDefined();
      expect(realtimeService.alerts$).toBeDefined();
      expect(realtimeService.incidents$).toBeDefined();
      expect(realtimeService.notifications$).toBeDefined();
      expect(realtimeService.resync$).toBeDefined();
    });

    it('should deduplicate incoming realtime events by eventId', () => {
      const received: any[] = [];
      realtimeService.monitors$.subscribe(e => received.push(e));

      const handleIncoming = (realtimeService as any).handleIncoming.bind(realtimeService);
      const envelope = {
        eventId: 'evt-unique-1',
        type: 'MONITOR_STATUS_CHANGED',
        occurredAt: new Date().toISOString(),
        payload: { monitorId: 'm-1', name: 'API', previousStatus: 'UP', status: 'DOWN', latencyMs: 500, httpStatus: 500, changedAt: new Date().toISOString() }
      };

      // Deliver duplicate envelope twice
      handleIncoming(JSON.stringify(envelope), (realtimeService as any).monitorsSubject);
      handleIncoming(JSON.stringify(envelope), (realtimeService as any).monitorsSubject);

      expect(received.length).toBe(1);
      expect(received[0].eventId).toBe('evt-unique-1');
      expect(received[0].payload.status).toBe('DOWN');
    });

    it('should route alert and notification events to their respective streams', () => {
      const alerts: any[] = [];
      const notifs: any[] = [];
      realtimeService.alerts$.subscribe(a => alerts.push(a));
      realtimeService.notifications$.subscribe(n => notifs.push(n));

      const handleIncoming = (realtimeService as any).handleIncoming.bind(realtimeService);

      handleIncoming(JSON.stringify({
        eventId: 'alert-evt-1',
        type: 'ALERT_CREATED',
        occurredAt: new Date().toISOString(),
        payload: { alertId: 'a-1', monitorId: 'm-1', title: 'Consecutive failures' }
      }), (realtimeService as any).alertsSubject);

      handleIncoming(JSON.stringify({
        eventId: 'notif-evt-1',
        type: 'NOTIFICATION_CREATED',
        occurredAt: new Date().toISOString(),
        payload: { notificationId: 'n-1', title: 'Service alert' }
      }), (realtimeService as any).notificationsSubject);

      expect(alerts.length).toBe(1);
      expect(alerts[0].payload.alertId).toBe('a-1');
      expect(notifs.length).toBe(1);
      expect(notifs[0].payload.notificationId).toBe('n-1');
    });
  });

  describe('Phase 9 - Analytical Depth & Percentiles', () => {
    let analyticsService: AnalyticsService;
    let httpTesting: HttpTestingController;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [AnalyticsComponent],
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          AnalyticsService,
          MonitorService,
          RealtimeService,
          ToastService
        ]
      }).compileComponents();

      analyticsService = TestBed.inject(AnalyticsService);
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('should create AnalyticsComponent', () => {
      const fixture = TestBed.createComponent(AnalyticsComponent);
      const component = fixture.componentInstance;
      expect(component).toBeTruthy();
      expect(component.range()).toBe('24h');
      expect(component.monitorId()).toBe('');
    });

    it('should never present missing data as 100% uptime or 0% errors', () => {
      const fixture = TestBed.createComponent(AnalyticsComponent);
      fixture.componentInstance.summary.set({
        totalMonitors: 1, up: 0, down: 0, degraded: 0, unknown: 1, globalUptimePct: null, activeIncidents: 0,
        checksCount: 0, avgLatencyMs: null, p50LatencyMs: null, p95LatencyMs: null, p99LatencyMs: null, errorRatePct: null
      });
      const values = fixture.componentInstance.readouts().map(r => r.value);
      expect(values).not.toContain('100.00%');
      expect(values).not.toContain('0.00%');
      expect(fixture.componentInstance.readouts().find(r => r.label === 'Uptime')?.value).toBe('—');
    });

    it('should fetch analytics summary with P50/P95/P99 percentiles', () => {
      analyticsService.getSummary('24h').subscribe(summary => {
        expect(summary.totalMonitors).toBe(4);
        expect(summary.globalUptimePct).toBe(99.8);
        expect(summary.p50LatencyMs).toBe(45);
        expect(summary.p95LatencyMs).toBe(120);
        expect(summary.p99LatencyMs).toBe(250);
        expect(summary.errorRatePct).toBe(0.2);
      });

      const req = httpTesting.expectOne('/api/v1/analytics/summary?range=24h');
      expect(req.request.method).toBe('GET');
      req.flush({
        totalMonitors: 4,
        up: 4,
        down: 0,
        degraded: 0,
        unknown: 0,
        globalUptimePct: 99.8,
        activeIncidents: 0,
        checksCount: 1440,
        avgLatencyMs: 52,
        p50LatencyMs: 45,
        p95LatencyMs: 120,
        p99LatencyMs: 250,
        errorRatePct: 0.2
      });
    });

    it('should fetch percentile latency distribution series and slowest endpoints', () => {
      analyticsService.getLatency('7d', 'mon-1').subscribe(points => {
        expect(points.length).toBe(1);
        expect(points[0].p95Ms).toBe(135);
      });

      const latencyReq = httpTesting.expectOne('/api/v1/analytics/latency?range=7d&monitorId=mon-1');
      expect(latencyReq.request.method).toBe('GET');
      latencyReq.flush([
        { bucketStart: '2026-11-24T12:00:00Z', avgMs: 60, p50Ms: 50, p95Ms: 135, p99Ms: 210, maxMs: 350 }
      ]);

      analyticsService.getSlowestMonitors('24h', 5).subscribe(slow => {
        expect(slow.length).toBe(1);
        expect(slow[0].name).toBe('Payment Gateway');
        expect(slow[0].p95Ms).toBe(450);
      });

      const slowestReq = httpTesting.expectOne('/api/v1/analytics/slowest-monitors?range=24h&limit=5');
      expect(slowestReq.request.method).toBe('GET');
      slowestReq.flush([
        { monitorId: 'mon-slow', name: 'Payment Gateway', p95Ms: 450, avgMs: 310, checksCount: 288 }
      ]);
    });
  });

  describe('Phase 10 - Hardening & Quality Gates', () => {
    it('should configure ModalComponent with proper ARIA dialog attributes', () => {
      const fixture = TestBed.createComponent(ModalComponent);
      fixture.componentRef.setInput('isOpen', true);
      fixture.componentRef.setInput('title', 'Confirm Deletion');
      fixture.detectChanges();

      const modalElement: HTMLElement = fixture.nativeElement.querySelector('[role="dialog"]');
      expect(modalElement).toBeTruthy();
      expect(modalElement.getAttribute('aria-modal')).toBe('true');
      const titleId = modalElement.getAttribute('aria-labelledby')!;
      expect(fixture.nativeElement.querySelector(`#${titleId}`).textContent.trim()).toBe('Confirm Deletion');
    });

    it('should close ModalComponent on Escape and emit closed', () => {
      const fixture = TestBed.createComponent(ModalComponent);
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      let closed = false;
      fixture.componentInstance.closed.subscribe(() => (closed = true));

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();

      expect(closed).toBe(true);
      expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    });

    it('should open DropdownComponent on toggle and close it on Escape', () => {
      const fixture = TestBed.createComponent(DropdownComponent);
      fixture.componentInstance.toggle();
      expect(fixture.componentInstance.isOpen()).toBe(true);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(fixture.componentInstance.isOpen()).toBe(false);
    });
  });

  describe('Auth interceptor - single-flight refresh', () => {
    let http: HttpClient;
    let httpTesting: HttpTestingController;
    let auth: AuthService;
    let router: Router;

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
      });
      http = TestBed.inject(HttpClient);
      httpTesting = TestBed.inject(HttpTestingController);
      auth = TestBed.inject(AuthService);
      router = TestBed.inject(Router);
      auth.setAccessToken('expired-token');
    });

    afterEach(() => httpTesting.verify());

    it('refreshes once for concurrent 401s and replays both requests with the new token', () => {
      const results: string[] = [];
      http.get<string>('/api/v1/monitors').subscribe(r => results.push(r));
      http.get<string>('/api/v1/alerts').subscribe(r => results.push(r));

      httpTesting.expectOne('/api/v1/monitors').flush(null, { status: 401, statusText: 'Unauthorized' });
      httpTesting.expectOne('/api/v1/alerts').flush(null, { status: 401, statusText: 'Unauthorized' });

      const refresh = httpTesting.match('/api/v1/auth/refresh');
      expect(refresh.length).toBe(1);
      refresh[0].flush({ accessToken: 'fresh-token', tokenType: 'Bearer', expiresInSeconds: 900, user: { id: 'u1', email: 'a@b.c', displayName: 'A', role: 'USER', enabled: true, createdAt: '' } });

      const replayed = [httpTesting.expectOne('/api/v1/monitors'), httpTesting.expectOne('/api/v1/alerts')];
      for (const req of replayed) {
        expect(req.request.headers.get('Authorization')).toBe('Bearer fresh-token');
        req.flush('ok');
      }
      expect(results).toEqual(['ok', 'ok']);
    });

    it('clears the session, fails queued requests and goes to login when refresh fails', () => {
      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      let failed = 0;
      http.get('/api/v1/monitors').subscribe({ error: () => failed++ });
      http.get('/api/v1/alerts').subscribe({ error: () => failed++ });
      httpTesting.expectOne('/api/v1/monitors').flush(null, { status: 401, statusText: 'Unauthorized' });
      httpTesting.expectOne('/api/v1/alerts').flush(null, { status: 401, statusText: 'Unauthorized' });

      httpTesting.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(failed).toBe(2);
      expect(auth.getAccessToken()).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
    });
  });
});
