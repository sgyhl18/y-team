package com.hgi.healtharchive.domain.auth;

import com.hgi.healtharchive.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepository;

    public LoginResponse login(LoginRequest request) {
        String phone = request.getPhone();
        String password = request.getPassword();

        User user = userRepository.findByPhone(phone)
                .orElseThrow(() -> new IllegalArgumentException("手机号或密码错误"));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new IllegalArgumentException("账号已禁用，请联系管理员");
        }

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("手机号或密码错误");
        }

        String token = jwtTokenProvider.createToken(
                phone, user.getRole(), user.getUserKey(), user.getUserType(),
                user.getOrgType(), user.getOrgKey());
        return new LoginResponse(
                token, user.getUserKey(), user.getName(), user.getRole(),
                user.getOrgType(), user.getOrgKey());
    }
}
