package com.caron.basekit.core.user;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.OffsetDateTime;
import java.util.List;

@Repository
public class UserRepository {
    private final JdbcTemplate jdbc;
    public UserRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public JdbcTemplate jdbc() { return jdbc; }

    record Account(String id, String login, String name, String hash, boolean enabled,
            boolean locked, boolean admin, long version, boolean changeRequired,
            Integer cycle, OffsetDateTime changedAt) {
        @Override public String toString() { return "Account[REDACTED]"; }
    }

    Account account(String value, boolean byLogin, boolean lock) {
        var rows=jdbc.query("SELECT * FROM BSYUSER WHERE DEL_YN='N' AND "
                +(byLogin?"LOGIN_ID":"USER_ID")+"=?"+(lock?" FOR UPDATE":""), (r,n)->new Account(
                    r.getString("USER_ID"),r.getString("LOGIN_ID"),r.getString("USER_NAME"),
                    r.getString("PASSWORD_HASH"),"Y".equals(r.getString("USE_YN")),
                    "Y".equals(r.getString("LOCKED_YN")),"Y".equals(r.getString("SYSTEM_ADMIN_YN")),
                    r.getLong("AUTH_VERSION"),"Y".equals(r.getString("PASSWORD_CHANGE_REQUIRED_YN")),
                    r.getObject("PASSWORD_CHANGE_CYCLE_DAYS",Integer.class),
                    r.getObject("PASSWORD_CHANGED_AT",OffsetDateTime.class)),value);
        return rows.isEmpty()?null:rows.getFirst();
    }

    List<String> roles(String id) {
        // Retain inactive/deleted assignments in the editor; they never imply an effective grant.
        return jdbc.queryForList("SELECT ROLE_ID FROM BSYUSERROLE WHERE USER_ID=? ORDER BY ROLE_ID",String.class,id);
    }

    List<UserData> find(String keyword,String useYn,String lockedYn) {
        String pattern="%"+keyword.toLowerCase(java.util.Locale.ROOT).replace("!","!!").replace("%","!%").replace("_","!_")+"%";
        return jdbc.query("SELECT * FROM BSYUSER WHERE DEL_YN='N' AND "
            +"(LOWER(LOGIN_ID) LIKE ? ESCAPE '!' OR LOWER(USER_NAME) LIKE ? ESCAPE '!' OR LOWER(COALESCE(DEPARTMENT_NAME,'')) LIKE ? ESCAPE '!') "
            +"AND (?='' OR USE_YN=?) AND (?='' OR LOCKED_YN=?) ORDER BY LOGIN_ID",(r,n)->new UserData(
                r.getString("USER_ID"),r.getString("LOGIN_ID"),r.getString("USER_NAME"),r.getString("EMAIL"),
                r.getString("DEPARTMENT_NAME"),r.getString("USE_YN"),r.getString("SYSTEM_ADMIN_YN"),
                r.getObject("PASSWORD_CHANGE_CYCLE_DAYS",Integer.class),r.getString("PASSWORD_CHANGE_REQUIRED_YN"),
                r.getObject("PASSWORD_CHANGED_AT",OffsetDateTime.class),r.getInt("LOGIN_FAIL_COUNT"),r.getString("LOCKED_YN"),
                r.getObject("LOCKED_AT",OffsetDateTime.class),r.getObject("LAST_LOGIN_AT",OffsetDateTime.class),
                r.getObject("REG_DT",OffsetDateTime.class),r.getString("REG_BY"),
                r.getObject("MOD_DT",OffsetDateTime.class),r.getString("MOD_BY"),roles(r.getString("USER_ID"))),
            pattern,pattern,pattern,useYn,useYn,lockedYn,lockedYn);
    }

    void audit(String actor,String target,String action,String result) {
        jdbc.update("INSERT INTO BSYUSERAUDIT(EVENT_ID,ACTOR_ID,TARGET_USER_ID,ACTION_CODE,RESULT_CODE) VALUES(?,?,?,?,?)",
            java.util.UUID.randomUUID().toString(),actor,target,action,result);
    }

    // Independent singleton row serializes account-administration changes, including bootstrap.
    void lockAdministration() {
        if(jdbc.queryForList("SELECT GUARD_ID FROM BSYUSERGUARD WHERE GUARD_ID=1 FOR UPDATE",Integer.class).isEmpty())
            throw new IllegalStateException("Account administration guard is missing");
    }
}
