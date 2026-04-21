package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class CareGapInstanceDtoTest {

    @Test
    void fromMapsFieldsAndFormatsDates() {
        CareGapInstance instance = CareGapInstance.builder()
                .id(12L)
                .gapCode("HTN_BP_CTRL")
                .gapName("血压控制")
                .personaKey("li_father")
                .patientName("李大爷")
                .dueDate(LocalDate.of(2026, 4, 30))
                .anchorDate(LocalDate.of(2026, 4, 1))
                .status("OVERDUE")
                .riskLevel("高")
                .teamName("一病区")
                .evidenceJson("[{\"type\":\"bp\"}]")
                .exemptReason("临床豁免")
                .closedConditionKey("TASK_COMPLETED:MONITORING")
                .build();

        CareGapInstanceDto dto = CareGapInstanceDto.from(instance);

        assertEquals(12L, dto.getId());
        assertEquals("HTN_BP_CTRL", dto.getGapCode());
        assertEquals("血压控制", dto.getGapName());
        assertEquals("li_father", dto.getPersonaKey());
        assertEquals("李大爷", dto.getPatientName());
        assertEquals("2026-04-30", dto.getDueDate());
        assertEquals("2026-04-01", dto.getAnchorDate());
        assertEquals("OVERDUE", dto.getStatus());
        assertEquals("高", dto.getRiskLevel());
        assertEquals("一病区", dto.getTeamName());
        assertEquals("[{\"type\":\"bp\"}]", dto.getEvidenceJson());
        assertEquals("临床豁免", dto.getExemptReason());
        assertEquals("TASK_COMPLETED:MONITORING", dto.getClosedConditionKey());
    }

    @Test
    void fromKeepsNullableDatesAsNull() {
        CareGapInstance instance = CareGapInstance.builder()
                .id(1L)
                .gapCode("DM_LAB")
                .gapName("糖化血红蛋白复查")
                .personaKey("li_mother")
                .patientName("王大妈")
                .status("DUE")
                .riskLevel("中")
                .build();

        CareGapInstanceDto dto = CareGapInstanceDto.from(instance);

        assertNull(dto.getDueDate());
        assertNull(dto.getAnchorDate());
    }
}
