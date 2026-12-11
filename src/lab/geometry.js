import {describeFocus, fieldTarget} from '../editor/focus.js';

function rounded(value) {
  return Math.round(value * 10) / 10;
}

export function rectangle(node) {
  if (!node) return null;
  const rect = node.getBoundingClientRect();
  return {
    top: rounded(rect.top),
    left: rounded(rect.left),
    right: rounded(rect.right),
    bottom: rounded(rect.bottom),
    width: rounded(rect.width),
    height: rounded(rect.height)
  };
}

export function snapshotLayout(sheet) {
  const {element: scroller, grid, sticky} = sheet;
  const controls = [...grid.querySelectorAll('input, select, textarea, button')];
  const cards = [...grid.querySelectorAll('[data-proof-card]')];
  const visible = controls.filter(control => control.getClientRects().length);
  const measured = visible.map(rectangle);
  const view = rectangle(scroller);
  const header = rectangle(sticky);
  const onScreen = measured.filter(rect => rect.bottom > header.bottom && rect.top < view.bottom &&
    rect.left < view.right && rect.right > view.left && rect.height > 0 && rect.width > 0);
  return {
    layout: scroller.dataset.layout,
    fieldMode: scroller.dataset.fieldMode,
    collapsed: scroller.dataset.collapsed === 'true',
    cards: cards.length,
    controls: controls.length,
    positioned: visible.length,
    onScreen: onScreen.length,
    scroller: view,
    sticky: header,
    scrollTop: rounded(scroller.scrollTop),
    firstCard: rectangle(cards[0]),
    focus: describeFocus()
  };
}

export function inspectNeighbors(entries, focus, grid) {
  if (!entries.length) return null;
  const selected = entries.findIndex(entry => entry.id === focus?.entryId);
  const index = Math.max(selected, 0);
  const anchor = entries[index];
  const next = entries[index + 1];
  const previous = entries[index - 1];
  const field = focus?.source === 'working' ? focus.field : 'value';
  const origin = rectangle(fieldTarget(grid, anchor.id, field));
  function toNeighbor(entry) {
    if (!entry) return null;
    const bounds = rectangle(fieldTarget(grid, entry.id, field));
    return {
      entryId: entry.id,
      bounds,
      horizontal: origin && bounds ? rounded(bounds.left - origin.left) : null,
      vertical: origin && bounds ? rounded(bounds.top - origin.top) : null
    };
  }

  return {
    anchor: anchor.id,
    field,
    origin,
    previous: toNeighbor(previous),
    next: toNeighbor(next)
  };
}

export function correctPanelDescription(layout) {
  if (!layout) return '尚未记录视图';
  return layout.layout === 'compact' ? '紧凑版' : '舒展版';
}
