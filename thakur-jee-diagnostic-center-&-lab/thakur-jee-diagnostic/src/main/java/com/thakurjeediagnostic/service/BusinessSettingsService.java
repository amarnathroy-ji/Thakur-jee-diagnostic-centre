package com.thakurjeediagnostic.service;

import com.thakurjeediagnostic.dto.BusinessSettingsRequest;
import com.thakurjeediagnostic.entity.BusinessSettings;
import com.thakurjeediagnostic.repository.BusinessSettingsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BusinessSettingsService {

    private final BusinessSettingsRepository repository;

    public BusinessSettingsService(BusinessSettingsRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public BusinessSettings getSettings() {
        return repository.findTopByOrderByIdAsc()
                .orElseGet(this::defaultSettings);
    }

    @Transactional
    public BusinessSettings updateSettings(BusinessSettingsRequest req) {
        BusinessSettings settings = repository.findTopByOrderByIdAsc()
                .orElseGet(BusinessSettings::new);
        settings.setBusinessName(req.businessName().trim());
        settings.setAddress(req.address().trim());
        settings.setPhonePrimary(req.phonePrimary().trim());
        settings.setPhoneSecondary(req.phoneSecondary() != null ? req.phoneSecondary().trim() : null);
        settings.setEmail(req.email().trim());
        settings.setWeekdayHours(req.weekdayHours().trim());
        settings.setSaturdayHours(req.saturdayHours().trim());
        settings.setSundayHours(req.sundayHours().trim());
        settings.setHomeCollectionHours(req.homeCollectionHours().trim());
        settings.setEmergencyNotice(req.emergencyNotice() != null ? req.emergencyNotice().trim() : null);
        return repository.save(settings);
    }

    public BusinessSettings defaultSettings() {
        BusinessSettings s = new BusinessSettings();
        s.setBusinessName("THAKUR JEE Diagnostic Center & Lab");
        s.setAddress("6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India");
        s.setPhonePrimary("+91 94310 00000");
        s.setPhoneSecondary("+91 64124 00000");
        s.setEmail("care@thakurjeediagnostic.in");
        s.setWeekdayHours("Monday – Friday: 7:00 AM – 8:00 PM");
        s.setSaturdayHours("Saturday: 7:00 AM – 7:00 PM");
        s.setSundayHours("Sunday: 7:30 AM – 2:00 PM");
        s.setHomeCollectionHours("Daily Home Sample Collection: 6:30 AM – 11:30 AM");
        s.setEmergencyNotice("Walk-in urgent pathology sample drop-off available during all working hours.");
        return s;
    }
}
