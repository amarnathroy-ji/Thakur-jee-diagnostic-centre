package com.thakurjeediagnostic.repository;

import com.thakurjeediagnostic.entity.Appointment;
import com.thakurjeediagnostic.entity.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.testCategory c
            WHERE (:status IS NULL OR a.status = :status)
              AND (:categoryId IS NULL OR c.id = :categoryId)
              AND (:date IS NULL OR a.appointmentDate = :date)
              AND (:search IS NULL OR :search = ''
                   OR LOWER(a.patientName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(a.mobileNumber) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(a.email, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(a.bookingReference) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY a.appointmentDate DESC, a.createdAt DESC
            """)
    List<Appointment> searchAppointments(
            @Param("status") AppointmentStatus status,
            @Param("categoryId") Long categoryId,
            @Param("date") LocalDate date,
            @Param("search") String search
    );

    long countByStatus(AppointmentStatus status);

    long countByAppointmentDate(LocalDate appointmentDate);

    boolean existsByTestCategoryId(Long testCategoryId);
}
