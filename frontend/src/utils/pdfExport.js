import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ── EXPORT PATIENTS ──────────────────────────
export const exportPatientsPDF = (patients) => {
  const doc = new jsPDF();

  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect', 14, 15);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Patient Directory Report', 14, 23);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 148, 23);

  autoTable(doc, {
    startY: 40,
    head: [['#', 'Full Name', 'Email', 'Phone', 'Gender', 'Blood', 'Emergency Contact']],
    body: patients.map((p, i) => [
      i + 1,
      p.fullName || '—',
      p.email || '—',
      p.phone || '—',
      p.gender || '—',
      p.bloodGroup || '—',
      p.emergencyContact || '—',
    ]),
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    alternateRowStyles: { fillColor: [239, 246, 255] },
    margin: { left: 14, right: 14 },
  });

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pageCount} — MediConnect Patient Report`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`mediconnect-patients-${new Date().toISOString().slice(0, 10)}.pdf`);
};

// ── EXPORT SINGLE PATIENT CARD ───────────────
export const exportPatientCardPDF = (patient) => {
  const doc = new jsPDF();

  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 35, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect', 14, 16);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Patient Medical Identity Card', 14, 27);

  doc.setFillColor(239, 246, 255);
  doc.rect(0, 35, 210, 20, 'F');
  doc.setTextColor(37, 99, 235);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(patient.fullName || 'Unknown Patient', 14, 49);

  const details = [
    ['Patient ID', `#${patient.id}`],
    ['Email', patient.email || '—'],
    ['Phone', patient.phone || '—'],
    ['Gender', patient.gender || '—'],
    ['Date of Birth', patient.dateOfBirth || '—'],
    ['Blood Group', patient.bloodGroup || '—'],
    ['Allergies', patient.allergies || 'None reported'],
    ['Address', patient.address || '—'],
    ['Emergency Contact', patient.emergencyContact || '—'],
  ];

  autoTable(doc, {
    startY: 65,
    head: [['Field', 'Information']],
    body: details,
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 }, 1: { cellWidth: 120 } },
    alternateRowStyles: { fillColor: [239, 246, 255] },
    margin: { left: 14, right: 14 },
  });

  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text(`Generated on ${new Date().toLocaleString()} — MediConnect`, 14, doc.internal.pageSize.height - 10);

  doc.save(`patient-${(patient.fullName || 'card').replace(/\s+/g, '-')}-card.pdf`);
};

// ── EXPORT MEDICAL RECORDS ───────────────────
export const exportMedicalRecordsPDF = (records, patientName = 'All Patients') => {
  const doc = new jsPDF();

  doc.setFillColor(220, 38, 38);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect', 14, 15);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Medical Records — ${patientName}`, 14, 23);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 145, 23);

  autoTable(doc, {
    startY: 40,
    head: [['#', 'Patient', 'Doctor', 'Date', 'Diagnosis', 'Prescription']],
    body: records.map((r, i) => [
      i + 1,
      r.patient?.fullName || '—',
      r.doctor?.fullName || '—',
      r.recordDate || '—',
      r.diagnosis || '—',
      r.prescription || '—',
    ]),
    headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [255, 241, 242] },
    margin: { left: 14, right: 14 },
    columnStyles: { 4: { cellWidth: 45 }, 5: { cellWidth: 45 } },
  });

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pageCount} — MediConnect Medical Records`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`medical-records-${new Date().toISOString().slice(0, 10)}.pdf`);
};

// ── EXPORT APPOINTMENTS ──────────────────────
export const exportAppointmentsPDF = (appointments) => {
  const doc = new jsPDF();

  doc.setFillColor(124, 58, 237);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect', 14, 15);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Appointments Report', 14, 23);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 145, 23);

  autoTable(doc, {
    startY: 40,
    head: [['#', 'Patient', 'Doctor', 'Date', 'Time', 'Reason', 'Status']],
    body: appointments.map((a, i) => [
      i + 1,
      a.patient?.fullName || '—',
      a.doctor?.fullName || '—',
      a.appointmentDate || '—',
      a.appointmentTime || '—',
      a.reason || '—',
      a.status || '—',
    ]),
    headStyles: { fillColor: [124, 58, 237], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [245, 243, 255] },
    margin: { left: 14, right: 14 },
  });

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pageCount} — MediConnect Appointments Report`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`appointments-${new Date().toISOString().slice(0, 10)}.pdf`);
};

