// jsdom no implementa matchMedia: imitación de prefers-color-scheme que los tests controlan.
type Listener = (event: MediaQueryListEvent) => void;

let prefersDark = false;
const listeners = new Set<Listener>();
const DARK_QUERY = '(prefers-color-scheme: dark)';

function mediaQueryList(query: string): MediaQueryList {
  const isDarkQuery = query === DARK_QUERY;
  return {
    media: query,
    get matches() {
      return isDarkQuery && prefersDark;
    },
    onchange: null,
    addEventListener: (_type: string, listener: Listener) => {
      if (isDarkQuery) listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: Listener) => {
      listeners.delete(listener);
    },
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;
}

export function installMatchMedia(): void {
  window.matchMedia = mediaQueryList;
}

/** Cambia la preferencia del dispositivo y avisa a quien escucha, como haría el navegador. */
export function setDevicePrefersDark(dark: boolean): void {
  prefersDark = dark;
  const event = { matches: dark, media: DARK_QUERY } as MediaQueryListEvent;
  listeners.forEach((listener) => {
    listener(event);
  });
}

export function resetMatchMedia(): void {
  prefersDark = false;
  listeners.clear();
}

export function listenerCount(): number {
  return listeners.size;
}
