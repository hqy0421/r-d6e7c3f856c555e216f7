import {button, element, text} from './dom.js';

export function createNotice() {
  const status = element('span', {
    role: 'status',
    class: 'live-message',
    id: 'workspace-status',
    'aria-atomic': 'true'
  }, '校样已打开');
  const output = element('div', {
    class: 'session-notice',
    'aria-label': '会话状态'
  }, status);
  return {
    element: output,
    tell(message) {
      text(status, message);
    }
  };
}

export function createActivity(limit = 20) {
  let nextId = 1;
  let events = [];
  const list = element('ol', {class: 'activity-list'});
  const count = element('span', {class: 'muted'});
  const clear = button('清空操作记录', () => {
    events = [];
    paint();
  }, {class: 'quiet'});
  const section = element('details', {class: 'activity'},
    element('summary', {}, '本次审读记录 ', count),
    list,
    clear
  );

  function paint() {
    text(count, events.length ? '· ' + events.length + ' 项' : '');
    const rows = events.map(event => element('li', {dataset: {event: event.id}},
      element('time', {dateTime: event.date.toISOString()},
        new Intl.DateTimeFormat('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }).format(event.date)),
      element('span', {}, event.label)
    ));
    list.replaceChildren(...rows);
    clear.disabled = !events.length;
  }

  paint();
  return {
    element: section,
    add(label) {
      events = [{id: nextId++, date: new Date(), label}, ...events].slice(0, limit);
      paint();
    }
  };
}

export function createMessageCard(title) {
  const value = element('p', {class: 'message-card-value'}, '尚无记录');
  const details = element('small', {class: 'muted'});
  return {
    element: element('article', {class: 'message-card'},
      element('h3', {}, title),
      value,
      details
    ),
    show(message, description = '') {
      text(value, message);
      text(details, description);
    }
  };
}
