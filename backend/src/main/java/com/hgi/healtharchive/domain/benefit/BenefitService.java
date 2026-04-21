package com.hgi.healtharchive.domain.benefit;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BenefitService {

    private final PointAccountRepository pointAccountRepo;
    private final BenefitGrantRepository benefitGrantRepo;

    /**
     * 获取参保人积分账户（不存在则自动创建）
     */
    public PointAccountDto getAccount(String personaKey) {
        PointAccount account = pointAccountRepo.findByPersonaKey(personaKey)
                .orElseGet(() -> createAccount(personaKey));

        List<BenefitGrantDto> recentGrants = benefitGrantRepo
                .findByPersonaKeyOrderByGrantedAtDesc(personaKey)
                .stream()
                .limit(5)
                .map(BenefitGrantDto::from)
                .collect(Collectors.toList());

        PointAccountDto dto = new PointAccountDto();
        dto.setPersonaKey(account.getPersonaKey());
        dto.setBalance(account.getBalance());
        dto.setTotalEarned(account.getTotalEarned());
        dto.setTotalRedeemed(account.getTotalRedeemed());
        dto.setRecentGrants(recentGrants);
        return dto;
    }

    /**
     * 获取所有权益发放记录（管理端台账）
     */
    public List<BenefitGrantDto> getAllGrants() {
        return benefitGrantRepo.findAllByOrderByGrantedAtDesc()
                .stream()
                .map(BenefitGrantDto::from)
                .collect(Collectors.toList());
    }

    /**
     * 获取指定参保人的权益发放记录
     */
    public List<BenefitGrantDto> getGrantsByPersonaKey(String personaKey) {
        return benefitGrantRepo.findByPersonaKeyOrderByGrantedAtDesc(personaKey)
                .stream()
                .map(BenefitGrantDto::from)
                .collect(Collectors.toList());
    }

    /**
     * 发放权益（通用方法，供系统自动触发调用）
     */
    @Transactional
    public BenefitGrantDto grantBenefit(
            String personaKey,
            String sourceType,
            String sourceRef,
            String grantType,
            BigDecimal amount,
            String description,
            String expiresAt,
            String createdBy) {

        // 生成流水号
        String grantNo = generateGrantNo();

        // 解析过期日期
        LocalDate expiresAtDate = parseDate(expiresAt);

        // 创建发放记录
        BenefitGrant grant = new BenefitGrant();
        grant.setGrantNo(grantNo);
        grant.setPersonaKey(personaKey);
        grant.setSourceType(sourceType);
        grant.setSourceRef(sourceRef);
        grant.setGrantType(grantType);
        grant.setAmount(amount);
        grant.setDescription(description);
        grant.setExpiresAt(expiresAtDate);
        grant.setStatus("GRANTED");
        grant.setGrantedAt(LocalDateTime.now());
        grant.setCreatedBy(createdBy);

        BenefitGrant saved = benefitGrantRepo.save(grant);

        // 如果是积分类型，更新积分账户
        if ("POINTS".equals(grantType)) {
            updatePointAccount(personaKey, amount.intValue());
        }

        return BenefitGrantDto.from(saved);
    }

    /**
     * 管理员手动发放权益
     */
    @Transactional
    public BenefitGrantDto manualGrant(ManualGrantRequest req, String adminName) {
        // 生成流水号
        String grantNo = generateGrantNo();

        // 解析过期日期
        LocalDate expiresAtDate = parseDate(req.getExpiresAt());

        // 创建发放记录
        BenefitGrant grant = new BenefitGrant();
        grant.setGrantNo(grantNo);
        grant.setPersonaKey(req.getPersonaKey());
        grant.setPersonaName(req.getPersonaName());
        grant.setSourceType("MANUAL");
        grant.setSourceRef(null);
        grant.setGrantType(req.getGrantType());
        grant.setAmount(req.getAmount());
        grant.setDescription(req.getDescription());
        grant.setExpiresAt(expiresAtDate);
        grant.setStatus("GRANTED");
        grant.setGrantedAt(LocalDateTime.now());
        grant.setAdminNote(req.getAdminNote());
        grant.setCreatedBy(adminName);

        BenefitGrant saved = benefitGrantRepo.save(grant);

        // 如果是积分类型，更新积分账户
        if ("POINTS".equals(req.getGrantType()) && req.getAmount() != null) {
            updatePointAccount(req.getPersonaKey(), req.getAmount().intValue());
        }

        return BenefitGrantDto.from(saved);
    }

    // ── 私有辅助方法 ────────────────────────────────────────────────────

    private PointAccount createAccount(String personaKey) {
        PointAccount account = PointAccount.builder()
                .personaKey(personaKey)
                .balance(0)
                .totalEarned(0)
                .totalRedeemed(0)
                .build();
        return pointAccountRepo.save(account);
    }

    private void updatePointAccount(String personaKey, int points) {
        PointAccount account = pointAccountRepo.findByPersonaKey(personaKey)
                .orElseGet(() -> createAccount(personaKey));
        account.setBalance(account.getBalance() + points);
        account.setTotalEarned(account.getTotalEarned() + points);
        pointAccountRepo.save(account);
    }

    private String generateGrantNo() {
        String datePart = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String timePart = String.valueOf(System.currentTimeMillis() % 1000000);
        return "BG" + datePart + String.format("%06d", Long.parseLong(timePart));
    }

    private LocalDate parseDate(String dateStr) {
        if (dateStr == null || dateStr.isBlank()) return null;
        try {
            return LocalDate.parse(dateStr);
        } catch (Exception e) {
            return null;
        }
    }
}
