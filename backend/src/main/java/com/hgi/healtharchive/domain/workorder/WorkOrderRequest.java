package com.hgi.healtharchive.domain.workorder;

import lombok.Data;
import java.util.List;

@Data
public class WorkOrderRequest {
    private String type;
    private String title;
    private List<MaterialItem> materials;

    @Data
    public static class MaterialItem {
        private String name;
        private String size;
        private String type;
    }
}
