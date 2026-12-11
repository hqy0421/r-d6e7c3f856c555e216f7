import {formatResume} from '../model/queries.js';
import {button, downloadJSON, element, field, select, text} from '../ui/dom.js';
import {applyPacket, createPacket, listRows, readPacket, startOfGroup} from './packet.js';
import {dividePages, formatPlacement, pagesView, previewTable} from './pages.js';
import {reviewHandoff} from './review.js';

const SCOPES = [
  ['all', '交接整组'],
  ['question', '仅交疑点']
];

export function createHandoff({session, onImport, notice, activity, getBudget}) {
  const heading = element('h2', {id: 'handoff-title'}, '交接预览');
  const details = element('p', {class: 'muted', id: 'handoff-details'});
  const info = element('p', {class: 'handoff-placement'});
  const summary = element('div', {class: 'handoff-summary', id: 'handoff-summary'});
  const pages = element('div', {id: 'handoff-pages'});
  const rows = element('div', {id: 'handoff-records'});
  const checks = element('div', {id: 'handoff-checks'});
  let scope = 'all';
  let opener = null;

  function paint() {
    const selected = listRows(session, scope);
    const index = dividePages(selected, session.layout);
    text(details, session.sample.edition + ' / ' + session.group.label);
    text(info, formatPlacement(session.placement));
    summary.replaceChildren(
      element('strong', {}, String(selected.length) + ' 条 · ' + index.length + ' 页'),
      element('span', {}, '续审：' + formatResume(session.sample, startOfGroup(session)))
    );
    pages.replaceChildren(pagesView(index));
    rows.replaceChildren(previewTable(selected));
    checks.replaceChildren(reviewHandoff(selected, index, session.resourceReceipt));
  }

  function choose(next) {
    scope = next;
    paint();
  }

  function exportCurrent() {
    const packet = createPacket(session, {
      scope: 'all',
      evaluation: getBudget(),
      pages: dividePages(listRows(session, 'all'), session.layout)
    });
    downloadJSON('proof-' + session.groupId + '.json', packet);
    notice.tell('校样包已下载');
    activity.add('导出 ' + session.group.label + ' · ' + packet.records.length + ' 条');
  }

  function close() {
    dialog.close();
    if (opener?.isConnected) opener.focus();
  }

  const scopeSelect = select('交接范围', SCOPES, scope, choose);
  const closeButton = button('关闭预览', close, {class: 'quiet'});
  const download = button('下载交接', exportCurrent, {class: 'primary'});
  const dialog = element('dialog', {
    class: 'handoff-dialog',
    'aria-labelledby': 'handoff-title',
    'aria-describedby': 'handoff-details',
    onkeydown: event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    }
  },
  element('div', {class: 'handoff-top'}, heading, closeButton),
  details,
  field('交接范围', scopeSelect),
  summary,
  info,
  element('div', {class: 'handoff-scroll'},
    element('section', {}, element('h3', {}, '校样页次'), pages),
    element('section', {}, element('h3', {}, '待交接校样'), rows),
    element('section', {class: 'handoff-review'}, element('h3', {}, '交接复核'), checks)
  ),
  element('footer', {class: 'handoff-footer'}, download));

  function open() {
    opener = document.activeElement;
    paint();
    if (!dialog.open) dialog.show();
    scopeSelect.focus();
  }

  async function importFile(file) {
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('交接包超过 2 MB');
      const parsed = readPacket(JSON.parse(await file.text()), session.sample);
      const resume = applyPacket(session, parsed);
      onImport(resume);
      notice.tell('已打开 ' + parsed.group.label + ' 交接校样');
      activity.add('读入交接 ' + parsed.group.label + ' · ' + parsed.records.length + ' 条');
    } catch (error) {
      notice.tell('无法打开交接：' + error.message);
    }
  }

  const file = element('input', {
    type: 'file',
    class: 'visually-hidden',
    accept: '.json,application/json',
    'aria-label': '交接文件',
    tabindex: '-1',
    onchange: event => {
      const input = event.currentTarget;
      void importFile(input.files[0]);
      input.value = '';
    }
  });
  const actions = element('div', {class: 'handoff-actions'},
    button('交接预览', open, {class: 'primary'}),
    button('打开交接包', () => file.click(), {class: 'quiet'}),
    file
  );

  return {
    dialog,
    actions,
    refresh() {
      if (dialog.open) paint();
    }
  };
}
