/** Whether `key` is one of `record`'s own keys: never an Object.prototype name. */
export const hasKey = <K extends string>(record: Record<K, unknown>, key: string): key is K =>
  Object.prototype.hasOwnProperty.call(record, key);
