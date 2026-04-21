package com.hgi.healtharchive.config;

import com.hgi.healtharchive.security.JwtAuthFilter;
import com.hgi.healtharchive.security.MdcContextFilter;
import com.hgi.healtharchive.security.RateLimitFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * 天津 profile 安全配置。
 * 只在现有四端之上叠加 /ltc/** 路由，不改变既有链路。
 */
@Profile("tianjin")
@Configuration
@RequiredArgsConstructor
public class TianjinSecurityConfig {

    /** JWT 认证过滤器。 */
    private final JwtAuthFilter jwtAuthFilter;
    /** MDC 上下文过滤器。 */
    private final MdcContextFilter mdcContextFilter;
    /** 限流过滤器。 */
    private final RateLimitFilter rateLimitFilter;

    @Bean
    @Order(90)
    public SecurityFilterChain ltcFilterChain(HttpSecurity http) throws Exception {
        http
                .securityMatcher("/ltc/**")
                .csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/ltc/**").permitAll()
                        .requestMatchers("/ltc/**").hasAnyRole(
                                "LTC_SPECIALIST", "LTC_SUPERVISOR", "LTC_SYS_ADMIN",
                                "LTC_ASSESS_ORG", "LTC_CARE_ORG", "LTC_ASSESSOR"
                        ))
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(mdcContextFilter, JwtAuthFilter.class)
                .addFilterAfter(rateLimitFilter, MdcContextFilter.class);
        return http.build();
    }
}
