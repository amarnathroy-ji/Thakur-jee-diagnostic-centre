-- THAKUR JEE Diagnostic Center & Lab - MySQL 8 Schema
-- Note: Zero pricing/fee columns are stored or exposed anywhere in this system.

CREATE DATABASE IF NOT EXISTS thakur_jee_diagnostic
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE thakur_jee_diagnostic;

CREATE TABLE IF NOT EXISTS admins (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'ADMIN',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_admin_role CHECK (role IN ('OWNER', 'ADMIN'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS test_categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    department VARCHAR(80) NOT NULL,
    description VARCHAR(500) NOT NULL,
    sample_type VARCHAR(80) NOT NULL,
    report_turnaround VARCHAR(80) NOT NULL,
    preparation_note VARCHAR(300),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS appointments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_reference VARCHAR(32) NOT NULL UNIQUE,
    patient_name VARCHAR(120) NOT NULL,
    mobile_number VARCHAR(20) NOT NULL,
    email VARCHAR(160),
    test_category_id BIGINT NOT NULL,
    appointment_date DATE NOT NULL,
    preferred_time VARCHAR(40) NOT NULL,
    message VARCHAR(600),
    report_file_name VARCHAR(120),
    report_original_name VARCHAR(200),
    report_content_type VARCHAR(80),
    report_size_bytes BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    admin_notes VARCHAR(500),
    updated_by_admin_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_appointment_category FOREIGN KEY (test_category_id) REFERENCES test_categories(id) ON DELETE RESTRICT,
    CONSTRAINT fk_appointment_admin FOREIGN KEY (updated_by_admin_id) REFERENCES admins(id) ON DELETE SET NULL,
    CONSTRAINT chk_appointment_status CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    INDEX idx_appointments_date (appointment_date),
    INDEX idx_appointments_status (status),
    INDEX idx_appointments_mobile (mobile_number)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_settings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    business_name VARCHAR(160) NOT NULL,
    address VARCHAR(300) NOT NULL,
    phone_primary VARCHAR(30) NOT NULL,
    phone_secondary VARCHAR(30),
    email VARCHAR(160) NOT NULL,
    weekday_hours VARCHAR(120) NOT NULL,
    saturday_hours VARCHAR(120) NOT NULL,
    sunday_hours VARCHAR(120) NOT NULL,
    home_collection_hours VARCHAR(120) NOT NULL,
    emergency_notice VARCHAR(300),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
