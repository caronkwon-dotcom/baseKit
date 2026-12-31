package com.caron.basekit.core.user;

import java.io.Serializable;
import java.security.Principal;

/** Session contains no password/hash. System administration and business roles are independent. */
public record UserSession(String USER_ID, String LOGIN_ID, String USER_NAME,
        boolean SYSTEM_ADMIN, long AUTH_VERSION) implements Principal, Serializable {
    @Override public String getName() { return USER_ID; }
}
