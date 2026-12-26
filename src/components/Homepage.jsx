  // eslint-disable-next-line no-unused-vars
import React, { useState, useEffect, useRef } from 'react';
import Header from './Header';
import WelcomeCard from './WelcomeCard';
import BookShelf from './BookShelf';
  // eslint-disable-next-line no-unused-vars
import NewSeriesCollection from './NewSeriesCollection';
import RightSidebar from './RightSidebar';
import BookShortcutModal from './BookShortcutModal';
import NotesInputSection from './NotesInputSection';
import { BOOK_COLORS } from '../constants';
import { useShelfShortcuts } from '../hooks/useShelfShortcuts';
import { useIsMobile } from '../hooks/useIsMobile';

export default function Homepage({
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
  // eslint-disable-next-line no-unused-vars
  setActiveTab,
  handleCompleteLogout
}) {
  const isMobile = useIsMobile();
  // Search Engine & query states
  const [searchEngine, setSearchEngine] = useState('google'); // 'google' or 'shelf'
  const [searchQuery, setSearchQuery] = useState('');

  const { list: shortcuts, save: setShortcuts, recoveryCount, recover, message } = useShelfShortcuts();

  // Modal open/close state
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Shortcut form fields
  const [shortcutTitle, setShortcutTitle] = useState('');
  const [shortcutUrl, setShortcutUrl] = useState('');
  const [shortcutSubtitle, setShortcutSubtitle] = useState('');
  const [shortcutAuthor, setShortcutAuthor] = useState('');
  const [selectedGradient, setSelectedGradient] = useState(BOOK_COLORS[0].gradient);
  const [shortcutCustomImage, setShortcutCustomImage] = useState('');
  const [shortcutKey, setShortcutKey] = useState('');
  const [editId, setEditId] = useState(null);

  // Listen for trash-drop bookmark deletions (from Header trash zone)
  useEffect(() => {
    const handler = (e) => {
      const id = e.detail?.id;
      if (id !== undefined && id !== null) {
        setShortcuts(prev => prev.filter(s => String(s.id) !== String(id)));
      }
    };
    window.addEventListener('delete-bookmark', handler);
    return () => window.removeEventListener('delete-bookmark', handler);
  }, [setShortcuts]);

  // Handle Search submit
  const handleSearchSubmit = (e, customQuery = null) => {
    e?.preventDefault?.();
    const queryToUse = customQuery !== null ? customQuery : searchQuery;
    if (!queryToUse.trim()) return;

    if (searchEngine === 'google') {
      window.location.href = `https://google.com/search?q=${encodeURIComponent(queryToUse)}`;
    }
    setSearchQuery('');
  };



  // Open modal for new shortcut
  const openAddModal = () => {
    setEditId(null);
    setShortcutTitle('');
    setShortcutSubtitle('');
    setShortcutAuthor('');
    setShortcutUrl('');
    setShortcutKey('');
    setSelectedGradient(BOOK_COLORS[0].gradient);
    setShortcutCustomImage('');
    setIsModalOpen(true);
  };

  // Open modal for editing shortcut
  const openEditModal = (e, item) => {
    e.stopPropagation();
    setEditId(item.id);
    setShortcutTitle(item.title);
    setShortcutSubtitle(item.subtitle || '');
    setShortcutAuthor(item.author || '');
    setShortcutUrl(item.url);
    setShortcutKey(item.shortcutKey || '');
    setSelectedGradient(item.gradient);
    setShortcutCustomImage(item.customImage || '');
    setIsModalOpen(true);
  };

  // Handle saving shortcut
  const saveShortcut = async (e) => {
    e.preventDefault();
    if (!shortcutTitle.trim() || !shortcutUrl.trim()) return;

    let formattedUrl = shortcutUrl.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = `https://${formattedUrl}`;
    }

    const key = shortcutKey.trim() || shortcutTitle.trim().charAt(0).toUpperCase();

    if (editId) {
      if (!await setShortcuts(shortcuts.map(s => s.id === editId ? {
        ...s,
        title: shortcutTitle,
        subtitle: shortcutSubtitle,
        author: shortcutAuthor || 'Custom Link',
        url: formattedUrl,
        gradient: selectedGradient,
        shortcutKey: key.charAt(0).toUpperCase(),
        customImage: shortcutCustomImage
      } : s))) return;
    } else {
      const newShortcut = {
        id: Date.now(),
        title: shortcutTitle,
        subtitle: shortcutSubtitle,
        author: shortcutAuthor || 'Custom Link',
        url: formattedUrl,
        gradient: selectedGradient,
        shortcutKey: key.charAt(0).toUpperCase(),
        customImage: shortcutCustomImage
      };
      if (!await setShortcuts([...shortcuts, newShortcut])) return;
    }

    setIsModalOpen(false);
  };

  // Delete shortcut
  const deleteShortcut = async (id) => {
    if (!await setShortcuts(shortcuts.filter(s => s.id !== id))) return;
    setIsModalOpen(false);
  };

  // Close profile dropdown on window click
  useEffect(() => {
    const handleOutsideClick = () => {
      setIsProfileDropdownOpen(false);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [setIsProfileDropdownOpen]);

  // Filter shortcuts for search if shelf filter is active
  const displayedShortcuts = searchEngine === 'shelf' && searchQuery.trim()
    ? shortcuts.filter(s => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : shortcuts;

  // Infinite scroll real calendar states
  const [calendarDaysList, setCalendarDaysList] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [visibleMonthYear, setVisibleMonthYear] = useState(new Date());
  const calendarContainerRef = useRef(null);

  // Generate 200 real dates centered on today
  useEffect(() => {
    const list = [];
    const today = new Date();
    for (let i = -100; i <= 100; i++) {
      const d = new Date();
      d.setDate(today.getDate() + i);
      list.push({
        date: d,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        month: d.getMonth(),
        year: d.getFullYear(),
        id: d.toDateString()
      });
    }
  // eslint-disable-next-line react-hooks/set-state-in-effect
    setCalendarDaysList(list);
  }, []);

  // Center today's date in calendar container on load
  useEffect(() => {
    if (calendarDaysList.length > 0 && calendarContainerRef.current) {
      const container = calendarContainerRef.current;
      const index = 100; // Center today index
      const itemWidth = 54; // width (46px) + gap (8px)
      container.scrollLeft = index * itemWidth - container.clientWidth / 2 + 23;
    }
  }, [calendarDaysList]);

  // Update header month & year dynamically as user scrolls
  const handleCalendarScroll = (e) => {
    const container = e.target;
    const scrollLeft = container.scrollLeft;
    const itemWidth = 54;
    const index = Math.round((scrollLeft + container.clientWidth / 2 - 27) / itemWidth);
    if (index >= 0 && index < calendarDaysList.length) {
      setVisibleMonthYear(calendarDaysList[index].date);
    }
  };

  // Center calendar scroll position on today's date
  const goToToday = () => {
    if (calendarContainerRef.current && calendarDaysList.length > 0) {
      const container = calendarContainerRef.current;
      const index = 100; // Today index
      const itemWidth = 54;
      container.scrollTo({
        left: index * itemWidth - container.clientWidth / 2 + 23,
        behavior: 'smooth'
      });
      setSelectedDate(new Date());
    }
  };

  if (isMobile) {
    return (
      <>
        <div className="mobile-browser-layout" style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          padding: '32px 16px', height: '100%', gap: '32px', width: '100%',
          boxSizing: 'border-box'
        }}>
          {/* Logo / Branding */}
          <div style={{
            fontFamily: 'var(--serif)', fontSize: '42px', fontWeight: '700',
            color: 'var(--rust)', marginTop: '6vh', letterSpacing: '0.02em'
          }}>
            Shelf
          </div>

          {/* Search Header (Minimal Mode) */}
          <div style={{ width: '100%' }}>
            <Header
              searchEngine={searchEngine}
              setSearchEngine={setSearchEngine}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              handleSearchSubmit={handleSearchSubmit}
              mobileMinimal={true}
            />
          </div>

          {/* Shortcuts Grid */}
          <div style={{ width: '100%', marginTop: '8px' }}>
            <BookShelf
              displayedShortcuts={displayedShortcuts}
              openEditModal={openEditModal}
              openAddModal={openAddModal}
            />
          </div>
        </div>

        {/* Modal Dialog for Adding / Editing Website Shortcut book cover */}
        <BookShortcutModal
          isModalOpen={isModalOpen}
          setIsModalOpen={setIsModalOpen}
          editId={editId}
          saveShortcut={saveShortcut}
          shortcutTitle={shortcutTitle}
          setShortcutTitle={setShortcutTitle}
          shortcutSubtitle={shortcutSubtitle}
          setShortcutSubtitle={setShortcutSubtitle}
          shortcutAuthor={shortcutAuthor}
          setShortcutAuthor={setShortcutAuthor}
          shortcutUrl={shortcutUrl}
          setShortcutUrl={setShortcutUrl}
          shortcutKey={shortcutKey}
          setShortcutKey={setShortcutKey}
          selectedGradient={selectedGradient}
          setSelectedGradient={setSelectedGradient}
          shortcutCustomImage={shortcutCustomImage}
          setShortcutCustomImage={setShortcutCustomImage}
          deleteShortcut={deleteShortcut}
        />
      </>
    );
  }

  return (
    <>
      {/* Main Grid: Left Main Section & Right Side Panel */}
      <div className="main-layout">
        {/* LEFT COLUMN: Main Start Page Elements */}
        <main className="content-area">
          {/* Top Header & Search Bar */}
          <Header
            searchEngine={searchEngine}
            setSearchEngine={setSearchEngine}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            handleSearchSubmit={handleSearchSubmit}
          />

          {/* Daily Plans and Notes (above search, integrated with homepage theme) */}
          <div style={{ marginBottom: '3px' }}>
            <NotesInputSection selectedDate={selectedDate} />
          </div>



          {/* Welcome Message Card */}
          <WelcomeCard activeProfileName={activeProfile.name} />

          {message && <p role="status" style={{ color: 'var(--brass)', fontSize: 12 }}>{message}</p>}
          {recoveryCount > 0 && <button className="button" onClick={recover}>Restore {recoveryCount} browser shortcuts</button>}
          {/* Popular Book-Styled Shortcuts Grid */}
          <BookShelf
            displayedShortcuts={displayedShortcuts}
            openEditModal={openEditModal}
            openAddModal={openAddModal}
          />
        </main>

        {/* RIGHT COLUMN: User Profile & Dynamic Widgets */}
        <RightSidebar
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
          isProfileDropdownOpen={isProfileDropdownOpen}
          setIsProfileDropdownOpen={setIsProfileDropdownOpen}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          visibleMonthYear={visibleMonthYear}
          setVisibleMonthYear={setVisibleMonthYear}
          goToToday={goToToday}
          calendarDaysList={calendarDaysList}
          calendarContainerRef={calendarContainerRef}
          handleCalendarScroll={handleCalendarScroll}
          handleCompleteLogout={handleCompleteLogout}
        />
      </div>

      {/* Modal Dialog for Adding / Editing Website Shortcut book cover */}
      <BookShortcutModal
        isModalOpen={isModalOpen}
        setIsModalOpen={setIsModalOpen}
        editId={editId}
        saveShortcut={saveShortcut}
        shortcutTitle={shortcutTitle}
        setShortcutTitle={setShortcutTitle}
        shortcutSubtitle={shortcutSubtitle}
        setShortcutSubtitle={setShortcutSubtitle}
        shortcutAuthor={shortcutAuthor}
        setShortcutAuthor={setShortcutAuthor}
        shortcutUrl={shortcutUrl}
        setShortcutUrl={setShortcutUrl}
        shortcutKey={shortcutKey}
        setShortcutKey={setShortcutKey}
        selectedGradient={selectedGradient}
        setSelectedGradient={setSelectedGradient}
        shortcutCustomImage={shortcutCustomImage}
        setShortcutCustomImage={setShortcutCustomImage}
        deleteShortcut={deleteShortcut}
      />
    </>
  );
}
