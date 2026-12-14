import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus, Search, Trash2, Loader2, Pencil, X, Users, Phone, Mail,
  Droplets, FileText, Calendar, Receipt, AlertTriangle, Eye, Download, MapPin
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { getErrorMessage } from '../api/axios';
import { exportPatientsPDF, exportPatientCardPDF } from '../utils/pdfExport';
import { calculateAge, formatCurrency } from '../utils/dateUtils';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  dateOfBirth: '',
  gender: 'MALE',
  bloodGroup: '',
  address: '',
  emergencyContact: '',
  allergies: '',
};

function Patients() {
  const location = useLocation();
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [filterGender, setFilterGender] = useState('ALL');
  const [filterBlood, setFilterBlood] = useState('ALL');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Patient 360° Drawer
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [drawerData, setDrawerData] = useState({ appointments: [], records: [], bills: [], loading: false });

  const fetchPatients = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get('/patients');
      setPatients(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load patients'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchPatients(); }, 0);
    return () => clearTimeout(t);
  }, [fetchPatients]);

  const openPatientProfile = useCallback(async (patient) => {
    setSelectedPatient(patient);
    setDrawerData({ appointments: [], records: [], bills: [], loading: true });
    try {
      const [aRes, rRes, bRes] = await Promise.all([
        API.get(`/appointments/patient/${patient.id}`),
        API.get(`/medical-records/patient/${patient.id}`),
        API.get(`/billing/patient/${patient.id}`).catch(() => ({ data: [] })),
      ]);
      setDrawerData({
        appointments: aRes.data || [],
        records: rRes.data || [],
        bills: bRes.data || [],
        loading: false,
      });
    } catch {
      setDrawerData((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    const targetId = location.state?.openPatientId;
    if (targetId && patients.length > 0) {
      const match = patients.find((p) => p.id === targetId);
      if (match) {
        const t = setTimeout(() => {
          openPatientProfile(match);
          navigate(location.pathname, { replace: true, state: {} });
        }, 0);
        return () => clearTimeout(t);
      }
    }
  }, [location.state, location.pathname, patients, openPatientProfile, navigate]);

  const handleEdit = (patient) => {
    setEditingId(patient.id);
    setForm({
      fullName: patient.fullName || '',
      email: patient.email || '',
      phone: patient.phone || '',
      dateOfBirth: patient.dateOfBirth || '',
      gender: patient.gender || 'MALE',
      bloodGroup: patient.bloodGroup || '',
      address: patient.address || '',
      emergencyContact: patient.emergencyContact || '',
      allergies: patient.allergies || '',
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
    if (!form.fullName.trim() || !form.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    const payload = {
      ...form,
      dateOfBirth: form.dateOfBirth || null,
    };
    try {
      setSaving(true);
      if (editingId) {
        await API.put(`/patients/${editingId}`, payload);
        toast.success('Patient updated');
      } else {
        await API.post('/patients', payload);
        toast.success('Patient registered');
      }
      handleCancel();
      fetchPatients();
    } catch (err) {
      toast.error(getErrorMessage(err, editingId ? 'Failed to update patient' : 'Failed to add patient'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this patient?')) return;
    try {
      await API.delete(`/patients/${id}`);
      toast.success('Patient deleted');
      if (selectedPatient?.id === id) setSelectedPatient(null);
      fetchPatients();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete patient'));
    }
  };

  const filtered = patients.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      p.fullName?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q) ||
      p.phone?.toLowerCase().includes(q);
    const matchGender = filterGender === 'ALL' || p.gender === filterGender;
    const matchBlood = filterBlood === 'ALL' || p.bloodGroup === filterBlood;
    return matchSearch && matchGender && matchBlood;
  });

  const getInitials = (name) =>
    name ? name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : '?';

  const getAvatarColor = (name) => {
    const colors = ['bg-blue-500', 'bg-purple-500', 'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-teal-500'];
    return colors[(name?.charCodeAt(0) || 0) % colors.length];
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Patients</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            {patients.length} registered patients — click any row for 360° clinical history
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => exportPatientsPDF(filtered)}
            className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 shadow-xs text-sm font-medium"
          >
            <Download className="w-4 h-4 text-rose-500" /> Export PDF
          </button>
          <button
            onClick={() => { handleCancel(); setShowForm(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 shadow-xs text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Patient
          </button>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingId ? 'Edit Patient' : 'Register New Patient'}
              </h2>
              <p className="text-sm text-gray-400 mt-0.5">
                {editingId ? 'Update patient demographics and clinical alerts' : 'Fill in the patient details below'}
              </p>
            </div>
            <button onClick={handleCancel} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { label: 'Full Name *', key: 'fullName', placeholder: 'John Silva', type: 'text' },
              { label: 'Email *', key: 'email', placeholder: 'john@email.com', type: 'email', disabled: !!editingId },
              { label: 'Phone', key: 'phone', placeholder: '077-123-4567', type: 'text' },
              { label: 'Date of Birth', key: 'dateOfBirth', placeholder: '', type: 'date' },
              { label: 'Emergency Contact', key: 'emergencyContact', placeholder: '077-987-6543 (Spouse)', type: 'text' },
            ].map(({ label, key, placeholder, type, disabled }) => (
              <div key={key}>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
                <input
                  type={type}
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                  placeholder={placeholder}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  disabled={disabled}
                  required={label.includes('*')}
                />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Gender</label>
                <select
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Blood Group</label>
                <select
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                >
                  <option value="">Select</option>
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Known Allergies</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. Penicillin, Peanuts, or None known"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Address</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="123 Main St, Colombo"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>

            <div className="md:col-span-2 flex gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving...' : editingId ? 'Update Patient' : 'Save Patient'}
              </button>
              <button type="button" onClick={handleCancel} className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-6 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Table Card */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex gap-3 flex-wrap">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                className="pl-10 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Search by name, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value)}
            >
              <option value="ALL">All Genders</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
            <select
              className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              value={filterBlood}
              onChange={(e) => setFilterBlood(e.target.value)}
            >
              <option value="ALL">All Blood Groups</option>
              {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
            {(search || filterGender !== 'ALL' || filterBlood !== 'ALL') && (
              <button
                onClick={() => { setSearch(''); setFilterGender('ALL'); setFilterBlood('ALL'); }}
                className="px-4 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-b border-gray-50 dark:border-gray-800 flex gap-3 items-center flex-wrap">
          <span className="text-xs text-gray-400">
            Showing <span className="font-semibold text-gray-700 dark:text-gray-200">{filtered.length}</span> of{' '}
            <span className="font-semibold text-gray-700 dark:text-gray-200">{patients.length}</span> patients
          </span>
          {filterGender !== 'ALL' && <span className="text-xs bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300 px-2 py-0.5 rounded-full">Gender: {filterGender}</span>}
          {filterBlood !== 'ALL' && <span className="text-xs bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-300 px-2 py-0.5 rounded-full">Blood: {filterBlood}</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            <span className="ml-3 text-gray-500">Loading patients...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Users className="w-12 h-12 mb-3 opacity-30" />
            <p className="font-medium">No patients found</p>
            <p className="text-sm opacity-70 mt-1">Try a different search or clear filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60">
                  <th className="text-left p-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Patient</th>
                  <th className="text-left p-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Contact</th>
                  <th className="text-left p-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Age / Gender</th>
                  <th className="text-left p-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Blood</th>
                  <th className="text-left p-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Allergies</th>
                  <th className="text-right p-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filtered.map((p) => {
                  const age = calculateAge(p.dateOfBirth);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => openPatientProfile(p)}
                      className="hover:bg-blue-50/40 dark:hover:bg-gray-800/50 transition-colors cursor-pointer"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full ${getAvatarColor(p.fullName)} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                            {getInitials(p.fullName)}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-800 dark:text-white text-sm">{p.fullName}</p>
                            <p className="text-xs text-gray-400">ID #{p.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <Mail className="w-3 h-3" /> {p.email}
                          </div>
                          {p.phone && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                              <Phone className="w-3 h-3" /> {p.phone}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {age !== null && <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">{age} yrs</span>}
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            p.gender === 'MALE' ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300' :
                            p.gender === 'FEMALE' ? 'bg-pink-50 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300' :
                            'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                          }`}>
                            {p.gender || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="p-4">
                        {p.bloodGroup ? (
                          <div className="flex items-center gap-1.5">
                            <Droplets className="w-3.5 h-3.5 text-rose-500" />
                            <span className="text-sm font-semibold text-rose-600 dark:text-rose-400">{p.bloodGroup}</span>
                          </div>
                        ) : (
                          <span className="text-gray-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="p-4 max-w-[180px]">
                        {p.allergies && p.allergies.toLowerCase() !== 'none known' ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 truncate max-w-full">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span className="truncate">{p.allergies}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">None</span>
                        )}
                      </td>
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => openPatientProfile(p)}
                            className="p-2 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg text-gray-400 hover:text-indigo-600"
                            title="Open 360° Profile"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => exportPatientCardPDF(p)}
                            className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg text-gray-400 hover:text-rose-500"
                            title="Export Patient Card PDF"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(p)}
                            className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg text-gray-400 hover:text-blue-600"
                            title="Edit Patient"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p.id)}
                            className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg text-gray-400 hover:text-rose-600"
                            title="Delete Patient"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Patient 360° Slide-Over Drawer */}
      {selectedPatient && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setSelectedPatient(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-gray-900 h-full overflow-y-auto shadow-2xl border-l border-gray-200 dark:border-gray-800 p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-3.5">
                <div className={`w-14 h-14 rounded-2xl ${getAvatarColor(selectedPatient.fullName)} flex items-center justify-center text-white text-lg font-bold`}>
                  {getInitials(selectedPatient.fullName)}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedPatient.fullName}</h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Patient #{selectedPatient.id}
                    {calculateAge(selectedPatient.dateOfBirth) !== null ? ` • ${calculateAge(selectedPatient.dateOfBirth)} yrs` : ''}
                    {selectedPatient.gender ? ` • ${selectedPatient.gender}` : ''}
                    {selectedPatient.bloodGroup ? ` • Blood ${selectedPatient.bloodGroup}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Allergies Alert */}
            {selectedPatient.allergies && selectedPatient.allergies.toLowerCase() !== 'none known' && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 flex items-center gap-2.5 text-amber-800 dark:text-amber-300 text-xs font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span><strong>Allergy Alert:</strong> {selectedPatient.allergies}</span>
              </div>
            )}

            {/* Contact Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-gray-50 dark:bg-gray-800/60 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                <Mail className="w-3.5 h-3.5 text-blue-500" /> {selectedPatient.email}
              </div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                <Phone className="w-3.5 h-3.5 text-emerald-500" /> {selectedPatient.phone || 'Not provided'}
              </div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 sm:col-span-2">
                <MapPin className="w-3.5 h-3.5 text-rose-500" /> {selectedPatient.address || 'No address on file'}
              </div>
              <div className="text-gray-500 dark:text-gray-400 sm:col-span-2">
                <strong className="text-gray-700 dark:text-gray-200">Emergency Contact:</strong> {selectedPatient.emergencyContact || '—'}
              </div>
            </div>

            {/* Quick Drawer Actions */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => exportPatientCardPDF(selectedPatient)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Patient ID PDF
              </button>
              <button
                onClick={() => { setSelectedPatient(null); handleEdit(selectedPatient); }}
                className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit Info
              </button>
              <button
                onClick={() => navigate('/ai-analyzer')}
                className="px-3.5 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-xs font-semibold"
              >
                Open AI Triage →
              </button>
            </div>

            {drawerData.loading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
              </div>
            ) : (
              <div className="space-y-5">
                {/* Appointments History */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-800 dark:text-white mb-2.5 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-violet-500" />
                    Appointments ({drawerData.appointments.length})
                  </h3>
                  {drawerData.appointments.length === 0 ? (
                    <p className="text-xs text-gray-400 bg-gray-50 dark:bg-gray-800/40 rounded-xl p-3">No appointments recorded</p>
                  ) : (
                    <div className="space-y-2">
                      {drawerData.appointments.map((a) => (
                        <div key={a.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <p className="font-semibold text-gray-800 dark:text-gray-100">{a.doctor?.fullName}</p>
                            <p className="text-gray-400">{a.appointmentDate} • {a.appointmentTime?.slice(0, 5)} {a.reason ? `• ${a.reason}` : ''}</p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-white dark:bg-gray-700 font-semibold text-[11px]">
                            {a.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Medical Records History */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-800 dark:text-white mb-2.5 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-500" />
                    Medical Records ({drawerData.records.length})
                  </h3>
                  {drawerData.records.length === 0 ? (
                    <p className="text-xs text-gray-400 bg-gray-50 dark:bg-gray-800/40 rounded-xl p-3">No medical records on file</p>
                  ) : (
                    <div className="space-y-2">
                      {drawerData.records.map((r) => (
                        <div key={r.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 text-xs space-y-1">
                          <div className="flex justify-between">
                            <p className="font-semibold text-gray-800 dark:text-gray-100">{r.diagnosis}</p>
                            <span className="text-gray-400">{r.recordDate}</span>
                          </div>
                          {r.prescription && <p className="text-blue-600 dark:text-blue-400">Rx: {r.prescription}</p>}
                          {(r.bloodPressure || r.heartRate) && (
                            <p className="text-gray-400">Vitals: {[r.bloodPressure, r.heartRate, r.temperature].filter(Boolean).join(' • ')}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Billing History */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-800 dark:text-white mb-2.5 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-500" />
                    Invoices ({drawerData.bills.length})
                  </h3>
                  {drawerData.bills.length === 0 ? (
                    <p className="text-xs text-gray-400 bg-gray-50 dark:bg-gray-800/40 rounded-xl p-3">No billing history</p>
                  ) : (
                    <div className="space-y-2">
                      {drawerData.bills.map((b) => (
                        <div key={b.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-gray-800 dark:text-gray-100">{b.invoiceNumber}</p>
                            <p className="text-gray-400">{b.description}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-gray-900 dark:text-white">{formatCurrency(b.totalAmount)}</p>
                            <p className={`text-[11px] font-semibold ${b.paymentStatus === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {b.paymentStatus}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Patients;
