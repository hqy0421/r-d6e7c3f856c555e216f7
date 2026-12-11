import {describeFocus, focusEntry} from '../editor/focus.js';
import {button, element, field, text} from '../ui/dom.js';
import {createFrameClock, navigationDuration, observedTasks, resourceSnapshot} from './clock.js';
import {inspectNeighbors, snapshotLayout} from './geometry.js';
import {DEFAULT_BUDGET, describeBudget, evaluateBudget, normalizeBudget} from './budget.js';
import {createLabReport} from './report.js';
import {captureResourceReceipt} from './receipt.js';

export function createLab({session, sheet, switchGroup, notice, activity}) {
  const tasks = observedTasks();
  const clock = createFrameClock(tasks);
  const report = createLabReport();
  let lastSamples = [];
  let running = false;
  let budget = null;
  let lastProofFocus = null;

  sheet.grid.addEventListener('focusin', event => {
    const focus = describeFocus(event.target);
    if (focus?.source === 'working') lastProofFocus = focus;
  });

  function reading() {
    return {
      groupId: session.groupId,
      groupLabel: session.group.label,
      layout: snapshotLayout(sheet)
    };
  }

  async function measure(ids) {
    if (running) return;
    running = true;
    runNext.disabled = true;
    series.disabled = true;
    report.pending();
    try {
      const currentRuns = ids.map(id => {
        const title = session.sample.groups.find(group => group.id === id).label;
        return clock.measure({id, title}, () => switchGroup(id, {silent: true}), reading);
      });
      lastSamples = await Promise.all(currentRuns);
      report.samples(lastSamples, tasks.supported);
      report.layout(snapshotLayout(sheet));
      activity.add('完成 ' + lastSamples.length + ' 次切组记录');
      notice.tell('切组记录已更新');
    } finally {
      running = false;
      runNext.disabled = false;
      series.disabled = false;
    }
  }

  function measureNext() {
    return measure([session.groupAfter(1).id]);
  }

  function measureSeries() {
    const ids = [1, 2, 3].map(offset => session.groupAfter(offset).id);
    return measure(ids);
  }

  function recordLayout() {
    const layout = snapshotLayout(sheet);
    report.layout(layout);
    notice.tell('已测当前版面：' + layout.controls + ' 个控件');
    activity.add('记录了 ' + session.group.label + ' 的版面和控件');
  }

  function recordNeighbors() {
    const result = inspectNeighbors(session.viewEntries, lastProofFocus, sheet.grid);
    report.neighbors(result);
    if (result) notice.tell('已核对 ' + result.anchor + ' 的邻格');
  }

  function walk() {
    const entries = session.viewEntries.slice(0, 6);
    let landed = null;
    const started = performance.now();
    for (const entry of entries) {
      if (focusEntry(sheet.grid, entry.id)) landed = describeFocus();
    }
    const duration = performance.now() - started;
    session.lastTrail = landed ? [{...landed, duration}] : [];
    report.walk(entries.length, landed, duration);
    if (landed) notice.tell('试走结束，最后停在 ' + landed.entryId);
    activity.add('试走焦点 ' + entries.length + ' 处');
  }

  function checkBudget() {
    const limit = normalizeBudget(budgetInput.value);
    budgetInput.value = String(limit);
    budget = evaluateBudget(lastSamples, limit);
    text(budgetStatus, describeBudget(budget));
    activity.add('切组预算核定：' + describeBudget(budget));
    notice.tell(describeBudget(budget));
  }

  const runNext = button('录下一组', measureNext, {class: 'quiet'});
  const series = button('连测三组', measureSeries, {class: 'primary'});
  const budgetInput = element('input', {
    type: 'number',
    min: 8,
    max: 10000,
    step: 'any',
    value: DEFAULT_BUDGET,
    'aria-label': '切组预算毫秒'
  });
  const budgetStatus = element('p', {class: 'budget-state', id: 'budget-state'}, '尚未核定');
  const node = element('div', {class: 'lab-content'},
    element('div', {class: 'lab-commands'},
      runNext,
      series,
      button('记录版面', recordLayout, {class: 'quiet'}),
      button('核对邻格', recordNeighbors, {class: 'quiet'}),
      button('试走六处焦点', walk, {class: 'quiet'})
    ),
    element('div', {class: 'budget-form'},
      field('预算 / ms', budgetInput),
      button('核定切组预算', checkBudget, {class: 'quiet'}),
      budgetStatus
    ),
    report.element
  );

  return {
    element: node,
    get budget() {
      return budget;
    },
    open() {
      const snapshot = resourceSnapshot();
      report.resources(snapshot, navigationDuration());
      session.resourceReceipt = captureResourceReceipt(snapshot, session.groupId);
      report.layout(snapshotLayout(sheet));
    },
    reset() {
      lastSamples = [];
      budget = null;
      report.reset();
      text(budgetStatus, '尚未核定');
    }
  };
}
