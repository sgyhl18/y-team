package com.hgi.healtharchive.domain.admin;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.util.List;

@Data
public class EnrolleeListItemDto {
    private String personaKey;
    private String name;
    private String gender;
    private int age;
    private String insuranceType;
    private String insuranceIdMasked;
    private String teamName;
    private String doctorName;
    private List<String> tags;
    @JsonProperty("isLtcEligible")
    private boolean isLtcEligible;
    private int hgiScore;
    private int hScore;
    private int pScore;
    private String riskLevel;
    private String riskColor;
    private String serviceStatus;
    private String lastActivityDate;
}
