import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

export function mockViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: width,
  });

  const listeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

  const matchMediaMock = vi.fn().mockImplementation((query: string) => {
    const minMatch = query.match(/\(min-width:\s*(\d+(?:\.\d+)?)px\)/);
    const maxMatch = query.match(/\(max-width:\s*(\d+(?:\.\d+)?)px\)/);
    let matches = false;
    if (minMatch) {
      matches = window.innerWidth >= Number(minMatch[1]);
    } else if (maxMatch) {
      matches = window.innerWidth <= Number(maxMatch[1]);
    }

    if (!listeners.has(query)) {
      listeners.set(query, new Set());
    }

    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: (_event: string, cb: (event: MediaQueryListEvent) => void) => {
        listeners.get(query)?.add(cb);
      },
      removeEventListener: (_event: string, cb: (event: MediaQueryListEvent) => void) => {
        listeners.get(query)?.delete(cb);
      },
      addListener: (cb: (event: MediaQueryListEvent) => void) => {
        listeners.get(query)?.add(cb);
      },
      removeListener: (cb: (event: MediaQueryListEvent) => void) => {
        listeners.get(query)?.delete(cb);
      },
      dispatchEvent: () => true,
    };
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: matchMediaMock,
  });

  return {
    resizeTo(newWidth: number) {
      Object.defineProperty(window, "innerWidth", {
        writable: true,
        configurable: true,
        value: newWidth,
      });
      for (const [query, cbs] of listeners.entries()) {
        const minMatch = query.match(/\(min-width:\s*(\d+(?:\.\d+)?)px\)/);
        const maxMatch = query.match(/\(max-width:\s*(\d+(?:\.\d+)?)px\)/);
        let matches = false;
        if (minMatch) {
          matches = newWidth >= Number(minMatch[1]);
        } else if (maxMatch) {
          matches = newWidth <= Number(maxMatch[1]);
        }
        const event = { matches, media: query } as MediaQueryListEvent;
        cbs.forEach((cb) => cb(event));
      }
      window.dispatchEvent(new Event("resize"));
    },
  };
}

if (typeof window !== "undefined" && !window.matchMedia) {
  mockViewportWidth(1280);
}
