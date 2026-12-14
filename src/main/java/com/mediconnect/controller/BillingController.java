package com.mediconnect.controller;

import com.mediconnect.model.Billing;
import com.mediconnect.service.BillingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/billing")
@RequiredArgsConstructor
public class BillingController {

    private final BillingService billingService;

    @GetMapping
    public ResponseEntity<List<Billing>> getAllBills() {
        return ResponseEntity.ok(billingService.getAllBills());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Billing> getBillById(@PathVariable Long id) {
        return billingService.getBillById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<List<Billing>> getBillsByPatient(@PathVariable Long patientId) {
        return ResponseEntity.ok(billingService.getBillsByPatient(patientId));
    }

    @PostMapping
    public ResponseEntity<Billing> createBill(@RequestBody Billing bill) {
        return ResponseEntity.status(HttpStatus.CREATED).body(billingService.createBill(bill));
    }

    @PostMapping("/from-appointment/{appointmentId}")
    public ResponseEntity<Billing> createFromAppointment(@PathVariable Long appointmentId) {
        return ResponseEntity.status(HttpStatus.CREATED).body(billingService.createFromAppointment(appointmentId));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Billing> updateBill(@PathVariable Long id, @RequestBody Billing bill) {
        return ResponseEntity.ok(billingService.updateBill(id, bill));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Billing> updateStatus(
            @PathVariable Long id,
            @RequestParam Billing.PaymentStatus status,
            @RequestParam(required = false) Billing.PaymentMethod paymentMethod) {
        return ResponseEntity.ok(billingService.updateStatus(id, status, paymentMethod));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBill(@PathVariable Long id) {
        billingService.deleteBill(id);
        return ResponseEntity.noContent().build();
    }
}
