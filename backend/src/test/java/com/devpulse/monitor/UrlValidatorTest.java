package com.devpulse.monitor;

import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.monitor.validation.IpAddressPolicy;
import com.devpulse.monitor.validation.UrlValidator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.*;

class UrlValidatorTest {

    private UrlValidator urlValidator;

    @BeforeEach
    void setUp() {
        IpAddressPolicy ipAddressPolicy = new IpAddressPolicy();
        urlValidator = new UrlValidator(ipAddressPolicy, "80,443,8080,8443", false);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "http://127.0.0.1",
            "http://127.0.0.1:8080/metrics",
            "https://127.0.0.254",
            "http://localhost",
            "http://localhost:8080",
            "http://api.local",
            "http://service.internal",
            "http://database.corp",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.5",
            "http://192.168.1.100",
            "http://172.16.5.1",
            "http://172.31.255.255",
            "http://100.64.0.1",
            "http://[::1]",
            "http://[fc00::1]",
            "http://[fe80::1]",
            "http://[::ffff:127.0.0.1]",
            "http://2130706433", // Decimal 127.0.0.1
            "http://0x7f.0.0.1"   // Hex 127.0.0.1
    })
    void shouldRejectPrivateAndMetadataTargets(String unsafeUrl) {
        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () -> urlValidator.validate(unsafeUrl));
        assertEquals(ErrorCode.URL_NOT_ALLOWED, ex.getErrorCode());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "ftp://example.com/api",
            "file:///etc/passwd",
            "gopher://example.com",
            "http://user:password@example.com/api",
            "http://example.com:22",
            "http://example.com:3306",
            "http://example.com:5432",
            "http://example.com:6379",
            "http://singlewordhostname"
    })
    void shouldRejectInvalidSchemesCredentialsAndPorts(String invalidUrl) {
        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () -> urlValidator.validate(invalidUrl));
        assertEquals(ErrorCode.URL_NOT_ALLOWED, ex.getErrorCode());
    }

    @Test
    void shouldAllowSafePublicTargets() {
        // Public IP literals keep this test independent of the host network (DNS64/NAT64 resolvers
        // legitimately synthesize 64:ff9b::/96 addresses, which the policy blocks by design).
        assertDoesNotThrow(() -> urlValidator.validate("https://1.1.1.1"));
        assertDoesNotThrow(() -> urlValidator.validate("https://8.8.8.8/status"));
        assertDoesNotThrow(() -> urlValidator.validate("http://[2606:4700:4700::1111]:8080/health"));
    }
}
