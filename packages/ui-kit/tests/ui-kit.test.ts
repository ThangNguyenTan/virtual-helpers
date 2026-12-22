import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as UiKit from '../src/index.js';

test('VO_TOKENS and tokens.css define WorkAdventure design system palette', () => {
  assert.equal(UiKit.VO_TOKENS.colors.bg, '#0b1b32');
  assert.equal(UiKit.VO_TOKENS.colors.surface, '#1b2a41');
  assert.equal(UiKit.VO_TOKENS.colors.ink, '#f9fafb');
  assert.equal(UiKit.VO_TOKENS.colors.brand, '#4156f6');

  const cssPath = path.resolve(process.cwd(), 'src', 'tokens.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.match(css, /--vo-brand:\s*#4156f6;/);
  assert.match(css, /--vo-brand-gradient:/);
  assert.match(css, /--contrast:\s*216 41% 18%;/);
});

test('All UI Kit primitives are exported', () => {
  const expected = [
    'Button',
    'SurfaceCard',
    'PillBar',
    'CategoryTabs',
    'Badge',
    'MetricTile',
    'TextField',
    'SelectField',
    'SecretField',
    'EmptyState',
    'CodeDiffView',
    'StatusBanner',
    'SectionHeader',
  ] as const;

  for (const name of expected) {
    assert.equal(typeof UiKit[name], 'function', `Expected export ${name}`);
  }
});
