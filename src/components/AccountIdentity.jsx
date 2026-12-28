import { UserRound } from 'lucide-react';
import './AccountIdentity.css';

function hasGooglePhoto(profile) {
  try {
    const url = new URL(profile?.avatar || profile?.avatar_url || '');
    return url.protocol === 'https:' && (url.hostname === 'googleusercontent.com' || url.hostname.endsWith('.googleusercontent.com'));
  } catch { return false; }
}

export function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" width="14" height="14"><path fill="#4285F4" d="M43.6 20.5H24v8h11.3a12 12 0 0 1-4.2 6.4l6.8 5.2c4-3.7 6.3-9.1 6.3-15.8 0-1.3-.2-2.6-.6-3.8Z"/><path fill="#34A853" d="M24 44c5.6 0 10.4-1.8 13.9-5l-6.8-5.2C29.2 35.1 26.8 36 24 36a12 12 0 0 1-11.3-8.2l-7 5.4C9.2 39.7 16.1 44 24 44Z"/><path fill="#FBBC05" d="M12.7 27.8a12.4 12.4 0 0 1 0-7.6l-7-5.4a20 20 0 0 0 0 18.4Z"/><path fill="#EA4335" d="M24 12c3.1 0 5.8 1.1 8 3.1l6-6A19.2 19.2 0 0 0 24 4C16.1 4 9.2 8.3 5.7 14.8l7 5.4A12 12 0 0 1 24 12Z"/></svg>;
}

export default function AccountIdentity({ profile, compact = false }) {
  const googlePhoto = hasGooglePhoto(profile);
  const googleSignIn = profile?.authProvider === 'google';
  const guest = !profile || profile.id === 'guest';
  const src = profile?.avatar || profile?.avatar_url || '/profile.jpeg';
  return <span className={`shelf-identity${compact ? ' shelf-identity--compact' : ''}`}>
    <span className="shelf-identity-portrait"><img src={src} alt="" referrerPolicy="no-referrer" onError={event => { if (!event.currentTarget.src.endsWith('/profile.jpeg')) event.currentTarget.src='/profile.jpeg'; }}/>{(googlePhoto || googleSignIn) && !guest && <span className="shelf-identity-google" title={googleSignIn ? 'Signed in with Google' : 'Google profile photo'}><GoogleMark/></span>}</span>
    <span className="shelf-identity-copy"><strong>{profile?.name || 'Guest User'}</strong><small>{guest ? 'Sign in to Shelf' : compact ? (googleSignIn ? 'Google account' : googlePhoto ? 'Google profile' : profile.username ? '@'+profile.username : 'Shelf member') : (profile.email || (profile.username ? '@'+profile.username : 'Shelf member'))}</small></span>
    {!compact && !guest && <span className="shelf-identity-tag">{googleSignIn || googlePhoto ? <GoogleMark/> : <UserRound size={14}/>} {googleSignIn ? 'Google sign-in' : googlePhoto ? 'Google photo' : 'Shelf account'}</span>}
  </span>;
}
