import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Mutex } from './mutex.js';
import { config } from '../config.js';

export const FILE_NAMES = [
  'actors', 'purchase-orders', 'trades', 'verification', 'invoices',
  'quotes', 'assignments', 'investors', 'positions', 'flows',
] as const;

export type FileName = (typeof FILE_NAMES)[number];

const cache = new Map<FileName, unknown>();
const mutexes = new Map<FileName, Mutex>();
for (const name of FILE_NAMES) mutexes.set(name, new Mutex());

function filePath(name: FileName): string {
  return path.join(config.dataDir, `${name}.json`);
}

async function load<T>(name: FileName, initial: T): Promise<T> {
  const c = cache.get(name);
  if (c !== undefined) return c as T;
  try {
    const raw = await fs.readFile(filePath(name), 'utf-8');
    const parsed = JSON.parse(raw) as T;
    cache.set(name, parsed);
    return parsed;
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      cache.set(name, initial);
      await fs.mkdir(path.dirname(filePath(name)), { recursive: true });
      await fs.writeFile(filePath(name), JSON.stringify(initial, null, 2));
      return initial;
    }
    throw err;
  }
}

export async function read<T>(name: FileName, initial: T): Promise<T> {
  return load(name, initial);
}

export async function mutate<T>(
  name: FileName,
  initial: T,
  fn: (data: T) => void | T,
): Promise<T> {
  const mutex = mutexes.get(name)!;
  return mutex.run(async () => {
    const current = await load<T>(name, initial);
    const result = fn(current);
    const next = (result === undefined ? current : result) as T;
    cache.set(name, next);
    const target = filePath(name);
    const tmp = target + '.tmp';
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(tmp, JSON.stringify(next, null, 2));
    await fs.rename(tmp, target);
    return next;
  });
}

export async function resetAll(): Promise<void> {
  cache.clear();
  await fs.rm(config.dataDir, { recursive: true, force: true });
  await fs.mkdir(config.dataDir, { recursive: true });
}
