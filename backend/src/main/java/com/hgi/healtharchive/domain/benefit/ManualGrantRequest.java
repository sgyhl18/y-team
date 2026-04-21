package com.hgi.healtharchive.domain.benefit;

import lombok.Data;
import java.math.BigDecimal;

@Data
public class ManualGrantRequest {
    private String personaKey;
    private String personaName;
    private String grantType;
    private BigDecimal amount;
    private String description;
    private String expiresAt;
    private String adminNote;
}
