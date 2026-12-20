package dev.resumegit.workspace.security;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class, properties = {
        "spring.profiles.active=api",
        "resume.frontend-url=http://localhost:5173",
        "spring.security.oauth2.client.registration.google.client-id=test-client-id",
        "spring.security.oauth2.client.registration.google.client-secret=test-client-secret"
})
@Import(WebSecurityConfiguration.class)
class WebSecurityConfigurationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AppUserService users;

    @MockitoBean
    private MeterRegistry meters;

    @Test
    void protectedApiReturns401ForAnUnauthenticatedRequest() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void projectsAndCompileResultsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/projects"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/compiles/" + java.util.UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void aiProposalEndpointRequiresAuthentication() throws Exception {
        mockMvc.perform(post("/api/projects/" + java.util.UUID.randomUUID() + "/ai/proposals").with(csrf()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/ai/models").with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void csrfEndpointProvidesTheHeaderNameAndTokenNeededByTheFrontend() throws Exception {
        mockMvc.perform(get("/api/auth/csrf"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headerName").value("X-CSRF-TOKEN"))
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void logoutRejectsAuthenticatedRequestsWithoutCsrfToken() throws Exception {
        mockMvc.perform(post("/api/auth/logout").with(oidcLogin()))
                .andExpect(status().isForbidden());
    }

    @Test
    void logoutAcceptsAValidCsrfToken() throws Exception {
        mockMvc.perform(post("/api/auth/logout").with(oidcLogin()).with(csrf()))
                .andExpect(status().isNoContent());
    }
}
