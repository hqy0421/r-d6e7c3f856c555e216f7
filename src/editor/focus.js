function isEditorControl(node) {
  return node instanceof HTMLElement && !!node.dataset.editorField;
}

export function describeFocus(node = document.activeElement) {
  if (!(node instanceof HTMLElement) || node === document.body) return null;
  const {entryId, editorField, referenceField} = node.dataset;
  return {
    entryId: entryId ?? null,
    field: editorField ?? referenceField ?? null,
    source: referenceField ? 'reference' : editorField ? 'working' : 'chrome',
    caption: node.getAttribute('aria-label') || node.textContent.trim().slice(0, 100) || node.tagName
  };
}

export function fieldTarget(grid, entryId, fieldName = 'value') {
  const candidates = grid.querySelectorAll('[data-editor-field]');
  for (const control of candidates) {
    if (control.dataset.entryId === entryId && control.dataset.editorField === fieldName) {
      return control;
    }
  }
  return null;
}

export function focusEntry(grid, entryId, fieldName = 'value') {
  const target = fieldTarget(grid, entryId, fieldName);
  if (!target) return false;
  target.focus({preventScroll: true});
  target.scrollIntoView({block: 'start', inline: 'nearest'});
  return document.activeElement === target;
}

export function sequenceFocus(grid, entries, active, offset) {
  if (!entries.length) return null;
  const current = describeFocus(active);
  const before = entries.findIndex(entry => entry.id === current?.entryId);
  const after = Math.max(0, Math.min(entries.length - 1, before + offset));
  const next = entries[after];
  const control = current?.source === 'working' && current.field !== 'note'
    ? current.field
    : 'value';
  focusEntry(grid, next.id, control);
  return next;
}

function overlaps(rect, boundary) {
  return rect.bottom > boundary.top && rect.top < boundary.bottom &&
    rect.right > boundary.left && rect.left < boundary.right;
}

function box(rect) {
  return {
    left: Math.round(rect.left),
    top: Math.round(rect.top),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  };
}

export function observePlacement(scroller, grid, entryId) {
  const focused = document.activeElement;
  const target = isEditorControl(focused) && focused.dataset.entryId === entryId
    ? focused
    : fieldTarget(grid, entryId);
  if (!target) return null;
  const rect = target.getBoundingClientRect();
  const boundary = scroller.getBoundingClientRect();
  return {
    entryId,
    focus: describeFocus(target),
    box: box(rect),
    scrollTop: Math.round(scroller.scrollTop),
    visible: overlaps(rect, boundary),
    capturedAt: new Date().toISOString()
  };
}

export function installEditorKeys(scroller, callbacks) {
  const onKey = event => {
    const source = event.target;
    if (!isEditorControl(source)) return;
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        callbacks.moveGroup(event.key === 'ArrowDown' ? 1 : -1);
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        callbacks.moveEntry(event.key === 'ArrowRight' ? 1 : -1);
      }
    }
    if (event.key === 'Enter' && event.ctrlKey && source.dataset.editorField === 'note') {
      event.preventDefault();
      callbacks.finishNote(source.dataset.entryId);
    }
  };
  scroller.addEventListener('keydown', onKey);
  return () => scroller.removeEventListener('keydown', onKey);
}
