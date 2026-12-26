// The admin's lists are drawn with made-up rows, so a name that does not exist is caught here and not by an admin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { approvalsPage } from '../public/admin-pages.js';

test('View For Approval draws, empty or not', () => {
  const rows = [{ group: 'desc', id: 'x', title: 'Made up', by: 'A', at: '' }];
  for (const approval of [[], rows]) {
    const app = { props: { role: 'admin' }, data: () => ({ st: { waiting: { approval } } }) };
    assert.ok(approvalsPage(app, () => () => {}));
  }
});
