import { describe, it, expect, beforeEach } from 'vitest';
import { mutate, read, resetAll } from '../src/repositories/store.js';

describe('store', () => {
  beforeEach(async () => { await resetAll(); });

  it('initialises and reads an empty file', async () => {
    const data = await read('actors', { actors: {} });
    expect(data).toEqual({ actors: {} });
  });

  it('persists mutations atomically', async () => {
    await mutate('actors', { actors: {} as Record<string, any> }, (d) => {
      d.actors['alice.testnet'] = { role: 'investor' };
    });
    const data = await read('actors', { actors: {} });
    expect(data.actors['alice.testnet']).toEqual({ role: 'investor' });
  });

  it('serialises concurrent writes', async () => {
    await Promise.all([
      mutate('actors', { actors: {} as Record<string, any> }, (d) => {
        d.actors['a'] = { n: 1 };
      }),
      mutate('actors', { actors: {} as Record<string, any> }, (d) => {
        d.actors['b'] = { n: 2 };
      }),
    ]);
    const data = await read('actors', { actors: {} });
    expect(Object.keys(data.actors).sort()).toEqual(['a', 'b']);
  });
});
