import React from 'react';
import { Home, MessageSquare, Clock, Bookmark, Settings, IdCard } from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab }) {
  const [time, setTime] = React.useState(new Date());

  React.useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hours = time.getHours().toString().padStart(2, '0');
  const minutes = time.getMinutes().toString().padStart(2, '0');

  return (
    <aside className="sidebar">
      <div className="logo-container" title="BookShelf Tab">
        <img style={{ width: '30px', height: '30px', rotate: '100deg' }} src="fan.png" alt="" />
      </div>

      <div className="vertical-sidebar-clock">
        <span className="clock-digit">{hours}</span>
        <span className="clock-colon">•</span>
        <span className="clock-digit">{minutes}</span>
      </div>

      <nav className="sidebar-nav">
        <button
          className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => setActiveTab('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          aria-label="Home"
        >
          <Home size={20} />
        </button>
        <button
          className={`nav-item ${activeTab === 'library' ? 'active' : ''}`}
          onClick={() => setActiveTab('library')}
          aria-current={activeTab === 'library' ? 'page' : undefined}
          aria-label="Direct Conversations"
        >
          <MessageSquare size={20} />
        </button>
        <button
          className={`nav-item ${activeTab === 'timer' ? 'active' : ''}`}
          onClick={() => setActiveTab('timer')}
          aria-current={activeTab === 'timer' ? 'page' : undefined}
          aria-label="Read Timer"
        >
          <Clock size={20} />
        </button>
        <button
          className={`nav-item ${activeTab === 'bookmarks' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookmarks')}
          aria-current={activeTab === 'bookmarks' ? 'page' : undefined}
          aria-label="Bookmarks"
        >
          <Bookmark size={20} />
        </button>
        <button
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
          aria-current={activeTab === 'settings' ? 'page' : undefined}
          aria-label="Settings"
        >
          <IdCard size={20} />
        </button>
      </nav>

      <div className="sidebar-bottom">
        <button
          className={`nav-item ${activeTab === 'more' ? 'active' : ''}`}
          onClick={() => setActiveTab('more')}
          aria-current={activeTab === 'more' ? 'page' : undefined}
          aria-label="more"
        >
          <Settings size={20} />
        </button>
      </div>
    </aside>
  );
}
