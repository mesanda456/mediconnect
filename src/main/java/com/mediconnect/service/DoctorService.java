package com.mediconnect.service;

import com.mediconnect.model.Doctor;
import com.mediconnect.repository.AppointmentRepository;
import com.mediconnect.repository.DoctorRepository;
import com.mediconnect.repository.MedicalRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class DoctorService {

    private final DoctorRepository doctorRepository;
    private final AppointmentRepository appointmentRepository;
    private final MedicalRecordRepository medicalRecordRepository;

    public List<Doctor> getAllDoctors() {
        return doctorRepository.findAll();
    }

    public List<Doctor> getAvailableDoctors() {
        return doctorRepository.findByAvailableTrue();
    }

    public List<Doctor> getDoctorsBySpecialty(String specialty) {
        return doctorRepository.findBySpecialtyIgnoreCase(specialty);
    }

    public List<Doctor> searchDoctors(String name) {
        return doctorRepository.findByFullNameContainingIgnoreCase(name);
    }

    public Optional<Doctor> getDoctorById(Long id) {
        return doctorRepository.findById(id);
    }

    public Doctor createDoctor(Doctor doctor) {
        if (doctor.getFullName() == null || doctor.getFullName().isBlank()) {
            throw new IllegalArgumentException("Doctor name is required");
        }
        if (doctor.getEmail() == null || doctor.getEmail().isBlank()) {
            throw new IllegalArgumentException("Doctor email is required");
        }
        if (doctor.getSpecialty() == null || doctor.getSpecialty().isBlank()) {
            throw new IllegalArgumentException("Doctor specialty is required");
        }
        if (doctorRepository.existsByEmail(doctor.getEmail().trim())) {
            throw new IllegalArgumentException("A doctor with this email already exists");
        }
        doctor.setEmail(doctor.getEmail().trim());
        if (doctor.getAvailable() == null) {
            doctor.setAvailable(true);
        }
        return doctorRepository.save(doctor);
    }

    public Doctor updateDoctor(Long id, Doctor updatedDoctor) {
        return doctorRepository.findById(id).map(doctor -> {
            doctor.setFullName(updatedDoctor.getFullName());
            doctor.setPhone(updatedDoctor.getPhone());
            doctor.setSpecialty(updatedDoctor.getSpecialty());
            doctor.setQualification(updatedDoctor.getQualification());
            doctor.setExperienceYears(updatedDoctor.getExperienceYears());
            doctor.setBio(updatedDoctor.getBio());
            doctor.setAvailable(updatedDoctor.getAvailable() != null ? updatedDoctor.getAvailable() : doctor.getAvailable());
            doctor.setConsultationFee(updatedDoctor.getConsultationFee());
            return doctorRepository.save(doctor);
        }).orElseThrow(() -> new RuntimeException("Doctor not found with id: " + id));
    }

    public void deleteDoctor(Long id) {
        if (!doctorRepository.existsById(id)) {
            throw new RuntimeException("Doctor not found with id: " + id);
        }
        if (appointmentRepository.existsByDoctorId(id) || !medicalRecordRepository.findByDoctorId(id).isEmpty()) {
            throw new IllegalArgumentException("Cannot delete doctor with existing appointments or medical records. Set them as unavailable instead.");
        }
        doctorRepository.deleteById(id);
    }
}
