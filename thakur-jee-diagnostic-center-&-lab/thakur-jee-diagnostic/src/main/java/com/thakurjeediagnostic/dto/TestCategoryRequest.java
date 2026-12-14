package com.thakurjeediagnostic.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TestCategoryRequest(
        @NotBlank(message = "Category name is required")
        @Size(max = 120)
        String name,

        @NotBlank(message = "Department is required")
        @Size(max = 80)
        String department,

        @NotBlank(message = "Description is required")
        @Size(max = 500)
        String description,

        @NotBlank(message = "Sample type is required")
        @Size(max = 80)
        String sampleType,

        @NotBlank(message = "Report turnaround is required")
        @Size(max = 80)
        String reportTurnaround,

        @Size(max = 300)
        String preparationNote,

        boolean active,

        @Min(0)
        int displayOrder
) {}
