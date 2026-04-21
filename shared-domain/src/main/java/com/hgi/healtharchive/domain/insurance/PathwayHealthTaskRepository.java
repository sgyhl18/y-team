package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PathwayHealthTaskRepository extends JpaRepository<PathwayHealthTask, Long> {
    List<PathwayHealthTask> findAllByOrderByLayerCodeAscPathwayCodeAscSortOrderAsc();
    List<PathwayHealthTask> findByPathwayCodeOrderBySortOrderAsc(String pathwayCode);
    List<PathwayHealthTask> findByLayerCodeOrderByPathwayCodeAscSortOrderAsc(String layerCode);
    List<PathwayHealthTask> findByApplicablePathwayCodeOrderBySortOrderAsc(String applicablePathwayCode);
}
