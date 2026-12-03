import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProjectInquiry } from '../src/cinema/contactDraft.mjs';

test('project inquiry safely encodes punctuation, newlines and unicode without changing its recipient', () => {
  const draft = buildProjectInquiry({ type: 'Sports', date: 'Dec 10 & 11', location: 'Chi Phi / Tuscaloosa', details: 'Football + basketball?\nA “big” night #1 & more' }, 'david@camick.org');
  const url = new URL(draft.href);
  assert.equal(url.pathname, 'david@camick.org');
  assert.equal(url.searchParams.get('subject'), 'Project inquiry — Sports');
  assert.equal(url.searchParams.get('body'), draft.body);
  assert.match(draft.body, /Dec 10 & 11/);
  assert.match(draft.body, /Football \+ basketball\?\nA “big” night #1 & more/);
  assert.equal([...url.searchParams.keys()].length, 2);
});

test('an incomplete brief remains useful and does not invent a date, location, or project type', () => {
  const draft = buildProjectInquiry({ type: 'unknown', details: '  ' }, 'david@camick.org');
  assert.equal(draft.subject, 'Project inquiry — Something else');
  assert.match(draft.body, /Date \/ timing: Still figuring it out/);
  assert.match(draft.body, /Location: To be confirmed/);
  assert.match(draft.body, /Here’s what I have in mind:/);
});
