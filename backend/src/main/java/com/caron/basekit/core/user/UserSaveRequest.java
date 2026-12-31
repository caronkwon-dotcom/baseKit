package com.caron.basekit.core.user;

import jakarta.validation.constraints.*;
import java.util.List;

public record UserSaveRequest(
        @NotBlank @Size(max=100) String LOGIN_ID,
        @NotBlank @Size(max=100) String USER_NAME,
        @Email @Size(max=254) String EMAIL,
        @Size(max=100) String DEPARTMENT_NAME,
        @NotNull @Pattern(regexp="[YN]") String USE_YN,
        @NotNull @Pattern(regexp="[YN]") String SYSTEM_ADMIN_YN,
        @Min(0) @Max(3650) Integer PASSWORD_CHANGE_CYCLE_DAYS,
        @NotNull @Size(max=100) List<@NotBlank @Size(max=50) String> ROLE_IDS,
        @Size(max=128) String INITIAL_PASSWORD) {
    @Override public String toString() { return "UserSaveRequest[REDACTED]"; }
}
