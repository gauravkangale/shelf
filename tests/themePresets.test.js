import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTheme,
  DEFAULT_THEME_KEY,
  getSavedThemeOverrides,
  THEME_COLOR_ROLES,
  THEME_LIST,
  THEME_PRESETS
} from '../src/utils/themePresets.js';

function fixture(t, getItem = () => null) {
  const properties = new Map();
  const doc = {
    documentElement: {
      style: { setProperty: (name, value) => properties.set(name, value) }
    }
  };
  const backups = ['document', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem }, configurable: true });
  t.after(() => {
    for (const [key, descriptor] of backups) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return properties;
}

test('every theme supplies a distinct, complete CSS palette', t => {
  const properties = fixture(t);
  assert.equal(new Set(THEME_LIST.map(theme => theme.key)).size, THEME_LIST.length);
  assert.equal(new Set(Object.values(THEME_COLOR_ROLES).map(role => role.cssVar)).size, Object.keys(THEME_COLOR_ROLES).length);
  for (const preset of THEME_LIST) {
    assert.equal(THEME_PRESETS[preset.key], preset);
    const result = applyTheme(preset.key);
    for (const [key, role] of Object.entries(THEME_COLOR_ROLES)) {
      assert.match(result[key], /^#[0-9a-f]{6}$/i, `${preset.key}: ${key}`);
      assert.equal(properties.get(role.cssVar), result[key], `${preset.key}: ${role.cssVar}`);
    }
  }
});

test('unknown theme restores a complete default palette', t => {
  const properties = fixture(t);
  applyTheme(THEME_LIST.at(-1).key);
  const result = applyTheme('missing-theme');
  assert.deepEqual(result, THEME_PRESETS[DEFAULT_THEME_KEY]);
  assert.equal(properties.get('--bg-color'), result.background);
  assert.equal(properties.get('--text-primary'), result.textPrimary);
});

test('saved customization affects tokens and derived CSS without mutating preset', t => {
  const overrides = { background: '#123456', accentColor: '#abcdef', textPrimary: '#010203' };
  const properties = fixture(t, key => {
    assert.equal(key, 'shelf_theme_overrides');
    return JSON.stringify(overrides);
  });
  const before = structuredClone(THEME_PRESETS[DEFAULT_THEME_KEY]);
  const result = applyTheme(DEFAULT_THEME_KEY);
  assert.equal(properties.get('--bg-color'), overrides.background);
  assert.equal(properties.get('--accent-color'), overrides.accentColor);
  assert.equal(properties.get('--ui-hover-bg'), 'color-mix(in srgb, #010203 8%, transparent)');
  assert.equal(properties.get('--ui-active-shadow'), '0 4px 12px color-mix(in srgb, #abcdef 34%, transparent)');
  assert.equal(result.sidebar, before.sidebar);
  assert.deepEqual(THEME_PRESETS[DEFAULT_THEME_KEY], before);
  applyTheme(DEFAULT_THEME_KEY, 'standard', {});
  assert.equal(properties.get('--bg-color'), before.background);
});

for (const [tone, key] of [['standard', 'textPrimary'], ['soft', 'textSecondary'], ['strong', 'ink']]) {
  test(`text tone ${tone} preserves intended foreground after theme changes`, t => {
    const properties = fixture(t);
    for (const preset of [THEME_LIST[0], THEME_LIST.at(-1)]) {
      applyTheme(preset.key, tone, {});
      assert.equal(properties.get('--text-primary'), preset[key]);
      assert.equal(properties.get('--data-text-tone'), tone);
      assert.equal(properties.get('--bg-color'), preset.background);
    }
  });
}

test('malformed saved customization or unavailable storage uses default colors', t => {
  let disabled = false;
  const properties = fixture(t, () => {
    if (disabled) throw new Error('Synthetic storage unavailable');
    return '{malformed';
  });
  for (const unavailable of [false, true]) {
    disabled = unavailable;
    assert.deepEqual(getSavedThemeOverrides(), {});
    const result = applyTheme(DEFAULT_THEME_KEY);
    assert.equal(properties.get('--bg-color'), result.background);
  }
});

test('dark foreground colors are readable across every palette and custom extremes', async t => {
  const { readableDarkColor } = await import('../src/utils/themePresets.js');
  const props=fixture(t);
  const luminance=hex=>{const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(c=>c<=0.04045?c/12.92:((c+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
  const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  for(const preset of THEME_LIST){applyTheme(preset.key,'soft');for(const role of ['accent','forest','rust','brass','danger','success'])assert.ok(contrast(props.get('--shelf-dark-'+role),'#30343b')>=5,`${preset.key} ${role}`);assert.ok(contrast(props.get('--shelf-dark-text'),'#30343b')>=4.5);}
  for(const color of ['#000000','#ffffff','#111111','#ff0000','#0000ff','#010203'])assert.ok(contrast(readableDarkColor(color),'#30343b')>=5);
});
