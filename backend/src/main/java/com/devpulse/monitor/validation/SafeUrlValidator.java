package com.devpulse.monitor.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import org.springframework.stereotype.Component;

@Component
public class SafeUrlValidator implements ConstraintValidator<SafeUrl, String> {

    private final UrlValidator urlValidator;

    public SafeUrlValidator(UrlValidator urlValidator) {
        this.urlValidator = urlValidator;
    }

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true; // Use @NotBlank for null/empty checks
        }

        try {
            urlValidator.validate(value);
            return true;
        } catch (Exception e) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate(e.getMessage()).addConstraintViolation();
            return false;
        }
    }
}
