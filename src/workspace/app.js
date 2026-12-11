import {createSheet} from '../editor/sheet.js';
import {
  describeFocus, focusEntry, installEditorKeys, observePlacement, sequenceFocus
} from '../editor/focus.js';
import {createHandoff} from '../handoff/dialog.js';
import {createLab} from '../lab/lab.js';
import {resolveIndex} from '../model/queries.js';
import {displayStatus, FIELD_LABELS} from '../model/schema.js';
import {ReviewSession, tally} from '../model/session.js';
import {element, panelTitle} from '../ui/dom.js';
import {createNotice} from '../ui/notice.js';
import {createHeader, createResetPrompt} from './header.js';
import {createInspector} from './inspector.js';
import {createSidebar} from './sidebar.js';

export function createWorkspace(root, sample, storage) {
  const session = new ReviewSession(sample, storage);
  const notice = createNotice();

  function repaint({keepScroll = false} = {}) {
    sheet.render(session, {keepScroll});
    sidebar.update();
    inspector.update();
    header.update();
    handoff.refresh();
  }

  function switchGroup(id, {silent = false, keyboard = false} = {}) {
    if (!session.selectGroup(id)) return false;
    repaint();
    inspector.groupDetail();
    if (!silent) {
      notice.tell('已打开' + session.group.label + '校样');
      inspector.activity.add('切换到 ' + session.group.label);
    }
    if (keyboard) {
      const first = session.viewEntries[0];
      if (first) focusEntry(sheet.grid, first.id);
    }
    return true;
  }

  function jump(input) {
    const entry = resolveIndex(input, session.viewEntries);
    if (!entry) {
      notice.tell('当前视图找不到条目 ' + input.trim());
      return;
    }
    locate(entry.id);
  }

  function locate(entryId, field = 'value') {
    const landed = focusEntry(sheet.grid, entryId, field);
    notice.tell(landed ? '定位到 ' + entryId : '当前版面未显示 ' + entryId);
    return landed;
  }

  function locateAnywhere(groupId, entryId, field = 'value') {
    if (session.groupId !== groupId) switchGroup(groupId);
    if (!session.viewEntries.some(entry => entry.id === entryId)) {
      session.setPreference('filter', 'all');
      repaint();
    }
    return locate(entryId, field);
  }

  function locateCurrent(entryId) {
    session.placement = observePlacement(sheet.element, sheet.grid, entryId);
    inspector.update();
    handoff.refresh();
    notice.tell(session.placement ? '记下 ' + entryId + ' 的定位' : '没有可签注的定位');
    if (session.placement) inspector.activity.add('定位签注 ' + entryId);
  }

  function change(entryId, field, value) {
    const removalIndex = field === 'disposition' && session.filter !== 'all'
      ? session.viewEntries.findIndex(entry => entry.id === entryId)
      : -1;
    if (!session.update(entryId, field, value)) return;
    const original = session.group.entries.find(entry => entry.id === entryId);
    const entry = session.working(original);
    if (field === 'disposition') {
      if (session.filter === 'all') {
        sheet.updateStatus(entry);
        sidebar.update();
      } else {
        repaint({keepScroll: true});
        refocusView(removalIndex);
      }
      const label = displayStatus(value);
      inspector.activity.add(entryId + ' 标为' + label);
      notice.tell(entryId + ' 已标为' + label);
    } else {
      notice.tell(entryId + ' 的' + FIELD_LABELS[field] + '已存');
    }
    inspector.update();
    handoff.refresh();
  }

  function refocusView(index) {
    if (index < 0) return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement) return;
    const entries = session.viewEntries;
    const target = entries[Math.min(index, entries.length - 1)];
    if (target) {
      focusEntry(sheet.grid, target.id, 'disposition');
    } else {
      sidebar.focusFilter();
    }
  }

  function saveNote(entryId, value) {
    change(entryId, 'note', value);
    notice.tell(entryId + ' 校注已存');
    inspector.activity.add('存入 ' + entryId + ' 的校注');
  }

  function finishNote(entryId) {
    const original = session.group.entries.find(entry => entry.id === entryId);
    if (!original) return;
    saveNote(entryId, session.working(original).note);
    const entries = session.viewEntries;
    const next = entries[entries.findIndex(entry => entry.id === entryId) + 1];
    if (next) locate(next.id);
  }

  function setFilter(value) {
    if (!session.setPreference('filter', value)) return;
    repaint();
    notice.tell('当前显示 ' + session.viewEntries.length + ' 条');
  }

  function fieldMode(value) {
    if (!session.setPreference('fieldMode', value)) return;
    sheet.applyAppearance(session);
    handoff.refresh();
    notice.tell('已切换校核字段');
  }

  function changeLayout(value) {
    if (!session.setPreference('layout', value)) return;
    sheet.applyAppearance(session);
    handoff.refresh();
    notice.tell('校样已重新排版');
    inspector.activity.add(value === 'compact' ? '选用紧凑版' : '选用舒展版');
  }

  function toggleReference() {
    session.reference = !session.reference;
    repaint({keepScroll: true});
    notice.tell(session.reference ? '已并看原文对照' : '已退出原文对照');
  }

  function toggleDetails() {
    session.collapsed = !session.collapsed;
    sheet.applyAppearance(session);
    notice.tell(session.collapsed ? '已收起校勘细节' : '已展开校勘细节');
  }

  function toggleLab() {
    const isOpening = labPanel.hidden;
    labPanel.hidden = !isOpening;
    header.labState(isOpening);
    if (isOpening) lab.open();
  }

  function approve() {
    const counts = tally(session, session.group.entries);
    if (counts.pending || !counts.total) {
      notice.tell('仍有待定条目');
      return;
    }
    const label = session.group.label + '已完成整组核对';
    inspector.activity.add(label);
    notice.tell(label);
  }

  function reset() {
    session.reset();
    lab.reset();
    repaint();
    inspector.groupDetail();
    inspector.activity.add('重开校样');
    notice.tell('已重开样张');
  }

  const sheet = createSheet({
    jump, toggleReference, toggleDetails, change, saveNote, locateCurrent,
    draft(entryId, field) {
      if (field === 'note') notice.tell(entryId + ' 正在写校注');
    }
  });
  const sidebar = createSidebar(session, {
    group: switchGroup, fieldMode, filter: setFilter, index: locate, search: locateAnywhere
  });
  const inspector = createInspector(session, {
    issue: (group, entry) => locateAnywhere(group, entry, 'note'),
    approve
  });
  const resetPrompt = createResetPrompt(reset);
  const header = createHeader(session, {layout: changeLayout, lab: toggleLab, reset: resetPrompt.show});
  const lab = createLab({session, sheet, switchGroup, notice, activity: inspector.activity});
  const handoff = createHandoff({
    session,
    notice,
    activity: inspector.activity,
    getBudget: () => lab.budget,
    onImport(resume) {
      repaint();
      inspector.groupDetail();
      locate(resume.entryId, resume.field);
    }
  });

  const labPanel = element('section', {
    id: 'lab-panel',
    class: 'lab',
    hidden: true,
    'aria-labelledby': 'lab-title'
  }, panelTitle('浏览器实验台', 'lab-title',
    '同一份校样的控件、焦点与切换时序。'), lab.element);
  header.dock.append(handoff.actions);
  root.replaceChildren(header.element,
    notice.element,
    element('main', {class: 'workspace', id: 'review-workspace'}, sidebar.element, sheet.element, inspector.element),
    labPanel,
    handoff.dialog,
    resetPrompt.element
  );

  installEditorKeys(sheet.element, {
    moveGroup(offset) {
      switchGroup(session.groupAfter(offset).id, {keyboard: true});
    },
    moveEntry(offset) {
      const entry = sequenceFocus(sheet.grid, session.viewEntries, document.activeElement, offset);
      if (entry) notice.tell('巡读到 ' + entry.id);
    },
    finishNote
  });

  sheet.grid.addEventListener('focusin', event => inspector.focusDetail(describeFocus(event.target)));
  repaint();
  inspector.groupDetail();
}
