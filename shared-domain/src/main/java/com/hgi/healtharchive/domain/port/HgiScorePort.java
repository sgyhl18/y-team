package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.hgi.ClinicalCheck;
import com.hgi.healtharchive.domain.hgi.CommercialProduct;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLog;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.MemberPolicy;
import com.hgi.healtharchive.domain.hgi.ScreeningRecord;
import com.hgi.healtharchive.domain.task.ProfileTask;

import java.util.List;
import java.util.Optional;

/**
 * Port for HGI score / insurance / batch-recalc data access.
 * Adapters must be pure forwarding with no business logic.
 */
public interface HgiScorePort {

    Optional<HgiScore> findLatestScore(String personaKey);

    HgiScore saveScore(HgiScore score);

    HgiBatchRecalcLog saveBatchLog(HgiBatchRecalcLog log);

    List<HgiBatchRecalcLog> findRecentBatchLogs();

    List<CommercialProduct> findActiveProducts();

    List<MemberPolicy> findActivePolicies(String personaKey);

    Optional<AnnualInsuranceStat> findLatestAnnualStat(String personaKey);

    List<ClinicalCheck> findClinicalChecks(String personaKey);

    List<ScreeningRecord> findScreenings(String personaKey);

    List<ProfileTask> findIncompleteTasks(String personaKey);
}
