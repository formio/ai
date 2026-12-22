import { describe, expect, it } from 'vitest';
import { pool } from './runner/process.js';

describe('pool', () => {
  it('keeps every task’s outcome in order, so one failure does not lose the others', async () => {
    const outcomes = await pool({
      tasks: [
        async () => 'first',
        async () => {
          throw new Error('the session could not start');
        },
        async () => 'third',
      ],
      size: 2,
    });

    expect(outcomes).toEqual([
      { ok: true, value: 'first' },
      { ok: false, error: new Error('the session could not start') },
      { ok: true, value: 'third' },
    ]);
  });

  it('runs no more than size tasks at once', async () => {
    let running = 0;
    let most = 0;
    const task = async (): Promise<void> => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((settle) => setTimeout(settle, 5));
      running -= 1;
    };

    await pool({ tasks: Array.from({ length: 6 }, () => task), size: 2 });

    expect(most).toBe(2);
  });
});
