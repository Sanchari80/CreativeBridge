import React, { useContext, useState, useEffect, lazy, Suspense } from 'react';
import { AppContext } from './context/AppContext';
import { sanitizeUserProfile } from './utils/userProfile.js';

// ── Eager imports — instant load (main pages) ─────────────────
import AuthPage           from './pages/AuthPage.jsx';
import Navbar             from './components/Navbar';
import CommonDashboard    from './pages/CommonDashboard';
import HireDashboard      from './pages/HireDashboard';
import TalentDashboard    from './pages/TalentDashboard';
import PostForm           from './pages/PostForm';
import NotificationSystem from './components/NotificationSystem';

// ── Lazy imports — load on demand (secondary pages) ───────────
const ProfilePage   = lazy(()=>import('./pages/ProfilePage'));
const SearchPage    = lazy(()=>import('./pages/SearchPage'));
const ReleasePage   = lazy(()=>import('./pages/ReleasePage'));
const AdminDashboard = lazy(()=>import('./pages/AdminDashboard'));

// ── Loader spinner ────────────────────────────────────────────
const PageLoader = () => (
  <div style={{display:'flex',justifyContent:'center',alignItems:'center',height:'60vh',flexDirection:'column',gap:12}}>
    <div style={{width:44,height:44,borderRadius:'50%',border:'3px solid rgba(139,92,246,0.2)',borderTop:'3px solid #8b5cf6',animation:'spin 0.8s linear infinite'}}/>
    <p style={{color:'rgba(147,197,253,0.5)',fontSize:13,margin:0}}>Loading...</p>
    <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
  </div>
);

import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, set, onDisconnect, serverTimestamp } from "firebase/database";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyD4z9lc0igmGliK4qhwT7p5VcPp5ZHG0VM",
  authDomain: "creativebridge-88c8a.firebaseapp.com",
  projectId: "creativebridge-88c8a",
  storageBucket: "creativebridge-88c8a.firebasestorage.app",
  messagingSenderId: "576097901738",
  appId: "1:576097901738:web:5cd79c3d32d65bac2c04d3",
  databaseURL: "https://creativebridge-88c8a-default-rtdb.asia-southeast1.firebasedatabase.app/",
};

export const app = initializeApp(firebaseConfig);
export const db           = getDatabase(app);
export const storage      = getStorage(app);
export const TALENT_ROLES = ['Singer', 'Painter', 'Actor', 'Dancer'];

