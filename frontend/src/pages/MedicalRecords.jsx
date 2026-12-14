import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Plus, X, Loader2, FileText, Search, Trash2, ClipboardList, Calendar,
  User, Stethoscope, Paperclip, Download, Pencil, Activity, Heart, Thermometer, Scale
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { resolveAssetUrl, getErrorMessage } from '../api/axios';
import { exportMedicalRecordsPDF } from '../utils/pdfExport';
import { todayISO } from '../utils/dateUtils';

const EMPTY_FORM = {
  patient: { id: '' },
  doctor: { id: '' },
  diagnosis: '',
  prescription: '',
  recordDate: todayISO(),
  notes: '',
  bloodPressure: '',
  heartRate: '',
  temperature: '',
  weight: '',
};

function MedicalRecords() {
  const [records, setRecords] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState('');

  const [attachmentFile, setAttachmentFile] = useState(null);
  const [attachmentPreview, setAttachmentPreview] = useState(null);
  const [removeAttachment, setRemoveAttachment] = useState(false);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(EMPTY_FORM);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [r, p, d] = await Promise.all([
        API.get('/medical-records'),
        API.get('/patients'),
        API.get('/doctors'),
      ]);
      setRecords(r.data);
      setPatients(p.data);
      setDoctors(d.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load medical records'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchAll(); }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, recordDate: todayISO() });
    setAttachmentFile(null);
    setAttachmentPreview(null);
    setRemoveAttachment(false);
  };

  const handleEdit = (r) => {
    setEditingId(r.id);
    setForm({
      patient: { id: String(r.patient?.id || '') },
      doctor: { id: String(r.doctor?.id || '') },
      diagnosis: r.diagnosis || '',
      prescription: r.prescription || '',
      recordDate: r.recordDate || todayISO(),
      notes: r.notes || '',
      bloodPressure: r.bloodPressure || '',
      heartRate: r.heartRate || '',
      temperature: r.temperature || '',
      weight: r.weight || '',
    });
    setAttachmentFile(null);
    setRemoveAttachment(false);
    if (r.attachmentUrl) {
      setAttachmentPreview({
        type: isImageUrl(r.attachmentUrl) ? 'image' : 'pdf',
        url: resolveAssetUrl(r.attachmentUrl),
        name: r.attachmentName || 'Existing attachment',
      });
    } else {
      setAttachmentPreview(null);
    }
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('Only JPG, PNG, WEBP, or PDF files allowed');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File must be under 5MB');
      return;
    }

    setAttachmentFile(file);
    setRemoveAttachment(false);
    if (file.type.startsWith('image/')) {
      setAttachmentPreview({ type: 'image', url: URL.createObjectURL(file), name: file.name });
    } else {
      setAttachmentPreview({ type: 'pdf', name: file.name });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patient.id || !form.doctor.id || !form.diagnosis.trim() || !form.recordDate) {
      toast.error('Patient, doctor, diagnosis and date are required');
      return;
    }
    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('patientId', form.patient.id);
      formData.append('doctorId', form.doctor.id);
      formData.append('diagnosis', form.diagnosis);
      formData.append('prescription', form.prescription);
      formData.append('recordDate', form.recordDate);
      formData.append('notes', form.notes);
      if (form.bloodPressure) formData.append('bloodPressure', form.bloodPressure);
      if (form.heartRate) formData.append('heartRate', form.heartRate);
      if (form.temperature) formData.append('temperature', form.temperature);
      if (form.weight) formData.append('weight', form.weight);
      if (removeAttachment) formData.append('removeAttachment', 'true');
      if (attachmentFile) formData.append('attachment', attachmentFile);

      if (editingId) {
        await API.put(`/medical-records/${editingId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Medical record updated');
      } else {
        await API.post('/medical-records', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Medical record saved');
      }

      resetForm();
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save medical record'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this medical record?')) return;
    try {
      await API.delete(`/medical-records/${id}`);
      toast.success('Record deleted');
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete record'));
    }
  };

  const getInitials = (name) =>
    name ? name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : '?';

  const isImageUrl = (url) => url && /\.(jpg|jpeg|png|gif|webp)$/i.test(url);

  const filtered = records.filter((r) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      r.patient?.fullName?.toLowerCase().includes(q) ||
      r.diagnosis?.toLowerCase().includes(q) ||
      r.prescription?.toLowerCase().includes(q);
    const matchPatient = selectedPatient ? r.patient?.id === parseInt(selectedPatient, 10) : true;
    return matchSearch && matchPatient;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Medical Records</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            {records.length} clinical records with vitals &amp; lab attachments
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => exportMedicalRecordsPDF(filtered)}
            className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 shadow-xs text-sm font-medium"
          >
            <Download className="w-4 h-4 text-rose-500" /> Export PDF
          </button>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 shadow-xs text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Record
          </button>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingId ? 'Edit Medical Record' : 'New Medical Record'}
              </h2>
              <p className="text-sm text-gray-400 mt-0.5">Record clinical findings, vitals, prescriptions, and lab attachments</p>
            </div>
            <button onClick={resetForm} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Patient *</label>
              <select
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={form.doctor.id}
                onChange={(e) => setForm({ ...form, doctor: { id: e.target.value } })}
                required
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName} — {d.specialty}</option>)}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Record Date *</label>
              <input
                type="date"
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={form.recordDate}
                onChange={(e) => setForm({ ...form, recordDate: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Diagnosis *</label>
              <input
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. Hypertension Stage 1"
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                required
              />
            </div>

            {/* Vitals Strip */}
            <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
              {[
                { label: 'Blood Pressure', key: 'bloodPressure', placeholder: '120/80 mmHg' },
                { label: 'Heart Rate', key: 'heartRate', placeholder: '72 bpm' },
                { label: 'Temperature', key: 'temperature', placeholder: '36.7 °C' },
                { label: 'Weight', key: 'weight', placeholder: '68 kg' },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</label>
                  <input
                    className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg p-2 w-full mt-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={placeholder}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>

            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Prescription</label>
              <textarea
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="e.g. Amlodipine 5mg - once daily..."
                rows={2}
                value={form.prescription}
                onChange={(e) => setForm({ ...form, prescription: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Clinical Notes</label>
              <textarea
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="Additional observations or follow-up instructions..."
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            {/* File Upload */}
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Attachment (Lab Report PDF or Image)</label>
              <div
                onClick={() => fileInputRef.current.click()}
                className="mt-1 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl p-4 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-all"
              >
                {attachmentPreview ? (
                  <div className="flex items-center gap-3">
                    {attachmentPreview.type === 'image' ? (
                      <img src={attachmentPreview.url} alt="preview" className="w-14 h-14 rounded-lg object-cover border border-gray-200 dark:border-gray-700" />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center border border-rose-100 dark:border-rose-900">
                        <FileText className="w-6 h-6 text-rose-500" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">{attachmentPreview.name}</p>
                      <p className="text-xs text-gray-400">{attachmentPreview.type === 'pdf' ? 'PDF Document' : 'Image'} • Click to replace</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAttachmentFile(null);
                        setAttachmentPreview(null);
                        setRemoveAttachment(true);
                      }}
                      className="ml-auto p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400 hover:text-rose-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1.5 py-2">
                    <Paperclip className="w-6 h-6 text-gray-300 dark:text-gray-600" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">Click to upload PDF or image</p>
                    <p className="text-xs text-gray-400">JPG, PNG, WEBP, PDF up to 5MB</p>
                  </div>
                )}
              </div>
              <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" onChange={handleFileChange} />
            </div>

            <div className="md:col-span-2 flex gap-3 pt-2">
              <button type="submit" disabled={saving} className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 text-sm font-medium">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving...' : editingId ? 'Update Record' : 'Save Record'}
              </button>
              <button type="button" onClick={resetForm} className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-6 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
          <input
            className="pl-10 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-xl p-2.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Search by patient, diagnosis, or prescription..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm min-w-48"
          value={selectedPatient}
          onChange={(e) => setSelectedPatient(e.target.value)}
        >
          <option value="">All Patients</option>
          {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
        </select>
      </div>

      {/* Records Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          <span className="ml-3 text-gray-500">Loading records...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <ClipboardList className="w-12 h-12 text-gray-300 dark:text-gray-700 mb-3" />
          <p className="text-gray-400 font-medium">No records found</p>
          <p className="text-sm text-gray-400/70 mt-1">Add a new medical record above</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((r) => {
            const assetUrl = resolveAssetUrl(r.attachmentUrl);
            return (
              <div key={r.id} className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5 hover:shadow-md transition-all">
                {/* Record Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-300 text-xs font-bold">
                      {getInitials(r.patient?.fullName)}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white text-sm">{r.patient?.fullName}</p>
                      <div className="flex items-center gap-1.5 text-xs text-gray-400 mt-0.5">
                        <Stethoscope className="w-3 h-3" />
                        {r.doctor?.fullName}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 text-xs text-gray-400 mr-1">
                      <Calendar className="w-3 h-3" />
                      {r.recordDate}
                    </div>
                    <button onClick={() => handleEdit(r)} className="p-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg text-gray-400 hover:text-blue-500" title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(r.id)} className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg text-gray-400 hover:text-rose-500" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Vitals Pills */}
                {(r.bloodPressure || r.heartRate || r.temperature || r.weight) && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {r.bloodPressure && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-medium">
                        <Activity className="w-3 h-3" /> BP: {r.bloodPressure}
                      </span>
                    )}
                    {r.heartRate && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 font-medium">
                        <Heart className="w-3 h-3" /> HR: {r.heartRate}
                      </span>
                    )}
                    {r.temperature && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium">
                        <Thermometer className="w-3 h-3" /> {r.temperature}
                      </span>
                    )}
                    {r.weight && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-medium">
                        <Scale className="w-3 h-3" /> {r.weight}
                      </span>
                    )}
                  </div>
                )}

                {/* Diagnosis */}
                <div className="bg-rose-50/80 dark:bg-rose-950/30 rounded-xl p-3 mb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="w-3.5 h-3.5 text-rose-500" />
                    <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wide">Diagnosis</span>
                  </div>
                  <p className="text-sm text-gray-800 dark:text-gray-100 font-medium">{r.diagnosis}</p>
                </div>

                {/* Prescription */}
                {r.prescription && (
                  <div className="bg-blue-50/80 dark:bg-blue-950/30 rounded-xl p-3 mb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <ClipboardList className="w-3.5 h-3.5 text-blue-500" />
                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide">Prescription</span>
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">{r.prescription}</p>
                  </div>
                )}

                {/* Notes */}
                {r.notes && (
                  <div className="bg-gray-50 dark:bg-gray-800/60 rounded-xl p-3 mb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <User className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Notes</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line">{r.notes}</p>
                  </div>
                )}

                {/* Attachment */}
                {assetUrl && (
                  <div className="border border-gray-100 dark:border-gray-800 rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Paperclip className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                        {r.attachmentName || 'Attachment'}
                      </span>
                    </div>
                    {isImageUrl(r.attachmentUrl) ? (
                      <div className="relative group">
                        <img
                          src={assetUrl}
                          alt="attachment"
                          className="w-full h-36 object-cover rounded-lg border border-gray-100 dark:border-gray-800"
                        />
                        <a
                          href={assetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="absolute inset-0 bg-black/0 group-hover:bg-black/40 rounded-lg flex items-center justify-center transition-all"
                        >
                          <Download className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </a>
                      </div>
                    ) : (
                      <a
                        href={assetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-2.5 bg-rose-50 dark:bg-rose-950/40 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
                      >
                        <FileText className="w-5 h-5 text-rose-500" />
                        <span className="text-xs text-rose-600 dark:text-rose-300 font-medium truncate">
                          {r.attachmentName || 'View PDF Attachment'}
                        </span>
                        <Download className="w-3.5 h-3.5 text-rose-400 ml-auto shrink-0" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MedicalRecords;
