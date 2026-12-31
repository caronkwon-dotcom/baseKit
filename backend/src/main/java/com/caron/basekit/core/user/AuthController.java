package com.caron.basekit.core.user;

import com.caron.basekit.common.api.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserService users;
    public AuthController(UserService users) { this.users=users; }
    public record SessionData(boolean AUTHENTICATED,String USER_ID,String LOGIN_ID,String USER_NAME,
        boolean SYSTEM_ADMIN,boolean PASSWORD_CHANGE_REQUIRED,String CSRF_HEADER,String CSRF_TOKEN) {}
    @GetMapping("/session")
    ApiResponse<SessionData> session(@AuthenticationPrincipal UserSession user,CsrfToken csrf) {
        return ApiResponse.success(new SessionData(user!=null,user==null?null:user.USER_ID(),user==null?null:user.LOGIN_ID(),
            user==null?null:user.USER_NAME(),user!=null && user.SYSTEM_ADMIN(),user!=null && users.changeRequired(user.USER_ID()),
            csrf.getHeaderName(),csrf.getToken()));
    }
    public record PasswordChange(@NotNull @Size(max=128) String CURRENT_PASSWORD,@NotNull @Size(min=12,max=128) String NEW_PASSWORD) {
        @Override public String toString() { return "PasswordChange[REDACTED]"; }
    }
    @PostMapping("/password")
    ApiResponse<String> change(@AuthenticationPrincipal UserSession user,@Valid @RequestBody PasswordChange body,HttpServletRequest request) {
        users.changePassword(user,body.CURRENT_PASSWORD(),body.NEW_PASSWORD());
        var session=request.getSession(false); if(session!=null) session.invalidate();
        SecurityContextHolder.clearContext();
        return ApiResponse.success("비밀번호를 변경했습니다. 다시 로그인해 주세요.");
    }
}
