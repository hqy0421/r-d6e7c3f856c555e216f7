export function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    if (key === 'class') {
      node.className = value;
    } else if (key === 'dataset') {
      Object.assign(node.dataset, value);
    } else if (key === 'checked' || key === 'selected' || key === 'disabled') {
      node[key] = Boolean(value);
    } else if (key === 'value') {
      node.value = value;
    } else if (key.startsWith('on')) {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function text(node, value) {
  const next = String(value);
  if (next !== node.textContent) node.textContent = next;
}

export function button(label, action, attributes = {}) {
  return element('button', {
    type: 'button',
    ...attributes,
    onclick: action
  }, label);
}

export function option(value, label) {
  return element('option', {value}, label);
}

export function select(name, options, value, action, attributes = {}) {
  const node = element('select', {
    ...attributes,
    'aria-label': name,
    onchange: event => action(event.currentTarget.value)
  }, options.map(([key, label]) => option(key, label)));
  node.value = value;
  return node;
}

export function field(caption, control, help = '') {
  return element('label', {class: 'field'},
    element('span', {class: 'field-label'}, caption),
    control,
    help && element('small', {class: 'help'}, help)
  );
}

export function metric(value, caption) {
  return element('div', {class: 'metric'},
    element('dt', {}, caption),
    element('dd', {}, value)
  );
}

export function empty(message) {
  return element('p', {class: 'empty'}, message);
}

export function panelTitle(title, id, subtitle) {
  return element('header', {class: 'panel-title'},
    element('h2', {id}, title),
    subtitle && element('p', {}, subtitle)
  );
}

export function table(columns, rows, caption) {
  return element('table', {class: 'data-table'},
    caption && element('caption', {}, caption),
    element('thead', {},
      element('tr', {}, columns.map(column => element('th', {scope: 'col'}, column)))
    ),
    element('tbody', {}, rows.map(row =>
      element('tr', {}, row.map(value => element('td', {}, value)))
    ))
  );
}

export function timeLabel(ms) {
  return Number.isFinite(ms) ? ms.toFixed(1) + ' ms' : '—';
}

export function byteLabel(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return bytes + ' B';
  return (bytes / 1024).toFixed(1) + ' KiB';
}

export function downloadJSON(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const link = element('a', {href: url, download: filename, hidden: true});
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
