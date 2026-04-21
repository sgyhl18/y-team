package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStatRepository;
import com.hgi.healtharchive.domain.hgi.ClinicalCheck;
import com.hgi.healtharchive.domain.hgi.ClinicalCheckRepository;
import com.hgi.healtharchive.domain.hgi.CommercialProduct;
import com.hgi.healtharchive.domain.hgi.CommercialProductRepository;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLog;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLogRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.hgi.MemberPolicy;
import com.hgi.healtharchive.domain.hgi.MemberPolicyRepository;
import com.hgi.healtharchive.domain.hgi.ScreeningRecord;
import com.hgi.healtharchive.domain.hgi.ScreeningRecordRepository;
import com.hgi.healtharchive.domain.port.HgiScorePort;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaHgiScoreAdapter implements HgiScorePort {

    private final HgiScoreRepository hgiScoreRepo;
    private final HgiBatchRecalcLogRepository logRepo;
    private final CommercialProductRepository productRepo;
    private final MemberPolicyRepository memberPolicyRepo;
    private final AnnualInsuranceStatRepository annualStatRepo;
    private final ClinicalCheckRepository clinicalCheckRepo;
    private final ScreeningRecordRepository screeningRepo;
    private final ProfileTaskRepository profileTaskRepo;

    @Override
    public Optional<HgiScore> findLatestScore(String personaKey) {
        return hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey);
    }

    @Override
    public HgiScore saveScore(HgiScore score) {
        return hgiScoreRepo.save(score);
    }

    @Override
    public HgiBatchRecalcLog saveBatchLog(HgiBatchRecalcLog log) {
        return logRepo.save(log);
    }

    @Override
    public List<HgiBatchRecalcLog> findRecentBatchLogs() {
        return logRepo.findTop10ByOrderByStartedAtDesc();
    }

    @Override
    public List<CommercialProduct> findActiveProducts() {
        return productRepo.findByActiveOrderById(true);
    }

    @Override
    public List<MemberPolicy> findActivePolicies(String personaKey) {
        return memberPolicyRepo.findByPersonaKeyAndActiveTrue(personaKey);
    }

    @Override
    public Optional<AnnualInsuranceStat> findLatestAnnualStat(String personaKey) {
        return annualStatRepo.findTopByPersonaKeyOrderByStatYearDesc(personaKey);
    }

    @Override
    public List<ClinicalCheck> findClinicalChecks(String personaKey) {
        return clinicalCheckRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<ScreeningRecord> findScreenings(String personaKey) {
        return screeningRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<ProfileTask> findIncompleteTasks(String personaKey) {
        return profileTaskRepo.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(personaKey);
    }
}
