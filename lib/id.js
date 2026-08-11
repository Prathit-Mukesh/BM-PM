// uuid + stable per-device id. Every record carries id/updatedAt/deviceId/deleted
// so the V1.5 sync engine (last-write-wins + tombstones) costs nothing later.

export function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function deviceId() {
  if (typeof localStorage === 'undefined') return 'server';
  let d = localStorage.getItem('sk_device_id');
  if (!d) {
    d = uuid();
    localStorage.setItem('sk_device_id', d);
  }
  return d;
}

export function stamp(record) {
  return {
    id: record.id || uuid(),
    ...record,
    updatedAt: Date.now(),
    deviceId: deviceId(),
    deleted: record.deleted || 0,
  };
}
