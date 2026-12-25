package dev.resumegit.workspace.security;

import org.junit.jupiter.api.Test;
import dev.resumegit.workspace.compile.CompileJobOwnerStore;
import dev.resumegit.workspace.compile.ProjectPreviewController;
import dev.resumegit.workspace.versioning.ProjectService;
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import org.springframework.beans.factory.annotation.Autowired;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import dev.resumegit.workspace.career.CareerLibraryController;
import dev.resumegit.workspace.career.CareerLibraryService;
import dev.resumegit.workspace.ai.AiChatController;
import dev.resumegit.workspace.ai.AiChatService;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {AuthController.class, CareerLibraryController.class, AiChatController.class, ProjectPreviewController.class}, properties = {
        "spring.profiles.active=api",
        "resume.frontend-origins=https://branchet.vercel.app",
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

    @MockitoBean
    private CareerLibraryService careerLibrary;

    @MockitoBean
    private AiChatService aiChat;

    @MockitoBean
    private ProjectService projects;

    @MockitoBean
    private CompileJobOwnerStore previews;

    @Test
    void preferenceUpdatesAllowOnlyTrustedOrigins() throws Exception {
        String path = "/api/projects/" + UUID.randomUUID() + "/preference";
        mockMvc.perform(options(path).header("Origin", "https://branchet.vercel.app")
                        .header("Access-Control-Request-Method", "PUT")
                        .header("Access-Control-Request-Headers", "Content-Type,X-CSRF-TOKEN"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://branchet.vercel.app"));
        mockMvc.perform(options(path).header("Origin", "https://other.example")
                        .header("Access-Control-Request-Method", "PUT"))
                .andExpect(status().isForbidden());
    }

    @Test
    void missingPreviewIsAnEmptyResultOnlyForAuthenticatedRequests() throws Exception {
        String path = "/api/projects/" + UUID.randomUUID() + "/preview";
        when(users.requireGoogleUser("user")).thenReturn(new AppUser(UUID.randomUUID(), "user", null, null));
        mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(path).param("sourceHash", "a".repeat(64)).with(oidcLogin()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get(path).with(oidcLogin())).andExpect(status().isNoContent());
    }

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
    void careerLibraryRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/career-library"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/career-library").with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void aiChatAndInstructionsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/ai/chats"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/ai/chats").with(csrf()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/ai/instructions"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/ai/pending-actions/" + java.util.UUID.randomUUID() + "/confirm").with(csrf()))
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
