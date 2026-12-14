package com.thakurjeediagnostic.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;

@Service
public class ReportStorageService {

    private static final long MAX_BYTES = 5L * 1024L * 1024L;
    private static final Map<String, String> ALLOWED_TYPES = Map.of(
            "application/pdf", ".pdf",
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    public record StoredReport(String storedFileName, String originalName, String contentType, long sizeBytes) {}

    private final Path uploadRoot;

    public ReportStorageService(@Value("${app.upload.dir:uploads/reports}") String uploadDir) {
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    public StoredReport storeReport(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return null;
        }
        if (file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Attached report must be 5 MB or smaller.");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        String extension = ALLOWED_TYPES.get(contentType);
        if (extension == null) {
            throw new IllegalArgumentException("Only PDF, JPG, PNG, or WebP report files are accepted.");
        }

        String rawName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "patient-report" + extension;
        String cleanOriginal = Path.of(rawName).getFileName().toString()
                .replaceAll("[^a-zA-Z0-9._ -]", "_")
                .trim();
        if (cleanOriginal.length() > 180) {
            cleanOriginal = cleanOriginal.substring(0, 180);
        }

        String storedName = UUID.randomUUID() + extension;
        try {
            Files.createDirectories(uploadRoot);
            Path destination = uploadRoot.resolve(storedName).normalize();
            if (!destination.startsWith(uploadRoot)) {
                throw new IllegalArgumentException("Invalid file destination.");
            }
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, destination, StandardCopyOption.REPLACE_EXISTING);
            }
            return new StoredReport(storedName, cleanOriginal, contentType, file.getSize());
        } catch (IOException ex) {
            throw new IllegalStateException("Could not save attached report.", ex);
        }
    }

    public Resource loadReport(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank() || storedFileName.contains("..") || storedFileName.contains("/") || storedFileName.contains("\\")) {
            throw new IllegalArgumentException("Invalid report reference.");
        }
        Path target = uploadRoot.resolve(storedFileName).normalize();
        if (!target.startsWith(uploadRoot)) {
            throw new IllegalArgumentException("Invalid report path.");
        }
        try {
            Resource resource = new UrlResource(target.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new IllegalArgumentException("Attached report file not found.");
            }
            return resource;
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to read attached report.", ex);
        }
    }
}
