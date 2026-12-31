package com.caron.basekit.core.user;

import java.time.OffsetDateTime;
import java.util.List;

/** Public projection: credentials and session version must never be returned. */
public record UserData(String USER_ID, String LOGIN_ID, String USER_NAME, String EMAIL,
        String DEPARTMENT_NAME, String USE_YN, String SYSTEM_ADMIN_YN,
        Integer PASSWORD_CHANGE_CYCLE_DAYS, String PASSWORD_CHANGE_REQUIRED_YN,
        OffsetDateTime PASSWORD_CHANGED_AT, int LOGIN_FAIL_COUNT, String LOCKED_YN,
        OffsetDateTime LOCKED_AT, OffsetDateTime LAST_LOGIN_AT,
        OffsetDateTime REG_DT, String REG_BY, OffsetDateTime MOD_DT, String MOD_BY,
        List<String> ROLE_IDS) {}
