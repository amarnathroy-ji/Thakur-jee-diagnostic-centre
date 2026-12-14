package com.thakurjeediagnostic.dto;

import java.util.List;

public record DashboardSummaryDto(
        long totalAppointments,
        long pendingCount,
        long confirmedCount,
        long completedCount,
        long cancelledCount,
        long todayCount,
        long activeCategoriesCount,
        List<AppointmentResponse> recentAppointments
) {}
