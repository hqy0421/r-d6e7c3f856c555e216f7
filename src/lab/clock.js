function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(resolve));
}

export function observedTasks() {
  const entries = [];
  const supported = PerformanceObserver.supportedEntryTypes ?? [];
  let observer = null;
  if (supported.includes('longtask')) {
    observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        entries.push({start: entry.startTime, duration: entry.duration, name: entry.name});
      }
      if (entries.length > 120) entries.splice(0, entries.length - 120);
    });
    observer.observe({type: 'longtask', buffered: true});
  }

  return {
    supported: !!observer,
    between(start, end) {
      return entries.filter(record => record.start >= start && record.start <= end);
    },
    close() {
      observer?.disconnect();
    }
  };
}

export function createFrameClock(tasks) {
  let serial = 0;
  return {
    async measure(target, prepare, snapshot) {
      const sequence = ++serial;
      const start = performance.now();
      const change = prepare();
      const committed = performance.now();
      const firstFrame = await nextFrame();
      const observation = snapshot();
      const secondFrame = await nextFrame();
      const finished = performance.now();
      return {
        sequence,
        target,
        changed: change,
        start,
        dispatch: committed - start,
        first: Math.max(0, firstFrame - start),
        interval: Math.max(0, secondFrame - firstFrame),
        settled: finished - start,
        observation,
        longTasks: tasks.between(start, finished)
      };
    }
  };
}

export function resourceSnapshot() {
  const all = performance.getEntriesByType('resource');
  const scripts = all.filter(entry =>
    entry.initiatorType === 'script' ||
    entry.initiatorType === 'link' && new URL(entry.name).pathname.endsWith('.js')
  );
  const resources = scripts.map(entry => ({
    path: new URL(entry.name).pathname,
    start: entry.startTime,
    duration: entry.duration,
    decoded: entry.decodedBodySize,
    transfer: entry.transferSize
  }));
  return {
    origin: performance.timeOrigin,
    age: performance.now(),
    resources,
    bytes: resources.reduce((sum, entry) => sum + entry.decoded, 0)
  };
}

export function navigationDuration() {
  const entry = performance.getEntriesByType('navigation')[0];
  return entry ? Math.max(0, entry.domContentLoadedEventEnd - entry.startTime) : null;
}
