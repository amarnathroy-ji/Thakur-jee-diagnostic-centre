package com.thakurjeediagnostic.dto;

import com.thakurjeediagnostic.entity.Appointment;
import com.thakurjeediagnostic.entity.AppointmentStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record AppointmentResponse(
        Long id,
        String bookingReference,
        String patientName,
        String mobileNumber,
        String email,
        Long testCategoryId,
        String testCategoryName,
        String department,
        LocalDate appointmentDate,
        String preferredTime,
        String message,
        boolean hasReport,
        String reportOriginalName,
        String reportContentType,
        Long reportSizeBytes,
        AppointmentStatus status,
        String adminNotes,
        String updatedByUsername,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static AppointmentResponse fromEntity(Appointment a) {
        return new AppointmentResponse(
                a.getId(),
                a.getBookingReference(),
                a.getPatientName(),
                a.getMobileNumber(),
                a.getEmail(),
                a.getTestCategory().getId(),
                a.getTestCategory().getName(),
                a.getTestCategory().getDepartment(),
                a.getAppointmentDate(),
                a.getPreferredTime(),
                a.getMessage(),
                a.getReportFileName() != null && !a.getReportFileName().isBlank(),
                a.getReportOriginalName(),
                a.getReportContentType(),
                a.getReportSizeBytes(),
                a.getStatus(),
                a.getAdminNotes(),
                a.getUpdatedByAdmin() != null ? a.getUpdatedByAdmin().getUsername() : null,
                a.getCreatedAt(),
                a.getUpdatedAt()
        );
    }
}
