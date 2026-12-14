package com.mediconnect.controller;

import com.mediconnect.model.User;
import com.mediconnect.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private Map<String, Object> toUserMap(User u) {
        Map<String, Object> userMap = new HashMap<>();
        userMap.put("id", u.getId());
        userMap.put("name", u.getName());
        userMap.put("email", u.getEmail());
        userMap.put("role", u.getRole());
        userMap.put("avatar", u.getAvatar());
        return userMap;
    }

    private boolean matchesPassword(User user, String rawPassword) {
        String stored = user.getPassword();
        if (stored == null || rawPassword == null) return false;
        if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
            return passwordEncoder.matches(rawPassword, stored);
        }
        // Backward compatibility for legacy plain-text passwords; upgrade on match
        if (stored.equals(rawPassword)) {
            user.setPassword(passwordEncoder.encode(rawPassword));
            userRepository.save(user);
            return true;
        }
        return false;
    }

    // ─── Login ───────────────────────────────────────────────
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        String email = credentials.get("email");
        String password = credentials.get("password");

        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Email and password are required",
                    "message", "Email and password are required"
            ));
        }

        Optional<User> userOpt = userRepository.findByEmail(email.trim());

        if (userOpt.isPresent() && matchesPassword(userOpt.get(), password)) {
            User u = userOpt.get();
            Map<String, Object> response = new HashMap<>();
            response.put("user", toUserMap(u));
            response.put("token", "mc-token-" + UUID.randomUUID());
            return ResponseEntity.ok(response);
        }

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                "error", "Invalid email or password",
                "message", "Invalid email or password"
        ));
    }

    // ─── Register ────────────────────────────────────────────
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String email = body.get("email");
        String password = body.get("password");
        String roleStr = body.getOrDefault("role", "ADMIN");

        if (name == null || name.isBlank() || email == null || email.isBlank() || password == null || password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Name, valid email, and password (min 6 chars) are required",
                    "message", "Name, valid email, and password (min 6 chars) are required"
            ));
        }

        if (userRepository.findByEmail(email.trim()).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "error", "An account with this email already exists",
                    "message", "An account with this email already exists"
            ));
        }

        User.Role role;
        try {
            role = User.Role.valueOf(roleStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            role = User.Role.ADMIN;
        }

        User user = User.builder()
                .name(name.trim())
                .email(email.trim())
                .password(passwordEncoder.encode(password))
                .role(role)
                .build();
        userRepository.save(user);

        Map<String, Object> response = new HashMap<>();
        response.put("user", toUserMap(user));
        response.put("token", "mc-token-" + UUID.randomUUID());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // ─── Update Profile ──────────────────────────────────────
    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
            @RequestParam String email,
            @RequestParam String name,
            @RequestParam(required = false) String newEmail,
            @RequestParam(required = false) MultipartFile avatar) {

        Optional<User> userOpt = userRepository.findByEmail(email.trim());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                    "error", "User not found",
                    "message", "User not found"
            ));
        }

        User user = userOpt.get();
        user.setName(name.trim());

        if (newEmail != null && !newEmail.isBlank() && !newEmail.trim().equalsIgnoreCase(user.getEmail())) {
            if (userRepository.findByEmail(newEmail.trim()).isPresent()) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                        "error", "Email address is already in use",
                        "message", "Email address is already in use"
                ));
            }
            user.setEmail(newEmail.trim());
        }

        if (avatar != null && !avatar.isEmpty()) {
            try {
                Path uploadsDir = Paths.get(System.getProperty("user.dir"), "uploads", "avatars").toAbsolutePath().normalize();
                Files.createDirectories(uploadsDir);

                String rawName = avatar.getOriginalFilename() != null ? avatar.getOriginalFilename() : "avatar.png";
                String safeName = rawName.replaceAll("[^a-zA-Z0-9._-]", "_");
                String filename = UUID.randomUUID() + "_" + safeName;
                Path dest = uploadsDir.resolve(filename).normalize();
                if (!dest.startsWith(uploadsDir)) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Invalid file name", "message", "Invalid file name"));
                }
                avatar.transferTo(dest.toFile());
                user.setAvatar("/avatars/" + filename);
            } catch (IOException e) {
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                        "error", "Avatar upload failed: " + e.getMessage(),
                        "message", "Avatar upload failed: " + e.getMessage()
                ));
            }
        }

        userRepository.save(user);
        return ResponseEntity.ok(toUserMap(user));
    }

    // ─── Change Password ─────────────────────────────────────
    @PutMapping("/change-password")
    public ResponseEntity<?> changePassword(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String currentPassword = body.get("currentPassword");
        String newPassword = body.get("newPassword");

        if (email == null || currentPassword == null || newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Valid current password and new password (min 6 characters) are required",
                    "message", "Valid current password and new password (min 6 characters) are required"
            ));
        }

        Optional<User> userOpt = userRepository.findByEmail(email.trim());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                    "error", "User not found",
                    "message", "User not found"
            ));
        }

        User user = userOpt.get();
        if (!matchesPassword(user, currentPassword)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Current password is incorrect",
                    "message", "Current password is incorrect"
            ));
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        return ResponseEntity.ok(Map.of("message", "Password updated successfully"));
    }
}
