package com.thakurjeediagnostic.controller;

import com.thakurjeediagnostic.dto.AppointmentRequest;
import com.thakurjeediagnostic.dto.AppointmentResponse;
import com.thakurjeediagnostic.entity.BusinessSettings;
import com.thakurjeediagnostic.entity.TestCategory;
import com.thakurjeediagnostic.service.AppointmentService;
import com.thakurjeediagnostic.service.BusinessSettingsService;
import com.thakurjeediagnostic.service.TestCategoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicApiController {

    private final AppointmentService appointmentService;
    private final TestCategoryService testCategoryService;
    private final BusinessSettingsService businessSettingsService;

    public PublicApiController(
            AppointmentService appointmentService,
            TestCategoryService testCategoryService,
            BusinessSettingsService businessSettingsService
    ) {
        this.appointmentService = appointmentService;
        this.testCategoryService = testCategoryService;
        this.businessSettingsService = businessSettingsService;
    }

    @GetMapping("/categories")
    public List<TestCategory> getActiveCategories() {
        return testCategoryService.getActiveCategories();
    }

    @GetMapping("/settings")
    public BusinessSettings getBusinessSettings() {
        return businessSettingsService.getSettings();
    }

    @PostMapping(value = "/appointments", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<AppointmentResponse> bookAppointmentJson(@Valid @RequestBody AppointmentRequest request) {
        AppointmentResponse created = appointmentService.createAppointment(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping(value = "/appointments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AppointmentResponse> bookAppointmentWithReport(
            @Valid @RequestPart("appointment") AppointmentRequest request,
            @RequestPart(value = "reportFile", required = false) MultipartFile reportFile
    ) {
        AppointmentResponse created = appointmentService.createAppointment(request, reportFile);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
