package com.thakurjeediagnostic.controller;

import com.thakurjeediagnostic.dto.*;
import com.thakurjeediagnostic.entity.AppointmentStatus;
import com.thakurjeediagnostic.entity.BusinessSettings;
import com.thakurjeediagnostic.entity.TestCategory;
import com.thakurjeediagnostic.service.AdminService;
import com.thakurjeediagnostic.service.AppointmentService;
import com.thakurjeediagnostic.service.BusinessSettingsService;
import com.thakurjeediagnostic.service.TestCategoryService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminApiController {

    private final AppointmentService appointmentService;
    private final TestCategoryService testCategoryService;
    private final BusinessSettingsService businessSettingsService;
    private final AdminService adminService;

    public AdminApiController(
            AppointmentService appointmentService,
            TestCategoryService testCategoryService,
            BusinessSettingsService businessSettingsService,
            AdminService adminService
    ) {
        this.appointmentService = appointmentService;
        this.testCategoryService = testCategoryService;
        this.businessSettingsService = businessSettingsService;
        this.adminService = adminService;
    }

    @GetMapping("/dashboard")
    public DashboardSummaryDto getDashboardSummary() {
        return appointmentService.getDashboardSummary();
    }

    @GetMapping("/appointments")
    public List<AppointmentResponse> getAppointments(
            @RequestParam(required = false) AppointmentStatus status,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String search
    ) {
        return appointmentService.searchAppointments(status, categoryId, date, search);
    }

    @PatchMapping("/appointments/{id}/status")
    public AppointmentResponse updateAppointmentStatus(
            @PathVariable Long id,
            @Valid @RequestBody StatusUpdateRequest request,
            Authentication authentication
    ) {
        return appointmentService.updateStatus(id, request, authentication.getName());
    }

    @GetMapping("/appointments/{id}/report")
    public ResponseEntity<org.springframework.core.io.Resource> downloadAttachedReport(@PathVariable Long id) {
        AppointmentService.ReportDownload download = appointmentService.getAttachedReport(id);
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + download.originalName().replace("\"", "") + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(org.springframework.http.MediaType.parseMediaType(download.contentType()))
                .body(download.resource());
    }

    @GetMapping("/categories")
    public List<TestCategory> getAllCategories() {
        return testCategoryService.getAllCategories();
    }

    @PostMapping("/categories")
    public ResponseEntity<TestCategory> createCategory(@Valid @RequestBody TestCategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(testCategoryService.createCategory(request));
    }

    @PutMapping("/categories/{id}")
    public TestCategory updateCategory(@PathVariable Long id, @Valid @RequestBody TestCategoryRequest request) {
        return testCategoryService.updateCategory(id, request);
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long id) {
        testCategoryService.deleteCategory(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/settings")
    public BusinessSettings getSettings() {
        return businessSettingsService.getSettings();
    }

    @PutMapping("/settings")
    public BusinessSettings updateSettings(@Valid @RequestBody BusinessSettingsRequest request) {
        return businessSettingsService.updateSettings(request);
    }

    @GetMapping("/admins")
    @PreAuthorize("hasRole('OWNER')")
    public List<Map<String, Object>> listAdmins() {
        return adminService.listAdmins();
    }

    @PostMapping("/admins")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<Map<String, Object>> createAdmin(@Valid @RequestBody AdminCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createAdminAccount(request));
    }

    @DeleteMapping("/admins/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<Void> deactivateAdmin(@PathVariable Long id, Authentication authentication) {
        adminService.deactivateAdmin(id, authentication.getName());
        return ResponseEntity.noContent().build();
    }
}
