package com.hgi.healtharchive.domain.auth;

import com.hgi.healtharchive.domain.admin.DoctorProfile;
import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import com.hgi.healtharchive.domain.homevisit.CaregiverProfile;
import com.hgi.healtharchive.domain.homevisit.CaregiverProfileRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.time.LocalDateTime;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class UserSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final CaregiverProfileRepository caregiverProfileRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    @Value("${hgi.seed.initial-password.admin:admin123}")
    private String adminPassword;

    @Value("${hgi.seed.initial-password.doctor:doctor123}")
    private String doctorPassword;

    @Value("${hgi.seed.initial-password.caregiver:care123}")
    private String caregiverPassword;

    @Value("${hgi.seed.initial-password.insured:demo123}")
    private String insuredPassword;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        long existing = userRepository.count();
        if (existing > 0) {
            log.info("[UserSeeder] users table non-empty (existing={}), skip seed", existing);
            return;
        }

        boolean prodProfile = Arrays.stream(environment.getActiveProfiles()).anyMatch("prod"::equalsIgnoreCase);
        if (prodProfile) {
            log.warn("[UserSeeder] profile=prod and users table is empty, seeding default users; investigate if unexpected");
        } else {
            log.info("[UserSeeder] users table empty, begin seeding default users");
        }

        Set<String> seenPhones = new LinkedHashSet<>();
        insertUser(seenPhones, "13900139000", adminPassword, "ROLE_ADMIN", "admin", "admin", "管理员");

        for (DoctorProfile profile : doctorProfileRepository.findAll()) {
            insertUser(seenPhones, profile.getPhone(), doctorPassword, "ROLE_DOCTOR",
                    profile.getDoctorKey(), "doctor", profile.getName());
        }
        for (CaregiverProfile profile : caregiverProfileRepository.findAll()) {
            insertUser(seenPhones, profile.getPhone(), caregiverPassword, "ROLE_CAREGIVER",
                    profile.getCaregiverKey(), "caregiver", profile.getName());
        }
        for (HealthProfile profile : healthProfileRepository.findAll()) {
            insertUser(seenPhones, profile.getPhone(), insuredPassword, "ROLE_INSURED",
                    profile.getPersonaKey(), "patient", profile.getName());
        }

        log.info("[UserSeeder] seeded {} users", userRepository.count());
        if (usesDefaultPasswords()) {
            log.warn("[UserSeeder] SECURITY: default demo passwords are still in use; set SEED_*_PASSWORD env vars before production");
        }
    }

    private boolean usesDefaultPasswords() {
        return "admin123".equals(adminPassword)
                || "doctor123".equals(doctorPassword)
                || "care123".equals(caregiverPassword)
                || "demo123".equals(insuredPassword);
    }

    private void insertUser(Set<String> seenPhones,
                            String phone,
                            String plaintext,
                            String role,
                            String userKey,
                            String userType,
                            String name) {
        if (phone == null || phone.isBlank()) {
            return;
        }
        if (!seenPhones.add(phone)) {
            log.warn("[UserSeeder] duplicate phone {} for userKey={}, skip duplicate seed entry", phone, userKey);
            return;
        }

        User user = new User();
        user.setPhone(phone);
        user.setPasswordHash(passwordEncoder.encode(plaintext));
        user.setRole(role);
        user.setUserKey(userKey);
        user.setUserType(userType);
        user.setName(name);
        user.setActive(true);
        if ("ROLE_INSURED".equals(role)) {
            user.setActivationCompletedAt(LocalDateTime.now());
            HgiScore latestScore = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(userKey).orElse(null);
            if (latestScore != null && latestScore.getLayerCode() != null && !latestScore.getLayerCode().isBlank()) {
                user.setPopulationLayer(latestScore.getLayerCode());
            }
        }
        userRepository.save(user);
    }
}
