package com.hgi.healtharchive.domain.medical;

public record MedicalChatResponse(
        String reply,
        String navigatePage,
        String navigateTab,
        String switchPersona) {}
