package com.hgi.healtharchive.domain.hgi;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/products")
@RequiredArgsConstructor
public class CommercialProductController {

    private final CommercialProductRepository productRepo;

    @GetMapping
    public ApiResponse<List<CommercialProduct>> list() {
        return ApiResponse.ok(productRepo.findByActiveOrderById(true));
    }

    @PutMapping("/{id}")
    public ApiResponse<CommercialProduct> update(@PathVariable Long id,
                                                  @RequestBody CommercialProduct body) {
        body.setId(id);
        return ApiResponse.ok(productRepo.save(body));
    }
}
