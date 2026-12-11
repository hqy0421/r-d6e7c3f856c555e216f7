export const FIELD_ORDER = ['value', 'unit', 'uncertainty', 'flag', 'note'];

export const FIELD_LABELS = Object.freeze({
  value: '拟改值',
  unit: '拟改单元',
  uncertainty: '不确定度',
  flag: '疑点类别',
  note: '校注'
});

export const DISPOSITIONS = [
  ['pending', '待定'],
  ['verified', '确认'],
  ['question', '有疑点']
];

export const FLAGS = [
  ['', '未分类'],
  ['unit', '单位与量纲'],
  ['transcription', '录入复核'],
  ['precision', '精度与舍入'],
  ['reference', '查对引用']
];

export const VIEWS = [
  ['all', '全部状态'],
  ['pending', '只看待定'],
  ['question', '只看疑点']
];

export const FIELD_MODES = [
  ['all', '全部校核字段'],
  ['primary', '只看主审字段'],
  ['metadata', '只看计量参数']
];

export const DENSITIES = [
  ['airy', '舒展版'],
  ['compact', '紧凑版']
];

const modeFields = {
  all: FIELD_ORDER,
  primary: ['value', 'note'],
  metadata: ['unit', 'uncertainty', 'flag']
};

export function visibleFields(mode) {
  return modeFields[mode] ?? FIELD_ORDER;
}

export function displayStatus(status) {
  return DISPOSITIONS.find(([key]) => key === status)?.[1] ?? '待定';
}

export function displayFlag(flag) {
  return FLAGS.find(([key]) => key === flag)?.[1] ?? '未分类';
}

export function matchesChoice(choices, value) {
  return choices.some(([key]) => key === value);
}

export function normalizeField(field, value) {
  if (typeof value !== 'string') return '';
  if (field === 'flag') return matchesChoice(FLAGS, value) ? value : '';
  if (field === 'note') return value.slice(0, 2400);
  if (field === 'unit') return value.trim().slice(0, 20);
  return value.trim().slice(0, 40);
}

function nonEmptyString(value, label, max = 150) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new Error('校样的' + label + '无效');
  }
  return value;
}

export function readSample(input) {
  const title = nonEmptyString(input?.title, '标题');
  const id = nonEmptyString(input?.id, '标识');
  const edition = nonEmptyString(input?.edition, '版次');
  const description = nonEmptyString(input?.description, '简介', 400);
  if (!Array.isArray(input.groups) || !input.groups.length) {
    throw new Error('校样没有采样组');
  }

  const ids = new Set();
  const groups = input.groups.map(group => {
    const groupId = nonEmptyString(group.id, '组编号');
    if (ids.has(groupId)) throw new Error('校样组编号冲突');
    ids.add(groupId);
    const label = nonEmptyString(group.label, '组名');
    const method = nonEmptyString(group.method, '组测法', 250);
    const units = Array.isArray(group.units) ? group.units.filter(unit => typeof unit === 'string') : [];
    if (!group.entries?.length) throw new Error(label + '无可审读条目');
    const entryIds = new Set();
    const entries = group.entries.map(entry => {
      const key = nonEmptyString(entry.id, '条目编号');
      if (entryIds.has(key)) throw new Error(label + '的条目编号冲突');
      entryIds.add(key);
      return {
        id: key,
        label: nonEmptyString(entry.label, '项目名称'),
        description: nonEmptyString(entry.description, '项目引用', 450),
        value: nonEmptyString(entry.value, '原值'),
        unit: nonEmptyString(entry.unit, '原单位'),
        uncertainty: nonEmptyString(entry.uncertainty, '原不确定度'),
        note: typeof entry.note === 'string' ? entry.note : '',
        flag: normalizeField('flag', entry.flag),
        disposition: matchesChoice(DISPOSITIONS, entry.disposition) ? entry.disposition : 'pending'
      };
    });
    return {id: groupId, label, method, units, entries};
  });
  return {id, title, edition, description, groups};
}

export function entryKey(group, entry) {
  return group + '/' + entry;
}

export function resolveEntry(sample, groupId, entryId) {
  const group = sample.groups.find(group => group.id === groupId);
  const entry = group?.entries.find(entry => entry.id === entryId);
  return entry ? {group, entry, key: entryKey(group.id, entry.id)} : null;
}
