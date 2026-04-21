package com.hgi.healtharchive.domain.ltc;

import lombok.Data;

@Data
public class LtcApplicationDto {
    private String id, personaKey, patientName, applyDate;
    private String status, assessorName, notes;
    private Boolean materialsOk;
}
