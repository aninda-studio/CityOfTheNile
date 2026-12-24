// SPDX-License-Identifier: GPL-3.0-or-later
//
// English text for the designer's rule changes of 24 December 2026 (see
// docs/design/notes/designer-rulings.md, "Rule changes for the core"): the warning before homes fall
// back, the sentence for a mission lost through a goal, and the new lines on building cards.

export const TEXT: Readonly<Record<string, string>> = {
  // ---- alerts ({need} is the name of a need, such as "Water within reach")
  'alert.decline':
    'Homes going without something they need: {n}. They will soon fall back or lose people. Most lack: {need}.',

  // ---- the log, and the end screen's reason for a loss
  'log.lost.goal': 'A goal can no longer be reached. The mission is lost.',

  // ---- building cards: homes
  'line.adviceSitesFirst':
    'Ready to improve, but building sites are served first. They are waiting for the same materials.',

  // ---- building cards: great works
  'line.adviceWorkWaits':
    'Waiting for {good}: none is in store. Nobody is called up and no bread and beer is used until some arrives.',
};
