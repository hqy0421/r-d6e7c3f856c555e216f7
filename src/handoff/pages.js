import {displayStatus} from '../model/schema.js';
import {element, empty, table} from '../ui/dom.js';

const ROWS_PER_PAGE = 6;

export function dividePages(rows, layout) {
  const pages = [];
  for (let offset = 0; offset < rows.length; offset += ROWS_PER_PAGE) {
    const page = rows.slice(offset, offset + ROWS_PER_PAGE);
    pages.push({
      page: pages.length + 1,
      start: page[0].id,
      end: page.at(-1).id,
      ids: page.map(row => row.id),
      layout
    });
  }
  return pages;
}

export function pagesView(pages) {
  if (!pages.length) return empty('交接范围内无条目。');
  const list = element('ol', {class: 'page-index'});
  for (const page of pages) {
    list.append(element('li', {},
      element('strong', {}, '第 ' + page.page + ' 页'),
      element('span', {}, page.start + ' — ' + page.end),
      element('small', {class: 'muted'}, '（' + page.ids.length + ' 条）')
    ));
  }
  return list;
}

export function previewTable(records) {
  if (!records.length) return empty('交接范围内无条目。');
  const rows = records.slice(0, 12).map(record => {
    const value = record.fields.find(field => field.name === 'value');
    const unit = record.fields.find(field => field.name === 'unit');
    const note = record.fields.find(field => field.name === 'note');
    const reading = [value?.proposed, unit?.proposed].filter(Boolean).join(' ');
    return [
      record.id,
      record.label,
      displayStatus(record.disposition),
      reading || '—',
      note?.proposed || '—'
    ];
  });
  const caption = records.length > rows.length ? '预览前 ' + rows.length + ' 条' : '交接条目';
  return table(['编号', '采样位置', '状态', '工作值', '校注摘要'], rows, caption);
}

export function formatPlacement(placement) {
  if (!placement) return '尚未签注定位';
  return placement.entryId + ' · ' + (placement.visible ? '可见' : '视口外') +
    ' · 滚动 ' + placement.scrollTop + ' px';
}
