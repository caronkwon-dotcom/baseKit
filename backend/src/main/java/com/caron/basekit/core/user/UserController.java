package com.caron.basekit.core.user;

import com.caron.basekit.common.api.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/core/users")
public class UserController {
    private final UserService service;
    private final UserRepository repository;
    public UserController(UserService service,UserRepository repository) { this.service=service;this.repository=repository; }
    @GetMapping
    ApiResponse<List<UserData>> find(@RequestParam(name="KEYWORD",defaultValue="") String keyword,
        @RequestParam(name="USE_YN",defaultValue="") String useYn,@RequestParam(name="LOCKED_YN",defaultValue="") String lockedYn) {
        return ApiResponse.success(service.find(keyword,useYn,lockedYn));
    }
    public record RoleOption(String ROLE_ID,String ROLE_NAME,boolean ASSIGNABLE) {}
    @GetMapping("/role-options")
    ApiResponse<List<RoleOption>> roles() {
        return ApiResponse.success(repository.jdbc().query("SELECT ROLE_ID,ROLE_NAME,USE_YN,DEL_YN FROM BSYROLE ORDER BY ROLE_NAME",(r,n)->new RoleOption(r.getString(1),r.getString(2),"Y".equals(r.getString(3)) && "N".equals(r.getString(4)))));
    }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    ApiResponse<UserData> create(@Valid @RequestBody UserSaveRequest body,@AuthenticationPrincipal UserSession actor) {
        return ApiResponse.success(service.save(null,body,actor.USER_ID()));
    }
    @PutMapping("/{id}")
    ApiResponse<UserData> update(@PathVariable String id,@Valid @RequestBody UserSaveRequest body,@AuthenticationPrincipal UserSession actor) {
        return ApiResponse.success(service.save(id,body,actor.USER_ID()));
    }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id,@AuthenticationPrincipal UserSession actor) { service.delete(id,actor.USER_ID()); }
    public record PasswordReset(@NotNull @Size(min=12,max=128) String TEMPORARY_PASSWORD) {
        @Override public String toString() { return "PasswordReset[REDACTED]"; }
    }
    @PostMapping("/{id}/password-reset") @ResponseStatus(HttpStatus.NO_CONTENT)
    void reset(@PathVariable String id,@Valid @RequestBody PasswordReset body,@AuthenticationPrincipal UserSession actor) {
        service.resetPassword(id,body.TEMPORARY_PASSWORD(),actor.USER_ID());
    }
    @PostMapping("/{id}/unlock") @ResponseStatus(HttpStatus.NO_CONTENT)
    void unlock(@PathVariable String id,@AuthenticationPrincipal UserSession actor) { service.unlock(id,actor.USER_ID()); }
    @PostMapping("/{id}/force-logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(@PathVariable String id,@AuthenticationPrincipal UserSession actor) { service.forceLogout(id,actor.USER_ID()); }
}
