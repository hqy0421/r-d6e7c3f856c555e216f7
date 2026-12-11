import {byteLabel, element, empty, metric, table, timeLabel} from '../ui/dom.js';
import {groupStats} from './budget.js';
import {correctPanelDescription} from './geometry.js';

function section(title, key) {
  const heading = element('h3', {}, title);
  const content = element('div', {dataset: {labReport: key}});
  const node = element('section', {class: 'lab-report'}, heading, content);
  return {node, content};
}

function content(part, children) {
  part.content.replaceChildren(...children);
}

function groupMetrics(stats, support) {
  return element('dl', {class: 'metrics'},
    metric(stats.count, '记录次数'),
    metric(timeLabel(stats.median), '双帧中位数'),
    metric(timeLabel(stats.max), '最慢双帧'),
    metric(support ? stats.longTasks : '不可用', '长任务观测')
  );
}

function offset(neighbor) {
  if (!neighbor) return '无';
  const x = neighbor.horizontal == null ? '—' : neighbor.horizontal + ' px';
  const y = neighbor.vertical == null ? '—' : neighbor.vertical + ' px';
  return neighbor.entryId + ' · 横 ' + x + ' / 纵 ' + y;
}

export function createLabReport() {
  const runs = section('组切换的实测', 'runs');
  const layout = section('当前版面采样', 'layout');
  const geometry = section('邻格量尺', 'neighbors');
  const trail = section('焦点试走', 'walk');
  const resources = section('本次实验资源', 'resources');

  function reset() {
    content(runs, [empty('可录下一组或连测三组。')]);
    content(geometry, [empty('先在校样中选中控件，再核对邻格。')]);
    content(trail, [empty('还没有试走。')]);
  }

  reset();
  return {
    element: element('div', {class: 'lab-reports'},
      runs.node, layout.node, geometry.node, trail.node, resources.node
    ),
    reset,
    pending() {
      content(runs, [element('p', {}, '正在等待 Chromium 帧采样…')]);
    },
    samples(items, supportsLongTasks) {
      const stats = groupStats(items);
      if (!stats) {
        content(runs, [empty('没有记录。')]);
        return;
      }
      const rows = items.map(item => [
        item.sequence,
        item.target.title,
        item.observation.groupLabel,
        item.observation.layout.controls,
        timeLabel(item.dispatch),
        timeLabel(item.first),
        timeLabel(item.interval),
        timeLabel(item.settled)
      ]);
      content(runs, [
        groupMetrics(stats, supportsLongTasks),
        table(['记录', '请求组', '上帧校样', '控件', '提交同步', '首帧', '帧间隔', '双帧'], rows)
      ]);
    },
    layout(snapshot) {
      const rect = snapshot.scroller;
      const viewSize = Math.round(rect.width) + ' × ' + Math.round(rect.height);
      const details = element('p', {class: 'muted'},
        correctPanelDescription(snapshot) + ' · 校样视口 ' + viewSize + ' · 滚动 ' +
        Math.round(snapshot.scrollTop) + ' px');
      content(layout, [
        element('dl', {class: 'metrics'},
          metric(snapshot.cards, '校样条目'),
          metric(snapshot.controls, 'DOM 控件'),
          metric(snapshot.positioned, '有布局盒'),
          metric(snapshot.onScreen, '栏下可见')
        ),
        details
      ]);
    },
    neighbors(result) {
      if (!result) {
        content(geometry, [empty('当前视图无邻格。')]);
        return;
      }
      content(geometry, [
        element('p', {}, '基点 ' + result.anchor + ' · ' + result.field),
        table(['上一邻格', '下一邻格'], [[offset(result.previous), offset(result.next)]])
      ]);
    },
    walk(total, landed, duration) {
      content(trail, [
        element('p', {}, '尝试 ' + total + ' 处，耗时 ' + timeLabel(duration)),
        element('p', {}, landed ? '最终停靠 ' + landed.caption : '没有停靠')
      ]);
    },
    resources(snapshot, navigation) {
      const rows = snapshot.resources.map(resource => [
        resource.path,
        timeLabel(resource.start),
        timeLabel(resource.duration),
        byteLabel(resource.decoded),
        byteLabel(resource.transfer)
      ]);
      content(resources, [
        element('dl', {class: 'metrics'},
          metric(snapshot.resources.length, '脚本请求'),
          metric(byteLabel(snapshot.bytes), '解码体积'),
          metric(timeLabel(snapshot.age), '导航至记录'),
          metric(timeLabel(navigation), '文档就绪')
        ),
        rows.length ? table(['本地资源', '请求开始', '耗时', '内容', '传输'], rows) :
          empty('没有读取到脚本资源记录。')
      ]);
    }
  };
}
