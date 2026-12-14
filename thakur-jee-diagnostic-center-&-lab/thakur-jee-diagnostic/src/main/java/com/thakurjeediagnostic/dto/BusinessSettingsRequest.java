package com.thakurjeediagnostic.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BusinessSettingsRequest(
        @NotBlank @Size(max = 160) String businessName,
        @NotBlank @Size(max = 300) String address,
        @NotBlank @Size(max = 30) String phonePrimary,
        @Size(max = 30) String phoneSecondary,
        @NotBlank @Email @Size(max = 160) String email,
        @NotBlank @Size(max = 120) String weekdayHours,
        @NotBlank @Size(max = 120) String saturdayHours,
        @NotBlank @Size(max = 120) String sundayHours,
        @NotBlank @Size(max = 120) String homeCollectionHours,
        @Size(max = 300) String emergencyNotice
) {}
