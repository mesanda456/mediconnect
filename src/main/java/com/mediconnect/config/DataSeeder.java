package com.mediconnect.config;

import com.mediconnect.model.*;
import com.mediconnect.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final AppointmentRepository appointmentRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final BillingRepository billingRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        seedAdminUser();

        if (doctorRepository.count() == 0 && patientRepository.count() == 0) {
            seedSampleClinicData();
        }
    }

    private void seedAdminUser() {
        if (userRepository.findByEmail("admin@mediconnect.com").isEmpty()) {
            User admin = User.builder()
                    .name("Dr. Admin")
                    .email("admin@mediconnect.com")
                    .password(passwordEncoder.encode("admin123"))
                    .role(User.Role.ADMIN)
                    .build();
            userRepository.save(admin);
        }
    }

    private void seedSampleClinicData() {
        Doctor d1 = doctorRepository.save(Doctor.builder()
                .fullName("Dr. Nimal Perera")
                .email("nimal.perera@mediconnect.com")
                .phone("077-234-5601")
                .specialty("Cardiology")
                .qualification("MBBS, MD, FRCP")
                .experienceYears(14)
                .bio("Senior interventional cardiologist specializing in preventive cardiology and heart failure management.")
                .available(true)
                .consultationFee(BigDecimal.valueOf(3500))
                .build());

        Doctor d2 = doctorRepository.save(Doctor.builder()
                .fullName("Dr. Ayesha Fernando")
                .email("ayesha.fernando@mediconnect.com")
                .phone("077-234-5602")
                .specialty("Neurology")
                .qualification("MBBS, MD (Neurology)")
                .experienceYears(10)
                .bio("Specialist in migraine disorders, stroke recovery, and neuromuscular diagnostics.")
                .available(true)
                .consultationFee(BigDecimal.valueOf(3000))
                .build());

        Doctor d3 = doctorRepository.save(Doctor.builder()
                .fullName("Dr. Kasun Jayawardena")
                .email("kasun.j@mediconnect.com")
                .phone("077-234-5603")
                .specialty("Pediatrics")
                .qualification("MBBS, DCH, MD")
                .experienceYears(8)
                .bio("Compassionate pediatrician focused on early childhood wellness and immunizations.")
                .available(true)
                .consultationFee(BigDecimal.valueOf(2500))
                .build());

        Doctor d4 = doctorRepository.save(Doctor.builder()
                .fullName("Dr. Priya Wickramasinghe")
                .email("priya.w@mediconnect.com")
                .phone("077-234-5604")
                .specialty("Dermatology")
                .qualification("MBBS, MD (Dermatology)")
                .experienceYears(9)
                .bio("Clinical and cosmetic dermatologist treating eczema, allergic dermatitis, and skin disorders.")
                .available(false)
                .consultationFee(BigDecimal.valueOf(2800))
                .build());

        Patient p1 = patientRepository.save(Patient.builder()
                .fullName("Amara Silva")
                .email("amara.silva@email.com")
                .phone("071-889-1020")
                .dateOfBirth(LocalDate.of(1988, 5, 14))
                .gender(Patient.Gender.FEMALE)
                .bloodGroup("O+")
                .address("42 Galle Road, Colombo 03")
                .emergencyContact("071-889-1021 (Roshan Silva)")
                .allergies("Penicillin")
                .build());

        Patient p2 = patientRepository.save(Patient.builder()
                .fullName("Dinesh Bandara")
                .email("dinesh.b@email.com")
                .phone("076-445-3321")
                .dateOfBirth(LocalDate.of(1975, 11, 3))
                .gender(Patient.Gender.MALE)
                .bloodGroup("A+")
                .address("18 Kandy Road, Kadawatha")
                .emergencyContact("076-445-3322 (Mala Bandara)")
                .allergies("None known")
                .build());

        Patient p3 = patientRepository.save(Patient.builder()
                .fullName("Kavindi Rathnayake")
                .email("kavindi.r@email.com")
                .phone("077-991-4512")
                .dateOfBirth(LocalDate.of(1996, 8, 22))
                .gender(Patient.Gender.FEMALE)
                .bloodGroup("B+")
                .address("75 Nawala Road, Nugegoda")
                .emergencyContact("077-991-4513 (Sunil Rathnayake)")
                .allergies("Dust mites, Aspirin")
                .build());

        Patient p4 = patientRepository.save(Patient.builder()
                .fullName("Tharindu Mendis")
                .email("tharindu.m@email.com")
                .phone("075-312-9087")
                .dateOfBirth(LocalDate.of(2016, 2, 10))
                .gender(Patient.Gender.MALE)
                .bloodGroup("AB+")
                .address("12 Lake Drive, Rajagiriya")
                .emergencyContact("075-312-9088 (Chamari Mendis)")
                .allergies("Peanuts")
                .build());

        LocalDate today = LocalDate.now();

        Appointment a1 = appointmentRepository.save(Appointment.builder()
                .patient(p1).doctor(d1)
                .appointmentDate(today).appointmentTime(LocalTime.of(9, 30))
                .status(Appointment.Status.CONFIRMED)
                .reason("Routine cardiac follow-up & ECG review")
                .notes("Fasting lipid profile brought by patient")
                .build());

        Appointment a2 = appointmentRepository.save(Appointment.builder()
                .patient(p2).doctor(d1)
                .appointmentDate(today).appointmentTime(LocalTime.of(10, 15))
                .status(Appointment.Status.PENDING)
                .reason("Blood pressure monitoring")
                .notes("Morning readings elevated at home")
                .build());

        Appointment a3 = appointmentRepository.save(Appointment.builder()
                .patient(p3).doctor(d2)
                .appointmentDate(today).appointmentTime(LocalTime.of(11, 0))
                .status(Appointment.Status.CONFIRMED)
                .reason("Recurring migraine with visual aura")
                .notes("Requested preventive therapy options")
                .build());

        Appointment a4 = appointmentRepository.save(Appointment.builder()
                .patient(p4).doctor(d3)
                .appointmentDate(today.plusDays(1)).appointmentTime(LocalTime.of(14, 0))
                .status(Appointment.Status.CONFIRMED)
                .reason("Annual pediatric wellness & immunization")
                .build());

        Appointment a5 = appointmentRepository.save(Appointment.builder()
                .patient(p1).doctor(d2)
                .appointmentDate(today.minusDays(12)).appointmentTime(LocalTime.of(15, 30))
                .status(Appointment.Status.COMPLETED)
                .reason("Tension headache consultation")
                .build());

        Appointment a6 = appointmentRepository.save(Appointment.builder()
                .patient(p2).doctor(d1)
                .appointmentDate(today.minusMonths(1)).appointmentTime(LocalTime.of(10, 0))
                .status(Appointment.Status.COMPLETED)
                .reason("Hypertension medication adjustment")
                .build());

        medicalRecordRepository.saveAll(List.of(
                MedicalRecord.builder()
                        .patient(p2).doctor(d1)
                        .diagnosis("Essential Hypertension (Stage 1)")
                        .prescription("Amlodipine 5mg OD morning; Losartan 25mg OD evening")
                        .notes("Low-sodium diet advised. Re-check BP in 4 weeks.")
                        .bloodPressure("142/88 mmHg").heartRate("76 bpm").temperature("36.6 °C").weight("78 kg")
                        .recordDate(today.minusMonths(1))
                        .build(),
                MedicalRecord.builder()
                        .patient(p3).doctor(d2)
                        .diagnosis("Migraine without Aura")
                        .prescription("Sumatriptan 50mg PRN at onset; Magnesium Glycinate 400mg nocte")
                        .notes("Maintain headache diary and avoid bright screen exposure late at night.")
                        .bloodPressure("114/72 mmHg").heartRate("68 bpm").temperature("36.5 °C").weight("56 kg")
                        .recordDate(today.minusDays(20))
                        .build(),
                MedicalRecord.builder()
                        .patient(p1).doctor(d1)
                        .diagnosis("Normal Sinus Rhythm — Preventive Cardiac Screening")
                        .prescription("Vitamin D3 1000 IU daily")
                        .notes("ECG normal, exercise tolerance excellent. Annual follow-up.")
                        .bloodPressure("118/76 mmHg").heartRate("70 bpm").temperature("36.7 °C").weight("61 kg")
                        .recordDate(today.minusDays(12))
                        .build()
        ));

        billingRepository.saveAll(List.of(
                Billing.builder()
                        .invoiceNumber("INV-2026-1001")
                        .patient(p2).doctor(d1).appointment(a6)
                        .description("Cardiology Consultation & 12-Lead ECG")
                        .consultationFee(BigDecimal.valueOf(3500))
                        .additionalCharges(BigDecimal.valueOf(1500))
                        .discount(BigDecimal.valueOf(500))
                        .totalAmount(BigDecimal.valueOf(4500))
                        .paymentStatus(Billing.PaymentStatus.PAID)
                        .paymentMethod(Billing.PaymentMethod.CARD)
                        .billDate(today.minusMonths(1))
                        .dueDate(today.minusMonths(1).plusDays(14))
                        .paidAt(LocalDateTime.now().minusDays(25))
                        .notes("Paid in full at reception desk")
                        .build(),
                Billing.builder()
                        .invoiceNumber("INV-2026-1002")
                        .patient(p1).doctor(d2).appointment(a5)
                        .description("Neurology Consultation & Assessment")
                        .consultationFee(BigDecimal.valueOf(3000))
                        .additionalCharges(BigDecimal.ZERO)
                        .discount(BigDecimal.ZERO)
                        .totalAmount(BigDecimal.valueOf(3000))
                        .paymentStatus(Billing.PaymentStatus.PAID)
                        .paymentMethod(Billing.PaymentMethod.ONLINE)
                        .billDate(today.minusDays(12))
                        .dueDate(today.plusDays(2))
                        .paidAt(LocalDateTime.now().minusDays(10))
                        .build(),
                Billing.builder()
                        .invoiceNumber("INV-2026-1003")
                        .patient(p1).doctor(d1).appointment(a1)
                        .description("Routine Cardiac Follow-up & Lipid Panel")
                        .consultationFee(BigDecimal.valueOf(3500))
                        .additionalCharges(BigDecimal.valueOf(2200))
                        .discount(BigDecimal.ZERO)
                        .totalAmount(BigDecimal.valueOf(5700))
                        .paymentStatus(Billing.PaymentStatus.PENDING)
                        .paymentMethod(Billing.PaymentMethod.CASH)
                        .billDate(today)
                        .dueDate(today.plusDays(14))
                        .build(),
                Billing.builder()
                        .invoiceNumber("INV-2026-1004")
                        .patient(p3).doctor(d2).appointment(a3)
                        .description("Neurology Follow-up — Migraine Therapy")
                        .consultationFee(BigDecimal.valueOf(3000))
                        .additionalCharges(BigDecimal.valueOf(800))
                        .discount(BigDecimal.valueOf(300))
                        .totalAmount(BigDecimal.valueOf(3500))
                        .paymentStatus(Billing.PaymentStatus.PENDING)
                        .paymentMethod(Billing.PaymentMethod.INSURANCE)
                        .billDate(today)
                        .dueDate(today.plusDays(14))
                        .build()
        ));
    }
}
