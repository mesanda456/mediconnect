import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, LayoutDashboard, Users, UserCheck, Calendar,
  FileText, Brain, Receipt, Settings, Monitor, ArrowRight
} from 'lucide-react';
import API from '../api/axios';

const NAV_ITEMS = [
  { label: 'Dashboard', sub: 'Overview & analytics', to: '/', icon: LayoutDashboard },
  { label: 'Patients', sub: 'Manage patients & profiles', to: '/patients', icon: Users },
  { label: 'Doctors', sub: 'Medical staff directory', to: '/doctors', icon: UserCheck },
  { label: 'Appointments', sub: 'Calendar & scheduling', to: '/appointments', icon: Calendar },
  { label: 'Medical Records', sub: 'Diagnoses, vitals & files', to: '/medical-records', icon: FileText },
  { label: 'Billing & Invoices', sub: 'Payments & PDF invoices', to: '/billing', icon: Receipt },
  { label: 'AI Symptom Analyzer', sub: 'AI-assisted clinical triage', to: '/ai-analyzer', icon: Brain },
  { label: 'Queue Manager', sub: 'Live waiting room tokens', to: '/queue-manager', icon: Users },
  { label: 'Queue TV Display', sub: 'Fullscreen waiting screen', to: '/queue-display', icon: Monitor },
  { label: 'Profile & Settings', sub: 'Account, password & theme', to: '/settings', icon: Settings },
];

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 50);

    let active = true;
    Promise.all([API.get('/patients'), API.get('/doctors')])
      .then(([pRes, dRes]) => {
        if (!active) return;
        setPatients(pRes.data || []);
        setDoctors(dRes.data || []);
      })
      .catch(() => {});

    return () => { active = false; };
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();

  const matchedNav = NAV_ITEMS.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
  );
  const matchedPatients = q
    ? patients.filter(
        (p) =>
          p.fullName?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.phone?.toLowerCase().includes(q)
      ).slice(0, 5)
    : [];
  const matchedDoctors = q
    ? doctors.filter(
        (d) =>
          d.fullName?.toLowerCase().includes(q) ||
          d.specialty?.toLowerCase().includes(q)
      ).slice(0, 5)
    : [];

  const go = (to, state) => {
    setQuery('');
    onClose();
    navigate(to, state ? { state } : undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 dark:border-gray-800">
          <Search className="w-5 h-5 text-blue-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && matchedNav.length > 0 && matchedPatients.length === 0 && matchedDoctors.length === 0) {
                go(matchedNav[0].to);
              }
            }}
            placeholder="Jump to a page, or search patients & doctors..."
            className="flex-1 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-3">
          {matchedPatients.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Patients
              </p>
              {matchedPatients.map((p) => (
                <button
                  key={`p-${p.id}`}
                  onClick={() => go('/patients', { openPatientId: p.id })}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-blue-50 dark:hover:bg-gray-800 text-left transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{p.fullName}</p>
                    <p className="text-xs text-gray-400">{p.email} {p.bloodGroup ? `• ${p.bloodGroup}` : ''}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300" />
                </button>
              ))}
            </div>
          )}

          {matchedDoctors.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Doctors
              </p>
              {matchedDoctors.map((d) => (
                <button
                  key={`d-${d.id}`}
                  onClick={() => go('/doctors', { searchQuery: d.fullName })}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-emerald-50 dark:hover:bg-gray-800 text-left transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{d.fullName}</p>
                    <p className="text-xs text-gray-400">{d.specialty} • {d.available ? 'Available' : 'Unavailable'}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300" />
                </button>
              ))}
            </div>
          )}

          {matchedNav.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Navigation
              </p>
              {matchedNav.map(({ label, sub, to, icon: Icon }) => (
                <button
                  key={to}
                  onClick={() => go(to)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-left transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{label}</p>
                    <p className="text-xs text-gray-400 truncate">{sub}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300" />
                </button>
              ))}
            </div>
          )}

          {matchedNav.length === 0 && matchedPatients.length === 0 && matchedDoctors.length === 0 && (
            <div className="py-10 text-center text-sm text-gray-400">
              No matching pages, patients, or doctors
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-gray-50 dark:bg-gray-800/60 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] text-gray-400">
          <span>Tip: Press Ctrl+K anytime to search</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
