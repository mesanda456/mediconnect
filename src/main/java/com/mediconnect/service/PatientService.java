package com.mediconnect.service;

import com.mediconnect.model.Patient;
import com.mediconnect.repository.AppointmentRepository;
import com.mediconnect.repository.BillingRepository;
import com.mediconnect.repository.MedicalRecordRepository;
import com.mediconnect.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class PatientService {

    private final PatientRepository patientRepository;
    private final AppointmentRepository appointmentRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final BillingRepository billingRepository;

    public List<Patient> getAllPatients() {
        return patientRepository.findAll();
    }

    public Optional<Patient> getPatientById(Long id) {
        return patientRepository.findById(id);
    }

    public Optional<Patient> getPatientByEmail(String email) {
        return patientRepository.findByEmail(email);
    }

    public List<Patient> searchPatients(String name) {
        return patientRepository.findByFullNameContainingIgnoreCase(name);
    }

    public Patient createPatient(Patient patient) {
        if (patient.getFullName() == null || patient.getFullName().isBlank()) {
            throw new IllegalArgumentException("Patient full name is required");
        }
        if (patient.getEmail() == null || patient.getEmail().isBlank()) {
            throw new IllegalArgumentException("Patient email is required");
        }
        if (patientRepository.existsByEmail(patient.getEmail().trim())) {
            throw new IllegalArgumentException("A patient with this email already exists");
        }
        patient.setEmail(patient.getEmail().trim());
        return patientRepository.save(patient);
    }

    public Patient updatePatient(Long id, Patient updatedPatient) {
        return patientRepository.findById(id).map(patient -> {
            patient.setFullName(updatedPatient.getFullName());
            patient.setPhone(updatedPatient.getPhone());
            patient.setAddress(updatedPatient.getAddress());
            patient.setBloodGroup(updatedPatient.getBloodGroup());
            patient.setEmergencyContact(updatedPatient.getEmergencyContact());
            patient.setGender(updatedPatient.getGender());
            patient.setDateOfBirth(updatedPatient.getDateOfBirth());
            patient.setAllergies(updatedPatient.getAllergies());
            return patientRepository.save(patient);
        }).orElseThrow(() -> new RuntimeException("Patient not found with id: " + id));
    }

    public void deletePatient(Long id) {
        if (!patientRepository.existsById(id)) {
            throw new RuntimeException("Patient not found with id: " + id);
        }
        if (appointmentRepository.existsByPatientId(id)
                || !medicalRecordRepository.findByPatientId(id).isEmpty()
                || !billingRepository.findByPatientIdOrderByBillDateDesc(id).isEmpty()) {
            throw new IllegalArgumentException("Cannot delete patient with existing appointments, medical records, or invoices.");
        }
        patientRepository.deleteById(id);
    }
}
