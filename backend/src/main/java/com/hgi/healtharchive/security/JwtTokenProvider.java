package com.hgi.healtharchive.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtTokenProvider {

    /** JWT 签名密钥。 */
    @Value("${hgi.jwt.secret}")
    private String secret;

    /** Access token 过期秒数。 */
    @Value("${hgi.jwt.access-token-ttl}")
    private long accessTokenTtl;

    private SecretKey getKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String createToken(String subject, String role, String userKey, String userType,
                              String orgType, String orgKey) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + accessTokenTtl * 1000);
        var builder = Jwts.builder()
            .subject(subject)
            .claim("role", role)
            .claim("userKey", userKey)
            .claim("userType", userType);
        if (orgType != null) {
            builder.claim("orgType", orgType);
        }
        if (orgKey != null) {
            builder.claim("orgKey", orgKey);
        }
        return builder
            .issuedAt(now)
            .expiration(expiry)
            .signWith(getKey())
            .compact();
    }

    public Claims parseToken(String token) {
        return Jwts.parser()
            .verifyWith(getKey())
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }

    public boolean isValid(String token) {
        try {
            parseToken(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public String getSubject(String token) {
        return parseToken(token).getSubject();
    }

    public String getRole(String token) {
        return parseToken(token).get("role", String.class);
    }

    public String getUserKey(String token) {
        return parseToken(token).get("userKey", String.class);
    }

    public String getUserType(String token) {
        return parseToken(token).get("userType", String.class);
    }

    /** 从 JWT token 中提取机构类型。 */
    public String getOrgType(String token) {
        return parseToken(token).get("orgType", String.class);
    }

    /** 从 JWT token 中提取机构标识。 */
    public String getOrgKey(String token) {
        return parseToken(token).get("orgKey", String.class);
    }
}
