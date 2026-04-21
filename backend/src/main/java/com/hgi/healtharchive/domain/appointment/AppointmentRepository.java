package com.hgi.healtharchive.domain.appointment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
    List<Appointment> findByPersonaKeyOrderByCreatedAtDesc(String personaKey);
    List<Appointment> findAllByOrderByCreatedAtDesc();
    List<Appointment> findByPersonaKeyAndAppointmentDateGreaterThanEqualOrderByAppointmentDateAsc(String personaKey, LocalDate from);
    Page<Appointment> findByAppointmentDateGreaterThanEqualOrderByCreatedAtDesc(LocalDate from, Pageable pageable);
    Page<Appointment> findAllByOrderByCreatedAtDesc(Pageable pageable);
    long countByAppointmentDateGreaterThanEqual(LocalDate from);
    long countByAppointmentDateGreaterThanEqualAndStatus(LocalDate from, String status);
}
