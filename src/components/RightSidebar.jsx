import React from 'react';
import { flushSync } from 'react-dom';
import { Pencil, CircleX, Sun, Moon, Monitor, Palette, Check } from 'lucide-react';
import ProfileSwitcher from './ProfileSwitcher';
import AccountIdentity from './AccountIdentity';
import CalendarTimeline from './CalendarTimeline';
import FriendsList from './FriendsList';
import NotesListSection from './NotesListSection';
import { useAlert } from '../context/useAlert';
import { applyTheme, DEFAULT_THEME_KEY, THEME_LIST } from '../utils/themePresets';

export default function RightSidebar({
  activeProfile,
  profileAccounts,
  switchProfileAccount,
  isEditingProfileAccounts,
  setIsEditingProfileAccounts,
  deleteProfileAccount,
  isAddingProfileAcc,
  setIsAddingProfileAcc,
  addProfileAccount,
  newProfileAccName,
  setNewProfileAccName,
  newProfileAccEmail,
  setNewProfileAccEmail,
  newProfileAccAvatar,
  setNewProfileAccAvatar,
  isProfileDropdownOpen,
  setIsProfileDropdownOpen,
  selectedDate,
  setSelectedDate,
  visibleMonthYear,
  setVisibleMonthYear,
  goToToday,
  calendarDaysList,
  calendarContainerRef,
  handleCalendarScroll,
  handleCompleteLogout
}) {
  const { cConfirm } = useAlert();
  const [displayMode, setDisplayMode] = React.useState(() => localStorage.getItem("shelf_theme_mode") || "light");
  const [paletteKey, setPaletteKey] = React.useState(() => localStorage.getItem("shelf_theme_key") || DEFAULT_THEME_KEY);
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  const transitionActive = React.useRef(false);
  const modeNames = { dark: "Dark", light: "Light", auto: "System" };
  const nextMode = { dark: "light", light: "auto", auto: "dark" }[displayMode] || "light";

  const toggleDisplayMode = (event) => {
    if (transitionActive.current) return;
    const change = () => {
      document.documentElement.dataset.theme = nextMode;
      localStorage.setItem("shelf_theme_mode", nextMode);
      setDisplayMode(nextMode);
    };
    const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = (mode) => mode === "dark" || (mode === "auto" && preferredDark);
    if (isDark(displayMode) === isDark(nextMode) || !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      change();
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    transitionActive.current = true;
    root.classList.add("shelf-theme-transition");
    const transition = document.startViewTransition(() => flushSync(change));
    transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(${radius}px at ${x}px ${y}px)`, `circle(0px at ${x}px ${y}px)`] },
        { duration: 360, easing: "cubic-bezier(.25,.8,.25,1)", fill: "both", pseudoElement: "::view-transition-old(root)" }
      );
    }).catch(() => {});
    transition.finished.catch(() => {}).finally(() => {
      root.classList.remove("shelf-theme-transition");
      transitionActive.current = false;
    });
  };
  const changePalette = (key) => {
    if (key !== paletteKey) {
      localStorage.setItem("shelf_theme_key", key);
      localStorage.removeItem("shelf_theme_overrides");
      applyTheme(key, localStorage.getItem("shelf_text_tone") || "standard", {});
      setPaletteKey(key);
    }
    setPaletteOpen(false);
  };

  const DEFAULT_BOOK = {
    title: 'The Divine Segregation',
    currentPage: '163',
    totalPages: '300',
    description: 'The dark purple device fused to his left eye granted him omnipotent vision. A technology that could teleport anything directly into his desired location.',
    author: 'grvua'
  };

  const [book, setBook] = React.useState(DEFAULT_BOOK);
  const [isEditing, setIsEditing] = React.useState(false);

  const [editTitle, setEditTitle] = React.useState('');
  const [editCurrentPage, setEditCurrentPage] = React.useState('');
  const [editTotalPages, setEditTotalPages] = React.useState('');
  const [editDesc, setEditDesc] = React.useState('');
  const [editAuthor, setEditAuthor] = React.useState('');
  const [notification, setNotification] = React.useState('');

  const confirmDeleteLocalData = async () => {
    const confirmed = await cConfirm(
      "Clear Local Data?",
      "Are you sure you want to clear your local heavy data (books, notes)? This won't affect your main account info.",
      "Clear Data",
      "Cancel"
    );
    if (confirmed) {
      handleDeleteLocalData();
    }
  };

  const handleDeleteLocalData = async () => {
    const token = localStorage.getItem('shelf_auth_token');
    if (!token) return;

    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/local-data`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNotification('Local data cleared successfully!');
        setTimeout(() => setNotification(''), 3000);
        localStorage.removeItem(`current_book_${activeProfile.email}`);
        setBook(DEFAULT_BOOK);
        window.dispatchEvent(new Event('notes-updated'));
      } else {
        setNotification('Failed to clear data.');
        setTimeout(() => setNotification(''), 3000);
      }
      // eslint-disable-next-line no-unused-vars
    } catch (err) {
      setNotification('Error clearing data.');
      setTimeout(() => setNotification(''), 3000);
    }
  };


  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsEditing(false);

    // First, try local storage as a quick fallback to avoid UI flashing
    const localBook = localStorage.getItem(`current_book_${activeProfile.email}`);
    if (localBook) {
      try {
        setBook(JSON.parse(localBook));
      } catch {
        setBook(DEFAULT_BOOK);
      }
    } else {
      setBook(DEFAULT_BOOK);
    }

    // Then, fetch real data from backend
    const fetchBook = async () => {
      const token = localStorage.getItem('shelf_auth_token');
      if (!token) return;
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/books/current`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.book && data.book.title) {
            setBook(data.book);
            // Cache locally
            localStorage.setItem(`current_book_${activeProfile.email}`, JSON.stringify(data.book));
          }
        }
        // eslint-disable-next-line no-unused-vars
      } catch (err) {
        // Silently ignore network errors
      }
    };

    fetchBook();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile]);

  const handleSaveBook = async (e) => {
    e.preventDefault();

    const updatedBook = {
      title: editTitle.trim(),
      currentPage: editCurrentPage.trim(),
      totalPages: editTotalPages.trim(),
      description: editDesc.trim(),
      author: editAuthor.trim(),
    };

    setBook(updatedBook);

    // Save for this profile locally for immediate feedback
    localStorage.setItem(
      `current_book_${activeProfile.email}`,
      JSON.stringify(updatedBook)
    );

    setIsEditing(false);

    // Save to backend
    const token = localStorage.getItem('shelf_auth_token');
    if (token) {
      try {
        await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/books/current`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(updatedBook)
        });
      } catch (err) {
        console.error('Failed to sync book to server', err);
      }
    }
  };
  const startEditing = () => {
    setEditTitle(book.title);
    setEditCurrentPage(book.currentPage);
    setEditTotalPages(book.totalPages);
    setEditDesc(book.description);
    setEditAuthor(book.author);
    setIsEditing(true);
  };

  return (
    <aside className="info-sidebar">
      {/* 1. Profile Area */}
      <div className="profile-area">
        <div className="profile-appearance" onKeyDown={(e) => { if (e.key === "Escape") setPaletteOpen(false); }}>
          <button className="profile-nova-switch" type="button"
            aria-label={`Display mode: ${modeNames[displayMode] || "Light"}. Switch to ${modeNames[nextMode]}`}
            title={`Current: ${modeNames[displayMode] || "Light"} · Click for ${modeNames[nextMode]}`} onClick={toggleDisplayMode}>
            <span key={displayMode} className="profile-nova-knob" aria-hidden="true">
              {displayMode === "dark" ? <Moon size={14} /> : displayMode === "auto" ? <Monitor size={14} /> : <Sun size={14} />}
            </span>
          </button>
          <button className="profile-appearance-button" type="button" aria-label="Change color theme" aria-expanded={paletteOpen}
            title="Change color theme" onClick={() => setPaletteOpen(open => !open)}>
            <Palette size={18} />
          </button>
          {paletteOpen && <div className="profile-theme-picker" aria-label="Color themes">
            {THEME_LIST.map(theme => <button key={theme.key} type="button" className="profile-theme-option" aria-pressed={paletteKey === theme.key}
              onClick={() => changePalette(theme.key)} title={theme.name}>
              <span className="profile-theme-swatch" style={{ background: theme.background, borderColor: theme.accentColor }} />
              <span>{theme.name}</span>
              {paletteKey === theme.key && <Check size={14} />}
            </button>)}
          </div>}
        </div>
        <button
          className="clear-data-icon"
          style={{ width: '28px', height: '28px', cursor: 'pointer', background: 'var(--option-bg)', border: 'none', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}
          title="Clear Local Data"
          onClick={(e) => {
            e.stopPropagation();
            confirmDeleteLocalData();
          }}
        >
          <CircleX
            size={20}
            color="#dc2626"
            strokeWidth={3}
          />
        </button>
        <button type="button" className="user-profile shelf-profile-trigger" aria-label="Account profile" aria-expanded={isProfileDropdownOpen}
          onClick={event=>{event.stopPropagation();setIsProfileDropdownOpen(open=>!open);}}>
          <AccountIdentity profile={activeProfile} compact/>
        </button>

        {notification && (
          <div style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            background: 'var(--forest-deep)',
            color: 'var(--library-card-bg)',
            padding: '12px 24px',
            borderRadius: '8px',
            fontFamily: 'var(--sans)',
            fontSize: '14px',
            fontWeight: '500',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            zIndex: 1000,
            animation: 'fadeIn 0.3s ease'
          }}>
            {notification}
          </div>
        )}

        {/* Profile Switcher Popup Dropdown */}
        {isProfileDropdownOpen && (
          <ProfileSwitcher
            activeProfile={activeProfile}
            profileAccounts={profileAccounts}
            switchProfileAccount={switchProfileAccount}
            isEditingProfileAccounts={isEditingProfileAccounts}
            setIsEditingProfileAccounts={setIsEditingProfileAccounts}
            deleteProfileAccount={deleteProfileAccount}
            isAddingProfileAcc={isAddingProfileAcc}
            setIsAddingProfileAcc={setIsAddingProfileAcc}
            addProfileAccount={addProfileAccount}
            newProfileAccName={newProfileAccName}
            setNewProfileAccName={setNewProfileAccName}
            newProfileAccEmail={newProfileAccEmail}
            setNewProfileAccEmail={setNewProfileAccEmail}
            newProfileAccAvatar={newProfileAccAvatar}
            setNewProfileAccAvatar={setNewProfileAccAvatar}
            handleCompleteLogout={handleCompleteLogout}
          />
        )}
      </div>

      {/* 2. Current Book Info Card */}
      <section className="current-book-card" style={{ position: 'relative' }}>
        {isEditing ? (
          <form onSubmit={handleSaveBook} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              type="text"
              className="form-input"
              style={{ fontSize: '13px', padding: '6px 8px' }}
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              placeholder="Book Title"
              required
            />
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="number"
                className="form-input"
                style={{ flex: 1, fontSize: '13px', padding: '6px 8px' }}
                value={editCurrentPage}
                onChange={e => setEditCurrentPage(e.target.value)}
                placeholder="Page"
                required
              />
              <input
                type="number"
                className="form-input"
                style={{ flex: 1, fontSize: '13px', padding: '6px 8px' }}
                value={editTotalPages}
                onChange={e => setEditTotalPages(e.target.value)}
                placeholder="Total"
                required
              />
            </div>
            <textarea
              className="form-input"
              style={{ minHeight: '60px', resize: 'vertical', fontSize: '13px', padding: '6px 8px' }}
              value={editDesc}
              onChange={e => setEditDesc(e.target.value)}
              placeholder="Description"
              required
            />
            <input
              type="text"
              className="form-input"
              style={{ fontSize: '13px', padding: '6px 8px' }}
              value={editAuthor}
              onChange={e => setEditAuthor(e.target.value)}
              placeholder="Author"
              required
            />
            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', marginTop: '4px' }}>
              <button type="button" className="engine-pill" style={{ padding: '4px 10px' }} onClick={() => setIsEditing(false)}>Cancel</button>
              <button type="submit" className="engine-pill active" style={{ padding: '4px 10px' }}>Save</button>
            </div>
          </form>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <h2 className="current-book-title">{book.title}</h2>
              <button
                className="pencil-edit-icon"
                style={{
                  opacity: 1,
                  position: "static",
                  width: "22px",
                  height: "22px",
                  cursor: "pointer",
                }}
                onClick={startEditing}
                title="Edit Book Details"
              >
                <Pencil size={10} />
              </button>
            </div>
            <div className="page-progress">
              <span className="active-num">{book.currentPage}</span>
              <span className="total-num">/ {book.totalPages} pages</span>
            </div>
            <p className="current-book-description">{book.description}</p>
            <div className="author-signature">- {book.author}</div>
          </>
        )}
      </section>

      <CalendarTimeline
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        visibleMonthYear={visibleMonthYear}
        setVisibleMonthYear={setVisibleMonthYear}
        goToToday={goToToday}
        calendarDaysList={calendarDaysList}
        calendarContainerRef={calendarContainerRef}
        handleCalendarScroll={handleCalendarScroll}
      />

      {/* 4. Plans List (Note Pills) */}
      <NotesListSection selectedDate={selectedDate} />

      {/* 5. Friends List */}
      <FriendsList />
    </aside>
  );
}
