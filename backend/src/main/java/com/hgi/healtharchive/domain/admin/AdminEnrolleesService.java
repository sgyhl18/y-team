package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.PersonaWhitelist;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.med.MedContract;
import com.hgi.healtharchive.domain.med.MedContractRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.Period;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminEnrolleesService {

    private final HealthProfileRepository profileRepo;
    private final HgiScoreRepository hgiRepo;
    private final MedContractRepository contractRepo;
    private final ChronicDiseaseRepository chronicRepo;

    public Page<EnrolleeListItemDto> getEnrollees(Pageable pageable) {
        Map<String, MedContract> contractMap = buildContractMap();
        Map<String, List<ChronicDisease>> chronicMap = buildChronicMap();
        return profileRepo.findAll(pageable).map(profile -> toDto(profile, contractMap, chronicMap));
    }

    public Map<String, Object> getSummary() {
        List<HealthProfile> profiles = profileRepo.findAllByOrderByIdAsc();
        Map<String, MedContract> contractMap = buildContractMap();
        long total = profiles.size();
        long active = profiles.stream()
                .filter(profile -> "在管".equals(resolveServiceStatus(profile, contractMap)))
                .count();
        long highRisk = profiles.stream()
                .filter(profile -> {
                    HgiScore hgi = hgiRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(profile.getPersonaKey()).orElse(null);
                    String risk = hgi != null ? mapRiskLevel(hgi.getRiskLevel()) : "R2";
                    return "R3".equals(risk) || "R4".equals(risk);
                })
                .count();
        long ltc = profiles.stream().filter(profile -> Boolean.TRUE.equals(profile.getIsLtcEligible())).count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", total);
        summary.put("activeCount", active);
        summary.put("highRiskCount", highRisk);
        summary.put("ltcCount", ltc);
        return summary;
    }

    private Map<String, MedContract> buildContractMap() {
        return contractRepo.findAllByOrderByContractDateDesc()
                .stream()
                .collect(Collectors.toMap(
                        MedContract::getPersonaKey,
                        c -> c,
                        (a, b) -> a
                ));
    }

    private Map<String, List<ChronicDisease>> buildChronicMap() {
        return chronicRepo.findAll()
                .stream()
                .collect(Collectors.groupingBy(ChronicDisease::getPersonaKey));
    }

    private EnrolleeListItemDto toDto(
            HealthProfile p,
            Map<String, MedContract> contractMap,
            Map<String, List<ChronicDisease>> chronicMap
    ) {
        EnrolleeListItemDto dto = new EnrolleeListItemDto();
        dto.setPersonaKey(p.getPersonaKey());
        dto.setName(maskName(p.getPersonaKey(), p.getName()));
        dto.setGender("M".equals(p.getGender()) ? "男" : "F".equals(p.getGender()) ? "女" : p.getGender());
        dto.setAge(p.getBirthDate() != null
                ? Period.between(p.getBirthDate(), LocalDate.now()).getYears()
                : 0);
        dto.setInsuranceType(mapInsuranceType(p.getInsuranceType()));
        dto.setInsuranceIdMasked(maskInsuranceId(p.getInsuranceId()));
        dto.setLtcEligible(Boolean.TRUE.equals(p.getIsLtcEligible()));

        HgiScore hgi = hgiRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(p.getPersonaKey())
                .orElse(null);
        if (hgi != null) {
            dto.setHgiScore(hgi.getTotalScore() != null ? hgi.getTotalScore() : 0);
            dto.setHScore(hgi.getHScore() != null ? hgi.getHScore() : 0);
            dto.setPScore(hgi.getPScore() != null ? hgi.getPScore() : 0);
            dto.setRiskLevel(mapRiskLevel(hgi.getRiskLevel()));
        } else {
            dto.setRiskLevel("R2");
        }
        dto.setRiskColor(riskColor(dto.getRiskLevel()));

        MedContract contract = contractMap.get(p.getPersonaKey());
        if (p.getTeamName() != null) {
            dto.setTeamName(p.getTeamName());
            dto.setDoctorName(p.getDoctorName() != null ? p.getDoctorName() : "-");
        } else if (contract != null) {
            dto.setTeamName(contract.getTeamName());
            dto.setDoctorName(maskDoctorName(contract.getDoctorName()));
        } else {
            dto.setTeamName("未分配");
            dto.setDoctorName("-");
        }

        dto.setServiceStatus(resolveServiceStatus(p, contractMap));
        if (contract != null) {
            dto.setLastActivityDate(contract.getLastFollowupDate() != null
                    ? contract.getLastFollowupDate().toString()
                    : contract.getContractDate().toString());
        } else {
            dto.setLastActivityDate(p.getCreatedAt() != null
                    ? p.getCreatedAt().toLocalDate().toString()
                    : LocalDate.now().toString());
        }

        // 用 LinkedHashSet 去重 chronic_diseases 里同名病种的历史累积记录(保留首次出现顺序)
        Set<String> tagSet = new LinkedHashSet<>();
        List<ChronicDisease> diseases = chronicMap.getOrDefault(p.getPersonaKey(), List.of());
        for (ChronicDisease d : diseases) {
            if (d.getDiseaseName() != null) tagSet.add(d.getDiseaseName());
        }
        if (Boolean.TRUE.equals(p.getIsLtcEligible())) {
            tagSet.add("长护在服");
        }
        if (tagSet.isEmpty()) {
            tagSet.add("在管");
        }
        dto.setTags(new ArrayList<>(tagSet));
        return dto;
    }

    private String resolveServiceStatus(HealthProfile profile, Map<String, MedContract> contractMap) {
        MedContract contract = contractMap.get(profile.getPersonaKey());
        return contract != null ? mapServiceStatus(contract.getStatus()) : "在管";
    }

    private String maskName(String personaKey, String name) {
        // 11 人核心 protagonist 白名单:admin 端直接显示真名(双关名),让运营
        // 看清楚熟脸;其他 persona(yiyang/bf04/bf05/未来 anon_*)继续脱敏。
        if (PersonaWhitelist.isProtagonist(personaKey)) return name;
        if (name == null || name.length() <= 1) return name;
        return name.charAt(0) + "X" + name.substring(Math.min(2, name.length()));
    }

    private String maskDoctorName(String name) {
        if (name == null || name.length() <= 1) return name;
        return name.charAt(0) + "X";
    }

    private String maskInsuranceId(String id) {
        if (id == null || id.length() < 8) return id != null ? id : "";
        return id.substring(0, 3) + "***" + id.substring(id.length() - 4);
    }

    private String mapInsuranceType(String type) {
        if (type == null) return "未知";
        return switch (type) {
            case "职工医保" -> "城镇职工医保";
            case "居民医保" -> "城镇居民医保";
            default -> type;
        };
    }

    private String mapRiskLevel(String level) {
        if (level == null) return "R2";
        return switch (level.toUpperCase()) {
            case "R1", "LOW" -> "R1";
            case "R2", "MEDIUM" -> "R2";
            case "R3", "HIGH" -> "R3";
            default -> "R2";
        };
    }

    private String riskColor(String riskLevel) {
        return switch (riskLevel) {
            case "R1" -> "蓝";
            case "R3" -> "红";
            default -> "黄";
        };
    }

    private String mapServiceStatus(String status) {
        if (status == null) return "在管";
        return switch (status) {
            case "active" -> "在管";
            case "suspended" -> "暂停";
            case "terminated", "expired" -> "已终止";
            default -> "在管";
        };
    }
}
