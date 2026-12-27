package com.caron.basekit.core.manual;

import com.caron.basekit.common.api.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/core/manuals")
public class ManualController {
    private final ManualService service;
    private final boolean localReview;
    private final Environment environment;
    public ManualController(ManualService service, @Value("${basekit.manuals.local-review-enabled:false}") boolean localReview, Environment environment) {
        this.service = service; this.localReview = localReview; this.environment = environment;
    }
    private void authorize(HttpServletRequest request, String program, boolean edit) {
        boolean reviewer = localReview && Arrays.stream(environment.getActiveProfiles()).anyMatch(p -> p.equals("common") || p.equals("local"))
            && (request.getRemoteAddr().equals("127.0.0.1") || request.getRemoteAddr().equals("::1"))
            && (request.getHeader("Origin") == null || request.getHeader("Origin").matches("http://(localhost|127\\.0\\.0\\.1):5174"));
        // Deployment authentication must map ROLE x PROGRAM x ACTION into container roles.
        boolean authorized = request.getUserPrincipal() != null && (request.isUserInRole((edit ? "MANUAL_MGMT" : program) + ":" + (edit ? "MANUAL_EDIT" : "MANUAL_VIEW")) || (!edit && request.isUserInRole("MANUAL_MGMT:MANUAL_EDIT")));
        if (!reviewer && !authorized) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "매뉴얼 권한이 필요합니다. 로컬 검수는 common/local 프로필과 명시적인 검수 설정이 필요합니다.");
    }
    @GetMapping public ApiResponse<List<ManualService.Entry>> list(HttpServletRequest request) throws IOException { authorize(request, "MANUAL_MGMT", false); return ApiResponse.success(service.list()); }
    @GetMapping("/{program}/{kind}") public ApiResponse<ManualService.Document> read(@PathVariable String program, @PathVariable String kind, HttpServletRequest request) throws IOException { authorize(request, program, false); return ApiResponse.success(service.read(program, kind)); }
    @PutMapping("/{program}/{kind}") public ApiResponse<ManualService.Document> save(@PathVariable String program, @PathVariable String kind, @RequestBody ManualService.Save body, HttpServletRequest request) throws IOException { authorize(request, "MANUAL_MGMT", true); return ApiResponse.success(service.save(program, kind, body)); }
}
