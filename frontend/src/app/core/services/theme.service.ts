import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly storageKey = 'devpulse_theme';
  readonly isDarkMode = signal<boolean>(false);

  constructor() {
    this.initTheme();
  }

  private initTheme(): void {
    let dark = false;
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        dark = stored === 'dark';
      } else if (typeof window.matchMedia === 'function') {
        dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
    }
    this.setTheme(dark ? 'dark' : 'light');
  }

  toggleTheme(): void {
    this.setTheme(this.isDarkMode() ? 'light' : 'dark');
  }

  setTheme(theme: Theme): void {
    const isDark = theme === 'dark';
    this.isDarkMode.set(isDark);
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(this.storageKey, theme);
    }
  }
}
