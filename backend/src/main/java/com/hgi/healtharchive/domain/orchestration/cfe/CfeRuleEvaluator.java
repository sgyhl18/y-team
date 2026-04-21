package com.hgi.healtharchive.domain.orchestration.cfe;

import com.hgi.engine.api.dto.CfeFeatureDefDto;
import com.hgi.engine.api.dto.EvaluationOutcomeDto;
import com.hgi.engine.api.dto.FeatureStateDto;
import com.hgi.engine.api.dto.LabResultDto;
import com.hgi.engine.api.dto.MedicalVisitRecordDto;
import com.hgi.engine.api.dto.MedicationRecordDto;
import com.hgi.engine.api.dto.ResidentClinicalDataDto;
import com.hgi.engine.api.dto.ResidentProfileDto;
import com.hgi.engine.api.dto.VitalReadingDto;
import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * CFE 规则评估器适配器（P0-4：Bridge 只做适配）。
 *
 * 算法（12 种 evaluation type + 医保 2+1 + 连续异常 + CMS/PQA 分桶 PDC）
 * 已迁移到 hgi-rule-engine-core.jar 的 {@link com.hgi.engine.cfe.CfeRuleEvaluator}。
 *
 * 本类仅负责：
 *   1. CfeFeatureDef / ResidentClinicalData / CfeFeatureResult → JAR DTO 类型转换
 *   2. 调用 JAR 引擎
 *   3. EvaluationOutcomeDto → EvaluationOutcome 返回转换
 *
 * 禁止在此类中写任何阈值、规则判断、业务口径。任何算法改动应在 HGI-RuleEngine 仓修改。
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class CfeRuleEvaluator {

    private final com.hgi.engine.cfe.CfeRuleEvaluator jarEvaluator;

    public EvaluationOutcome evaluate(CfeFeatureDef def, CfeDataAdapter.ResidentClinicalData data,
                                      Map<String, CfeFeatureResult> priorResults) {
        CfeFeatureDefDto defDto = toDefDto(def);
        ResidentClinicalDataDto dataDto = toDataDto(data);

        Map<String, FeatureStateDto> priorDtos = new LinkedHashMap<>();
        for (Map.Entry<String, CfeFeatureResult> e : priorResults.entrySet()) {
            CfeFeatureResult r = e.getValue();
            priorDtos.put(e.getKey(), new FeatureStateDto(r.getFeatureCode(), r.getTruthState()));
        }

        EvaluationOutcomeDto dto = jarEvaluator.evaluate(defDto, dataDto, priorDtos);
        return new EvaluationOutcome(dto.truthState(), dto.confidence(), dto.dataCompleteness(), dto.reasonCode());
    }

    private CfeFeatureDefDto toDefDto(CfeFeatureDef def) {
        return new CfeFeatureDefDto(
                def.getId(), def.getFeatureCode(), def.getFeatureName(),
                def.getFeatureTier(), def.getSemanticRole(), def.getValueType(),
                def.getEvaluationJson(), def.getDependsOnFeatureCodesJson(),
                def.getExclusionFeatureCodesJson(), def.getReviewTriggerPolicy(),
                def.getReviewDays(), def.getEnabled()
        );
    }

    private ResidentClinicalDataDto toDataDto(CfeDataAdapter.ResidentClinicalData data) {
        if (data.isEmpty()) {
            return ResidentClinicalDataDto.empty(data.personaKey());
        }

        HealthProfile p = data.profile();
        ResidentProfileDto profileDto = new ResidentProfileDto(
                p.getBirthDate(), p.getGender(), p.getInsuranceType(),
                p.getDoctorKey(), p.getIsLtcEligible(), p.getIsChronicDisease()
        );

        List<String> icdCodes = data.diseases().stream()
                .map(ChronicDisease::getIcdCode)
                .toList();

        List<VitalReadingDto> vitalDtos = data.vitals().stream()
                .map(v -> new VitalReadingDto(v.getMetricType(), v.getValue1(), v.getValue2(), v.getMeasuredAt()))
                .toList();

        List<MedicationRecordDto> medDtos = data.medications().stream()
                .map(m -> new MedicationRecordDto(m.getIcdCode(), m.getPdcRatio()))
                .toList();

        List<MedicalVisitRecordDto> visitDtos = data.visits().stream()
                .map(v -> new MedicalVisitRecordDto(
                        v.getVisitType(), v.getIcdCode(), v.getVisitDate(),
                        v.getDischargeDate(), v.getLabValue()))
                .toList();

        List<LabResultDto> labDtos = data.labResults().stream()
                .map(l -> new LabResultDto(
                        l.getMetricCode(), l.getResultValue(), l.getResultUnit(),
                        l.getMeasuredAt(), l.getAbnormalFlag()))
                .toList();

        return new ResidentClinicalDataDto(
                data.personaKey(), profileDto, icdCodes, vitalDtos, medDtos, visitDtos, labDtos);
    }

    /**
     * 外部 API 稳定（CfeEvaluationEngine 依赖此 record 的 truthState/confidence/dataCompleteness/reasonCode）。
     * 内部 1:1 映射自 JAR 版 EvaluationOutcomeDto。
     */
    public record EvaluationOutcome(
            String truthState,
            String confidence,
            String dataCompleteness,
            String reasonCode
    ) {
        public static EvaluationOutcome confirmed(String confidence, String reason) {
            return new EvaluationOutcome("TRUE", confidence, "SUFFICIENT", reason);
        }

        public static EvaluationOutcome absent(String dataCompleteness) {
            return new EvaluationOutcome("FALSE", "HIGH", dataCompleteness, null);
        }

        public static EvaluationOutcome unknown(String reason) {
            return new EvaluationOutcome("UNKNOWN", "LOW", "INSUFFICIENT", reason);
        }
    }
}
