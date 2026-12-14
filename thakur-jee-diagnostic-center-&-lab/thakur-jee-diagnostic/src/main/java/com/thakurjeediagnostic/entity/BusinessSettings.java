package com.thakurjeediagnostic.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "business_settings")
public class BusinessSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "business_name", nullable = false, length = 160)
    private String businessName;

    @Column(nullable = false, length = 300)
    private String address;

    @Column(name = "phone_primary", nullable = false, length = 30)
    private String phonePrimary;

    @Column(name = "phone_secondary", length = 30)
    private String phoneSecondary;

    @Column(nullable = false, length = 160)
    private String email;

    @Column(name = "weekday_hours", nullable = false, length = 120)
    private String weekdayHours;

    @Column(name = "saturday_hours", nullable = false, length = 120)
    private String saturdayHours;

    @Column(name = "sunday_hours", nullable = false, length = 120)
    private String sundayHours;

    @Column(name = "home_collection_hours", nullable = false, length = 120)
    private String homeCollectionHours;

    @Column(name = "emergency_notice", length = 300)
    private String emergencyNotice;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getPhonePrimary() { return phonePrimary; }
    public void setPhonePrimary(String phonePrimary) { this.phonePrimary = phonePrimary; }

    public String getPhoneSecondary() { return phoneSecondary; }
    public void setPhoneSecondary(String phoneSecondary) { this.phoneSecondary = phoneSecondary; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getWeekdayHours() { return weekdayHours; }
    public void setWeekdayHours(String weekdayHours) { this.weekdayHours = weekdayHours; }

    public String getSaturdayHours() { return saturdayHours; }
    public void setSaturdayHours(String saturdayHours) { this.saturdayHours = saturdayHours; }

    public String getSundayHours() { return sundayHours; }
    public void setSundayHours(String sundayHours) { this.sundayHours = sundayHours; }

    public String getHomeCollectionHours() { return homeCollectionHours; }
    public void setHomeCollectionHours(String homeCollectionHours) { this.homeCollectionHours = homeCollectionHours; }

    public String getEmergencyNotice() { return emergencyNotice; }
    public void setEmergencyNotice(String emergencyNotice) { this.emergencyNotice = emergencyNotice; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
