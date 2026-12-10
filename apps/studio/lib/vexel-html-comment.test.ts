import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVexelHtmlComments,
  formatVexelPublishedCommentDate,
  insertVexelHtmlComments,
} from '@/lib/vexel-html-comment';

test('formats the published date in Framer-style UTC', () => {
  const date = new Date('2026-09-04T10:49:00.000Z');
  assert.equal(formatVexelPublishedCommentDate(date), 'Sep 4, 2026, 10:49 AM UTC');
});

test('formats midnight and noon without a 0 hour', () => {
  assert.equal(
    formatVexelPublishedCommentDate(new Date('2026-01-01T00:05:00.000Z')),
    'Jan 1, 2026, 12:05 AM UTC',
  );
  assert.equal(
    formatVexelPublishedCommentDate(new Date('2026-12-31T12:00:00.000Z')),
    'Dec 31, 2026, 12:00 PM UTC',
  );
});

test('always emits the Made in VEXEL comment', () => {
  const html = buildVexelHtmlComments();
  assert.equal(html, '<!-- Made in VEXEL · vexel.app -->');
});

test('adds a Published line when a timestamp is provided', () => {
  const html = buildVexelHtmlComments('2026-09-04T10:49:00.000Z');
  assert.equal(
    html,
    '<!-- Made in VEXEL · vexel.app -->\n<!-- Published Sep 4, 2026, 10:49 AM UTC -->',
  );
});

test('ignores invalid published timestamps', () => {
  assert.equal(buildVexelHtmlComments('not-a-date'), '<!-- Made in VEXEL · vexel.app -->');
});

test('inserts comments after doctype and before html', () => {
  const html = '<!DOCTYPE html><html lang="en"><head></head></html>';
  const stamped = insertVexelHtmlComments(html, '2026-09-04T10:49:00.000Z');
  assert.equal(
    stamped,
    '<!DOCTYPE html>\n<!-- Made in VEXEL · vexel.app -->\n<!-- Published Sep 4, 2026, 10:49 AM UTC -->\n<html lang="en"><head></head></html>',
  );
});

test('normalizes a doctype that already has a newline', () => {
  const html = '<!DOCTYPE html>\n<html lang="en">\n<head></head>\n</html>\n';
  const stamped = insertVexelHtmlComments(html, '2026-09-04T10:49:00.000Z');
  assert.equal(
    stamped,
    '<!DOCTYPE html>\n<!-- Made in VEXEL · vexel.app -->\n<!-- Published Sep 4, 2026, 10:49 AM UTC -->\n<html lang="en">\n<head></head>\n</html>\n',
  );
});

test('insert is idempotent', () => {
  const html = '<!DOCTYPE html><html><head></head></html>';
  const once = insertVexelHtmlComments(html);
  assert.equal(insertVexelHtmlComments(once), once);
});

test('inserts before html when doctype is missing', () => {
  const html = '<html><head></head></html>';
  const stamped = insertVexelHtmlComments(html);
  assert.equal(
    stamped,
    '<!-- Made in VEXEL · vexel.app -->\n<html><head></head></html>',
  );
});
