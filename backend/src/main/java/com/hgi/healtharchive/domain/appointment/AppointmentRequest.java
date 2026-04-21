package com.hgi.healtharchive.domain.appointment;

import lombok.Data;

import java.time.LocalDate;

@Data
public class AppointmentRequest {
    private String hospitalName;
    private String department;
    private LocalDate appointmentDate;
    private String appointmentTime;
    private String patientName;
    private String appointmentType;
    private String appointmentTypeName;
    private String sourceType;
}
