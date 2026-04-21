package com.hgi.healtharchive.domain.benefit;

import lombok.Data;
import java.util.List;

@Data
public class PointAccountDto {
    private String personaKey;
    private int balance;
    private int totalEarned;
    private int totalRedeemed;
    private List<BenefitGrantDto> recentGrants;
}
