import sampleData from '../../samples/estuary.json';
import {readSample} from '../model/schema.js';
import {element} from '../ui/dom.js';
import {createWorkspace} from './app.js';
import '../ui/base.css';
import '../editor/sheet.css';
import './workspace.css';
import '../lab/lab.css';
import '../handoff/handoff.css';

const root = document.querySelector('#app');
let storage;
try {
  storage = window.localStorage;
} catch {
  storage = null;
}

try {
  const sample = readSample(sampleData);
  createWorkspace(root, sample, storage);
} catch (error) {
  root.replaceChildren(element('main', {class: 'startup-error'},
    element('h1', {}, '校样未能打开'),
    element('p', {role: 'alert'}, error.message)
  ));
}
