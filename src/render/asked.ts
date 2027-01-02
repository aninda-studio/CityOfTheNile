// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the page's address may ask of the picture, so that scripts and tests can photograph the game at a fixed
// quality on a machine without a graphics chip. Heard only while developing or together with `?hooks=1`.
export function asked(name: string): string | null {
  if (typeof window === 'undefined') return null;
  const query = new URLSearchParams(window.location.search);
  return import.meta.env.DEV || query.get('hooks') === '1' ? query.get(name) : null;
}
