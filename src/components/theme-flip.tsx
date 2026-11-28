'use client';


type Mode = 'light' | 'dark';

function effectiveTheme(): Mode {
  const explicit = document.documentElement.getAttribute('data-theme');
  if (explicit === 'light' || explicit === 'dark') return explicit;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * One tap flips light/dark, the way Telegram's header button does. The icon is
 * chosen by CSS from the rendered theme, so there is nothing to hydrate wrong;
 * the choice is written through the server action so the next page load is
 * already correct in its first byte.
 */
export function ThemeFlip() {

  const flip = () => {
    const next: Mode = effectiveTheme() === 'dark' ? 'light' : 'dark';

    // Paint and persist without touching the server. The cookie is not
    // httpOnly — it has to be readable by the first paint — so the browser can
    // write it. Going through a server action made a cosmetic toggle wait for a
    // full round trip and an RSC re-render of the page.
    document.documentElement.setAttribute('data-theme', next);
    document.cookie = `lnf-theme=${next}; path=/; max-age=31536000; samesite=lax${
      location.protocol === 'https:' ? '; secure' : ''
    }`;
  };

  return (
    <button
      type="button"
      className="theme-flip"
      onClick={flip}
      aria-label="Switch between light and dark theme"
      title="Light / dark"
    >
      <svg className="flip-icon flip-icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg className="flip-icon flip-icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z" />
      </svg>
    </button>
  );
}
