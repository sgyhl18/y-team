package com.hgi.healtharchive.domain.med;
import lombok.Data;
import java.util.List;

@Data
public class MedContractDto {
    private String id, personaKey, patientName, doctorName, teamName;
    private String insuranceType, contractDate, contractEndDate, status;
    private String lastFollowupDate, nextFollowupDate;
    private List<String> chronicTags;
}
