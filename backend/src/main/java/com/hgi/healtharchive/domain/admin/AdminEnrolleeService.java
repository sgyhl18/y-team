package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.PersonaWhitelist;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.med.MedContract;
import com.hgi.healtharchive.domain.med.MedContractRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.resident.ResidentSettlement;
import com.hgi.healtharchive.domain.resident.ResidentSettlementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.Period;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminEnrolleeService {

    private final HealthProfileRepository profileRepo;
    private final HgiScoreRepository hgiScoreRepo;
    private final ChronicDiseaseRepository chronicDiseaseRepo;
    private final FollowupTaskRepository followupTaskRepo;
    private final DoctorProfileRepository doctorProfileRepo;
    private final ResidentSettlementRepository residentSettlementRepo;
    private final AnnualPaymentParamsRepository annualPaymentParamsRepository;
    private final MedContractRepository medContractRepository;

    // ─── List Enrollees ─────────────────────────────────────────────────────────

    public List<Map<String, Object>> listEnrollees(String search) {
        List<HealthProfile> profiles = profileRepo.findAllByOrderByIdAsc();

        if (search != null && !search.isBlank()) {
            String lc = search.toLowerCase();
            profiles = profiles.stream()
                    .filter(p -> (p.getName() != null && p.getName().toLowerCase().contains(lc))
                            || (p.getPersonaKey() != null && p.getPersonaKey().toLowerCase().contains(lc))
                            || (p.getInsuranceId() != null && p.getInsuranceId().toLowerCase().contains(lc)))
                    .collect(Collectors.toList());
        }

        return profiles.stream().map(this::toEnrolleeListItem).collect(Collectors.toList());
    }

    private Map<String, Object> toEnrolleeListItem(HealthProfile p) {
        String key = p.getPersonaKey();
        Map<String, Object> m = new LinkedHashMap<>();

        m.put("personaKey", key);
        m.put("name", maskName(key, p.getName()));
        m.put("gender", p.getGender());
        m.put("age", computeAge(p.getBirthDate()));
        m.put("insuranceType", p.getInsuranceType());
        m.put("insuranceIdMasked", maskInsuranceId(p.getInsuranceId()));

        // Team & doctor — prefer profile columns (V35), fallback to doctor table
        if (p.getTeamName() != null) {
            m.put("teamName", p.getTeamName());
            m.put("doctorName", p.getDoctorName() != null ? p.getDoctorName() : "-");
        } else {
            DoctorProfile doctor = doctorProfileRepo.findAll().stream().findFirst().orElse(null);
            m.put("teamName", doctor != null ? doctor.getName() + "家医团队" : "未分配");
            m.put("doctorName", doctor != null ? doctor.getName() : "未分配");
        }

        // Tags from chronic diseases
        List<String> tags = new ArrayList<>();
        List<ChronicDisease> diseases = chronicDiseaseRepo.findByPersonaKey(key);
        diseases.forEach(d -> {
            if (d.getDiseaseName() != null) tags.add(d.getDiseaseName());
        });
        if (Boolean.TRUE.equals(p.getIsLtcEligible())) {
            tags.add("长护在服");
            if (p.getLtcLevel() != null) tags.add(p.getLtcLevel());
        }
        tags.add("在管");
        m.put("tags", tags);
        m.put("isLtcEligible", Boolean.TRUE.equals(p.getIsLtcEligible()));

        // HGI scores
        Optional<HgiScore> hgiOpt = hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(key);
        int totalScore = hgiOpt.map(h -> h.getTotalScore() != null ? h.getTotalScore() : 0).orElse(0);
        int hScore = hgiOpt.map(h -> h.getHScore() != null ? h.getHScore() : 0).orElse(0);
        int pScore = hgiOpt.map(h -> h.getPScore() != null ? h.getPScore() : 0).orElse(0);
        String riskLevel = hgiOpt.map(h -> h.getRiskLevel() != null ? h.getRiskLevel() : "R2").orElse("R2");

        m.put("hgiScore", totalScore);
        m.put("hScore", hScore);
        m.put("pScore", pScore);
        m.put("riskLevel", riskLevel);
        m.put("serviceStatus", "在管");
        m.put("populationCategory", p.getPopulationCategory());

        // Last activity date — most recent followup task
        List<FollowupTask> tasks = followupTaskRepo.findAll().stream()
                .filter(t -> key.equals(t.getPatientKey()))
                .sorted(Comparator.comparing(FollowupTask::getCreatedAt, Comparator.nullsFirst(Comparator.reverseOrder())))
                .collect(Collectors.toList());
        if (!tasks.isEmpty() && tasks.get(0).getCreatedAt() != null) {
            m.put("lastActivityDate", tasks.get(0).getCreatedAt().toLocalDate().toString());
        } else {
            m.put("lastActivityDate", p.getCreatedAt() != null ? p.getCreatedAt().toLocalDate().toString() : LocalDate.now().toString());
        }

        return m;
    }

    // ─── Enrollee Detail ────────────────────────────────────────────────────────

    public Map<String, Object> getEnrolleeDetail(String personaKey) {
        HealthProfile p = profileRepo.findByPersonaKey(personaKey)
                .orElseThrow(() -> new RuntimeException("Enrollee not found: " + personaKey));

        Map<String, Object> result = new LinkedHashMap<>();

        // statusBar
        Map<String, Object> statusBar = new LinkedHashMap<>();
        statusBar.put("paymentStatus", "clearable");
        statusBar.put("serviceStatus", "active");
        statusBar.put("traceStatus", "pass");
        statusBar.put("regulatoryAlertCount", 0);
        statusBar.put("dataQuality", Boolean.TRUE.equals(p.getIsChronicDisease()) ? "yellow" : "green");
        result.put("statusBar", statusBar);

        // card
        Map<String, Object> card = new LinkedHashMap<>();
        card.put("personaKey", personaKey);
        card.put("name", maskName(personaKey, p.getName()));
        card.put("gender", p.getGender());
        card.put("birthDate", p.getBirthDate() != null ? p.getBirthDate().toString() : null);
        card.put("idMasked", maskInsuranceId(p.getInsuranceId()));
        card.put("mpi", "HGI-" + String.format("%04d", p.getId()));
        card.put("insuranceRegion", deriveInsuranceRegion(p));
        card.put("insuranceType", p.getInsuranceType());
        card.put("address", p.getAddress() != null ? p.getAddress() : "");
        card.put("communityGrid", p.getGridCode() != null ? p.getGridCode() : "");
        card.put("medicalCommunity", "");
        card.put("primaryClinic", derivePrimaryClinic(p));
        card.put("populationCategory", p.getPopulationCategory());
        card.put("acctBalance", p.getAcctBalance());
        card.put("psnNo", p.getPsnNo());

        if (p.getTeamName() != null) {
            card.put("teamName", p.getTeamName());
            card.put("doctorName", p.getDoctorName() != null ? p.getDoctorName() : "-");
        } else {
            DoctorProfile doctor = doctorProfileRepo.findAll().stream().findFirst().orElse(null);
            card.put("teamName", doctor != null ? doctor.getName() + "家医团队" : "未分配");
            card.put("doctorName", doctor != null ? doctor.getName() : "未分配");
        }

        List<String> tags = new ArrayList<>();
        chronicDiseaseRepo.findByPersonaKey(personaKey)
                .forEach(d -> { if (d.getDiseaseName() != null) tags.add(d.getDiseaseName()); });
        tags.add("在管");

        Optional<HgiScore> hgiOpt = hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey);
        String riskLevel = hgiOpt.map(h -> h.getRiskLevel() != null ? h.getRiskLevel() : "R2").orElse("R2");
        tags.add(riskLevel);

        card.put("tags", tags);
        card.put("riskLevel", riskLevel);
        card.put("isLtcEligible", Boolean.TRUE.equals(p.getIsLtcEligible()));
        card.put("dataQuality", Boolean.TRUE.equals(p.getIsChronicDisease()) ? "yellow" : "green");
        card.put("missingDataCount", countMissingData(p));
        card.put("lastUpdatedAt", p.getCreatedAt() != null ? p.getCreatedAt().toString() : "");
        result.put("card", card);

        // hgi overview
        int totalScore = hgiOpt.map(h -> h.getTotalScore() != null ? h.getTotalScore() : 0).orElse(0);
        int hScore = hgiOpt.map(h -> h.getHScore() != null ? h.getHScore() : 0).orElse(0);
        int pScore = hgiOpt.map(h -> h.getPScore() != null ? h.getPScore() : 0).orElse(0);

        Map<String, Object> hgi = new LinkedHashMap<>();
        hgi.put("hgiScore", totalScore);
        hgi.put("hScore", hScore);
        hgi.put("pScore", pScore);
        hgi.put("riskLevel", riskLevel);
        hgi.put("dataQuality", Boolean.TRUE.equals(p.getIsChronicDisease()) ? "yellow" : "green");
        hgi.put("missingItems", Boolean.TRUE.equals(p.getIsChronicDisease()) ? 3 : 0);

        // Build trend from historical scores
        List<HgiScore> history = hgiScoreRepo.findByPersonaKeyOrderByCalculatedAtDesc(personaKey);
        List<Integer> trend = new ArrayList<>();
        List<String> trendLabels = new ArrayList<>();
        List<HgiScore> reversed = new ArrayList<>(history);
        Collections.reverse(reversed);
        for (HgiScore hs : reversed) {
            trend.add(hs.getTotalScore() != null ? hs.getTotalScore() : 0);
            trendLabels.add(hs.getCalculatedAt() != null ? hs.getCalculatedAt().getMonth().getValue() + "月" : "");
        }
        if (trend.isEmpty()) {
            trend.add(totalScore);
            trendLabels.add("当前");
        }
        hgi.put("trend", trend);
        hgi.put("trendLabels", trendLabels);
        hgi.put("topDrivers", List.of());
        result.put("hgi", hgi);

        // journey stages & events — built from settlement records
        List<ResidentSettlement> settlements = residentSettlementRepo
                .findByPersonaKeyOrderBySetlTimeDesc(personaKey);
        List<Map<String, Object>> journeyEvents = new ArrayList<>();
        int evtIdx = 0;
        for (ResidentSettlement s : settlements) {
            Map<String, Object> evt = new LinkedHashMap<>();
            evt.put("id", "evt-s-" + (evtIdx++));
            String visitType = mapVisitType(s.getMedMdtrtType());
            int stageId;
            String stageName;
            String eventType;
            if ("住院".equals(visitType)) {
                stageId = 4; stageName = "上级诊疗"; eventType = "admission";
            } else if ("急诊".equals(visitType)) {
                stageId = 4; stageName = "上级诊疗"; eventType = "admission";
            } else {
                stageId = 6; stageName = "结算"; eventType = "settlement";
            }
            evt.put("stageId", stageId);
            evt.put("stageName", stageName);
            evt.put("eventDate", s.getSetlTime() != null ? s.getSetlTime().toLocalDate().toString() : "");
            evt.put("eventType", eventType);
            String summary = String.format("%s %s · %s · ¥%.0f",
                    visitType,
                    mapMedType(s.getMedType()),
                    s.getDiseName() != null ? s.getDiseName() : "",
                    s.getMedfeeSumamt() != null ? s.getMedfeeSumamt().doubleValue() : 0.0);
            evt.put("summary", summary);
            evt.put("institution", s.getFixmedinsName());
            evt.put("hasEvidence", true);
            evt.put("linkedSettlement", s.getSetlId());
            journeyEvents.add(evt);
        }
        result.put("journeyEvents", journeyEvents);

        // Build journey stages from events
        Map<Integer, List<Map<String, Object>>> stageGroups = journeyEvents.stream()
                .collect(Collectors.groupingBy(e -> (Integer) e.get("stageId")));
        List<Map<String, Object>> journeyStages = new ArrayList<>();
        Map<Integer, String> stageNames = Map.of(
                1, "基层首诊", 2, "随访", 3, "转诊", 4, "上级诊疗", 5, "回转购药", 6, "结算");
        for (Map.Entry<Integer, String> sn : stageNames.entrySet()) {
            List<Map<String, Object>> group = stageGroups.getOrDefault(sn.getKey(), List.of());
            if (group.isEmpty() && sn.getKey() != 2) continue; // always include followup stage
            Map<String, Object> stage = new LinkedHashMap<>();
            stage.put("id", sn.getKey());
            stage.put("name", sn.getValue());
            stage.put("eventCount", group.size());
            stage.put("lastEventDate", group.isEmpty() ? "" : group.get(0).get("eventDate"));
            stage.put("hasAlert", false);
            journeyStages.add(stage);
        }
        // Add followup stage from followup tasks if not already present
        if (journeyStages.stream().noneMatch(s -> (Integer) s.get("id") == 2)) {
            List<FollowupTask> ftasks = followupTaskRepo.findAll().stream()
                    .filter(t -> personaKey.equals(t.getPatientKey())).collect(Collectors.toList());
            Map<String, Object> fuStage = new LinkedHashMap<>();
            fuStage.put("id", 2);
            fuStage.put("name", "随访");
            fuStage.put("eventCount", ftasks.size());
            fuStage.put("lastEventDate", "");
            fuStage.put("hasAlert", false);
            journeyStages.add(fuStage);
        }
        journeyStages.sort(Comparator.comparingInt(s -> (Integer) s.get("id")));
        result.put("journeyStages", journeyStages);

        // tasks from followup
        List<Map<String, Object>> taskList = new ArrayList<>();
        followupTaskRepo.findAll().stream()
                .filter(t -> personaKey.equals(t.getPatientKey()))
                .sorted(Comparator.comparing(FollowupTask::getDueDate, Comparator.nullsFirst(Comparator.naturalOrder())))
                .limit(10)
                .forEach(t -> {
                    Map<String, Object> tm = new LinkedHashMap<>();
                    tm.put("id", "T-" + t.getId());
                    tm.put("priority", "pending".equals(t.getStatus()) ? "medium" : "low");
                    tm.put("title", t.getDiseaseName() != null ? t.getDiseaseName() + "随访" : "随访");
                    tm.put("deadline", t.getDueDate() != null ? t.getDueDate().toString() : "");
                    tm.put("owner", t.getDoctorKey());
                    tm.put("source", "规则");
                    tm.put("stageId", 2);
                    tm.put("stageName", "随访");
                    tm.put("status", t.getStatus());
                    taskList.add(tm);
                });
        result.put("tasks", taskList);

        // budget — compute actualCost from settlement records
        double actualCost = settlements.stream()
                .mapToDouble(s -> s.getMedfeeSumamt() != null ? s.getMedfeeSumamt().doubleValue() : 0.0)
                .sum();
        Map<String, Object> budget = new LinkedHashMap<>();
        AnnualPaymentParams params;
        try {
            params = annualPaymentParamsRepository.findByYearAndRegionKey(LocalDate.now().getYear(), "default")
                    .orElse(null);
        } catch (Exception ex) {
            params = null;
        }
        MedContract realContract = latestContract(personaKey);
        if (params != null) {
            long signedCount = countActiveContractsForDoctor(p.getDoctorKey(), p.getDoctorName());
            BigDecimal annualBudget = params.getBaseCapitationFee() != null
                    ? params.getBaseCapitationFee().multiply(BigDecimal.valueOf(signedCount))
                    : null;
            BigDecimal prepaidRate = params.getPrepayRatio();
            BigDecimal prepaid = annualBudget != null && prepaidRate != null
                    ? annualBudget.multiply(prepaidRate).setScale(2, RoundingMode.HALF_UP)
                    : null;
            BigDecimal performanceHold = annualBudget != null && prepaidRate != null
                    ? annualBudget.multiply(BigDecimal.ONE.subtract(prepaidRate)).setScale(2, RoundingMode.HALF_UP)
                    : null;
            BigDecimal projectedBalance = annualBudget != null
                    ? annualBudget.subtract(BigDecimal.valueOf(actualCost)).setScale(2, RoundingMode.HALF_UP)
                    : null;

            budget.put("annualBudget", annualBudget != null ? annualBudget.doubleValue() : null);
            budget.put("prepaid", prepaid != null ? prepaid.doubleValue() : null);
            budget.put("prepaidRate", prepaidRate != null ? prepaidRate.doubleValue() : null);
            budget.put("performanceHold", performanceHold != null ? performanceHold.doubleValue() : null);
            budget.put("actualCost", Math.round(actualCost));
            budget.put("projectedBalance", projectedBalance != null ? projectedBalance.doubleValue() : null);
        } else {
            budget.put("annualBudget", null);
            budget.put("prepaid", null);
            budget.put("prepaidRate", null);
            budget.put("performanceHold", null);
            budget.put("actualCost", null);
            budget.put("projectedBalance", null);
        }
        budget.put("deductionPoints", List.of());
        result.put("budget", budget);

        // latestSettlement — from most recent settlement record
        if (!settlements.isEmpty()) {
            ResidentSettlement latest = settlements.get(0); // already sorted desc
            double totalIns = settlements.stream()
                    .mapToDouble(s -> s.getHifpPay() != null ? s.getHifpPay().doubleValue() : 0.0).sum();
            double totalSelf = settlements.stream()
                    .mapToDouble(s -> s.getCashPay() != null ? s.getCashPay().doubleValue() : 0.0).sum();
            Map<String, Object> settlement = new LinkedHashMap<>();
            settlement.put("settlementId", latest.getSetlId() != null ? latest.getSetlId() : "");
            settlement.put("totalCost", Math.round(actualCost));
            settlement.put("insurancePaid", Math.round(totalIns));
            settlement.put("commercialPaid", 0);
            settlement.put("selfPay", Math.round(totalSelf));
            settlement.put("outOfPocket", 0);
            settlement.put("status", "ok");
            settlement.put("createdAt", latest.getSetlTime() != null ? latest.getSetlTime().toLocalDate().toString() : "");
            // Build fundFlow from unique institutions
            Map<String, Double> instTotals = new LinkedHashMap<>();
            for (ResidentSettlement s : settlements) {
                String inst = s.getFixmedinsName() != null ? s.getFixmedinsName() : "未知";
                instTotals.merge(inst, s.getMedfeeSumamt() != null ? s.getMedfeeSumamt().doubleValue() : 0.0, Double::sum);
            }
            List<Map<String, Object>> fundFlow = new ArrayList<>();
            instTotals.forEach((inst, amt) -> fundFlow.add(Map.of("institution", inst, "amount", Math.round(amt))));
            settlement.put("fundFlow", fundFlow);
            result.put("latestSettlement", settlement);
        } else {
            Map<String, Object> settlement = new LinkedHashMap<>();
            settlement.put("settlementId", "");
            settlement.put("totalCost", 0);
            settlement.put("insurancePaid", 0);
            settlement.put("commercialPaid", 0);
            settlement.put("selfPay", 0);
            settlement.put("outOfPocket", 0);
            settlement.put("status", "ok");
            settlement.put("createdAt", "");
            settlement.put("fundFlow", List.of());
            result.put("latestSettlement", settlement);
        }

        result.put("riskAlerts", List.of());

        // auth
        Map<String, Object> auth = new LinkedHashMap<>();
        auth.put("contractId", realContract != null ? realContract.getId() : null);
        auth.put("contractStatus", realContract != null ? realContract.getStatus() : null);
        auth.put("contractDate", realContract != null && realContract.getContractDate() != null
                ? realContract.getContractDate().toString()
                : null);
        auth.put("servicePackage", null);
        auth.put("faceAuthPassed", null);
        auth.put("faceAuthDate", null);
        auth.put("authorizations", List.of(
                authorizationRow("医保数据"),
                authorizationRow("药店记录"),
                authorizationRow("体征数据"),
                authorizationRow("家医服务")
        ));
        result.put("auth", auth);

        return result;
    }

    // ─── Settlement History ────────────────────────────────────────────────────

    public List<Map<String, Object>> getSettlements(String personaKey) {
        List<ResidentSettlement> settlements = residentSettlementRepo
                .findByPersonaKeyOrderBySetlTimeDesc(personaKey);
        return settlements.stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("settlementId", s.getSetlId());
            m.put("visitDate", s.getSetlTime() != null ? s.getSetlTime().toLocalDate().toString() : "");
            m.put("visitType", mapVisitType(s.getMedMdtrtType()));
            m.put("medType", mapMedType(s.getMedType()));
            m.put("hospitalName", s.getFixmedinsName());
            m.put("totalCost", s.getMedfeeSumamt());
            m.put("insurancePaid", s.getHifpPay());
            m.put("selfPay", s.getCashPay());
            m.put("diseaseName", s.getDiseName());
            return m;
        }).collect(Collectors.toList());
    }

    private String mapVisitType(String t) {
        if ("12".equals(t)) return "急诊";
        if ("13".equals(t)) return "住院";
        return "门诊";
    }

    private String mapMedType(String t) {
        if ("14".equals(t)) return "门慢特";
        if ("41".equals(t)) return "药店购药";
        if ("9901".equals(t)) return "门诊两病";
        return "普通门诊";
    }

    private MedContract latestContract(String personaKey) {
        return medContractRepository.findByPersonaKey(personaKey).stream()
                .sorted(Comparator.comparing(MedContract::getContractDate, Comparator.nullsLast(Comparator.reverseOrder())))
                .findFirst()
                .orElse(null);
    }

    private long countActiveContractsForDoctor(String doctorKey, String doctorName) {
        Set<String> activeContractKeys = medContractRepository.findByStatus("active").stream()
                .map(MedContract::getPersonaKey)
                .collect(Collectors.toSet());
        if (activeContractKeys.isEmpty()) {
            return 0;
        }
        if (doctorKey != null && !doctorKey.isBlank()) {
            return profileRepo.findByDoctorKey(doctorKey).stream()
                    .map(HealthProfile::getPersonaKey)
                    .filter(activeContractKeys::contains)
                    .count();
        }
        if (doctorName != null && !doctorName.isBlank()) {
            return profileRepo.findByDoctorName(doctorName).stream()
                    .map(HealthProfile::getPersonaKey)
                    .filter(activeContractKeys::contains)
                    .count();
        }
        return 0;
    }

    private Map<String, Object> authorizationRow(String type) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("type", type);
        row.put("status", null);
        row.put("note", null);
        return row;
    }

    private String deriveInsuranceRegion(HealthProfile profile) {
        if (profile.getAddress() == null || profile.getAddress().isBlank()) {
            return null;
        }
        int cityIdx = profile.getAddress().indexOf('市');
        if (cityIdx > 0) {
            return profile.getAddress().substring(0, cityIdx + 1);
        }
        return null;
    }

    private String derivePrimaryClinic(HealthProfile profile) {
        if (profile.getDoctorKey() != null && !profile.getDoctorKey().isBlank()) {
            DoctorProfile doctor = doctorProfileRepo.findAll().stream()
                    .filter(item -> profile.getDoctorKey().equals(item.getDoctorKey()))
                    .findFirst()
                    .orElse(null);
            if (doctor != null && doctor.getInstitution() != null && !doctor.getInstitution().isBlank()) {
                return doctor.getInstitution();
            }
        }
        return null;
    }

    private int countMissingData(HealthProfile profile) {
        int missing = 0;
        if (profile.getInsuranceId() == null || profile.getInsuranceId().isBlank()) missing++;
        if (profile.getAddress() == null || profile.getAddress().isBlank()) missing++;
        if (profile.getGridCode() == null || profile.getGridCode().isBlank()) missing++;
        if (profile.getPsnNo() == null || profile.getPsnNo().isBlank()) missing++;
        if (profile.getDoctorKey() == null || profile.getDoctorKey().isBlank()) missing++;
        return missing;
    }

    // ─── Helpers ────────────────────────────────────────────────────────────────

    private int computeAge(LocalDate birthDate) {
        if (birthDate == null) return 0;
        return Period.between(birthDate, LocalDate.now()).getYears();
    }

    private String maskInsuranceId(String id) {
        if (id == null || id.length() < 6) return id != null ? id : "";
        return id.substring(0, 3) + "***" + id.substring(id.length() - 4);
    }

    /** 11 人白名单直显真名;非白名单(yiyang/bf04/bf05/anon_)做中间字脱敏。 */
    private String maskName(String personaKey, String name) {
        if (PersonaWhitelist.isProtagonist(personaKey)) return name;
        if (name == null || name.length() <= 1) return name;
        return name.charAt(0) + "X" + name.substring(Math.min(2, name.length()));
    }
}
