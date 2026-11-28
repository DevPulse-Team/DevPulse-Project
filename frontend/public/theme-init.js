// Applies the stored theme before first paint to avoid a light/dark flash. Same-origin file (CSP: script-src 'self').
try {
  if (localStorage.getItem('devpulse-theme') === 'DARK') {
    document.documentElement.classList.add('dark');
  }
} catch (e) {
  // Storage unavailable (privacy mode): default LIGHT theme.
}
