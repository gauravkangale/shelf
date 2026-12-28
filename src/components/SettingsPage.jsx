import React, { useState, useEffect } from 'react';
import { Shield, Palette, Bell, Lock, UserRound, Copy, Check, Info, ChevronDown, ChevronRight, Camera, AtSign } from 'lucide-react';
import { applyTheme, DEFAULT_THEME_KEY, getSavedThemeOverrides } from '../utils/themePresets';
import ThemeAppearance from './ThemeAppearance';
import AccountIdentity from './AccountIdentity';
import './SettingsControls.css';
import { useIsMobile } from '../hooks/useIsMobile';

const notificationDefaults = { enabled: true, sound: true, desktop: true };
const privacyDefaults = { profilePublic: true, allowFriendRequests: true };

function PanelHeading({ title, description }) {
  return <header className="shelf-settings-heading"><h2>{title}</h2><p>{description}</p></header>;
}
function SettingRow({ title, description, checked, onChange, disabled }) {
  return <div className="shelf-setting-row"><div className="shelf-setting-copy"><strong>{title}</strong><small>{description}</small></div><button type="button" className="shelf-setting-toggle" role="switch" aria-label={title} aria-checked={!!checked} disabled={disabled} onClick={()=>onChange(!checked)}><span/></button></div>;
}
function SettingsGroup({ title, description, children }) {
  return <section className="shelf-settings-group"><div className="shelf-settings-group-label"><h3>{title}</h3>{description&&<p>{description}</p>}</div><div className="shelf-settings-group-body">{children}</div></section>;
}

