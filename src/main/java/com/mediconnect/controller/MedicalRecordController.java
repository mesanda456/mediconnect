package com.mediconnect.controller;

import com.mediconnect.model.Doctor;
import com.mediconnect.model.MedicalRecord;
import com.mediconnect.model.Patient;
import com.mediconnect.repository.DoctorRepository;
import com.mediconnect.repository.MedicalRecordRepository;
import com.mediconnect.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/medical-records")
@RequiredArgsConstructor
public class MedicalRecordController {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".pdf", ".jpg", ".jpeg", ".png", ".webp");

    private final MedicalRecordRepository medicalRecordRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    @GetMapping
    public ResponseEntity<List<MedicalRecord>> getAll() {
        return ResponseEntity.ok(medicalRecordRepository.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<MedicalRecord> getById(@PathVariable Long id) {
        return medicalRecordRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<List<MedicalRecord>> getByPatient(@PathVariable Long patientId) {
        return ResponseEntity.ok(medicalRecordRepository.findByPatientId(patientId));
    }

    // ─── Create (JSON — e.g. from AI Symptom Analyzer) ───────
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<MedicalRecord> createJson(@RequestBody MedicalRecord record) {
        if (record.getPatient() == null || record.getPatient().getId() == null) {
            throw new IllegalArgumentException("Patient is required");
        }
        if (record.getDoctor() == null || record.getDoctor().getId() == null) {
            throw new IllegalArgumentException("Doctor is required");
        }
        if (record.getDiagnosis() == null || record.getDiagnosis().isBlank()) {
            throw new IllegalArgumentException("Diagnosis is required");
        }

        Patient patient = patientRepository.findById(record.getPatient().getId())
                .orElseThrow(() -> new RuntimeException("Patient not found"));
        Doctor doctor = doctorRepository.findById(record.getDoctor().getId())
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        record.setPatient(patient);
        record.setDoctor(doctor);
        if (record.getRecordDate() == null) {
            record.setRecordDate(LocalDate.now());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(medicalRecordRepository.save(record));
    }

    // ─── Create (Multipart with optional PDF/Image attachment) ─
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MedicalRecord> createMultipart(
            @RequestParam Long patientId,
            @RequestParam Long doctorId,
            @RequestParam String diagnosis,
            @RequestParam(required = false, defaultValue = "") String prescription,
            @RequestParam(required = false) String recordDate,
            @RequestParam(required = false, defaultValue = "") String notes,
            @RequestParam(required = false) String bloodPressure,
            @RequestParam(required = false) String heartRate,
            @RequestParam(required = false) String temperature,
            @RequestParam(required = false) String weight,
            @RequestParam(required = false) MultipartFile attachment) {

        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new RuntimeException("Patient not found"));
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        MedicalRecord record = MedicalRecord.builder()
                .patient(patient)
                .doctor(doctor)
                .diagnosis(diagnosis.trim())
                .prescription(prescription)
                .notes(notes)
                .bloodPressure(bloodPressure)
                .heartRate(heartRate)
                .temperature(temperature)
                .weight(weight)
                .recordDate(recordDate != null && !recordDate.isBlank() ? LocalDate.parse(recordDate) : LocalDate.now())
                .build();

        if (attachment != null && !attachment.isEmpty()) {
            saveAttachment(record, attachment);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(medicalRecordRepository.save(record));
    }

    // ─── Update (Multipart) ──────────────────────────────────
    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MedicalRecord> updateMultipart(
            @PathVariable Long id,
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) Long doctorId,
            @RequestParam String diagnosis,
            @RequestParam(required = false, defaultValue = "") String prescription,
            @RequestParam(required = false) String recordDate,
            @RequestParam(required = false, defaultValue = "") String notes,
            @RequestParam(required = false) String bloodPressure,
            @RequestParam(required = false) String heartRate,
            @RequestParam(required = false) String temperature,
            @RequestParam(required = false) String weight,
            @RequestParam(required = false, defaultValue = "false") boolean removeAttachment,
            @RequestParam(required = false) MultipartFile attachment) {

        MedicalRecord record = medicalRecordRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Medical record not found with id: " + id));

        if (patientId != null) {
            record.setPatient(patientRepository.findById(patientId)
                    .orElseThrow(() -> new RuntimeException("Patient not found")));
        }
        if (doctorId != null) {
            record.setDoctor(doctorRepository.findById(doctorId)
                    .orElseThrow(() -> new RuntimeException("Doctor not found")));
        }

        record.setDiagnosis(diagnosis.trim());
        record.setPrescription(prescription);
        record.setNotes(notes);
        record.setBloodPressure(bloodPressure);
        record.setHeartRate(heartRate);
        record.setTemperature(temperature);
        record.setWeight(weight);
        if (recordDate != null && !recordDate.isBlank()) {
            record.setRecordDate(LocalDate.parse(recordDate));
        }

        if (removeAttachment) {
            record.setAttachmentUrl(null);
            record.setAttachmentName(null);
        }
        if (attachment != null && !attachment.isEmpty()) {
            saveAttachment(record, attachment);
        }

        return ResponseEntity.ok(medicalRecordRepository.save(record));
    }

    // ─── Update (JSON) ───────────────────────────────────────
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<MedicalRecord> updateJson(@PathVariable Long id, @RequestBody MedicalRecord updated) {
        MedicalRecord record = medicalRecordRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Medical record not found with id: " + id));

        if (updated.getDiagnosis() != null) record.setDiagnosis(updated.getDiagnosis());
        if (updated.getPrescription() != null) record.setPrescription(updated.getPrescription());
        if (updated.getNotes() != null) record.setNotes(updated.getNotes());
        if (updated.getBloodPressure() != null) record.setBloodPressure(updated.getBloodPressure());
        if (updated.getHeartRate() != null) record.setHeartRate(updated.getHeartRate());
        if (updated.getTemperature() != null) record.setTemperature(updated.getTemperature());
        if (updated.getWeight() != null) record.setWeight(updated.getWeight());
        if (updated.getRecordDate() != null) record.setRecordDate(updated.getRecordDate());

        return ResponseEntity.ok(medicalRecordRepository.save(record));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!medicalRecordRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        medicalRecordRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void saveAttachment(MedicalRecord record, MultipartFile attachment) {
        String rawName = attachment.getOriginalFilename() != null ? attachment.getOriginalFilename() : "file";
        String lower = rawName.toLowerCase();
        boolean validExt = ALLOWED_EXTENSIONS.stream().anyMatch(lower::endsWith);
        if (!validExt) {
            throw new IllegalArgumentException("Only PDF, JPG, PNG, or WEBP attachments are allowed");
        }
        try {
            Path uploadsDir = Paths.get(System.getProperty("user.dir"), "uploads", "records").toAbsolutePath().normalize();
            Files.createDirectories(uploadsDir);

            String safeName = rawName.replaceAll("[^a-zA-Z0-9._-]", "_");
            String filename = UUID.randomUUID() + "_" + safeName;
            Path dest = uploadsDir.resolve(filename).normalize();
            if (!dest.startsWith(uploadsDir)) {
                throw new IllegalArgumentException("Invalid attachment filename");
            }
            attachment.transferTo(dest.toFile());
            record.setAttachmentUrl("/records/" + filename);
            record.setAttachmentName(rawName);
        } catch (IOException e) {
            throw new RuntimeException("Failed to upload attachment: " + e.getMessage());
        }
    }
}
