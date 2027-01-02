// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the game has found out about the device it runs on, kept for as long as the program runs. It is
// measured by whoever draws, never guessed from a name. It stands in a file of its own because the title,
// the map and the scene, which are loaded at different times, all go by it.

export const DEVICE = {
  /**
   * Whether the map is drawn without a graphics chip worth the name, so that the browser works out every
   * point itself. The land tries it out on a small patch before it paints its first whole screen
   * (src/render/land/pace.ts). The map then gets one point for each of the page's own, however fine the
   * screen is, and the edges of bodies are not smoothed.
   */
  slow: false,
};
