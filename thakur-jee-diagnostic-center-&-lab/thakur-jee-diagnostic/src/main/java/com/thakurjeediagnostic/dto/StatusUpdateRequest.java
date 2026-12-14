package com.thakurjeediagnostic.dto;

import com.thakurjeediagnostic.entity.AppointmentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record StatusUpdateRequest(
        @NotNull(message = "Status is required")
        AppointmentStatus status,

        @Size(max = 500, message = "Admin notes must be under 500 characters")
        String adminNotes
) {}
