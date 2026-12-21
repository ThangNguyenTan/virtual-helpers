import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as UiKit from '../src/index.js';

test('VO_TOKENS and tokens.css define Airbnb-inspired light-craft palette', () => {
  assert.equal(UiKit.VO_TOKENS.colors.bg, '#ffffff');
  assert.equal(UiKit.VO_TOKENS.colors.ink, '#222222');
  assert.equal(UiKit.VO_TOKENS.colors.brand, '#ff385c');

  const cssPath = path.resolve(process.cwd(), 'src', 'tokens.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.match(css, /--vo-brand:\s*#[0-9a-fA-F]{6};/);
  assert.match(css, /--vo-brand-gradient:/);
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
