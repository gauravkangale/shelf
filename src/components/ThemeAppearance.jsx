import { useState, useEffect, useRef } from 'react';
import { Check, Moon, Sun, Monitor, RotateCcw, Search, Pipette, X } from 'lucide-react';
import { THEME_LIST, THEME_COLOR_ROLES } from '../utils/themePresets';
import './ThemeAppearance.css';

const GROUPS = [
  ['Surfaces', ['background', 'sidebar', 'panel', 'surface', 'optionBg', 'borderColor', 'welcomeCardBg']],
  ['Text', ['optionText', 'textPrimary', 'textSecondary', 'ink']],
  ['Accents', ['accentColor', 'accentSoft', 'forest', 'rust', 'brass', 'highlight', 'buttonBg', 'buttonText', 'danger', 'success']],
  ['Reading', ['cardBg', 'cardBorder', 'pageBg', 'pageText', 'bookSpine', 'bookTextLine', 'bookShadow', 'bookChapterText']],
  ['Messages', ['messageSelfBg', 'messageSelfText', 'messageOtherBg', 'messageOtherText']],
  ['Advanced', ['overlay', 'shadow', 'pickerBg', 'pickerBorder', 'pickerItemBg', 'pickerUploadBg', 'pickerDivider', 'pickerCloseBg']],
];
const SWATCHES = ['#B33933', '#C74B68', '#2F6DB2', '#2D8F83', '#A56B2C', '#2E3A2E', '#1E2022', '#5F6267', '#FCFAF2', '#EDF5FE', '#DDF4EF', '#FFFFFF'];
const MODES = [{ key: 'light', label: 'Light', Icon: Sun }, { key: 'dark', label: 'Dark', Icon: Moon }, { key: 'auto', label: 'Auto', Icon: Monitor }];
const TONES = [{ key: 'standard', label: 'Standard', desc: 'Balanced' }, { key: 'soft', label: 'Soft', desc: 'Gentler' }, { key: 'strong', label: 'Strong', desc: 'Higher contrast' }];

