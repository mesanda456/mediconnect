package com.mediconnect.service;

import com.mediconnect.model.Appointment;
import com.mediconnect.model.Doctor;
import com.mediconnect.model.Patient;
import com.mediconnect.repository.AppointmentRepository;
import com.mediconnect.repository.DoctorRepository;
import com.mediconnect.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    public List<Appointment> getAllAppointments() {
        return appointmentRepository.findAll();
    }

    public Optional<Appointment> getAppointmentById(Long id) {
        return appointmentRepository.findById(id);
    }

    public List<Appointment> getAppointmentsByPatient(Long patientId) {
        return appointmentRepository.findByPatientId(patientId);
    }

    public List<Appointment> getAppointmentsByDoctor(Long doctorId) {
        return appointmentRepository.findByDoctorId(doctorId);
    }

    public List<Appointment> getAppointmentsByDate(LocalDate date) {
        return appointmentRepository.findByAppointmentDate(date);
    }

    public Appointment createAppointment(Appointment appointment) {
        if (appointment.getPatient() == null || appointment.getPatient().getId() == null) {
            throw new IllegalArgumentException("Patient is required");
        }
        if (appointment.getDoctor() == null || appointment.getDoctor().getId() == null) {
            throw new IllegalArgumentException("Doctor is required");
        }
        if (appointment.getAppointmentDate() == null || appointment.getAppointmentTime() == null) {
            throw new IllegalArgumentException("Appointment date and time are required");
        }

        Patient patient = patientRepository.findById(appointment.getPatient().getId())
                .orElseThrow(() -> new RuntimeException("Patient not found"));
        Doctor doctor = doctorRepository.findById(appointment.getDoctor().getId())
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        boolean slotTaken = appointmentRepository
                .existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNot(
                        doctor.getId(),
                        appointment.getAppointmentDate(),
                        appointment.getAppointmentTime(),
                        Appointment.Status.CANCELLED
                );
        if (slotTaken) {
            throw new IllegalArgumentException("This time slot is already booked for " + doctor.getFullName());
        }

        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        if (appointment.getStatus() == null) {
            appointment.setStatus(Appointment.Status.PENDING);
        }
        return appointmentRepository.save(appointment);
    }

    public Appointment updateAppointment(Long id, Appointment updated) {
        Appointment existing = appointmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Appointment not found with id: " + id));

        Long doctorId = updated.getDoctor() != null && updated.getDoctor().getId() != null
                ? updated.getDoctor().getId()
                : existing.getDoctor().getId();

        if (updated.getPatient() != null && updated.getPatient().getId() != null) {
            Patient patient = patientRepository.findById(updated.getPatient().getId())
                    .orElseThrow(() -> new RuntimeException("Patient not found"));
            existing.setPatient(patient);
        }

        if (updated.getDoctor() != null && updated.getDoctor().getId() != null) {
            Doctor doctor = doctorRepository.findById(doctorId)
                    .orElseThrow(() -> new RuntimeException("Doctor not found"));
            existing.setDoctor(doctor);
        }

        LocalDate targetDate = updated.getAppointmentDate() != null ? updated.getAppointmentDate() : existing.getAppointmentDate();
        var targetTime = updated.getAppointmentTime() != null ? updated.getAppointmentTime() : existing.getAppointmentTime();

        boolean slotTaken = appointmentRepository
                .existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNotAndIdNot(
                        doctorId, targetDate, targetTime, Appointment.Status.CANCELLED, id
                );
        if (slotTaken) {
            throw new IllegalArgumentException("This time slot is already booked");
        }

        existing.setAppointmentDate(targetDate);
        existing.setAppointmentTime(targetTime);
        if (updated.getReason() != null) existing.setReason(updated.getReason());
        if (updated.getNotes() != null) existing.setNotes(updated.getNotes());
        if (updated.getStatus() != null) existing.setStatus(updated.getStatus());

        return appointmentRepository.save(existing);
    }

    public Appointment updateStatus(Long id, Appointment.Status status) {
        return appointmentRepository.findById(id).map(appt -> {
            appt.setStatus(status);
            return appointmentRepository.save(appt);
        }).orElseThrow(() -> new RuntimeException("Appointment not found with id: " + id));
    }

    public void cancelAppointment(Long id) {
        updateStatus(id, Appointment.Status.CANCELLED);
    }

    public void deleteAppointment(Long id) {
        if (!appointmentRepository.existsById(id)) {
            throw new RuntimeException("Appointment not found with id: " + id);
        }
        appointmentRepository.deleteById(id);
    }
}
