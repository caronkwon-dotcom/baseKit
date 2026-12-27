package com.caron.basekit.core.manual;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;
import java.nio.file.Path;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import com.caron.basekit.common.api.GlobalExceptionHandler;
import org.springframework.http.MediaType;

class ManualControllerTest {
    @TempDir Path root;
    ManualController controller(boolean enabled, String profile) {
        var environment = new MockEnvironment(); environment.setActiveProfiles(profile);
        return new ManualController(new ManualService(root.toString(), new ObjectMapper()), enabled, environment);
    }
    @Test void anonymousDeniedAndLocalReviewRequiresExplicitDevelopmentProfile() throws Exception {
        var request = new MockHttpServletRequest(); request.setRemoteAddr("127.0.0.1");
        assertThrows(ResponseStatusException.class, () -> controller(false, "common").list(request));
        assertThrows(ResponseStatusException.class, () -> controller(true, "production").list(request));
        assertTrue(controller(true, "common").list(request).DATA().isEmpty());
        request.addHeader("Origin", "https://untrusted.example");
        assertThrows(ResponseStatusException.class, () -> controller(true, "common").list(request));
    }
    @Test void authenticatedProgramActionRoleRequired() throws Exception {
        var request = new MockHttpServletRequest(); request.setUserPrincipal(() -> "reviewer");
        request.addUserRole("DEMO:MANUAL_VIEW");
        var controller = controller(false, "production");
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> controller.read("DEMO", "USER", request)).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> controller.save("DEMO", "USER", new ManualService.Save("title", "# body", ""), request)).getStatusCode().value());
        request.addUserRole("MANUAL_MGMT:MANUAL_EDIT");
        assertEquals("# body", controller.save("DEMO", "USER", new ManualService.Save("title", "# body", ""), request).DATA().CONTENT());
    }
    @Test void httpApiPreservesUppercaseContractAndReportsConflict() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(controller(true, "common")).setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(get("/api/core/manuals/DEMO/USER")).andExpect(status().isNotFound());
        var body = new ObjectMapper().writeValueAsString(new ManualService.Save("title", "# body", ""));
        mvc.perform(put("/api/core/manuals/DEMO/USER").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.SUCCESS").value(true)).andExpect(jsonPath("$.DATA.PROGRAM_KEY").value("DEMO")).andExpect(jsonPath("$.DATA.CONTENT").value("# body"));
        mvc.perform(get("/api/core/manuals/DEMO/USER")).andExpect(status().isOk()).andExpect(jsonPath("$.DATA.SOURCE").value("OVERRIDE"));
        mvc.perform(put("/api/core/manuals/DEMO/USER").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isConflict());
    }
}
