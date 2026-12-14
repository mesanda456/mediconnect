package com.mediconnect.controller;

import com.mediconnect.model.Appointment;
import com.mediconnect.model.Doctor;
import com.mediconnect.model.Patient;
import com.mediconnect.model.Queue;
import com.mediconnect.repository.AppointmentRepository;
import com.mediconnect.repository.DoctorRepository;
import com.mediconnect.repository.PatientRepository;
import com.mediconnect.repository.QueueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/queue")
@RequiredArgsConstructor
public class QueueController {

    private final QueueRepository queueRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    // ─── Get today's full queue ───────────────────────────────
    @GetMapping("/today")
    public ResponseEntity<List<Queue>> getTodayQueue() {
        List<Queue> queues = queueRepository.findByQueueDateOrderByTokenNumberAsc(LocalDate.now());
        return ResponseEntity.ok(queues);
    }

    // ─── Get today's queue for a specific doctor ──────────────
    @GetMapping("/today/doctor/{doctorId}")
    public ResponseEntity<List<Queue>> getDoctorQueue(@PathVariable Long doctorId) {
        List<Queue> queues = queueRepository.findByDoctorIdAndQueueDateOrderByTokenNumberAsc(doctorId, LocalDate.now());
        return ResponseEntity.ok(queues);
    }

    // ─── Generate queue from today's appointments ─────────────
    @PostMapping("/generate")
    public ResponseEntity<?> generateQueue(@RequestParam Long doctorId) {
        LocalDate today = LocalDate.now();
        List<Appointment> appointments = appointmentRepository
                .findByDoctorIdAndAppointmentDateOrderByAppointmentTimeAsc(doctorId, today);

        if (appointments.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "No appointments found for this doctor today"));
        }

        int tokenCounter = queueRepository.findMaxTokenByDoctorIdAndDate(doctorId, today).orElse(0);
        int added = 0;

        for (Appointment appt : appointments) {
            if (appt.getStatus() == Appointment.Status.CANCELLED) continue;
            boolean exists = queueRepository.existsByPatientIdAndDoctorIdAndQueueDate(
                    appt.getPatient().getId(), doctorId, today);
            if (exists) continue;

            tokenCounter++;
            Queue q = Queue.builder()
                    .tokenNumber(tokenCounter)
                    .patientId(appt.getPatient().getId())
                    .patientName(appt.getPatient().getFullName())
                    .doctorId(doctorId)
                    .doctorName(appt.getDoctor().getFullName())
                    .specialty(appt.getDoctor().getSpecialty())
                    .appointmentTime(appt.getAppointmentTime() != null ? appt.getAppointmentTime().toString() : "")
                    .queueDate(today)
                    .status(Queue.QueueStatus.WAITING)
                    .build();
            queueRepository.save(q);
            added++;
        }

        if (added == 0) {
            return ResponseEntity.ok(Map.of("message", "All today's active appointments are already in the queue", "added", 0));
        }

        return ResponseEntity.ok(Map.of("message", "Added " + added + " patient(s) to today's queue", "added", added));
    }

    // ─── Issue a walk-in token ────────────────────────────────
    @PostMapping("/walk-in")
    public ResponseEntity<?> addWalkIn(@RequestParam Long doctorId, @RequestParam Long patientId) {
        LocalDate today = LocalDate.now();
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new RuntimeException("Patient not found"));

        int nextToken = queueRepository.findMaxTokenByDoctorIdAndDate(doctorId, today).orElse(0) + 1;
        Queue q = Queue.builder()
                .tokenNumber(nextToken)
                .patientId(patient.getId())
                .patientName(patient.getFullName())
                .doctorId(doctor.getId())
                .doctorName(doctor.getFullName())
                .specialty(doctor.getSpecialty())
                .appointmentTime("Walk-in • " + LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm")))
                .queueDate(today)
                .status(Queue.QueueStatus.WAITING)
                .build();

        return ResponseEntity.status(HttpStatus.CREATED).body(queueRepository.save(q));
    }

    // ─── Call next patient ────────────────────────────────────
    @PostMapping("/next")
    public ResponseEntity<?> callNext(@RequestParam Long doctorId) {
        LocalDate today = LocalDate.now();

        Optional<Queue> current = queueRepository.findByDoctorIdAndQueueDateAndStatus(
                doctorId, today, Queue.QueueStatus.SERVING);
        current.ifPresent(q -> {
            q.setStatus(Queue.QueueStatus.DONE);
            queueRepository.save(q);
        });

        List<Queue> waiting = queueRepository.findByDoctorIdAndQueueDateOrderByTokenNumberAsc(doctorId, today);
        Optional<Queue> next = waiting.stream()
                .filter(q -> q.getStatus() == Queue.QueueStatus.WAITING)
                .findFirst();

        if (next.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "No patients waiting in queue"));
        }

        next.get().setStatus(Queue.QueueStatus.SERVING);
        queueRepository.save(next.get());

        return ResponseEntity.ok(next.get());
    }

    // ─── Recall a skipped patient back to waiting ─────────────
    @PostMapping("/{id}/recall")
    public ResponseEntity<?> recall(@PathVariable Long id) {
        return queueRepository.findById(id).map(q -> {
            q.setStatus(Queue.QueueStatus.WAITING);
            queueRepository.save(q);
            return ResponseEntity.ok(Map.of("message", "Patient returned to waiting queue"));
        }).orElse(ResponseEntity.notFound().build());
    }

    // ─── Complete current patient ─────────────────────────────
    @PostMapping("/{id}/complete")
    public ResponseEntity<?> complete(@PathVariable Long id) {
        return queueRepository.findById(id).map(q -> {
            q.setStatus(Queue.QueueStatus.DONE);
            queueRepository.save(q);
            return ResponseEntity.ok(Map.of("message", "Patient marked as done"));
        }).orElse(ResponseEntity.notFound().build());
    }

    // ─── Skip current patient ─────────────────────────────────
    @PostMapping("/{id}/skip")
    public ResponseEntity<?> skip(@PathVariable Long id) {
        return queueRepository.findById(id).map(q -> {
            q.setStatus(Queue.QueueStatus.SKIPPED);
            queueRepository.save(q);
            return ResponseEntity.ok(Map.of("message", "Patient skipped"));
        }).orElse(ResponseEntity.notFound().build());
    }

    // ─── Reset queue for a doctor today ──────────────────────
    @DeleteMapping("/reset")
    @Transactional
    public ResponseEntity<?> reset(@RequestParam Long doctorId) {
        queueRepository.deleteByDoctorIdAndQueueDate(doctorId, LocalDate.now());
        return ResponseEntity.ok(Map.of("message", "Queue reset successfully"));
    }
}
