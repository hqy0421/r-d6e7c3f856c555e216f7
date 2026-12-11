import {
  DISPOSITIONS, FIELD_LABELS, FLAGS, displayStatus
} from '../model/schema.js';
import {button, element, field, select} from '../ui/dom.js';

function controlAttributes(entry, kind) {
  return {
    'aria-label': entry.id + ' ' + FIELD_LABELS[kind],
    dataset: {editorField: kind, entryId: entry.id},
    id: 'field-' + entry.id + '-' + kind
  };
}

function inputControl(entry, kind, callbacks, attributes = {}) {
  return element('input', {
    type: 'text',
    ...controlAttributes(entry, kind),
    ...attributes,
    value: entry[kind],
    oninput: event => callbacks.draft?.(entry.id, kind, event.currentTarget.value),
    onchange: event => callbacks.change(entry.id, kind, event.currentTarget.value)
  });
}

export function measurementFields(entry, group, callbacks) {
  const unitsId = 'allowed-units';
  const value = field('拟改值', inputControl(entry, 'value', callbacks, {
    inputmode: 'decimal', spellcheck: 'false', maxlength: 40
  }));
  const unit = field('拟改单元', inputControl(entry, 'unit', callbacks, {
    list: unitsId, spellcheck: 'false', maxlength: 20
  }));
  const error = field('不确定度', inputControl(entry, 'uncertainty', callbacks, {
    inputmode: 'decimal', spellcheck: 'false', maxlength: 40
  }));
  const flags = field('疑点类别', select(
    entry.id + ' 疑点类别',
    FLAGS,
    entry.flag,
    value => callbacks.change(entry.id, 'flag', value),
    controlAttributes(entry, 'flag')
  ));
  return element('div', {class: 'measurement-fields', dataset: {units: group.units.length}},
    keyed('value', value),
    keyed('unit', unit),
    keyed('uncertainty', error),
    keyed('flag', flags)
  );
}

export function unitList(group) {
  return element('datalist', {id: 'allowed-units'},
    group.units.map(value => element('option', {value}))
  );
}

export function keyed(key, child) {
  return element('div', {class: 'keyed-field', dataset: {fieldSlot: key}}, child);
}

export function reviewStatus(entry, callbacks) {
  return field('处理状态', select(
    entry.id + ' 处理状态',
    DISPOSITIONS,
    entry.disposition,
    value => callbacks.change(entry.id, 'disposition', value),
    {
      dataset: {editorField: 'disposition', entryId: entry.id}
    }
  ));
}

export function noteFields(entry, callbacks) {
  const note = element('textarea', {
    ...controlAttributes(entry, 'note'),
    rows: 2,
    maxlength: 2400,
    placeholder: '写给接手校者的说明',
    value: entry.note,
    oninput: event => callbacks.draft(entry.id, 'note', event.currentTarget.value),
    onchange: event => callbacks.change(entry.id, 'note', event.currentTarget.value)
  });
  const save = button('存校注', () => callbacks.saveNote(entry.id, note.value), {
    class: 'quiet',
    'aria-label': '存校注 ' + entry.id
  });
  return keyed('note', element('div', {class: 'note-fields'},
    field('校注', note),
    element('div', {class: 'note-commands'},
      save,
      element('small', {class: 'muted'}, 'Ctrl+Enter 存入并继续')
    )
  ));
}

export function originalFields(original, callbacks) {
  const value = element('input', {
    type: 'text',
    'aria-label': original.id + ' 原值',
    dataset: {referenceField: 'value', entryId: original.id},
    value: original.value,
    onchange: event => callbacks.change(original.id, 'value', event.currentTarget.value)
  });
  const unit = element('input', {
    type: 'text',
    'aria-label': original.id + ' 原单位',
    dataset: {referenceField: 'unit', entryId: original.id},
    value: original.unit,
    onchange: event => callbacks.change(original.id, 'unit', event.currentTarget.value)
  });
  return element('aside', {class: 'original-fields', 'aria-label': original.id + ' 原文'},
    element('h4', {}, '原文对照'),
    field('原值', value),
    field('原单位', unit),
    element('p', {}, '原稿标示不确定度 ±' + original.uncertainty),
    element('p', {class: 'muted'}, displayStatus(original.disposition) + ' · ' + original.description)
  );
}
