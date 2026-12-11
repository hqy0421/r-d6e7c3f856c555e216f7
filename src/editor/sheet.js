import {displayFlag, displayStatus} from '../model/schema.js';
import {button, element, empty, field, text} from '../ui/dom.js';
import {
  measurementFields, noteFields, originalFields, reviewStatus, unitList
} from './controls.js';

export function proofCard(entry, original, group, settings, callbacks) {
  const title = element('h3', {id: 'entry-title-' + entry.id}, entry.label);
  const label = element('p', {class: 'source-reading'},
    '源稿 ', element('strong', {}, original.value + ' ' + original.unit),
    ' · ±' + original.uncertainty
  );
  const badge = element('span', {
    class: 'badge badge-' + entry.disposition,
    dataset: {dispositionBadge: entry.id}
  }, displayStatus(entry.disposition));
  const main = element('div', {class: 'card-main'},
    element('div', {class: 'card-heading'},
      element('span', {class: 'entry-number'}, entry.id),
      title,
      badge
    ),
    label,
    measurementFields(entry, group, callbacks),
    element('div', {class: 'record-status'},
      reviewStatus(entry, callbacks),
      button('记定位', () => callbacks.locateCurrent(entry.id), {
        class: 'quiet',
        'aria-label': '记定位 ' + entry.id
      })
    ),
    element('div', {class: 'proof-details'},
      element('p', {class: 'reference-text'}, entry.description),
      element('p', {class: 'flag-label'}, '当前疑点类别：' + displayFlag(entry.flag)),
      noteFields(entry, callbacks)
    )
  );
  return element('article', {
    class: 'proof-card',
    'aria-labelledby': title.id,
    dataset: {proofCard: entry.id, disposition: entry.disposition}
  }, main, settings.reference ? originalFields(original, callbacks) : null);
}

function jumpForm(callbacks) {
  const input = element('input', {
    class: 'jump-index',
    type: 'search',
    inputmode: 'search',
    placeholder: '如 S17',
    'aria-label': '条目编号或序号'
  });
  const submit = element('button', {type: 'submit'}, '跳到条目');
  const form = element('form', {
    'aria-label': '条目直达',
    class: 'jump-form',
    onsubmit: event => {
      event.preventDefault();
      callbacks.jump(input.value);
    }
  }, field('编号', input), submit);
  return form;
}

export function createSheet(callbacks) {
  const heading = element('h2', {id: 'sheet-title'});
  const caption = element('p', {class: 'sheet-method'});
  const tally = element('span', {class: 'small-chip', dataset: {visibleCount: ''}});
  const tools = [
    ['reference', '并看原文', '退出原文对照', callbacks.toggleReference],
    ['details', '收起校勘细节', '展开校勘细节', callbacks.toggleDetails]
  ].map(([key, off, on, action]) => ({
    key, off, on,
    button: button(off, action, {class: 'quiet', 'aria-pressed': 'false'})
  }));
  const sticky = element('header', {class: 'sheet-sticky', dataset: {sticky: ''}},
    element('div', {class: 'sheet-heading'},
      element('div', {}, heading, caption),
      tally
    ),
    element('div', {class: 'sheet-utilities'}, jumpForm(callbacks),
      element('div', {class: 'sheet-toggle'}, tools.map(tool => tool.button))
    )
  );
  const grid = element('div', {class: 'proof-grid', dataset: {proofGrid: ''}});
  const units = element('div', {hidden: true});
  const scroller = element('section', {
    class: 'sheet',
    'aria-labelledby': 'sheet-title',
    dataset: {proofScroll: ''}
  }, sticky, units, grid);

  function applyAppearance(session) {
    scroller.dataset.layout = session.layout;
    scroller.dataset.fieldMode = session.fieldMode;
    scroller.dataset.collapsed = String(session.collapsed);
    for (const tool of tools) {
      const pressed = tool.key === 'reference' ? session.reference : session.collapsed;
      text(tool.button, pressed ? tool.on : tool.off);
      tool.button.setAttribute('aria-pressed', String(pressed));
    }
  }

  function render(session, {keepScroll = false} = {}) {
    const {group, viewEntries} = session;
    applyAppearance(session);
    text(heading, group.label + '校样');
    text(caption, group.method);
    text(tally, viewEntries.length + ' / ' + group.entries.length + ' 条');
    units.replaceChildren(unitList(group));
    const cards = viewEntries.map(entry =>
      proofCard(session.working(entry), session.original(entry), group, session, callbacks)
    );
    grid.replaceChildren(...(cards.length ? cards : [empty('当前视图没有校样条目。')]));
    if (!keepScroll) scroller.scrollTop = 0;
  }

  function updateStatus(entry) {
    const card = [...grid.querySelectorAll('[data-proof-card]')]
      .find(node => node.dataset.proofCard === entry.id);
    const badge = card?.querySelector('[data-disposition-badge]');
    if (!badge) return;
    badge.className = 'badge badge-' + entry.disposition;
    card.dataset.disposition = entry.disposition;
    text(badge, displayStatus(entry.disposition));
  }

  return {
    element: scroller,
    grid,
    sticky,
    render,
    applyAppearance,
    updateStatus
  };
}
