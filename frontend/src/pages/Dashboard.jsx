import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, UserCheck, Calendar, Activity, TrendingUp, Clock, FileText,
  CheckCircle, AlertCircle, DollarSign, Brain, ListOrdered, Plus, ArrowUpRight, Receipt
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import API from '../api/axios';
import { todayISO, formatCurrency } from '../utils/dateUtils';
import { useAuth } from '../context/AuthContext';

function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ patients: 0, doctors: 0, appointments: 0, records: 0, revenue: 0, pendingBilling: 0 });
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchStats = async () => {
      try {
        const [patientsRes, doctorsRes, appointmentsRes, recordsRes, billsRes] = await Promise.all([
          API.get('/patients'),
          API.get('/doctors'),
          API.get('/appointments'),
          API.get('/medical-records'),
          API.get('/billing').catch(() => ({ data: [] })),
        ]);
        if (!active) return;

        const bills = billsRes.data || [];
        const revenue = bills
          .filter((b) => b.paymentStatus === 'PAID')
          .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
        const pendingBilling = bills
          .filter((b) => b.paymentStatus === 'PENDING' || b.paymentStatus === 'PARTIAL' || b.paymentStatus === 'OVERDUE')
          .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

        setStats({
          patients: patientsRes.data.length,
          doctors: doctorsRes.data.length,
          appointments: appointmentsRes.data.length,
          records: recordsRes.data.length,
          revenue,
          pendingBilling,
        });
        setAppointments(appointmentsRes.data);
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchStats();
    return () => { active = false; };
  }, []);

  const todayStr = todayISO();
  const todayAppointments = appointments
    .filter((a) => a.appointmentDate === todayStr)
    .sort((a, b) => (a.appointmentTime || '').localeCompare(b.appointmentTime || ''));
  const pendingCount = appointments.filter((a) => a.status === 'PENDING').length;
  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;
  const confirmedCount = appointments.filter((a) => a.status === 'CONFIRMED').length;

  const cards = [
    {
      label: 'Total Patients',
      value: stats.patients,
      icon: Users,
      light: 'bg-blue-50 dark:bg-blue-950/60',
      text: 'text-blue-600 dark:text-blue-400',
      change: 'Registered',
      border: 'border-l-blue-500',
      to: '/patients',
    },
    {
      label: 'Active Doctors',
      value: stats.doctors,
      icon: UserCheck,
      light: 'bg-emerald-50 dark:bg-emerald-950/60',
      text: 'text-emerald-600 dark:text-emerald-400',
      change: 'Medical staff',
      border: 'border-l-emerald-500',
      to: '/doctors',
    },
    {
      label: 'Appointments',
      value: stats.appointments,
      icon: Calendar,
      light: 'bg-violet-50 dark:bg-violet-950/60',
      text: 'text-violet-600 dark:text-violet-400',
      change: `${todayAppointments.length} today`,
      border: 'border-l-violet-500',
      to: '/appointments',
    },
    {
      label: 'Collected Revenue',
      value: formatCurrency(stats.revenue),
      icon: DollarSign,
      light: 'bg-amber-50 dark:bg-amber-950/60',
      text: 'text-amber-600 dark:text-amber-400',
      change: `${formatCurrency(stats.pendingBilling)} pending`,
      border: 'border-l-amber-500',
      to: '/billing',
      isMoney: true,
    },
  ];

  const secondaryCards = [
    { label: "Today's Visits", value: todayAppointments.length, icon: Clock, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/50' },
    { label: 'Pending Review', value: pendingCount, icon: AlertCircle, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/50' },
    { label: 'Confirmed', value: confirmedCount, icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/50' },
    { label: 'Medical Records', value: stats.records, icon: FileText, color: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-950/50' },
  ];

  const quickActions = [
    { label: 'Book Appointment', to: '/appointments', icon: Plus, color: 'bg-violet-600 hover:bg-violet-700 text-white' },
    { label: 'AI Symptom Triage', to: '/ai-analyzer', icon: Brain, color: 'bg-indigo-600 hover:bg-indigo-700 text-white' },
    { label: 'Live Queue', to: '/queue-manager', icon: ListOrdered, color: 'bg-blue-600 hover:bg-blue-700 text-white' },
    { label: 'Invoices & Billing', to: '/billing', icon: Receipt, color: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  ];

  const monthlyData = (() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const label = d.toLocaleString('default', { month: 'short' });
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const count = appointments.filter((a) => a.appointmentDate?.startsWith(`${year}-${month}`)).length;
      months.push({ name: label, count });
    }
    return months;
  })();

  const statusCount = appointments.reduce((acc, a) => {
    const status = a.status || 'UNKNOWN';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(statusCount).map(([name, value]) => ({ name, value }));
  const PIE_COLORS = {
    PENDING: '#f59e0b',
    CONFIRMED: '#10b981',
    COMPLETED: '#3b82f6',
    CANCELLED: '#ef4444',
  };

  const activityFeed = [...appointments]
    .sort((a, b) => (b.appointmentDate || '').localeCompare(a.appointmentDate || ''))
    .slice(0, 7);

  const statusBadge = (status) => {
    const map = {
      PENDING: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      CONFIRMED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
      COMPLETED: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    };
    return map[status] || 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300';
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-gray-200 dark:bg-gray-800 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-72 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800" />
          <div className="h-72 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Welcome back, {user?.name?.split(' ')[0] || 'Admin'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Here is your real-time hospital snapshot — {completedCount} consultations completed so far.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 text-sm text-gray-600 dark:text-gray-300 shadow-xs self-start">
          <Clock className="w-4 h-4 text-blue-500" />
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap gap-2.5">
        {quickActions.map(({ label, to, icon: Icon, color }) => (
          <Link
            key={to}
            to={to}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-all hover:-translate-y-0.5 ${color}`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </Link>
        ))}
      </div>

      {/* Primary Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map(({ label, value, icon: Icon, light, text, change, border, to, isMoney }) => (
          <Link
            key={label}
            to={to}
            className={`group bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 border-l-4 ${border} p-5 hover:shadow-md transition-all`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`${light} p-3 rounded-xl`}>
                <Icon className={`w-5 h-5 ${text}`} />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-blue-500 transition-colors" />
            </div>
            <p className={`${isMoney ? 'text-2xl' : 'text-3xl'} font-bold text-gray-900 dark:text-white truncate`}>{value}</p>
            <div className="flex items-center justify-between mt-1.5 gap-2">
              <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
              <span className="text-[11px] text-gray-400 font-medium truncate">{change}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* Secondary Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {secondaryCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-4 flex items-center gap-4">
            <div className={`${bg} p-2.5 rounded-xl`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
              <p className="text-xs text-gray-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Monthly Appointments</h2>
              <p className="text-sm text-gray-400">Last 6 months volume</p>
            </div>
            <TrendingUp className="w-5 h-5 text-blue-500" />
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthlyData} barSize={36}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" opacity={0.4} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }} />
              <Bar dataKey="count" fill="url(#blueGradient)" radius={[6, 6, 0, 0]} />
              <defs>
                <linearGradient id="blueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Appointment Status</h2>
              <p className="text-sm text-gray-400">Distribution across all bookings</p>
            </div>
            <Calendar className="w-5 h-5 text-violet-500" />
          </div>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" paddingAngle={3}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={PIE_COLORS[entry.name] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }} />
                <Legend iconType="circle" iconSize={8} formatter={(value) => <span className="text-xs text-gray-500 dark:text-gray-400">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-gray-300 dark:text-gray-700">
              <Calendar className="w-12 h-12 mb-2" />
              <p className="text-sm">No appointment data yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Activity Feed + Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Activity</h2>
              <p className="text-sm text-gray-400">Latest appointment updates</p>
            </div>
            <Activity className="w-5 h-5 text-blue-500" />
          </div>
          {activityFeed.length > 0 ? (
            <div className="space-y-3">
              {activityFeed.map((a, i) => (
                <div key={a.id} className="flex items-center gap-3">
                  <div className="flex flex-col items-center">
                    <div className={`w-2.5 h-2.5 rounded-full ${
                      a.status === 'CONFIRMED' ? 'bg-emerald-400' :
                      a.status === 'COMPLETED' ? 'bg-blue-400' :
                      a.status === 'CANCELLED' ? 'bg-red-400' : 'bg-amber-400'
                    }`} />
                    {i < activityFeed.length - 1 && <div className="w-0.5 h-6 bg-gray-100 dark:bg-gray-800 mt-1" />}
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">{a.patient?.fullName}</p>
                      <p className="text-xs text-gray-400 truncate">{a.doctor?.fullName} • {a.appointmentDate}</p>
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${statusBadge(a.status)}`}>
                      {a.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-gray-300 dark:text-gray-700">
              <Activity className="w-10 h-10 mb-2" />
              <p className="text-sm">No activity yet</p>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Today&apos;s Schedule</h2>
              <p className="text-sm text-gray-400">{todayAppointments.length} appointment{todayAppointments.length !== 1 ? 's' : ''} scheduled today</p>
            </div>
            <Clock className="w-5 h-5 text-orange-500" />
          </div>
          {todayAppointments.length > 0 ? (
            <div className="space-y-3">
              {todayAppointments.map((a) => (
                <div key={a.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-xl">
                  <div className="text-center min-w-[52px]">
                    <p className="text-sm font-bold text-gray-800 dark:text-white">{a.appointmentTime?.slice(0, 5)}</p>
                  </div>
                  <div className="w-px h-8 bg-gray-200 dark:bg-gray-700" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">{a.patient?.fullName}</p>
                    <p className="text-xs text-gray-400 truncate">{a.doctor?.fullName}{a.reason ? ` • ${a.reason}` : ''}</p>
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${statusBadge(a.status)}`}>
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-gray-300 dark:text-gray-700">
              <Calendar className="w-10 h-10 mb-2" />
              <p className="text-sm">No appointments today</p>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

export default Dashboard;
