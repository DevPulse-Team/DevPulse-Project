import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { AlertService } from './alert.service';
import { IncidentService } from './incident.service';
import { NotificationService } from './notification.service';
import { RealtimeService } from './realtime.service';

/** Live counts for the navigation badges, reloaded from REST on every relevant realtime event or resync. */
@Injectable({ providedIn: 'root' })
export class NavCountsService {
  private readonly alertService = inject(AlertService);
  private readonly incidentService = inject(IncidentService);
  private readonly notificationService = inject(NotificationService);
  private readonly realtime = inject(RealtimeService);

  readonly activeAlerts = signal(0);
  readonly openIncidents = signal(0);
  readonly unreadNotifications = this.notificationService.unreadCount;

  /** Starts tracking for the lifetime of the given (layout) scope. */
  track(destroyRef: DestroyRef): void {
    this.reload();
    merge(this.realtime.alerts$, this.realtime.incidents$, this.realtime.notifications$, this.realtime.resync$)
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.reload());
  }

  reload(): void {
    this.alertService.listAlerts({ status: ['OPEN', 'ACKNOWLEDGED'], size: 1 })
      .subscribe({ next: page => this.activeAlerts.set(page.totalElements), error: () => undefined });
    this.incidentService.listIncidents({ status: ['OPEN', 'ACKNOWLEDGED'], size: 1 })
      .subscribe({ next: page => this.openIncidents.set(page.totalElements), error: () => undefined });
    this.notificationService.refreshUnreadCount();
  }
}
