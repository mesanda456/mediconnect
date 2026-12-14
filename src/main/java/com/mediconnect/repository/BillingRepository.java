package com.mediconnect.repository;

import com.mediconnect.model.Billing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BillingRepository extends JpaRepository<Billing, Long> {
    List<Billing> findByPatientIdOrderByBillDateDesc(Long patientId);
    List<Billing> findAllByOrderByCreatedAtDesc();
    List<Billing> findByPaymentStatus(Billing.PaymentStatus status);
    boolean existsByAppointmentId(Long appointmentId);
}
