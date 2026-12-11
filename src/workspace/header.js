import {DENSITIES} from '../model/schema.js';
import {button, element, field, select, text} from '../ui/dom.js';

function keyboardHelp() {
  return element('details', {class: 'key-guide'},
    element('summary', {}, '键盘说明'),
    element('dl', {},
      element('dt', {}, 'Tab / Shift+Tab'),
      element('dd', {}, '移动到下一个或上一个控件'),
      element('dt', {}, 'Alt+↑ / Alt+↓'),
      element('dd', {}, '切换前一采样组或后一采样组'),
      element('dt', {}, 'Alt+← / Alt+→'),
      element('dd', {}, '前后巡读校样条目'),
      element('dt', {}, 'Ctrl+Enter'),
      element('dd', {}, '存校注并继续')
    )
  );
}

export function createHeader(session, callbacks) {
  const layout = select('校样版式', DENSITIES, session.layout, callbacks.layout);
  const labToggle = button('打开浏览器实验台', callbacks.lab, {
    class: 'quiet',
    'aria-expanded': 'false',
    'aria-controls': 'lab-panel'
  });
  const reset = button('重开样张', callbacks.reset, {class: 'quiet'});
  const dock = element('div', {class: 'header-dock'});
  const heading = element('header', {class: 'main-header'},
    element('div', {class: 'masthead'},
      element('p', {class: 'publication'}, '科学编辑部 · 校样工作台'),
      element('h1', {}, session.sample.title),
      element('p', {class: 'edition'}, session.sample.edition + '  /  ' + session.sample.description)
    ),
    element('div', {class: 'header-tools'},
      element('div', {class: 'header-actions'}, field('版式', layout), labToggle, reset),
      dock,
      keyboardHelp()
    )
  );

  return {
    element: heading,
    dock,
    update() {
      layout.value = session.layout;
    },
    labState(open) {
      text(labToggle, open ? '收起浏览器实验台' : '打开浏览器实验台');
      labToggle.setAttribute('aria-expanded', String(open));
    }
  };
}

export function createResetPrompt(confirm) {
  const title = element('h2', {id: 'reset-title'}, '重开样张');
  const dialog = element('dialog', {
    class: 'reset-dialog',
    'aria-labelledby': title.id
  },
  title,
  element('p', {}, '清除这份样张的本地拟改和审读记录。已下载的校样包仍可打开。'),
  element('div', {class: 'dialog-actions'},
    button('继续审读', () => dialog.close(), {class: 'quiet', autofocus: true}),
    button('清除并重开', () => {
      confirm();
      dialog.close();
    }, {class: 'primary'})
  ));
  return {
    element: dialog,
    show() {
      if (!dialog.open) dialog.showModal();
    }
  };
}
