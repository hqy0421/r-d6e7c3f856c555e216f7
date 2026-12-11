export const DEFAULT_BUDGET = 125;

export function normalizeBudget(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_BUDGET;
  return Math.min(10000, Math.max(8, parsed));
}

export function describeBudget(result) {
  if (!result) return '尚未核定';
  if (result.pass === null) return '没有可核定的切组记录';
  return result.pass ? '切组在预算内' : '切组超过预算';
}

export function evaluateBudget(samples, limit) {
  if (!samples.length) return {pass: null, limit, count: 0, longest: 0};
  const time = samples.map(run => run.settled);
  const longest = Math.max(...time);
  return {
    limit,
    longest,
    count: time.length,
    pass: longest <= limit
  };
}

export function groupStats(samples) {
  if (!samples.length) return null;
  const runs = samples.map(run => run.settled).sort((a, b) => a - b);
  const mid = Math.floor(runs.length / 2);
  const median = runs.length % 2 ? runs[mid] : (runs[mid - 1] + runs[mid]) / 2;
  return {
    count: runs.length,
    median,
    max: runs.at(-1),
    longTasks: samples.reduce((sum, run) => sum + run.longTasks.length, 0)
  };
}

export function handoffBudget(evaluation) {
  if (evaluation?.pass == null) return null;
  return {
    status: describeBudget(evaluation),
    limitMs: evaluation.limit,
    slowestMs: Number(evaluation.longest.toFixed(1)),
    samples: evaluation.count
  };
}
