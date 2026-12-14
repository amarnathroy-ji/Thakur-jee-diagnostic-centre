package com.thakurjeediagnostic.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public record AppointmentRequest(
        @NotBlank(message = "Patient name is required")
        @Size(min = 2, max = 120, message = "Patient name must be between 2 and 120 characters")
        String patientName,

        @NotBlank(message = "Mobile number is required")
        @Pattern(regexp = "^(\\+91[-\\s]?)?[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number")
        String mobileNumber,

        @Email(message = "Enter a valid email address")
        @Size(max = 160, message = "Email must be under 160 characters")
        String email,

        @NotNull(message = "Please select a test category")
        Long testCategoryId,

        @NotNull(message = "Appointment date is required")
        @FutureOrPresent(message = "Appointment date cannot be in the past")
        LocalDate appointmentDate,

        @NotBlank(message = "Preferred time slot is required")
        @Size(max = 40, message = "Preferred time must be under 40 characters")
        String preferredTime,

        @Size(max = 600, message = "Message must be under 600 characters")
        String message
) {}
