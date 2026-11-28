import { Injectable, inject, signal } from '@angular/core';
import { switchMap } from 'rxjs';
import { SettingsService } from './settings.service';

export type Theme = 'light' | 'dark';

/**
 * Owns the light/dark theme. `public/theme-init.js` applies the stored hint before first paint;
 * this service keeps the <html class="dark"> flag, the local hint and the user's saved setting in sync.
 */
@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  static readonly STORAGE_KEY = 'devpulse-theme';
  private readonly settingsService = inject(SettingsService);
  readonly isDarkMode = signal<boolean>(false);

  constructor() {
    this.setTheme(this.readHint() === 'DARK' ? 'dark' : 'light');
  }

  /** Navbar toggle: applies immediately, then persists to the user's general settings. */
  toggleTheme(): void {
    const next: Theme = this.isDarkMode() ? 'light' : 'dark';
    this.setTheme(next);
    this.settingsService.getUserSettings().pipe(
      switchMap(settings => this.settingsService.updateGeneral({
        theme: next === 'dark' ? 'DARK' : 'LIGHT',
        timezone: settings.general.timezone
      }))
    ).subscribe({ error: () => undefined });
  }

  /** Applies the theme saved on the server (called once the session is known). */
  applyServerTheme(theme: 'LIGHT' | 'DARK'): void {
    this.setTheme(theme === 'DARK' ? 'dark' : 'light');
  }

  setTheme(theme: Theme): void {
    const isDark = theme === 'dark';
    this.isDarkMode.set(isDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
    }
    try {
      localStorage.setItem(ThemeService.STORAGE_KEY, isDark ? 'DARK' : 'LIGHT');
    } catch {
      // Storage unavailable: the theme still applies for this session.
    }
  }

  private readHint(): string | null {
    try {
      return localStorage.getItem(ThemeService.STORAGE_KEY);
    } catch {
      return null;
    }
  }
}
