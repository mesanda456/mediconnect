import { useState, useEffect, useCallback } from 'react';
import {
  Receipt, Plus, Search, Download, CheckCircle, Trash2, Pencil, X,
  Loader2, DollarSign, Clock, CreditCard, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { getErrorMessage } from '../api/axios';
import { exportInvoicePDF, exportBillingReportPDF } from '../utils/pdfExport';
import { formatCurrency, todayISO } from '../utils/dateUtils';

const EMPTY_FORM = {
  patientId: '',
  doctorId: '',
  description: '',
  consultationFee: '',
  additionalCharges: '0',
  discount: '0',
  paymentMethod: 'CASH',
  paymentStatus: 'PENDING',
  billDate: todayISO(),
  notes: '',
};

export default function Billing() {
  const [bills, setBills] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [bRes, pRes, dRes] = await Promise.all([
        API.get('/billing'),
        API.get('/patients'),
        API.get('/doctors'),
      ]);
      setBills(bRes.data);
      setPatients(pRes.data);
      setDoctors(dRes.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load billing records'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchAll(); }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const handleDoctorChange = (doctorId) => {
    const doc = doctors.find((d) => String(d.id) === String(doctorId));
    setForm((prev) => ({
      ...prev,
      doctorId,
      consultationFee: doc?.consultationFee ? String(doc.consultationFee) : prev.consultationFee,
      description: prev.description || (doc ? `${doc.specialty} Consultation — ${doc.fullName}` : ''),
    }));
  };

  const calculatedTotal = Math.max(
    0,
    Number(form.consultationFee || 0) + Number(form.additionalCharges || 0) - Number(form.discount || 0)
  );

  const resetForm = () => {
    setForm({ ...EMPTY_FORM, billDate: todayISO() });
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (bill) => {
    setEditingId(bill.id);
    setForm({
      patientId: String(bill.patient?.id || ''),
      doctorId: String(bill.doctor?.id || ''),
      description: bill.description || '',
      consultationFee: String(bill.consultationFee ?? 0),
      additionalCharges: String(bill.additionalCharges ?? 0),
      discount: String(bill.discount ?? 0),
      paymentMethod: bill.paymentMethod || 'CASH',
      paymentStatus: bill.paymentStatus || 'PENDING',
      billDate: bill.billDate || todayISO(),
      notes: bill.notes || '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patientId || !form.description.trim()) {
      toast.error('Patient and description are required');
      return;
    }

    const payload = {
      patient: { id: Number(form.patientId) },
      doctor: form.doctorId ? { id: Number(form.doctorId) } : null,
      description: form.description.trim(),
      consultationFee: Number(form.consultationFee || 0),
      additionalCharges: Number(form.additionalCharges || 0),
      discount: Number(form.discount || 0),
      totalAmount: calculatedTotal,
      paymentMethod: form.paymentMethod,
      paymentStatus: form.paymentStatus,
      billDate: form.billDate,
      notes: form.notes,
    };

    try {
      setSaving(true);
      if (editingId) {
        await API.put(`/billing/${editingId}`, payload);
        toast.success('Invoice updated');
      } else {
        await API.post('/billing', payload);
        toast.success('Invoice created');
      }
      resetForm();
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save invoice'));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (bill) => {
    try {
      await API.patch(`/billing/${bill.id}/status?status=PAID&paymentMethod=${bill.paymentMethod || 'CASH'}`);
      toast.success(`Invoice ${bill.invoiceNumber} marked as PAID`);
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this invoice permanently?')) return;
    try {
      await API.delete(`/billing/${id}`);
      toast.success('Invoice deleted');
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete invoice'));
    }
  };

  const paidTotal = bills.filter((b) => b.paymentStatus === 'PAID').reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const pendingTotal = bills
    .filter((b) => b.paymentStatus === 'PENDING' || b.paymentStatus === 'PARTIAL' || b.paymentStatus === 'OVERDUE')
    .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const paidCount = bills.filter((b) => b.paymentStatus === 'PAID').length;

  const filtered = bills.filter((b) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      b.invoiceNumber?.toLowerCase().includes(q) ||
      b.patient?.fullName?.toLowerCase().includes(q) ||
      b.description?.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || b.paymentStatus === statusFilter;
    return matchSearch && matchStatus;
  });

  const statusStyle = (status) => {
    const map = {
      PAID: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      PENDING: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      PARTIAL: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      OVERDUE: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      CANCELLED: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
    };
    return map[status] || 'bg-gray-100 text-gray-600';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center shadow-xs">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            Billing &amp; Invoices
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Manage hospital invoices, track payments, and export branded PDF receipts
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => exportBillingReportPDF(filtered)}
            className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-sm font-medium"
          >
            <Download className="w-4 h-4 text-rose-500" /> Export Report
          </button>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl hover:bg-emerald-700 shadow-xs text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New Invoice
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Collected Revenue', value: formatCurrency(paidTotal), icon: DollarSign, bg: 'bg-emerald-50 dark:bg-emerald-950/60', color: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Pending Balance', value: formatCurrency(pendingTotal), icon: Clock, bg: 'bg-amber-50 dark:bg-amber-950/60', color: 'text-amber-600 dark:text-amber-400' },
          { label: 'Paid Invoices', value: paidCount, icon: CheckCircle, bg: 'bg-blue-50 dark:bg-blue-950/60', color: 'text-blue-600 dark:text-blue-400' },
          { label: 'Total Invoices', value: bills.length, icon: CreditCard, bg: 'bg-violet-50 dark:bg-violet-950/60', color: 'text-violet-600 dark:text-violet-400' },
        ].map(({ label, value, icon: Icon, bg, color }) => (
          <div key={label} className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 flex items-center gap-4 shadow-xs">
            <div className={`${bg} p-3 rounded-xl`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold text-gray-900 dark:text-white truncate">{value}</p>
              <p className="text-xs text-gray-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 border-l-4 border-l-emerald-500 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingId ? 'Edit Invoice' : 'Create New Invoice'}
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">Select a doctor to automatically pull their consultation fee</p>
            </div>
            <button onClick={resetForm} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Patient *</label>
              <select
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                disabled={!!editingId}
                required
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              >
                <option value="">Select Patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Doctor (Optional)</label>
              <select
                value={form.doctorId}
                onChange={(e) => handleDoctorChange(e.target.value)}
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} — {d.specialty} {d.consultationFee ? `(Rs. ${d.consultationFee})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Description *</label>
              <input
                type="text"
                required
                placeholder="e.g. Cardiology Consultation & ECG"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 md:col-span-2">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Consultation Fee</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.consultationFee}
                  onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Lab / Extra Charges</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.additionalCharges}
                  onChange={(e) => setForm({ ...form, additionalCharges: e.target.value })}
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Discount</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Payment Method</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="ONLINE">Online</option>
                <option value="INSURANCE">Insurance</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Payment Status</label>
              <select
                value={form.paymentStatus}
                onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="PARTIAL">Partial</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-center justify-between p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-100 dark:border-emerald-900">
              <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Calculated Total Payable</span>
              <span className="text-2xl font-black text-emerald-700 dark:text-emerald-300">{formatCurrency(calculatedTotal)}</span>
            </div>

            <div className="md:col-span-2 flex gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-2.5 rounded-xl hover:bg-emerald-700 disabled:opacity-50 text-sm font-medium"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Saving...' : editingId ? 'Update Invoice' : 'Save Invoice'}
              </button>
              <button type="button" onClick={resetForm} className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-6 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm font-medium">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-56">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice #, patient, or description..."
              className="pl-10 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-2.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'PENDING', 'PAID', 'PARTIAL', 'OVERDUE'].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  statusFilter === s
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
            <span className="ml-3 text-gray-500">Loading invoices...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <FileText className="w-12 h-12 mb-3 opacity-30" />
            <p className="font-medium">No invoices found</p>
            <p className="text-xs mt-1">Create a new invoice or adjust your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  <th className="p-4">Invoice</th>
                  <th className="p-4">Patient &amp; Service</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Method</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="p-4 font-mono text-xs font-semibold text-gray-700 dark:text-gray-200">
                      {b.invoiceNumber}
                    </td>
                    <td className="p-4">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">{b.patient?.fullName}</p>
                      <p className="text-xs text-gray-400 line-clamp-1">{b.description}</p>
                    </td>
                    <td className="p-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{b.billDate}</td>
                    <td className="p-4 text-xs font-medium text-gray-600 dark:text-gray-300">{b.paymentMethod}</td>
                    <td className="p-4 text-sm font-bold text-gray-900 dark:text-white whitespace-nowrap">
                      {formatCurrency(b.totalAmount)}
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusStyle(b.paymentStatus)}`}>
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1">
                        {b.paymentStatus !== 'PAID' && (
                          <button
                            onClick={() => handleMarkPaid(b)}
                            title="Mark as Paid"
                            className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-semibold flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Pay
                          </button>
                        )}
                        <button
                          onClick={() => exportInvoicePDF(b)}
                          title="Download Invoice PDF"
                          className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg text-gray-400 hover:text-blue-600"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(b)}
                          title="Edit Invoice"
                          className="p-2 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg text-gray-400 hover:text-amber-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(b.id)}
                          title="Delete Invoice"
                          className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg text-gray-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
