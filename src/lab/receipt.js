const ASSET_PREFIX = '/assets/';

function assetKind(path) {
  return path.startsWith(ASSET_PREFIX) ? 'build' : 'module';
}

function classifyTransfer(resource) {
  if (resource.transfer > 0) return '传输';
  return resource.decoded > 0 ? '缓存或复用' : '体积不可用';
}

function receiptEntry(resource) {
  return {
    path: resource.path,
    kind: assetKind(resource.path),
    startedMs: Math.round(resource.start * 10) / 10,
    elapsedMs: Math.round(resource.duration * 10) / 10,
    bytes: resource.decoded,
    transfer: resource.transfer,
    delivery: classifyTransfer(resource)
  };
}

export function captureResourceReceipt(snapshot, groupId) {
  const resources = snapshot.resources.map(receiptEntry);
  const sizeKnown = resources.filter(entry => entry.bytes > 0);
  const network = resources.filter(entry => entry.transfer > 0);
  return {
    groupId,
    gatheredAt: new Date(snapshot.origin + snapshot.age).toISOString(),
    entries: resources,
    decodedBytes: sizeKnown.reduce((sum, entry) => sum + entry.bytes, 0),
    transferredBytes: network.reduce((sum, entry) => sum + entry.transfer, 0),
    deliveredCount: network.length,
    unmeasurableCount: resources.length - sizeKnown.length
  };
}
