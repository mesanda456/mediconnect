import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Loader2, X, Calendar, Clock, Stethoscope, FileText, CheckCircle,
  XCircle, Check, ChevronLeft, ChevronRight, List, CalendarDays, Pencil, Trash2, Receipt, Download
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { getErrorMessage } from '../api/axios';
import { exportAppointmentsPDF } from '../utils/pdfExport';
import { todayISO } from '../utils/dateUtils';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Appointments() {
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState('calendar');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().getDate());

  const emptyForm = {
    patient: { id: '' },
    doctor: { id: '' },
    appointmentDate: todayISO(),
    appointmentTime: '09:00',
    reason: '',
    notes: '',
  };
  const [form, setForm] = useState(emptyForm);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [a, p, d] = await Promise.all([
        API.get('/appointments'),
        API.get('/patients'),
        API.get('/doctors'),
      ]);
      setAppointments(a.data);
      setPatients(p.data);
      setDoctors(d.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load appointments'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchAll(); }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const toDateStr = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({
      patient: { id: '' },
      doctor: { id: '' },
      appointmentDate: selectedDate ? toDateStr(year, month, selectedDate) : todayISO(),
      appointmentTime: '09:00',
      reason: '',
      notes: '',
    });
  };

  const openBookForDate = (dateStr) => {
    setEditingId(null);
    setForm({
      patient: { id: '' },
      doctor: { id: '' },
      appointmentDate: dateStr || todayISO(),
      appointmentTime: '09:00',
      reason: '',
      notes: '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEdit = (a) => {
    setEditingId(a.id);
    setForm({
      patient: { id: String(a.patient?.id || '') },
      doctor: { id: String(a.doctor?.id || '') },
      appointmentDate: a.appointmentDate || todayISO(),
      appointmentTime: (a.appointmentTime || '09:00').slice(0, 5),
      reason: a.reason || '',
      notes: a.notes || '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patient.id || !form.doctor.id) {
      toast.error('Please select a patient and doctor');
      return;
    }
    const payload = {
      patient: { id: Number(form.patient.id) },
      doctor: { id: Number(form.doctor.id) },
      appointmentDate: form.appointmentDate,
      appointmentTime: form.appointmentTime.length === 5 ? `${form.appointmentTime}:00` : form.appointmentTime,
      reason: form.reason,
      notes: form.notes,
    };
    try {
      setSaving(true);
      if (editingId) {
        await API.put(`/appointments/${editingId}`, payload);
        toast.success('Appointment updated');
      } else {
        await API.post('/appointments', payload);
        toast.success('Appointment booked');
      }
      resetForm();
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save appointment'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      await API.patch(`/appointments/${id}/status?status=${status}`);
      toast.success(`Appointment ${status.toLowerCase()}`);
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await API.patch(`/appointments/${id}/cancel`);
      toast.success('Appointment cancelled');
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to cancel'));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Permanently delete this appointment?')) return;
    try {
      await API.delete(`/appointments/${id}`);
      toast.success('Appointment deleted');
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete appointment'));
    }
  };

  const handleCreateInvoice = async (appointmentId) => {
    try {
      const res = await API.post(`/billing/from-appointment/${appointmentId}`);
      toast.success(`Invoice ${res.data.invoiceNumber} created in Billing`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not generate invoice'));
    }
  };

  const statusConfig = (status) => {
    const map = {
      PENDING: { style: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300', dot: 'bg-amber-400' },
      CONFIRMED: { style: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300', dot: 'bg-emerald-400' },
      CANCELLED: { style: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300', dot: 'bg-rose-400' },
      COMPLETED: { style: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300', dot: 'bg-blue-400' },
    };
    return map[status] || { style: 'bg-gray-100 text-gray-500', dot: 'bg-gray-400' };
  };

  const getInitials = (name) =>
    name ? name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : '?';

  const prevMonth = () => { setCurrentDate(new Date(year, month - 1, 1)); setSelectedDate(null); };
  const nextMonth = () => { setCurrentDate(new Date(year, month + 1, 1)); setSelectedDate(null); };

  const appointmentsOnDay = (day) => {
    const str = toDateStr(year, month, day);
    return appointments.filter((a) => a.appointmentDate === str);
  };

  const isToday = (day) => {
    const t = new Date();
    return t.getFullYear() === year && t.getMonth() === month && t.getDate() === day;
  };

  const applyFilter = (list) =>
    list.filter((a) => {
      const matchStatus = filterStatus === 'ALL' || a.status === filterStatus;
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        a.patient?.fullName?.toLowerCase().includes(q) ||
        a.doctor?.fullName?.toLowerCase().includes(q) ||
        a.reason?.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });

  const selectedDayAppointments = selectedDate
    ? appointments.filter((a) => a.appointmentDate === toDateStr(year, month, selectedDate))
    : [];

  const filteredDay = applyFilter(selectedDayAppointments);
  const filteredAll = applyFilter(
    [...appointments].sort((a, b) => `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(`${a.appointmentDate} ${a.appointmentTime}`))
  );

  const counts = {
    ALL: appointments.length,
    PENDING: appointments.filter((a) => a.status === 'PENDING').length,
    CONFIRMED: appointments.filter((a) => a.status === 'CONFIRMED').length,
    COMPLETED: appointments.filter((a) => a.status === 'COMPLETED').length,
    CANCELLED: appointments.filter((a) => a.status === 'CANCELLED').length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Appointments</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">{appointments.length} total appointments</p>
        </div>
        <div className="flex flex-wrap gap-2.5 items-center">
          {/* View Toggle */}
          <div className="inline-flex bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-1">
            <button
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'calendar' ? 'bg-violet-600 text-white' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Calendar
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'list' ? 'bg-violet-600 text-white' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              <List className="w-3.5 h-3.5" /> All List
            </button>
          </div>

          <button
            onClick={() => exportAppointmentsPDF(appointments)}
            className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 shadow-xs text-sm font-medium"
          >
            <Download className="w-4 h-4 text-rose-500" /> Export PDF
          </button>
          <button
            onClick={() => openBookForDate(selectedDate ? toDateStr(year, month, selectedDate) : todayISO())}
            className="flex items-center gap-2 bg-violet-600 text-white px-5 py-2.5 rounded-xl hover:bg-violet-700 shadow-xs text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Book Appointment
          </button>
        </div>
      </div>

      {/* Booking / Reschedule Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6 border-l-4 border-l-violet-500">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingId ? 'Reschedule / Edit Appointment' : 'Book Appointment'}
              </h2>
              <p className="text-sm text-gray-400 mt-0.5">Conflict checking automatically prevents double-booking</p>
            </div>
            <button onClick={resetForm} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Patient *</label>
              <select
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                value={form.patient.id}
                onChange={(e) => setForm({ ...form, patient: { id: e.target.value } })}
                required
              >
                <option value="">Select Patient</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Doctor *</label>
              <select
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                value={form.doctor.id}
                onChange={(e) => setForm({ ...form, doctor: { id: e.target.value } })}
                required
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} — {d.specialty} {!d.available ? '(Unavailable)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Date *</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                type="date"
                value={form.appointmentDate}
                onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Time *</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                type="time"
                value={form.appointmentTime}
                onChange={(e) => setForm({ ...form, appointmentTime: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Reason</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                placeholder="e.g. Regular checkup"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Notes</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                placeholder="Additional notes..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button type="submit" disabled={saving} className="flex items-center gap-2 bg-violet-600 text-white px-6 py-2.5 rounded-xl hover:bg-violet-700 disabled:opacity-50 text-sm font-medium">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving...' : editingId ? 'Update Appointment' : 'Book Appointment'}
              </button>
              <button type="button" onClick={resetForm} className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-6 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {viewMode === 'calendar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Calendar */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {MONTH_NAMES[month]} {year}
              </h2>
              <div className="flex items-center gap-2">
                <button onClick={prevMonth} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
                  <ChevronLeft className="w-4 h-4 text-gray-500" />
                </button>
                <button
                  onClick={() => { setCurrentDate(new Date()); setSelectedDate(new Date().getDate()); }}
                  className="text-xs px-3 py-1.5 bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300 rounded-lg font-medium hover:bg-violet-100"
                >
                  Today
                </button>
                <button onClick={nextMonth} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
                  <ChevronRight className="w-4 h-4 text-gray-500" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 mb-2">
              {DAY_NAMES.map((d) => (
                <div key={d} className="text-center text-xs font-semibold text-gray-400 py-2">{d}</div>
              ))}
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-48">
                <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} className="h-14" />)}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const dayAppts = appointmentsOnDay(day);
                  const isSelected = selectedDate === day;
                  const todayDay = isToday(day);

                  return (
                    <button
                      key={day}
                      onClick={() => setSelectedDate(isSelected ? null : day)}
                      className={`h-14 rounded-xl flex flex-col items-center justify-start pt-1.5 px-1 transition-all relative ${
                        isSelected
                          ? 'bg-violet-600 text-white hover:bg-violet-700'
                          : 'hover:bg-violet-50 dark:hover:bg-gray-800'
                      } ${todayDay && !isSelected ? 'border-2 border-violet-400' : ''}`}
                    >
                      <span className={`text-sm font-semibold ${isSelected ? 'text-white' : todayDay ? 'text-violet-600 dark:text-violet-400' : 'text-gray-700 dark:text-gray-200'}`}>
                        {day}
                      </span>
                      {dayAppts.length > 0 && (
                        <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                          {dayAppts.slice(0, 3).map((a, idx) => (
                            <span
                              key={idx}
                              className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white/90' : statusConfig(a.status).dot}`}
                            />
                          ))}
                          {dayAppts.length > 3 && (
                            <span className={`text-[9px] font-bold ${isSelected ? 'text-white' : 'text-gray-400'}`}>
                              +{dayAppts.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
              {['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s) => (
                <div key={s} className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${statusConfig(s).dot}`} />
                  <span className="text-xs text-gray-400">{s.charAt(0) + s.slice(1).toLowerCase()}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Side Panel */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5">
            {selectedDate ? (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                      {MONTH_NAMES[month]} {selectedDate}, {year}
                    </h3>
                    <p className="text-xs text-gray-400">{selectedDayAppointments.length} appointment{selectedDayAppointments.length !== 1 ? 's' : ''}</p>
                  </div>
                  <button
                    onClick={() => openBookForDate(toDateStr(year, month, selectedDate))}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300 font-semibold hover:bg-violet-100"
                  >
                    + Book
                  </button>
                </div>

                <input
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  placeholder="Search this day..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((status) => (
                    <button
                      key={status}
                      onClick={() => setFilterStatus(status)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                        filterStatus === status
                          ? 'bg-violet-600 text-white'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                {filteredDay.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                    <Calendar className="w-8 h-8 mb-2 opacity-30" />
                    <p className="text-sm">No appointments</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[420px] overflow-y-auto">
                    {filteredDay.map((a) => {
                      const { style } = statusConfig(a.status);
                      return (
                        <div key={a.id} className="p-3 bg-gray-50 dark:bg-gray-800/70 rounded-xl space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-violet-100 dark:bg-violet-950 flex items-center justify-center text-violet-600 dark:text-violet-300 text-[10px] font-bold shrink-0">
                                  {getInitials(a.patient?.fullName)}
                                </div>
                                <p className="text-sm font-semibold text-gray-800 dark:text-white truncate">{a.patient?.fullName}</p>
                              </div>
                              <div className="flex items-center gap-1.5 mt-1.5 ml-8 text-xs text-gray-500 dark:text-gray-400">
                                <Stethoscope className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span className="truncate">{a.doctor?.fullName}</span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-1 ml-8 text-xs text-gray-400">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{a.appointmentTime?.slice(0, 5)}</span>
                              </div>
                              {a.reason && (
                                <div className="flex items-center gap-1.5 mt-1 ml-8 text-xs text-gray-400">
                                  <FileText className="w-3 h-3 shrink-0" />
                                  <span className="line-clamp-1">{a.reason}</span>
                                </div>
                              )}
                            </div>
                            <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${style}`}>
                              {a.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 ml-8">
                            {a.status === 'PENDING' && (
                              <button onClick={() => handleStatusUpdate(a.id, 'CONFIRMED')} className="flex items-center gap-1 px-2 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-[11px] font-medium">
                                <CheckCircle className="w-3 h-3" /> Confirm
                              </button>
                            )}
                            {a.status === 'CONFIRMED' && (
                              <button onClick={() => handleStatusUpdate(a.id, 'COMPLETED')} className="flex items-center gap-1 px-2 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-lg text-[11px] font-medium">
                                <Check className="w-3 h-3" /> Complete
                              </button>
                            )}
                            {(a.status === 'CONFIRMED' || a.status === 'COMPLETED') && (
                              <button onClick={() => handleCreateInvoice(a.id)} className="flex items-center gap-1 px-2 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg text-[11px] font-medium">
                                <Receipt className="w-3 h-3" /> Bill
                              </button>
                            )}
                            <button onClick={() => handleEdit(a)} className="flex items-center gap-1 px-2 py-1 bg-gray-200/70 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg text-[11px] font-medium">
                              <Pencil className="w-3 h-3" />
                            </button>
                            {a.status !== 'CANCELLED' && a.status !== 'COMPLETED' && (
                              <button onClick={() => handleCancel(a.id)} className="flex items-center gap-1 px-2 py-1 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 rounded-lg text-[11px] font-medium">
                                <XCircle className="w-3 h-3" /> Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-12 text-gray-400">
                <Calendar className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm text-center">Click a calendar day to inspect bookings</p>
                <div className="mt-4 space-y-1.5 w-full">
                  {Object.entries(counts).filter(([k]) => k !== 'ALL').map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-800/70 rounded-xl">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${statusConfig(status).dot}`} />
                        <span className="text-xs text-gray-600 dark:text-gray-300">{status.charAt(0) + status.slice(1).toLowerCase()}</span>
                      </div>
                      <span className="text-xs font-bold text-gray-800 dark:text-white">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Full List / Table View */
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-wrap gap-3 items-center justify-between">
            <input
              className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 flex-1 min-w-52 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              placeholder="Search patient, doctor, or reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    filterStatus === s ? 'bg-violet-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  {s} ({counts[s]})
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 text-xs font-semibold text-gray-400 uppercase">
                  <th className="p-4">Patient</th>
                  <th className="p-4">Doctor</th>
                  <th className="p-4">Date &amp; Time</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredAll.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                    <td className="p-4 text-sm font-semibold text-gray-900 dark:text-white">{a.patient?.fullName}</td>
                    <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{a.doctor?.fullName}</td>
                    <td className="p-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {a.appointmentDate} • {a.appointmentTime?.slice(0, 5)}
                    </td>
                    <td className="p-4 text-xs text-gray-500 dark:text-gray-400 max-w-xs truncate">{a.reason || '—'}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusConfig(a.status).style}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1">
                        {a.status === 'PENDING' && (
                          <button onClick={() => handleStatusUpdate(a.id, 'CONFIRMED')} title="Confirm" className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        {a.status === 'CONFIRMED' && (
                          <button onClick={() => handleStatusUpdate(a.id, 'COMPLETED')} title="Mark Completed" className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600">
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {(a.status === 'CONFIRMED' || a.status === 'COMPLETED') && (
                          <button onClick={() => handleCreateInvoice(a.id)} title="Generate Invoice" className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600">
                            <Receipt className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => handleEdit(a)} title="Edit / Reschedule" className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-blue-600">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(a.id)} title="Delete" className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-gray-400 hover:text-rose-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Appointments;
