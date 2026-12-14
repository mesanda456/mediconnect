package com.mediconnect;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediconnect.model.Appointment;
import com.mediconnect.model.Doctor;
import com.mediconnect.model.Patient;
import com.mediconnect.repository.DoctorRepository;
import com.mediconnect.repository.PatientRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class MediconnectApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    @Test
    void contextLoadsAndSeedsDemoAdmin() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "admin@mediconnect.com",
                                "password", "admin123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("admin@mediconnect.com"))
                .andExpect(jsonPath("$.token", not(emptyString())));
    }

    @Test
    void medicalRecordMultipartUploadAndJsonWork() throws Exception {
        Patient patient = patientRepository.findAll().get(0);
        Doctor doctor = doctorRepository.findAll().get(0);

        MockMultipartFile file = new MockMultipartFile(
                "attachment", "lab-report.pdf", "application/pdf", "%PDF-1.4 sample".getBytes()
        );

        mockMvc.perform(multipart("/api/medical-records")
                        .file(file)
                        .param("patientId", patient.getId().toString())
                        .param("doctorId", doctor.getId().toString())
                        .param("diagnosis", "Acute Bronchitis")
                        .param("prescription", "Rest and fluids")
                        .param("recordDate", LocalDate.now().toString())
                        .param("bloodPressure", "120/80 mmHg"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.diagnosis").value("Acute Bronchitis"))
                .andExpect(jsonPath("$.bloodPressure").value("120/80 mmHg"))
                .andExpect(jsonPath("$.attachmentUrl", startsWith("/records/")));
    }

    @Test
    void cancelledAppointmentSlotCanBeRebooked() throws Exception {
        Patient patient = patientRepository.findAll().get(0);
        Doctor doctor = doctorRepository.findAll().get(0);
        String testDate = LocalDate.now().plusDays(15).toString();

        String payload = objectMapper.writeValueAsString(Map.of(
                "patient", Map.of("id", patient.getId()),
                "doctor", Map.of("id", doctor.getId()),
                "appointmentDate", testDate,
                "appointmentTime", "16:30:00",
                "reason", "Initial checkup"
        ));

        String response = mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Appointment created = objectMapper.readValue(response, Appointment.class);

        // Double booking same slot should fail with 400
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest());

        // Cancel first appointment
        mockMvc.perform(patch("/api/appointments/" + created.getId() + "/cancel"))
                .andExpect(status().isOk());

        // Rebooking cancelled slot should now succeed
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());
    }

    @Test
    void queueGenerateCallNextWalkInAndResetWork() throws Exception {
        Doctor doctor = doctorRepository.findAll().get(0);
        Patient patient = patientRepository.findAll().get(0);

        mockMvc.perform(post("/api/queue/generate").param("doctorId", doctor.getId().toString()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/queue/walk-in")
                        .param("doctorId", doctor.getId().toString())
                        .param("patientId", patient.getId().toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("WAITING"));

        mockMvc.perform(post("/api/queue/next").param("doctorId", doctor.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SERVING"));

        // Previously threw TransactionRequiredException!
        mockMvc.perform(delete("/api/queue/reset").param("doctorId", doctor.getId().toString()))
                .andExpect(status().isOk());
    }

    @Test
    void aiFallbackAndBillingEndpointsWork() throws Exception {
        mockMvc.perform(post("/api/ai/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "symptoms", "severe headache, fever, stiff neck, sensitivity to light"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.engine").value("clinical-fallback"))
                .andExpect(jsonPath("$.content[0].text", containsString("Critical")));

        mockMvc.perform(get("/api/billing"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))));
    }
}
