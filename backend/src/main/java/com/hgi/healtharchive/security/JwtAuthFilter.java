package com.hgi.healtharchive.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    /** JWT 工具。 */
    private final JwtTokenProvider jwtTokenProvider;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = resolveToken(request);
        if (StringUtils.hasText(token) && jwtTokenProvider.isValid(token)) {
            String subject = jwtTokenProvider.getSubject(token);
            String role = jwtTokenProvider.getRole(token);
            String userKey = jwtTokenProvider.getUserKey(token);
            String userType = jwtTokenProvider.getUserType(token);
            String orgType = jwtTokenProvider.getOrgType(token);
            String orgKey = jwtTokenProvider.getOrgKey(token);
            var auth = new UsernamePasswordAuthenticationToken(
                subject, null,
                List.of(new SimpleGrantedAuthority(role))
            );
            Map<String, String> details = new HashMap<>();
            details.put("userKey", userKey != null ? userKey : "");
            details.put("userType", userType != null ? userType : "");
            details.put("orgType", orgType != null ? orgType : "");
            details.put("orgKey", orgKey != null ? orgKey : "");
            auth.setDetails(details);
            SecurityContextHolder.getContext().setAuthentication(auth);
        }
        filterChain.doFilter(request, response);
    }

    private String resolveToken(HttpServletRequest request) {
        String bearer = request.getHeader("Authorization");
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }
        return null;
    }
}
