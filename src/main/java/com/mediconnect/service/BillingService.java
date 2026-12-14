package com.mediconnect.service;

import com.mediconnect.model.Appointment;
import com.mediconnect.model.Billing;
import com.mediconnect.model.Doctor;
import com.mediconnect.model.Patient;
import com.mediconnect.repository.AppointmentRepository;
import com.mediconnect.repository.BillingRepository;
import com.mediconnect.repository.DoctorRepository;
import com.mediconnect.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class BillingService {

    private final BillingRepository billingRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final AppointmentRepository appointmentRepository;

    public List<Billing> getAllBills() {
        return billingRepository.findAllByOrderByCreatedAtDesc();
    }

    public Optional<Billing> getBillById(Long id) {
        return billingRepository.findById(id);
    }

    public List<Billing> getBillsByPatient(Long patientId) {
        return billingRepository.findByPatientIdOrderByBillDateDesc(patientId);
    }

    public Billing createBill(Billing bill) {
        if (bill.getPatient() == null || bill.getPatient().getId() == null) {
            throw new IllegalArgumentException("Patient is required for billing");
        }
        Patient patient = patientRepository.findById(bill.getPatient().getId())
                .orElseThrow(() -> new RuntimeException("Patient not found"));
        bill.setPatient(patient);

        if (bill.getDoctor() != null && bill.getDoctor().getId() != null) {
            Doctor doctor = doctorRepository.findById(bill.getDoctor().getId())
                    .orElseThrow(() -> new RuntimeException("Doctor not found"));
            bill.setDoctor(doctor);
            if (bill.getConsultationFee() == null && doctor.getConsultationFee() != null) {
                bill.setConsultationFee(doctor.getConsultationFee());
            }
        }

        if (bill.getAppointment() != null && bill.getAppointment().getId() != null) {
            Appointment appointment = appointmentRepository.findById(bill.getAppointment().getId())
                    .orElseThrow(() -> new RuntimeException("Appointment not found"));
            bill.setAppointment(appointment);
            if (bill.getDoctor() == null) {
                bill.setDoctor(appointment.getDoctor());
            }
        }

        if (bill.getInvoiceNumber() == null || bill.getInvoiceNumber().isBlank()) {
            bill.setInvoiceNumber(generateInvoiceNumber());
        }
        if (bill.getDescription() == null || bill.getDescription().isBlank()) {
            bill.setDescription("Medical Consultation & Services");
        }

        recalculateTotals(bill);

        if (bill.getPaymentStatus() == Billing.PaymentStatus.PAID && bill.getPaidAt() == null) {
            bill.setPaidAt(LocalDateTime.now());
        }

        return billingRepository.save(bill);
    }

    public Billing createFromAppointment(Long appointmentId) {
        Appointment appt = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        if (billingRepository.existsByAppointmentId(appointmentId)) {
            throw new IllegalArgumentException("An invoice already exists for this appointment");
        }

        BigDecimal fee = appt.getDoctor() != null && appt.getDoctor().getConsultationFee() != null
                ? appt.getDoctor().getConsultationFee()
                : BigDecimal.valueOf(2000);

        Billing bill = Billing.builder()
                .invoiceNumber(generateInvoiceNumber())
                .patient(appt.getPatient())
                .doctor(appt.getDoctor())
                .appointment(appt)
                .description("Consultation — " + (appt.getReason() != null && !appt.getReason().isBlank() ? appt.getReason() : appt.getDoctor().getSpecialty()))
                .consultationFee(fee)
                .additionalCharges(BigDecimal.ZERO)
                .discount(BigDecimal.ZERO)
                .totalAmount(fee)
                .paymentStatus(Billing.PaymentStatus.PENDING)
                .paymentMethod(Billing.PaymentMethod.CASH)
                .billDate(LocalDate.now())
                .dueDate(LocalDate.now().plusDays(14))
                .build();

        return billingRepository.save(bill);
    }

    public Billing updateBill(Long id, Billing updated) {
        Billing existing = billingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Invoice not found with id: " + id));

        if (updated.getDescription() != null) existing.setDescription(updated.getDescription());
        if (updated.getConsultationFee() != null) existing.setConsultationFee(updated.getConsultationFee());
        if (updated.getAdditionalCharges() != null) existing.setAdditionalCharges(updated.getAdditionalCharges());
        if (updated.getDiscount() != null) existing.setDiscount(updated.getDiscount());
        if (updated.getPaymentMethod() != null) existing.setPaymentMethod(updated.getPaymentMethod());
        if (updated.getDueDate() != null) existing.setDueDate(updated.getDueDate());
        if (updated.getNotes() != null) existing.setNotes(updated.getNotes());
        if (updated.getPaymentStatus() != null) {
            existing.setPaymentStatus(updated.getPaymentStatus());
            if (updated.getPaymentStatus() == Billing.PaymentStatus.PAID && existing.getPaidAt() == null) {
                existing.setPaidAt(LocalDateTime.now());
            } else if (updated.getPaymentStatus() != Billing.PaymentStatus.PAID) {
                existing.setPaidAt(null);
            }
        }

        recalculateTotals(existing);
        return billingRepository.save(existing);
    }

    public Billing updateStatus(Long id, Billing.PaymentStatus status, Billing.PaymentMethod method) {
        Billing existing = billingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Invoice not found with id: " + id));
        existing.setPaymentStatus(status);
        if (method != null) {
            existing.setPaymentMethod(method);
        }
        if (status == Billing.PaymentStatus.PAID) {
            existing.setPaidAt(LocalDateTime.now());
        } else {
            existing.setPaidAt(null);
        }
        return billingRepository.save(existing);
    }

    public void deleteBill(Long id) {
        if (!billingRepository.existsById(id)) {
            throw new RuntimeException("Invoice not found with id: " + id);
        }
        billingRepository.deleteById(id);
    }

    private void recalculateTotals(Billing bill) {
        BigDecimal fee = bill.getConsultationFee() != null ? bill.getConsultationFee() : BigDecimal.ZERO;
        BigDecimal extra = bill.getAdditionalCharges() != null ? bill.getAdditionalCharges() : BigDecimal.ZERO;
        BigDecimal discount = bill.getDiscount() != null ? bill.getDiscount() : BigDecimal.ZERO;
        bill.setConsultationFee(fee);
        bill.setAdditionalCharges(extra);
        bill.setDiscount(discount);
        bill.setTotalAmount(fee.add(extra).subtract(discount).max(BigDecimal.ZERO));
    }

    private String generateInvoiceNumber() {
        String datePart = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        int rand = ThreadLocalRandom.current().nextInt(1000, 9999);
        return "INV-" + datePart + "-" + rand;
    }
}
