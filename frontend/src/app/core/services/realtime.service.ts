import { Injectable, inject, signal, effect, OnDestroy } from '@angular/core';
import { RxStomp, RxStompConfig, RxStompState } from '@stomp/rx-stomp';
import { Observable, Subject, filter, map, share, firstValueFrom  } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import {
  RealtimeConnectionState,
  RealtimeEnvelope,
  MonitorStatusChangedPayload,
  MetricUpdatedPayload,
  AlertCreatedPayload,
  AlertUpdatedPayload,
  IncidentCreatedPayload,
  IncidentUpdatedPayload,
  IncidentResolvedPayload,
  NotificationCreatedPayload
} from '../models/realtime.model';

@Injectable({
  providedIn: 'root'
})
export class RealtimeService implements OnDestroy {
  private authService = inject(AuthService);
  private rxStomp: RxStomp | null = null;

  readonly connectionState = signal<RealtimeConnectionState>('DISCONNECTED');

  private resyncSubject = new Subject<void>();
  readonly resync$ = this.resyncSubject.asObservable();

  // Deduplication cache for eventIds
  private seenEventIds = new Set<string>();
  private eventIdQueue: string[] = [];
  private static readonly MAX_EVENT_CACHE = 1000;

  // Streams
  readonly monitors$: Observable<RealtimeEnvelope<MonitorStatusChangedPayload | MetricUpdatedPayload>>;
  readonly alerts$: Observable<RealtimeEnvelope<AlertCreatedPayload | AlertUpdatedPayload>>;
  readonly incidents$: Observable<RealtimeEnvelope<IncidentCreatedPayload | IncidentUpdatedPayload | IncidentResolvedPayload>>;
  readonly notifications$: Observable<RealtimeEnvelope<NotificationCreatedPayload>>;

  private monitorsSubject = new Subject<RealtimeEnvelope<MonitorStatusChangedPayload | MetricUpdatedPayload>>();
  private alertsSubject = new Subject<RealtimeEnvelope<AlertCreatedPayload | AlertUpdatedPayload>>();
  private incidentsSubject = new Subject<RealtimeEnvelope<IncidentCreatedPayload | IncidentUpdatedPayload | IncidentResolvedPayload>>();
  private notificationsSubject = new Subject<RealtimeEnvelope<NotificationCreatedPayload>>();

  private hasEverConnected = false;
  private reconnectAttempt = 0;

  constructor() {
    this.monitors$ = this.monitorsSubject.asObservable().pipe(share());
    this.alerts$ = this.alertsSubject.asObservable().pipe(share());
    this.incidents$ = this.incidentsSubject.asObservable().pipe(share());
    this.notifications$ = this.notificationsSubject.asObservable().pipe(share());

    // Auto connect / disconnect based on auth state
    effect(() => {
      const isAuth = this.authService.isAuthenticated();
      if (isAuth && !this.rxStomp) {
        this.connect();
      } else if (!isAuth && this.rxStomp) {
        this.disconnect();
      }
    });
  }

  connect(): void {
    if (typeof window === 'undefined') {
      return;
    }

    if (this.rxStomp) {
      return;
    }

    this.connectionState.set('CONNECTING');
    const rxStomp = new RxStomp();
    this.rxStomp = rxStomp;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsEndpoint = environment.wsUrl.startsWith('/') ? environment.wsUrl : `/${environment.wsUrl}`;
    const brokerURL = `${protocol}//${host}${wsEndpoint}`;

    const stompConfig: RxStompConfig = {
      brokerURL,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      reconnectDelay: 2000,
      beforeConnect: async () => {
        let token = this.authService.getAccessToken();

        if (!token || this.isTokenExpired(token)) {
          try {
            const refreshed = await firstValueFrom(
              this.authService.refreshToken()
            );

            token = refreshed?.accessToken ?? null;
          } catch {
            token = null;
          }
        }

        rxStomp.stompClient.connectHeaders = token
          ? { Authorization: `Bearer ${token}` }
          : {};
      }
    };

    rxStomp.configure(stompConfig);

    rxStomp.connectionState$.subscribe((state) => {
      switch (state) {
        case RxStompState.OPEN:
          this.connectionState.set('CONNECTED');
          if (this.hasEverConnected) {
            // Reconnected after drop: trigger REST resynchronization
            this.resyncSubject.next();
          }
          this.hasEverConnected = true;
          this.reconnectAttempt = 0;
          break;
        case RxStompState.CONNECTING:
          this.connectionState.set(this.hasEverConnected ? 'RECONNECTING' : 'CONNECTING');
          this.applyBackoff();
          break;
        case RxStompState.CLOSING:
        case RxStompState.CLOSED:
          this.connectionState.set(this.hasEverConnected ? 'RECONNECTING' : 'DISCONNECTED');
          break;
      }
    });

    // Subscriptions to the 4 user queues
    rxStomp.watch('/user/queue/monitors').subscribe((msg) => {
      this.handleIncoming(msg.body, this.monitorsSubject);
    });

    rxStomp.watch('/user/queue/alerts').subscribe((msg) => {
      this.handleIncoming(msg.body, this.alertsSubject);
    });

    rxStomp.watch('/user/queue/incidents').subscribe((msg) => {
      this.handleIncoming(msg.body, this.incidentsSubject);
    });

    rxStomp.watch('/user/queue/notifications').subscribe((msg) => {
      this.handleIncoming(msg.body, this.notificationsSubject);
    });

    rxStomp.activate();
  }

  disconnect(): void {
    if (this.rxStomp) {
      this.rxStomp.deactivate();
      this.rxStomp = null;
    }
    this.connectionState.set('DISCONNECTED');
    this.hasEverConnected = false;
    this.reconnectAttempt = 0;
  }

  private applyBackoff(): void {
    if (!this.rxStomp) return;
    this.reconnectAttempt++;
    // Exponential backoff: min(1000 * 2^attempt, 30000) + jitter
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempt), 30000);
    const jitter = Math.random() * 500;
    this.rxStomp.stompClient.reconnectDelay = Math.floor(delay + jitter);
  }

  private handleIncoming<T>(rawBody: string, subject: Subject<RealtimeEnvelope<T>>): void {
    try {
      const envelope: RealtimeEnvelope<T> = JSON.parse(rawBody);
      if (!envelope || !envelope.eventId) {
        return;
      }

      // Deduplicate by eventId
      if (this.seenEventIds.has(envelope.eventId)) {
        return;
      }

      this.seenEventIds.add(envelope.eventId);
      this.eventIdQueue.push(envelope.eventId);
      if (this.eventIdQueue.length > RealtimeService.MAX_EVENT_CACHE) {
        const oldest = this.eventIdQueue.shift();
        if (oldest) {
          this.seenEventIds.delete(oldest);
        }
      }

      subject.next(envelope);
    } catch {
      // Ignore malformed payloads safely
    }
  }
  private isTokenExpired(token: string): boolean {
    try {
      const payloadPart = token.split('.')[1];

      if (!payloadPart) {
        return true;
      }

      // JWT payloads use Base64URL encoding.
      const base64 = payloadPart
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const padded = base64.padEnd(
        Math.ceil(base64.length / 4) * 4,
        '='
      );

      const payload = JSON.parse(atob(padded)) as {
        exp?: number;
      };

      // Refresh 30 seconds before expiration.
      return typeof payload.exp !== 'number' ||
        payload.exp * 1000 <= Date.now() + 30_000;

    } catch {
      return true;
    }
  }
  ngOnDestroy(): void {
    this.disconnect();
  }
}
