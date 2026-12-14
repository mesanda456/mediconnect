import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Heart, Users, UserCheck, Calendar, LogOut, FileText, Settings,
  Bell, Brain, LayoutDashboard, Receipt, Search, Moon, Sun, Menu, X, ListOrdered
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import API, { resolveAssetUrl } from '../api/axios';
import { isSameDayISO } from '../utils/dateUtils';
import CommandPalette from './CommandPalette';

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();

  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const dropdownRef = useRef(null);

  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/patients', label: 'Patients', icon: Users },
    { to: '/doctors', label: 'Doctors', icon: UserCheck },
    { to: '/appointments', label: 'Appointments', icon: Calendar },
    { to: '/medical-records', label: 'Records', icon: FileText },
    { to: '/billing', label: 'Billing', icon: Receipt },
    { to: '/ai-analyzer', label: 'AI Triage', icon: Brain },
    { to: '/queue-manager', label: 'Queue', icon: ListOrdered },
  ];

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let mounted = true;
    const fetchNotifications = async () => {
      try {
        const res = await API.get('/appointments');
        if (!mounted) return;
        const upcoming = (res.data || []).filter((a) => {
          if (a.status === 'CANCELLED' || a.status === 'COMPLETED') return false;
          return isSameDayISO(a.appointmentDate, 0) || isSameDayISO(a.appointmentDate, 1);
        });
        setNotifications(upcoming);
      } catch {
        // Ignore transient polling failures
      }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const avatarUrl = resolveAssetUrl(user?.avatar);

  return (
    <>
      <nav className="sticky top-0 z-40 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-600 dark:from-gray-900 dark:via-gray-900 dark:to-slate-900 text-white shadow-md border-b border-white/10 dark:border-gray-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-16 gap-2">

            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center group-hover:bg-white/25 transition-colors">
                <Heart className="w-5 h-5 text-white" />
              </div>
              <div className="leading-tight">
                <span className="text-base font-bold tracking-tight block">MediConnect</span>
                <span className="text-[10px] text-blue-100/80 dark:text-gray-400 hidden sm:block">Smart Hospital Suite</span>
              </div>
            </Link>

            {/* Desktop Nav Links */}
            <div className="hidden lg:flex items-center gap-1">
              {links.map(({ to, label, icon: Icon }) => {
                const isActive = location.pathname === to;
                return (
                  <Link
                    key={to}
                    to={to}
                    title={label}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all text-xs font-medium ${
                      isActive
                        ? 'bg-white/20 text-white shadow-xs'
                        : 'text-blue-100 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Quick Search Trigger */}
              <button
                onClick={() => setPaletteOpen(true)}
                title="Quick Search (Ctrl+K)"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-blue-100 transition-colors border border-white/10"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Search</span>
                <kbd className="hidden xl:inline px-1.5 py-0.5 text-[10px] rounded bg-black/20 text-white/80 font-mono">
                  Ctrl K
                </kbd>
              </button>

              {/* Dark Mode Toggle */}
              <button
                onClick={toggleDarkMode}
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex items-center justify-center w-9 h-9 rounded-xl hover:bg-white/15 transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Bell Notifications */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  title="Upcoming appointments"
                  className="relative flex items-center justify-center w-9 h-9 rounded-xl hover:bg-white/15 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {notifications.length > 0 && (
                    <span className="absolute top-1 right-1 bg-rose-500 text-white text-[9px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center font-bold ring-2 ring-blue-600 dark:ring-gray-900">
                      {notifications.length > 9 ? '9+' : notifications.length}
                    </span>
                  )}
                </button>

                {showDropdown && (
                  <div className="absolute right-0 top-12 w-80 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 z-50 overflow-hidden text-gray-800 dark:text-gray-100">
                    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                      <p className="text-sm font-semibold">Upcoming Appointments</p>
                      <span className="text-xs text-gray-400">Today & Tomorrow</span>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <Bell className="w-8 h-8 text-gray-200 dark:text-gray-700 mx-auto mb-2" />
                        <p className="text-sm text-gray-400">No upcoming appointments</p>
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
                        {notifications.map((a) => (
                          <div key={a.id} className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-medium">{a.patient?.fullName || 'Unknown Patient'}</p>
                                <p className="text-xs text-gray-400 mt-0.5">
                                  {a.doctor?.fullName} • {a.appointmentTime?.slice(0, 5)}
                                </p>
                                {a.reason && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{a.reason}</p>}
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                                  isSameDayISO(a.appointmentDate, 0)
                                    ? 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300'
                                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                }`}>
                                  {isSameDayISO(a.appointmentDate, 0) ? 'Today' : 'Tomorrow'}
                                </span>
                                <span className={`text-[11px] px-2 py-0.5 rounded-full ${
                                  a.status === 'CONFIRMED'
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                }`}>
                                  {a.status}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="px-4 py-2.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50">
                      <Link
                        to="/appointments"
                        onClick={() => setShowDropdown(false)}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                      >
                        View all appointments →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Profile / Settings */}
              <Link
                to="/settings"
                title="Profile & Settings"
                className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl transition-colors ${
                  location.pathname === '/settings' ? 'bg-white/20' : 'hover:bg-white/15'
                }`}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-7 h-7 rounded-full object-cover ring-2 ring-white/30" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold">
                    {(user?.name || 'A').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <Settings className="w-3.5 h-3.5 hidden sm:block opacity-80" />
              </Link>

              {/* Logout */}
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="flex items-center justify-center w-9 h-9 rounded-xl hover:bg-rose-500/80 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="lg:hidden flex items-center justify-center w-9 h-9 rounded-xl hover:bg-white/15 transition-colors"
                aria-label="Toggle Menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Nav Drawer */}
          {mobileOpen && (
            <div className="lg:hidden pb-4 pt-2 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {links.map(({ to, label, icon: Icon }) => {
                const isActive = location.pathname === to;
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium ${
                      isActive ? 'bg-white/20 text-white' : 'text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}

export default Navbar;