// ── EXPORT DOCTORS ───────────────────────────
export const exportDoctorsPDF = (doctors) => {
  const doc = new jsPDF();

  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect', 14, 15);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Medical Staff Directory', 14, 23);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 148, 23);

  autoTable(doc, {
    startY: 40,
    head: [['#', 'Full Name', 'Email', 'Phone', 'Specialty', 'Exp', 'Fee', 'Status']],
    body: doctors.map((d, i) => [
      i + 1,
      d.fullName || '—',
      d.email || '—',
      d.phone || '—',
      d.specialty || '—',
      d.experienceYears ? `${d.experienceYears} yrs` : '—',
      d.consultationFee ? `Rs. ${d.consultationFee}` : '—',
      d.available ? 'Available' : 'Unavailable',
    ]),
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [236, 253, 245] },
    margin: { left: 14, right: 14 },
  });

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pageCount} — MediConnect Doctors Report`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`mediconnect-doctors-${new Date().toISOString().slice(0, 10)}.pdf`);
};

// ── EXPORT SINGLE INVOICE PDF ────────────────
export const exportInvoicePDF = (bill) => {
  const doc = new jsPDF();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect Hospital', 14, 18);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Official Medical Invoice', 14, 27);

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(bill.invoiceNumber || `INV-${bill.id}`, 196, 18, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Status: ${bill.paymentStatus || 'PENDING'}`, 196, 27, { align: 'right' });

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Billed To:', 14, 52);
  doc.setFont('helvetica', 'normal');
  doc.text(bill.patient?.fullName || 'Unknown Patient', 14, 58);
  doc.text(bill.patient?.email || '', 14, 64);
  if (bill.patient?.phone) doc.text(bill.patient.phone, 14, 70);

  doc.setFont('helvetica', 'bold');
  doc.text('Invoice Details:', 130, 52);
  doc.setFont('helvetica', 'normal');
  doc.text(`Bill Date: ${bill.billDate || '—'}`, 130, 58);
  doc.text(`Due Date: ${bill.dueDate || '—'}`, 130, 64);
  doc.text(`Method: ${bill.paymentMethod || 'CASH'}`, 130, 70);
  if (bill.doctor?.fullName) doc.text(`Physician: ${bill.doctor.fullName}`, 130, 76);

  const fee = Number(bill.consultationFee || 0);
  const extra = Number(bill.additionalCharges || 0);
  const discount = Number(bill.discount || 0);
  const total = Number(bill.totalAmount || 0);

  autoTable(doc, {
    startY: 88,
    head: [['Item Description', 'Amount (Rs.)']],
    body: [
      [bill.description || 'Medical Consultation', fee.toFixed(2)],
      ...(extra > 0 ? [['Additional Lab / Procedure Charges', extra.toFixed(2)]] : []),
      ...(discount > 0 ? [['Discount', `- ${discount.toFixed(2)}`]] : []),
    ],
    foot: [['Total Payable', `Rs. ${total.toFixed(2)}`]],
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 11 },
    columnStyles: { 1: { halign: 'right', cellWidth: 45 } },
    margin: { left: 14, right: 14 },
  });

  if (bill.notes) {
    const finalY = doc.lastAutoTable.finalY + 12;
    doc.setFont('helvetica', 'bold');
    doc.text('Notes:', 14, finalY);
    doc.setFont('helvetica', 'normal');
    doc.text(bill.notes, 14, finalY + 6);
  }

  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text('Thank you for choosing MediConnect Smart Hospital Management.', 14, doc.internal.pageSize.height - 10);

  doc.save(`${bill.invoiceNumber || `invoice-${bill.id}`}.pdf`);
};

// ── EXPORT BILLING REPORT PDF ────────────────
export const exportBillingReportPDF = (bills) => {
  const doc = new jsPDF();

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('MediConnect', 14, 15);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Financial Billing Report', 14, 23);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 148, 23);

  autoTable(doc, {
    startY: 40,
    head: [['Invoice #', 'Patient', 'Doctor', 'Date', 'Method', 'Status', 'Total (Rs.)']],
    body: bills.map((b) => [
      b.invoiceNumber || `#${b.id}`,
      b.patient?.fullName || '—',
      b.doctor?.fullName || '—',
      b.billDate || '—',
      b.paymentMethod || '—',
      b.paymentStatus || '—',
      Number(b.totalAmount || 0).toFixed(2),
    ]),
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 6: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  doc.save(`mediconnect-billing-${new Date().toISOString().slice(0, 10)}.pdf`);
};
