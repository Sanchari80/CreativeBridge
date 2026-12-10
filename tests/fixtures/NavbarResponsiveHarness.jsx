import React from 'react';
import { createRoot } from 'react-dom/client';
import Navbar from '../../src/components/Navbar.jsx';
import { AppContext } from '../../src/context/AppContext.jsx';

export const mountNavbarHarness = () => {
  const rootElement = document.createElement('div');
  rootElement.id = 'navbar-responsive-test-root';
  document.body.appendChild(rootElement);

  createRoot(rootElement).render(
    <AppContext.Provider value={{
      user: { email: 'responsive@example.com', name: 'Responsive User', role: 'Writer' },
      requests: [],
      talentRequests: [],
      adminNotifications: [],
      bidNotifications: [],
      followNotifications: [],
      markFollowNotifRead() {},
      markBidNotifRead() {},
      markAdminNotifRead() {},
    }}>
      <Navbar
        view="dashboard"
        setView={() => {}}
        setShowNotifications={() => {}}
        showNotifications={false}
        setShowPostForm={() => {}}
        handleLogout={() => {}}
        liveVisitors={4}
        isAdmin={false}
      />
    </AppContext.Provider>
  );
};