function App() {
  const { user, setUser, setRequests } = useContext(AppContext);
  const [showPostForm,      setShowPostForm]      = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [view,              setView]              = useState('dashboard');
  const [liveVisitors,      setLiveVisitors]      = useState(0);
  const [pendingProfile,    setPendingProfile]    = useState(null); // ← notification / search profile redirect

  useEffect(() => {
    const savedUser = localStorage.getItem('activeUser');
    if (savedUser && !user) setUser(sanitizeUserProfile(JSON.parse(savedUser)));
  }, [setUser, user]);

  // ── Read shareable work-link query params (?profile=&role=&work=) ──
  useEffect(() => {
    const params       = new URLSearchParams(window.location.search);
    const profileEmail = params.get('profile');
    const profileRole  = params.get('role');
    const workId       = params.get('work');

    if (profileEmail) {
      setView('dashboard');
      setPendingProfile({
        email:  profileEmail,
        role:   profileRole || '',
        workId: workId || null,
      });

      // Clean the URL so refreshing doesn't re-trigger the redirect
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = onValue(ref(db, 'requests'), snapshot => {
      const data = snapshot.val();
      if (data) {
        let allReqs = [];
        Object.entries(data).forEach(([ownerKey, folderData]) => {
          if (typeof folderData === 'object')
            Object.entries(folderData).forEach(([key, value]) =>
              allReqs.push({ ...value, firebaseKey: key, ownerPath: ownerKey })
            );
        });
        setRequests(allReqs);
      }
    });
    return () => unsub();
  }, [user, setRequests]);

  useEffect(() => {
    const visitorId   = Math.random().toString(36).substr(2, 9);
    const myStatusRef = ref(db, 'status/' + visitorId);
    set(myStatusRef, { online: true, lastChanged: serverTimestamp() });
    onDisconnect(myStatusRef).remove();
    const allStatusRef = ref(db, 'status');
    onValue(allStatusRef, snap => {
      setLiveVisitors(snap.exists() ? Object.keys(snap.val()).length : 0);
    });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('activeUser');
    setUser(null);
  };

  if (!user) return <AuthPage />;

  const isTalent = TALENT_ROLES.includes(user?.role);
  const isHirer  = user?.role === 'Hirer' || user?.role === 'Looking for new stories';
  const isAdmin  = user?.isAdmin === true || user?.role === 'Admin';

  return (
    <div className="app-container" style={appContainerStyle}>

      {/* ── Animated CSS Background ── */}
      <div style={bgWrapper}>
        <div className="cinematic-backdrop"></div>
      </div>

      {/* ── Navbar ── */}
      <Navbar
        view={view}
        setView={setView}
        setShowNotifications={setShowNotifications}
        showNotifications={showNotifications}
        setShowPostForm={setShowPostForm}
        handleLogout={handleLogout}
        liveVisitors={liveVisitors}
        isAdmin={isAdmin}
      />

      {/* ── Notification Panel ── */}
      {showNotifications && (
        <div style={notifPanel}>
          <div style={notifHeader}>
            <span style={{ fontWeight:800, fontFamily:"'DM Sans',sans-serif", color:'rgba(255,255,255,0.9)' }}>
              🔔 Notifications
            </span>
            <button onClick={() => setShowNotifications(false)} style={closeBtnStyle}>✕</button>
          </div>
          <NotificationSystem
            onBack={() => setShowNotifications(false)}
            onViewProfile={(profile) => {
              setShowNotifications(false);
              setView('dashboard');
              setPendingProfile(profile);
            }}
          />
        </div>
      )}

      {/* ── Post / Upload Form ── */}
      {showPostForm && <PostForm closeForm={() => setShowPostForm(false)} />}

      {/* ── Main Content ── */}
      <main style={mainStyle}>

        {/* Eager — no delay */}
        {view === 'dashboard' && (
          <CommonDashboard
            pendingProfile={pendingProfile}
            onClearPending={() => setPendingProfile(null)}
          />
        )}
        {view === 'hire'    && isHirer  && <HireDashboard />}
        {view === 'mywork'  && isTalent && <TalentDashboard />}

        {/* Lazy — only when visited */}
        <Suspense fallback={<PageLoader/>}>
          {view === 'search'  && (
            <SearchPage
              onViewProfile={(profile) => {
                setView('dashboard');
                setPendingProfile(profile);
              }}
            />
          )}
          {view === 'profile'  && <ProfilePage onBack={() => setView('dashboard')} />}
          {view === 'admin'    && isAdmin   && <AdminDashboard />}
          {view === 'releases' && <ReleasePage />}
        </Suspense>
      </main>

      {/* ── Footer ── */}
      <footer style={footerStyle}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:6,maxWidth:'100%',flexWrap:'wrap'}}>
          <img src="/SKTix.jpg" alt="SKTix logo" style={{ width:24, height:24, objectFit:'cover', borderRadius:5, opacity:0.95, flexShrink:0 }}/>
          <span style={{ fontSize:11, fontWeight:700, letterSpacing:0.6, color:'rgba(147,197,253,0.75)' }}>
            Creative Bridge · Powered by SKTix
          </span>
        </div>
        <div style={{ fontSize:'0.62rem', color:'rgba(147,197,253,0.3)', marginTop:2 }}>
          © {new Date().getFullYear()} | Connecting Creative Minds
        </div>
      </footer>
    </div>
  );
}

/* ── Styles ── */
const appContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100vh',
  position: 'relative',
};

const bgWrapper = {
  position: 'fixed',
  top: 0, left: 0,
  width: '100%', height: '100%',
  zIndex: -1,
  overflow: 'hidden',
};

// ── Dark notification panel (text clearly visible) ────────────
const notifPanel = {
  position: 'absolute',
  top: 72, right: '4%',
  width: 320, maxWidth: '94vw',
  background: 'rgba(8,10,42,0.97)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  borderRadius: 20,
  boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
  zIndex: 1001,
  padding: 16,
  border: '1px solid rgba(139,92,246,0.25)',
  maxHeight: '80vh',
  overflowY: 'auto',
  WebkitOverflowScrolling: 'touch',
};

const notifHeader = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingBottom: 10,
  borderBottom: '1px solid rgba(147,197,253,0.12)',
  marginBottom: 10,
};

const closeBtnStyle = {
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.12)',
  cursor: 'pointer',
  fontSize: 14,
  width: 28, height: 28,
  borderRadius: '50%',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  color: 'rgba(255,255,255,0.6)',
  fontWeight: 700,
};

const mainStyle = {
  padding: '24px 5%',
  flex: 1,
  position: 'relative',
  zIndex: 1,
};

const footerStyle = {
  textAlign: 'center',
  padding: '7px 12px',
  background: 'rgba(5,8,35,0.55)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  borderTop: '1px solid rgba(147,197,253,0.08)',
  marginTop: 12,
  position: 'relative',
  zIndex: 1,
};

export default App;