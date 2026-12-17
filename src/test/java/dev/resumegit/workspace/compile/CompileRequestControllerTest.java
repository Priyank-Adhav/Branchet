package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class CompileRequestControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void rejectsEmptySourceBeforeQueueing() throws Exception {
        mockMvc.perform(post("/api/compiles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"source":"  ","engine":"PDFLATEX"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsSourceLargerThanTheConfiguredLimit() throws Exception {
        String largeSource = "x".repeat(128 * 1024 + 1);
        String body = "{\"source\":\"" + largeSource + "\",\"engine\":\"PDFLATEX\"}";

        mockMvc.perform(post("/api/compiles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isPayloadTooLarge());
    }
}
