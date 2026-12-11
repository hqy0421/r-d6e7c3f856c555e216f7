import {byteLabel, element, table, timeLabel} from '../ui/dom.js';

function summarizeRecords(records) {
  let annotations = 0;
  let questions = 0;
  let changes = 0;
  for (const record of records) {
    if (record.disposition === 'question') questions++;
    const note = record.fields.find(field => field.name === 'note');
    if (note?.proposed.trim()) annotations++;
    if (record.fields.some(field => field.original !== field.proposed)) changes++;
  }
  return {annotations, questions, changes};
}

function describePagination(records, pages) {
  const distributed = pages.flatMap(page => page.ids);
  const equalLength = records.length === distributed.length;
  const consistent = equalLength && records.every((record, index) => record.id === distributed[index]);
  return consistent ? '页次顺序与交接条目一致' : '交接条目与页次顺序不一致';
}

function resourceReview(receipt) {
  if (!receipt) return element('p', {class: 'muted'}, '交接包未附本次实验资源收据。');
  const rows = receipt.entries.map(entry => [
    entry.path,
    timeLabel(entry.startedMs),
    byteLabel(entry.bytes),
    entry.delivery
  ]);
  const caption = receipt.entries.length + ' 项，解码 ' + byteLabel(receipt.decodedBytes) +
    '，传输 ' + byteLabel(receipt.transferredBytes);
  const scope = '采于 ' + receipt.groupId + ' · ' +
    new Intl.DateTimeFormat('zh-CN', {timeStyle: 'medium'}).format(new Date(receipt.gatheredAt));
  const unknown = receipt.unmeasurableCount
    ? element('p', {}, receipt.unmeasurableCount + ' 项缺少内容体积') : null;
  return element('details', {class: 'handoff-resources'},
    element('summary', {}, '实验资源收据'),
    element('p', {}, caption),
    element('p', {class: 'muted'}, scope),
    unknown,
    rows.length && table(['路径', '开始', '内容体积', '交付状态'], rows)
  );
}

export function reviewHandoff(records, pages, receipt) {
  const stats = summarizeRecords(records);
  return element('div', {},
    element('ul', {class: 'handoff-check-list'},
      element('li', {}, records.length + ' 条待交接，含 ' + stats.questions + ' 条疑点'),
      element('li', {}, stats.changes + ' 条拟改与原值不同，' + stats.annotations + ' 条附校注'),
      element('li', {}, describePagination(records, pages))
    ),
    resourceReview(receipt)
  );
}