export default function SettingsPage({ activeProfile, updateActiveProfile, onLogout }) {
  const isLoggedIn = !!localStorage.getItem('shelf_auth_token');
  const [settingSection, setSettingSection] = useState(()=>{
    const section=window.location.hash.split('/')[1];
    return isLoggedIn&&['profile','appearance','notifications','privacy','account'].includes(section)?section:isLoggedIn?'profile':'appearance';
  });
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Profile Settings State
  const [name, setName] = useState(activeProfile?.name || '');
  const [username, setUsername] = useState((activeProfile?.username || '').replace(/\s/g, ''));
  const [email, setEmail] = useState(activeProfile?.email || '');
  const [avatar, setAvatar] = useState(activeProfile?.avatar || activeProfile?.avatar_url || '');
  const [phone, setPhone] = useState(activeProfile?.phone || '');
  const [bio, setBio] = useState(activeProfile?.bio || '');

  // App Settings State
  const [themeMode, setThemeMode] = useState(localStorage.getItem('shelf_theme_mode') || 'light');
  const [themeKey, setThemeKey] = useState(localStorage.getItem('shelf_theme_key') || DEFAULT_THEME_KEY);
  const [textTone, setTextTone] = useState(localStorage.getItem('shelf_text_tone') || 'standard');
  const [themeOverrides, setThemeOverrides] = useState(() => getSavedThemeOverrides());
  const [notifications, setNotifications] = useState(notificationDefaults);
  const [privacy, setPrivacy] = useState(privacyDefaults);
  const [preferenceStatus, setPreferenceStatus] = useState('loading');
  const [preferenceSaving, setPreferenceSaving] = useState(false);
  const [preferenceReload, setPreferenceReload] = useState(0);
  const [copiedId, setCopiedId] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  useEffect(()=>{
    const token=localStorage.getItem('shelf_auth_token');
    if (!token) return;
    const controller=new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreferenceStatus('loading');
    fetch(`${import.meta.env.VITE_API_BASE_URL}/api/preferences`,{headers:{Authorization:`Bearer ${token}`},signal:controller.signal})
      .then(response=>{if(!response.ok) throw new Error('Unable to load preferences');return response.json();})
      .then(data=>{
        if(controller.signal.aborted || localStorage.getItem('shelf_auth_token')!==token)return;
        const nextNotifications={...notificationDefaults,...data.preferences?.notifications};
        const nextPrivacy={...privacyDefaults,...data.preferences?.privacy};
        setNotifications(nextNotifications);setPrivacy(nextPrivacy);
        localStorage.setItem('shelf_notifications',JSON.stringify(nextNotifications));
        localStorage.setItem('shelf_privacy',JSON.stringify(nextPrivacy));
        setPreferenceStatus('ready');
      }).catch(()=>{if(!controller.signal.aborted)setPreferenceStatus('error');});
    return ()=>controller.abort();
  },[activeProfile?.id,preferenceReload]);

  const fileInputRef = React.useRef(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(activeProfile?.name || '');
    setUsername((activeProfile?.username || '').replace(/\s/g, ''));
    setEmail(activeProfile?.email || '');
    setAvatar(activeProfile?.avatar || activeProfile?.avatar_url || '');
    setAvatarFailed(false);
    setPhone(activeProfile?.phone || '');
    setBio(activeProfile?.bio || '');
  }, [activeProfile]);

  useEffect(() => {
    applyTheme(themeKey, textTone, themeOverrides);
    localStorage.setItem('shelf_theme_key', themeKey);
    localStorage.setItem('shelf_text_tone', textTone);
    localStorage.setItem('shelf_theme_overrides', JSON.stringify(themeOverrides));
  }, [themeKey, textTone, themeOverrides]);

  useEffect(() => {
    if (!isLoggedIn && settingSection !== 'appearance') {
  // eslint-disable-next-line react-hooks/set-state-in-effect
      setSettingSection('appearance');
    }
  }, [isLoggedIn, settingSection]);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    localStorage.setItem('shelf_theme_mode', themeMode);
  }, [themeMode]);

  // URL Hash Sync for Settings Sections (Back & Forth navigation support)
  useEffect(() => {
    if (settingSection) {
      window.location.hash = `more/${settingSection}`;
    }
  }, [settingSection]);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash.startsWith('more/')) {
        const section = hash.split('more/')[1];
        const validSections = ['profile', 'appearance', 'notifications', 'privacy', 'account'];
        if (validSections.includes(section)) {
          setSettingSection(section);
        }
      }
    };

    window.addEventListener('hashchange', handleHash);
    handleHash(); // Run on mount
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) { setFeedback('error: Choose an image smaller than 10 MB.'); e.target.value=''; return; }
      setAvatarFailed(false);
      const reader = new FileReader();
      reader.onload = (event) => {
        const rawBase64 = event.target.result;
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            const MAX = 400;
            let w = img.width;
            let h = img.height;

            if (w > h && w > MAX) {
              h = (h * MAX) / w;
              w = MAX;
            } else if (h > MAX) {
              w = (w * MAX) / h;
              h = MAX;
            }

            canvas.width = w;
            canvas.height = h;

            const ctx = canvas.getContext("2d");
            if (!ctx) return setAvatar(rawBase64);

            ctx.drawImage(img, 0, 0, w, h);
            const compressed = canvas.toDataURL("image/jpeg", 0.7);
            setAvatar(compressed);
  // eslint-disable-next-line no-unused-vars
          } catch (err) {
            setAvatar(rawBase64);
          }
        };
        img.onerror = () => setAvatar(rawBase64);
        img.src = rawBase64;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback('');

    if (!username.trim() || !/^[a-zA-Z0-9_]{3,15}$/.test(username.trim())) {
      setFeedback('error: Username must be 3-15 characters (letters, numbers, underscores only)');
      setLoading(false);
      return;
    }

    const result = await updateActiveProfile(name, username, email, avatar, phone, bio);
    if (result?.success) {
      setFeedback('success: Profile updated successfully');
      setTimeout(() => setFeedback(''), 3000);
    } else {
      setFeedback(`error: ${result?.error || 'Failed to update profile'}`);
    }
    setLoading(false);
  };

  const savePreference = async (section, key, value) => {
    const token=localStorage.getItem('shelf_auth_token');
    if (!token || preferenceSaving || preferenceStatus !== 'ready') return;
    const current=section==='privacy'?privacy:notifications;
    const next={...current,[key]:value};
    setPreferenceSaving(true);setFeedback('');
    try {
      const response=await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/preferences`,{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
        body:JSON.stringify({preferences:{[section]:next}})
      });
      if(!response.ok)throw new Error('Unable to save changes');
      if(localStorage.getItem('shelf_auth_token')!==token)return;
      if(section==='privacy')setPrivacy(next);else setNotifications(next);
      localStorage.setItem(`shelf_${section}`,JSON.stringify(next));
      setFeedback('success: Preferences saved');
      setTimeout(()=>setFeedback(''),2600);
    }catch{setFeedback('error: Changes not saved. Try again.');}
    finally{setPreferenceSaving(false);}
  };
  const preferenceNotice = () => preferenceStatus === 'ready' ? <span className="shelf-settings-sync" role="status">{preferenceSaving?'Saving…':'Changes save automatically'}</span> : <div className="shelf-settings-note" role="status"><Info size={17}/>{preferenceStatus==='loading'?'Loading your preferences…':<>Could not load preferences. <button type="button" onClick={()=>setPreferenceReload(n=>n+1)}>Retry</button></>}</div>;

  const updateThemeOverride = (key, value) => {
    setThemeOverrides(prev => ({ ...prev, [key]: value }));
  };

  const resetThemeOverrides = () => {
    setThemeOverrides({});
    localStorage.removeItem('shelf_theme_overrides');
  };

  const handleLogout = () => { setShowLogout(false); onLogout?.(); };
  const copyAccountId = async () => {
    try { await navigator.clipboard.writeText(activeProfile.id); setCopiedId(true); setTimeout(()=>setCopiedId(false),1800); }
    catch { setFeedback('error: Clipboard unavailable'); }
  };

  const profileDirty = name !== (activeProfile?.name || '') || username !== (activeProfile?.username || '').replace(/\s/g,'') || bio !== (activeProfile?.bio || '') || avatar !== (activeProfile?.avatar || activeProfile?.avatar_url || '');
  const resetProfile = () => { setName(activeProfile?.name||'');setUsername((activeProfile?.username||'').replace(/\s/g,''));setBio(activeProfile?.bio||'');setAvatar(activeProfile?.avatar||activeProfile?.avatar_url||'');setAvatarFailed(false);setFeedback(''); };
  const renderProfileSection = () => (
    <section className="shelf-settings-panel">
      <PanelHeading title="Profile" description="Manage how you appear to other readers."/>
      <form onSubmit={handleProfileUpdate} className="shelf-profile-form">
        <SettingsGroup title="Profile photo" description="A picture readers can recognize.">
          <div className="shelf-profile-photo-row">
            <span className="shelf-profile-photo">{avatar&&!avatarFailed?<img key={avatar} src={avatar} alt="Profile photo" referrerPolicy="no-referrer" onError={()=>setAvatarFailed(true)}/>:<span aria-label="Profile initials">{(name||'Shelf').trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join('')}</span>}</span>
            <div className="shelf-photo-actions"><button type="button" className="shelf-settings-button" onClick={()=>fileInputRef.current?.click()}><Camera size={15}/> Change photo</button><small>Image up to 10 MB</small></div>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" hidden/>
          </div>
        </SettingsGroup>
        <SettingsGroup title="Personal information" description="Your name and public Shelf handle.">
          <div className="shelf-form-grid"><label className="shelf-field">Full name<input type="text" value={name} required maxLength={200} autoComplete="name" onChange={e=>setName(e.target.value)}/></label>
          <label className="shelf-field">Username<span className="shelf-prefixed-field"><AtSign size={15}/><input type="text" value={username} required minLength={3} maxLength={15} autoComplete="username" onChange={e=>setUsername(e.target.value.replace(/\s/g,''))}/></span></label>
          <label className="shelf-field shelf-field-wide">Bio<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={160} placeholder="A little about you…" rows={3}/><span className="shelf-input-caption">{bio.length}/160</span></label></div>
        </SettingsGroup>
        <SettingsGroup title="Email address" description="Your verified sign-in email."><label className="shelf-field shelf-readonly-field"><span className="sr-only">Email address</span><span className="shelf-prefixed-field"><Lock size={15}/><input type="email" value={email} readOnly autoComplete="email"/></span><small>Email changes require verification.</small></label></SettingsGroup>
        <div className="shelf-settings-footer"><span role="status">{profileDirty?'Unsaved changes':'All changes saved'}</span><div><button type="button" className="shelf-settings-button" onClick={resetProfile} disabled={!profileDirty||loading}>Discard</button><button type="submit" className="shelf-settings-primary" disabled={!profileDirty||loading}>{loading?'Saving…':'Save changes'}</button></div></div>
      </form>
    </section>
  );

  const renderAppearanceSection = () => (
    <ThemeAppearance themeMode={themeMode} themeKey={themeKey} textTone={textTone} themeOverrides={themeOverrides}
      onMode={key => {
        setThemeMode(key);
      }}
      onPalette={color => {
        setThemeKey(color.key);
        setThemeOverrides({});
        localStorage.removeItem('shelf_theme_overrides');
      }}
      onTone={option => {
        setTextTone(option.key);
      }}
      onColor={updateThemeOverride} onReset={resetThemeOverrides} onResetColor={key => {
        setThemeOverrides(prev => { const next = { ...prev }; delete next[key]; return next; });
      }}/>
  );

  const renderNotificationsSection = () => (
    <section className="shelf-settings-panel">
      <PanelHeading title="Notifications" description="Manage notifications and how they are delivered."/>
      <SettingsGroup title="General" description="Control your notifications.">
        <SettingRow title="Enable notifications" description="Receive updates and messages from Shelf." checked={notifications.enabled} disabled={preferenceSaving||preferenceStatus!=='ready'} onChange={value=>savePreference('notifications','enabled',value)}/>
      </SettingsGroup>
      <SettingsGroup title="Delivery" description="Choose how notifications reach you.">
        <SettingRow title="Sound effects" description="Play a sound for new notifications." checked={notifications.sound} disabled={preferenceSaving||preferenceStatus!=='ready'||!notifications.enabled} onChange={value=>savePreference('notifications','sound',value)}/>
        <SettingRow title="Desktop notifications" description="Show system alerts when your browser permits them." checked={notifications.desktop} disabled={preferenceSaving||preferenceStatus!=='ready'||!notifications.enabled} onChange={value=>savePreference('notifications','desktop',value)}/>
      </SettingsGroup>
      <div className="shelf-settings-footer">{preferenceNotice()}</div>
    </section>
  );
  const renderPrivacySection = () => (
    <section className="shelf-settings-panel">
      <PanelHeading title="Privacy & Security" description="Manage your visibility and connections."/>
      <SettingsGroup title="Visibility" description="Decide who can see your profile.">
        <SettingRow title="Public profile" description="Allow other readers to discover and view your profile." checked={privacy.profilePublic} disabled={preferenceSaving||preferenceStatus!=='ready'} onChange={value=>savePreference('privacy','profilePublic',value)}/>
      </SettingsGroup>
      <SettingsGroup title="Connections" description="Control incoming requests.">
        <SettingRow title="Friend requests" description="Allow other readers to send you connection requests." checked={privacy.allowFriendRequests} disabled={preferenceSaving||preferenceStatus!=='ready'} onChange={value=>savePreference('privacy','allowFriendRequests',value)}/>
        <details className="shelf-privacy-details"><summary><span>About profile privacy</span><ChevronDown size={16}/></summary><p>Changing visibility or friend-request preferences does not delete existing conversations or connections.</p></details>
      </SettingsGroup>
      <div className="shelf-settings-footer">{preferenceNotice()}</div>
    </section>
  );
  const renderAccountSection = () => (
    <section className="shelf-settings-panel">
      <PanelHeading title="Account" description="Manage your Shelf account and current session."/>
      <SettingsGroup title="Account details" description="The identity currently signed in.">
        <div className="shelf-account-card"><AccountIdentity profile={activeProfile}/></div>
        <div className="shelf-setting-row"><div className="shelf-setting-copy"><strong>Account ID</strong><code>{activeProfile?.id ? `ID-${activeProfile.id.slice(0,8).toUpperCase()}` : 'GUEST-001'}</code></div><button type="button" aria-label="Copy account ID" className="shelf-settings-button" onClick={copyAccountId} disabled={!activeProfile?.id}>{copiedId?<Check size={15}/>:<Copy size={15}/>} {copiedId?'Copied':'Copy ID'}</button></div>
      </SettingsGroup>
      <SettingsGroup title="Session" description="Manage access on this browser.">
        <div className="shelf-setting-row"><div className="shelf-setting-copy"><strong>This browser</strong><small className="shelf-active-status"><span/>Signed in</small></div>{!showLogout?<button type="button" className="shelf-settings-button shelf-settings-danger" onClick={()=>setShowLogout(true)}>Sign out</button>:<div className="shelf-session-confirm"><button type="button" className="shelf-settings-button" onClick={()=>setShowLogout(false)}>Cancel</button><button type="button" className="shelf-settings-button shelf-settings-danger" onClick={handleLogout}>Confirm sign out</button></div>}</div>
      </SettingsGroup>
    </section>
  );

  const sections = [
    { id: 'profile', label: 'Profile', icon: UserRound, render: renderProfileSection },
    { id: 'appearance', label: 'Appearance', icon: Palette, render: renderAppearanceSection },
    { id: 'notifications', label: 'Notifications', icon: Bell, render: renderNotificationsSection },
    { id: 'privacy', label: 'Privacy & Security', icon: Shield, render: renderPrivacySection },
    { id: 'account', label: 'Account', icon: Lock, render: renderAccountSection }
  ].filter(sec => isLoggedIn || sec.id === 'appearance');

  const isMobile = useIsMobile();

  const currentSection=sections.find(section=>section.id===settingSection);
  return <div className={`shelf-settings-shell${settingSection==='appearance'?' shelf-settings-shell--appearance':''}${isMobile?' shelf-settings-shell--mobile':''}`}>
      <aside className="shelf-settings-nav"><h2>Settings</h2><nav aria-label="Settings sections">{sections.map(section=>{const Icon=section.icon;return <button key={section.id} type="button" aria-current={settingSection===section.id?'page':undefined} onClick={()=>{setSettingSection(section.id);setFeedback('');}}><Icon size={17} strokeWidth={1.75}/><span>{section.label}</span></button>;})}</nav></aside>
      <main className="shelf-settings-main">
        {settingSection!=='appearance'&&<nav className="shelf-settings-breadcrumb" aria-label="Current setting"><span>Settings</span><ChevronRight size={13}/><span aria-current="page">{currentSection?.label}</span></nav>}
        {feedback&&<div role="status" className={`shelf-settings-feedback ${feedback.startsWith('error')?'is-error':''}`}>{feedback.startsWith('error')?<Info size={16}/>:<Check size={16}/>} {feedback.replace(/^(success|error):\s*/,'')}</div>}
        {currentSection?.render()}
      </main>
    </div>;
}
