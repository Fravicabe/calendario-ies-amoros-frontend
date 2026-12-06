import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Comprueba WCAG 2.1 A y AA con axe-core. El contraste se comprueba aparte (jsdom no pinta
 * estilos): tests/unit/contrast.test.ts y, en navegador real, los E2E con Playwright.
 */
export async function expectNoA11yViolations(container: Element): Promise<void> {
  const results = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${String(v.nodes.length)})`)).toEqual(
    [],
  );
}
