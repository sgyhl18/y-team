package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "care_plan_actions")
public class CarePlanAction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "care_plan_id", nullable = false)
    private Long carePlanId;

    @Column(name = "action_name", nullable = false)
    private String actionName;

    @Column(name = "description")
    private String description;

    @Column(name = "sequence_no")
    private int sequenceNo = 0;

    @Column(name = "service_code", length = 20)
    private String serviceCode;

    @Column(name = "structured_type", length = 30)
    private String structuredType;
}