export default function ThemeAppearance({ themeMode, themeKey, textTone, themeOverrides, onMode, onPalette, onTone, onColor, onReset, onResetColor }) {
  const [group, setGroup] = useState('Surfaces');
  const [query, setQuery] = useState('');
  const [activeKey, setActiveKey] = useState(null);
  const [hexDraft, setHexDraft] = useState('');
  const editorRef = useRef(null);
  useEffect(() => {
    if (activeKey) editorRef.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [activeKey]);
  const preset = THEME_LIST.find(theme => theme.key === themeKey) || THEME_LIST[0];
  const allKeys = GROUPS.flatMap(([, keys]) => keys);
  const keys = query.trim() ? allKeys.filter(key => THEME_COLOR_ROLES[key].label.toLowerCase().includes(query.trim().toLowerCase())) : (GROUPS.find(([name]) => name === group)?.[1] || []);
  const valueFor = key => themeOverrides[key] || preset[key];
  const closeEditor = () => setActiveKey(null);
  const openEditor = key => {
    if (activeKey === key) { closeEditor(); return; }
    setActiveKey(key);
    setHexDraft(valueFor(key));
  };
  const changeHex = value => {
    setHexDraft(value);
    const hex = value.startsWith('#') ? value : '#' + value;
    if (/^#[0-9a-f]{6}$/i.test(hex)) onColor(activeKey, hex);
  };
  const selectSwatch = value => { setHexDraft(value); onColor(activeKey, value); };
  const normalizeHex = value => /^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff';
  const editedCount = Object.keys(themeOverrides).length;

  return <div className="ta">
    <div className="ta-title"><h2>Appearance</h2><p>Make Shelf feel like yours.</p></div>
    <section className="ta-section" aria-label="Color theme">
      <div className="ta-heading"><h3>Color theme</h3><span aria-live="polite">{preset.name}</span></div>
      <div className="ta-presets">
        {THEME_LIST.map(theme => <button type="button" aria-label={theme.name} key={theme.key}
          className="ta-preset" style={{ '--p-bg': theme.background, '--p-side': theme.sidebar, '--p-panel': theme.panel, '--p-accent': theme.accentColor, '--p-ink': theme.textPrimary }} aria-pressed={themeKey === theme.key}
          onClick={() => { if (themeKey !== theme.key) { closeEditor(); onPalette(theme); } }}>
          <span className="ta-preset-swatch" aria-hidden="true">
            <span className="ta-theme-book">
              <span className="ta-book-pages"><span/><span/><span/></span>
              <span className="ta-book-leaf"><span/><span/></span>
              <span className="ta-book-bookmark"/>
              <span className="ta-book-cover"><span/><b/></span>
            </span>
            <span className="ta-palette-dots"><span/><span/><span/><span/></span>
          </span>
          <span className="ta-preset-caption"><span>{theme.name}</span>{themeKey === theme.key && <Check size={14}/>}</span>
        </button>)}
      </div>
    </section>
    <section className="ta-section" aria-label="Display mode">
      <div className="ta-heading"><h3>Display mode</h3><span>Choose how Shelf looks</span></div>
      <div className="ta-modes">
        {MODES.map(({ key, label, Icon }) => <button key={key} type="button" title={label} aria-pressed={themeMode === key} className="ta-mode" onClick={() => onMode(key,label)}>
          <span className={'ta-mode-preview ta-mode-' + key} aria-hidden="true">
            <span className="ta-mini"><i/><i/><i/><b/><b/></span>
            {key === 'auto' && <span className="ta-mini ta-mini-dark"><i/><i/><i/><b/><b/></span>}
          </span>
          <span className="ta-mode-label"><Icon size={16}/>{label}{themeMode === key && <Check className="ta-selected" size={15}/>}</span>
        </button>)}
      </div>
    </section>
    <section className="ta-section" aria-label="Text tone">
      <div className="ta-heading"><h3>Text tone</h3><span>Adjust reading contrast</span></div>
      <div className="ta-tones">
        {TONES.map(tone => <button key={tone.key} type="button" title={tone.label} aria-pressed={textTone === tone.key} className={'ta-tone ta-tone-' + tone.key} onClick={() => onTone(tone)}>
          <span className="ta-tone-sample" aria-hidden="true">Aa</span>
          <span className="ta-tone-description"><strong>{tone.label}</strong><small>{tone.desc}</small></span>
          {textTone === tone.key && <Check className="ta-selected" size={15}/>}
        </button>)}
      </div>
    </section>
    <section className="ta-section ta-custom" aria-label="Fine tune colors">
      <div className="ta-heading"><div><h3>Fine tune colors</h3><p>Customize individual palette colors. Dark mode adapts surfaces for contrast.</p></div>
        <button type="button" className="ta-reset" onClick={() => { onReset(); closeEditor(); }} disabled={!editedCount}><RotateCcw size={14}/> Reset {editedCount ? '('+editedCount+')' : ''}</button>
      </div>
      <div className="ta-custom-tools">
        <div className="ta-group-tabs" role="group" aria-label="Color categories">
          {GROUPS.map(([name]) => <button type="button" key={name} aria-pressed={group === name && !query} onClick={() => { setGroup(name); setQuery(''); closeEditor(); }}>{name}</button>)}
        </div>
        <label className="ta-search"><Search size={15}/><input aria-label="Find a color" placeholder="Find color" value={query} onChange={e => { setQuery(e.target.value); closeEditor(); }}/></label>
      </div>
      <div className="ta-color-list">
        {keys.map(key => {
          const value = valueFor(key);
          return <button type="button" key={key} className="ta-role" aria-expanded={activeKey === key} aria-label={'Configure color for ' + THEME_COLOR_ROLES[key].label} onClick={() => openEditor(key)}>
            <span className="ta-role-swatch" style={{ backgroundColor: normalizeHex(value) }}/>
            <span className="ta-role-copy"><strong>{THEME_COLOR_ROLES[key].label}</strong><small>{value.toUpperCase()}</small></span>
            {Object.hasOwn(themeOverrides,key) && <span className="ta-edited" title="Customized"/>}
            <Pipette size={15}/>
          </button>;
        })}
        {!keys.length && <p className="ta-no-results">No matching colors.</p>}
      </div>
      {activeKey && keys.includes(activeKey) && <div ref={editorRef} className="ta-editor" aria-label={'Edit ' + THEME_COLOR_ROLES[activeKey].label}>
        <div className="ta-editor-head"><strong>{THEME_COLOR_ROLES[activeKey].label}</strong><button className="ta-icon" type="button" aria-label="Close color editor" onClick={closeEditor}><X size={16}/></button></div>
        <div className="ta-edit-fields">
          <label className="ta-native-color" title="Open color picker"><input type="color" aria-label="Choose custom color" value={normalizeHex(valueFor(activeKey))} onChange={e=>selectSwatch(e.target.value)}/></label>
          <label className="ta-hex"><span>HEX</span><input aria-label="Hex color" maxLength={7} value={hexDraft} onChange={e=>changeHex(e.target.value)} onBlur={()=>setHexDraft(valueFor(activeKey))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setHexDraft(valueFor(activeKey));}}}/></label>
          <button type="button" className="ta-reset" disabled={!Object.hasOwn(themeOverrides,activeKey)} onClick={() => { onResetColor(activeKey); setHexDraft(preset[activeKey]); }}><RotateCcw size={14}/> Reset color</button>
        </div>
        <div className="ta-swatches">{SWATCHES.map(value=><button type="button" aria-label={'Use '+value} aria-pressed={valueFor(activeKey).toLowerCase()===value.toLowerCase()} key={value} title={value} style={{backgroundColor:value}} onClick={()=>selectSwatch(value)}/>)}</div>
      </div>}
    </section>
  </div>;
}
