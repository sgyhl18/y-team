package com.hgi.healtharchive.domain.homevisit;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class CheckinPhotoStorageService {

    public String store(MultipartFile file, Long visitId) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("签到照片不能为空");
        }
        try {
            Path root = Path.of("backend", "target", "checkin-uploads", String.valueOf(visitId));
            Files.createDirectories(root);
            String safeName = UUID.randomUUID() + "-" + file.getOriginalFilename();
            Path target = root.resolve(safeName);
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return target.toString();
        } catch (IOException ex) {
            throw new IllegalStateException("保存签到照片失败", ex);
        }
    }
}
