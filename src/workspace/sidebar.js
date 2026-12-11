import {channels, searchEntries, summarizeEntry} from '../model/queries.js';
import {FIELD_MODES, VIEWS} from '../model/schema.js';
import {button, element, empty, field, panelTitle, select, text} from '../ui/dom.js';

function createGroupList(session, callbacks) {
  const buttons = session.sample.groups.map(group => {
    const control = button('', () => callbacks.group(group.id), {
      class: 'group-button',
      'aria-label': group.label,
      dataset: {groupId: group.id}
    });
    control.append(
      element('strong', {}, group.label),
      element('span', {}, group.entries.length + ' 条')
    );
    return {id: group.id, control};
  });
  const nav = element('nav', {'aria-label': '采样组'},
    element('h3', {}, '采样组'),
    element('ul', {class: 'navigation-list'},
      buttons.map(({control}) => element('li', {}, control))
    )
  );
  return {
    element: nav,
    update() {
      for (const {id, control} of buttons) {
        if (id === session.groupId) {
          control.setAttribute('aria-current', 'true');
        } else {
          control.removeAttribute('aria-current');
        }
      }
    }
  };
}

function createFinder(session, callback) {
  const search = element('input', {
    type: 'search',
    placeholder: '位置、引用、校注',
    'aria-label': '检索整份校样',
    oninput: event => paint(event.currentTarget.value)
  });
  const resultList = element('div', {class: 'search-results'});
  const note = element('p', {class: 'muted'});

  function paint(query) {
    const results = searchEntries(session, query);
    text(note, query.trim() ? '匹配 ' + results.length + ' 条' : '');
    const rows = results.slice(0, 12).map(({group, entry}) =>
      element('li', {}, button(group.label + ' / ' + entry.id + ' · ' + entry.label, () => {
        callback(group.id, entry.id);
      }, {class: 'link-button'}))
    );
    if (query.trim() && !rows.length) {
      resultList.replaceChildren(empty('没有匹配的条目。'));
    } else {
      resultList.replaceChildren(rows.length ? element('ul', {class: 'plain-list'}, rows) : '');
    }
  }

  return {
    element: element('section', {class: 'sidebar-section'},
      element('h3', {}, '跨组检索'),
      field('关键词', search),
      note,
      resultList
    ),
    update() {
      if (search.value) paint(search.value);
    }
  };
}

function indexView(session, callback) {
  const entries = session.viewEntries;
  const blocks = channels(entries);
  if (!blocks.length) return empty('筛选后没有条目。');
  return element('div', {class: 'index-blocks'},
    blocks.map((block, index) => element('details', {open: index === 0},
      element('summary', {}, '条目 ' + block.first + '–' + block.last),
      element('ul', {class: 'plain-list index-list'},
        block.entries.map(original => {
          const entry = session.working(original);
          return element('li', {}, button('', () => callback(entry.id), {
            class: 'link-button index-link',
            'aria-label': '定位 ' + entry.id,
            title: summarizeEntry(entry)
          }));
        })
      )
    ))
  );
}

export function createSidebar(session, callbacks) {
  const groups = createGroupList(session, callbacks);
  const finder = createFinder(session, callbacks.search);
  const index = element('div', {id: 'review-index'});
  const fieldSelect = select('校核字段', FIELD_MODES, session.fieldMode, callbacks.fieldMode);
  const filterSelect = select('视图状态', VIEWS, session.filter, callbacks.filter);
  const node = element('aside', {class: 'sidebar', 'aria-labelledby': 'index-title'},
    panelTitle('校样索引', 'index-title'),
    groups.element,
    element('section', {class: 'sidebar-section'},
      element('h3', {}, '审读范围'),
      field('显示状态', filterSelect),
      field('校核字段', fieldSelect)
    ),
    element('nav', {class: 'sidebar-section', 'aria-label': '当前组条目'},
      element('h3', {}, '本组条目'),
      index
    ),
    finder.element
  );

  function update() {
    groups.update();
    finder.update();
    filterSelect.value = session.filter;
    fieldSelect.value = session.fieldMode;
    const view = indexView(session, callbacks.index);
    for (const item of view.querySelectorAll('.index-link')) {
      item.textContent = item.getAttribute('aria-label').slice(3);
    }
    index.replaceChildren(view);
  }

  function focusFilter() {
    filterSelect.focus();
  }

  return {element: node, update, focusFilter};
}
