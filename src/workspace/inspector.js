import {formatResume} from '../model/queries.js';
import {displayFlag} from '../model/schema.js';
import {findIssues, tally} from '../model/session.js';
import {formatPlacement} from '../handoff/pages.js';
import {button, element, empty, metric, panelTitle, text} from '../ui/dom.js';
import {createActivity, createMessageCard} from '../ui/notice.js';

function groupProgress(session, node, control) {
  const counts = tally(session, session.group.entries);
  const reviewed = counts.total - counts.pending;
  node.replaceChildren(
    element('p', {class: 'progress-caption', dataset: {groupProgress: ''}},
      reviewed + ' / ' + counts.total + ' 条已处理'
    ),
    element('progress', {
      value: reviewed,
      max: counts.total || 1,
      'aria-label': '整组处理进度'
    }),
    element('dl', {class: 'metrics compact-metrics'},
      metric(counts.pending, '待定'),
      metric(counts.verified, '确认'),
      metric(counts.question, '疑点')
    )
  );
  control.disabled = counts.total === 0 || counts.pending > 0;
}

function issueList(issues, action) {
  if (!issues.length) return empty('没有标为疑点的条目。');
  return element('ul', {class: 'issue-list'}, issues.map(({group, entry}) => {
    const title = entry.id + ' · ' + entry.label;
    const control = button('', () => action(group.id, entry.id), {
      class: 'issue-button',
      'aria-label': '回查疑点 ' + entry.id
    });
    control.append(
      element('strong', {}, title),
      element('small', {}, displayFlag(entry.flag) + ' / ' + group.label)
    );
    return element('li', {}, control);
  }));
}

export function createInspector(session, callbacks) {
  const progress = element('div');
  const issues = element('div', {id: 'review-issues'});
  const detailsId = 'inspector-title';
  const placement = createMessageCard('定位签注');
  const checkpoint = createMessageCard('当前审读位置');
  const activity = createActivity();
  const approve = button('确认整组', callbacks.approve, {class: 'quiet'});
  let all = false;
  const switchIssues = button('查看跨组疑点', () => {
    all = !all;
    text(switchIssues, all ? '只看本组疑点' : '查看跨组疑点');
    switchIssues.setAttribute('aria-pressed', String(all));
    update();
  }, {class: 'quiet', 'aria-pressed': 'false'});

  const inspector = element('aside', {class: 'inspector', 'aria-labelledby': detailsId},
    panelTitle('复核台', detailsId),
    element('section', {class: 'inspector-section'},
      element('h3', {}, '整组核对'),
      progress,
      approve
    ),
    element('section', {class: 'inspector-section'},
      element('h3', {}, '疑点队列'),
      switchIssues,
      issues
    ),
    element('div', {class: 'message-stack'}, checkpoint.element, placement.element),
    activity.element
  );

  function update() {
    groupProgress(session, progress, approve);
    issues.replaceChildren(issueList(findIssues(session, all ? 'all' : 'current'), callbacks.issue));
    placement.show(formatPlacement(session.placement),
      session.placement ? session.placement.focus.caption : '');
  }

  function focusDetail(data) {
    if (data?.source !== 'working') return;
    checkpoint.show(formatResume(session.sample, {groupId: session.groupId, entryId: data.entryId}),
      data.caption);
  }

  function groupDetail() {
    checkpoint.show(session.group.label, '开始从校样条目审读');
  }

  return {element: inspector, update, activity, focusDetail, groupDetail};
}
