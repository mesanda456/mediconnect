import { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Plus, Trash2, Loader2, Pencil, X, UserCheck, Phone, Mail,
  Star, DollarSign, Search, Download
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { getErrorMessage } from '../api/axios';
import { exportDoctorsPDF } from '../utils/pdfExport';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  specialty: '',
  qualification: '',
  experienceYears: '',
  bio: '',
  available: true,
  consultationFee: '',
};

function Doctors() {
  const location = useLocation();
  const [doctors, setDoctors] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState(location.state?.searchQuery || '');
  const [filterSpecialty, setFilterSpecialty] = useState('ALL');
  const [filterAvailable, setFilterAvailable] = useState('ALL');
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchDoctors = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get('/doctors');
      setDoctors(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load doctors'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchDoctors(); }, 0);
    return () => clearTimeout(t);
  }, [fetchDoctors]);

  const handleEdit = (doctor) => {
    setEditingId(doctor.id);
    setForm({
      fullName: doctor.fullName || '',
      email: doctor.email || '',
      phone: doctor.phone || '',
      specialty: doctor.specialty || '',
      qualification: doctor.qualification || '',
      experienceYears: doctor.experienceYears ?? '',
      bio: doctor.bio || '',
      available: doctor.available ?? true,
      consultationFee: doctor.consultationFee ?? '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim() || !form.specialty.trim()) {
      toast.error('Name, email and specialty are required');
      return;
    }
    const payload = {
      ...form,
      experienceYears: form.experienceYears === '' ? null : Number(form.experienceYears),
      consultationFee: form.consultationFee === '' ? null : Number(form.consultationFee),
    };
    try {
      setSaving(true);
      if (editingId) {
        await API.put(`/doctors/${editingId}`, payload);
        toast.success('Doctor updated');
      } else {
        await API.post('/doctors', payload);
        toast.success('Doctor added');
      }
      handleCancel();
      fetchDoctors();
    } catch (err) {
      toast.error(getErrorMessage(err, editingId ? 'Failed to update doctor' : 'Failed to add doctor'));
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (doctor) => {
    try {
      await API.put(`/doctors/${doctor.id}`, { ...doctor, available: !doctor.available });
      toast.success(`${doctor.fullName} marked as ${!doctor.available ? 'Available' : 'Unavailable'}`);
      fetchDoctors();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update availability'));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this doctor?')) return;
    try {
      await API.delete(`/doctors/${id}`);
      toast.success('Doctor deleted');
      fetchDoctors();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete doctor'));
    }
  };

  const specialties = ['ALL', ...new Set(doctors.map((d) => d.specialty).filter(Boolean))];

  const filtered = doctors.filter((d) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      d.fullName?.toLowerCase().includes(q) ||
      d.specialty?.toLowerCase().includes(q) ||
      d.email?.toLowerCase().includes(q);
    const matchSpecialty = filterSpecialty === 'ALL' || d.specialty === filterSpecialty;
    const matchAvailable =
      filterAvailable === 'ALL' ||
      (filterAvailable === 'AVAILABLE' && d.available) ||
      (filterAvailable === 'UNAVAILABLE' && !d.available);
    return matchSearch && matchSpecialty && matchAvailable;
  });

  const getInitials = (name) =>
    name ? name.replace(/^Dr\.?\s*/i, '').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : '?';

  const getAvatarColor = (name) => {
    const colors = [
      'from-emerald-400 to-emerald-600',
      'from-blue-400 to-blue-600',
      'from-purple-400 to-purple-600',
      'from-orange-400 to-orange-600',
      'from-teal-400 to-teal-600',
      'from-pink-400 to-pink-600',
    ];
    return colors[(name?.charCodeAt(0) || 0) % colors.length];
  };

  const specialtyColor = (specialty) => {
    const map = {
      Cardiology: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300',
      Neurology: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300',
      Pediatrics: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300',
      Orthopedics: 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-300',
      Dermatology: 'bg-pink-50 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300',
    };
    return map[specialty] || 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Doctors</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            {doctors.length} medical specialists on staff — click status pill to toggle availability
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => exportDoctorsPDF(filtered)}
            className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 shadow-xs text-sm font-medium"
          >
            <Download className="w-4 h-4 text-rose-500" /> Export PDF
          </button>
          <button
            onClick={() => { handleCancel(); setShowForm(true); }}
            className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl hover:bg-emerald-700 shadow-xs text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Doctor
          </button>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingId ? 'Edit Doctor' : 'Add New Doctor'}
              </h2>
              <p className="text-sm text-gray-400 mt-0.5">
                {editingId ? 'Update doctor credentials and consultation fee' : 'Fill in the details below'}
              </p>
            </div>
            <button onClick={handleCancel} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { label: 'Full Name *', key: 'fullName', placeholder: 'Dr. John Smith', type: 'text' },
              { label: 'Email *', key: 'email', placeholder: 'doctor@hospital.com', type: 'email', disabled: !!editingId },
              { label: 'Phone', key: 'phone', placeholder: '011-234-5678', type: 'text' },
              { label: 'Specialty *', key: 'specialty', placeholder: 'Cardiology', type: 'text' },
              { label: 'Qualification', key: 'qualification', placeholder: 'MBBS, MD', type: 'text' },
              { label: 'Experience (years)', key: 'experienceYears', placeholder: '5', type: 'number' },
              { label: 'Consultation Fee (Rs.)', key: 'consultationFee', placeholder: '2500', type: 'number' },
            ].map(({ label, key, placeholder, type, disabled }) => (
              <div key={key}>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
                <input
                  type={type}
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
                  placeholder={placeholder}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  disabled={disabled}
                  required={label.includes('*')}
                />
              </div>
            ))}
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Availability</label>
              <select
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                value={String(form.available)}
                onChange={(e) => setForm({ ...form, available: e.target.value === 'true' })}
              >
                <option value="true">Available</option>
                <option value="false">Not Available</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Bio</label>
              <textarea
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                placeholder="Brief clinical background about the doctor..."
                rows={2}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </div>
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button type="submit" disabled={saving} className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-2.5 rounded-xl hover:bg-emerald-700 disabled:opacity-50 text-sm font-medium">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving...' : editingId ? 'Update Doctor' : 'Save Doctor'}
              </button>
              <button type="button" onClick={handleCancel} className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-6 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
          <input
            className="pl-10 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-xl p-2.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="Search by name, specialty or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          value={filterSpecialty}
          onChange={(e) => setFilterSpecialty(e.target.value)}
        >
          {specialties.map((s) => (
            <option key={s} value={s}>{s === 'ALL' ? 'All Specialties' : s}</option>
          ))}
        </select>
        <select
          className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          value={filterAvailable}
          onChange={(e) => setFilterAvailable(e.target.value)}
        >
          <option value="ALL">All Status</option>
          <option value="AVAILABLE">Available</option>
          <option value="UNAVAILABLE">Unavailable</option>
        </select>
        {(search || filterSpecialty !== 'ALL' || filterAvailable !== 'ALL') && (
          <button
            onClick={() => { setSearch(''); setFilterSpecialty('ALL'); setFilterAvailable('ALL'); }}
            className="px-4 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="flex gap-4 text-sm text-gray-500 dark:text-gray-400">
        <span>Showing <strong className="text-gray-800 dark:text-white">{filtered.length}</strong> of <strong className="text-gray-800 dark:text-white">{doctors.length}</strong> doctors</span>
        <span>•</span>
        <span className="text-emerald-600 dark:text-emerald-400 font-medium">{doctors.filter((d) => d.available).length} available</span>
        <span>•</span>
        <span className="text-rose-500">{doctors.filter((d) => !d.available).length} unavailable</span>
      </div>

      {/* Doctors Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
          <span className="ml-3 text-gray-500">Loading doctors...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <UserCheck className="w-12 h-12 text-gray-300 dark:text-gray-700 mb-3" />
          <p className="text-gray-400 font-medium">No doctors found</p>
          <p className="text-sm text-gray-400/70 mt-1">Try a different search or clear filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((d) => (
            <div key={d.id} className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5 hover:shadow-md transition-all flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${getAvatarColor(d.fullName)} flex items-center justify-center text-white font-bold text-sm shrink-0`}>
                    {getInitials(d.fullName)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-gray-900 dark:text-white text-sm truncate">{d.fullName}</h3>
                    <span className={`inline-block mt-0.5 text-xs px-2 py-0.5 rounded-full font-medium ${specialtyColor(d.specialty)}`}>
                      {d.specialty}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => toggleAvailability(d)}
                  title="Click to toggle availability"
                  className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 transition-colors ${
                    d.available
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-100'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-300 hover:bg-rose-100'
                  }`}
                >
                  {d.available ? '● Available' : '● Unavailable'}
                </button>
              </div>

              {d.bio && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 line-clamp-2">{d.bio}</p>
              )}

              <div className="space-y-1.5 mb-4 flex-1">
                {d.qualification && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" /> {d.qualification}
                  </div>
                )}
                {d.email && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 truncate">
                    <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" /> {d.email}
                  </div>
                )}
                {d.phone && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" /> {d.phone}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">Rs. {d.consultationFee || '—'}</span>
                  {d.experienceYears && <span className="text-xs text-gray-400 ml-2">• {d.experienceYears} yrs</span>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => handleEdit(d)} className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg text-gray-400 hover:text-blue-600 transition-colors" title="Edit">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(d.id)} className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg text-gray-400 hover:text-rose-500 transition-colors" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Doctors;
