package com.devpulse.auth.controller;

import com.devpulse.auth.dto.*;
import com.devpulse.auth.service.AuthService;
import com.devpulse.user.dto.UserDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String userAgent = httpRequest.getHeader("User-Agent");
        AuthResponse response = authService.login(request, httpResponse, userAgent);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            @CookieValue(name = "refreshToken", required = false) String rawRefreshToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String userAgent = httpRequest.getHeader("User-Agent");
        AuthResponse response = authService.refresh(rawRefreshToken, httpResponse, userAgent);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = "refreshToken", required = false) String rawRefreshToken,
            HttpServletResponse httpResponse) {
        authService.logout(rawRefreshToken, httpResponse);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/invitations/{token}")
    public ResponseEntity<InvitationInfoDto> getInvitationInfo(@PathVariable("token") String token) {
        InvitationInfoDto info = authService.getInvitationInfo(token);
        return ResponseEntity.ok(info);
    }

    @PostMapping("/register")
    public ResponseEntity<UserDto> register(@Valid @RequestBody AcceptInvitationRequest request) {
        UserDto user = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(user);
    }
}
