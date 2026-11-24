package com.devpulse.common.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class MaskingTest {

    @Test
    void urlMasker_masksQueryAndFragment() {
        String url = "https://api.example.com/v1/users?token=secret123&key=xyz#section";
        String masked = UrlMasker.mask(url);

        assertFalse(masked.contains("secret123"));
        assertFalse(masked.contains("xyz"));
        assertFalse(masked.contains("section"));
        assertTrue(masked.contains("https://api.example.com/v1/users?[MASKED]#[MASKED]"));
    }

    @Test
    void urlMasker_preservesCleanUrl() {
        String url = "https://example.com/health";
        assertEquals("https://example.com/health", UrlMasker.mask(url));
    }

    @Test
    void secretMasker_masksSensitiveKeywords() {
        String log1 = "Login failed for password='mySuperSecretPassword123'";
        String masked1 = SecretMasker.mask(log1);
        assertFalse(masked1.contains("mySuperSecretPassword123"));
        assertTrue(masked1.contains("password=[MASKED]"));

        String log2 = "Header authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
        String masked2 = SecretMasker.mask(log2);
        assertFalse(masked2.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
        assertTrue(masked2.contains("authorization=[MASKED]") || masked2.contains("Bearer=[MASKED]"));
    }

    @Test
    void secretMasker_handlesNullOrEmpty() {
        assertNull(SecretMasker.mask(null));
        assertEquals("", SecretMasker.mask(""));
        assertEquals("   ", SecretMasker.mask("   "));
    }
}
