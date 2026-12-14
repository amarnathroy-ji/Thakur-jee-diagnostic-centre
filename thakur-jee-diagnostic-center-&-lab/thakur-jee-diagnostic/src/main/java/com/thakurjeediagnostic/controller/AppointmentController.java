package com.thakurjeediagnostic.controller;

import com.thakurjeediagnostic.dto.AppointmentRequest;
import com.thakurjeediagnostic.dto.AppointmentResponse;
import com.thakurjeediagnostic.service.AppointmentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> bookPatientAppointment(
            @Valid @RequestBody AppointmentRequest request
    ) {
        return buildConfirmation(appointmentService.createAppointment(request));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> bookPatientAppointmentWithReport(
            @Valid @RequestPart("appointment") AppointmentRequest request,
            @RequestPart(value = "reportFile", required = false) MultipartFile reportFile
    ) {
        return buildConfirmation(appointmentService.createAppointment(request, reportFile));
    }

    private ResponseEntity<Map<String, Object>> buildConfirmation(AppointmentResponse saved) {
        Map<String, Object> confirmation = new LinkedHashMap<>();
        confirmation.put("success", true);
        confirmation.put("confirmationMessage",
                "Your appointment request has been submitted successfully. Reference ID: " + saved.bookingReference());
        confirmation.put("appointment", saved);
        return ResponseEntity.status(HttpStatus.CREATED).body(confirmation);
    }
}
